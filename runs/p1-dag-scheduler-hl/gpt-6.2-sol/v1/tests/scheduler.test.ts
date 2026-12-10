import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  DagScheduler,
  ValidationError,
  type LifecycleEvent,
  type TaskDefinition,
  type ValidationIssue,
} from '../src/index.ts';

function createGate(): { promise: Promise<void>; open: () => void } {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });

  return { promise, open };
}

function checkIssue(expected: ValidationIssue): (error: unknown) => boolean {
  return (error) => {
    assert.ok(error instanceof ValidationError);
    assert.deepEqual((error as ValidationError).issue, expected);
    return true;
  };
}

describe('graph validation', () => {
  const run = () => undefined;

  test('rejects empty and whitespace-only task IDs', () => {
    for (const id of ['', ' \t\n', '\u00a0']) {
      const scheduler = new DagScheduler([{ id, run }]);
      assert.throws(scheduler.validate.bind(scheduler), checkIssue({
        code: 'invalid-configuration', setting: 'task ID',
      }));
    }
  });

  test('identifies duplicate IDs and unknown dependencies', () => {
    assert.throws(() => new DagScheduler([{ id: 'a', run }, { id: 'a', run }]).validate(), checkIssue({
      code: 'duplicate-task-id', taskId: 'a',
    }));

    assert.throws(() => new DagScheduler([{ id: 'a', dependencies: ['missing'], run }]).validate(), checkIssue({
      code: 'unknown-dependency', taskId: 'a', dependencyId: 'missing',
    }));
  });

  test('reports the closed dependency path for self and multi-node cycles', () => {
    assert.throws(() => new DagScheduler([{ id: 'a', dependencies: ['a'], run }]).validate(), checkIssue({
      code: 'dependency-cycle', cycle: ['a', 'a'],
    }));

    const scheduler = new DagScheduler([
      { id: 'c', dependencies: ['a'], run },
      { id: '0', dependencies: ['b'], run },
      { id: 'b', dependencies: ['c'], run },
      { id: 'a', dependencies: ['b'], run },
    ]);

    assert.throws(() => scheduler.topologicalOrder(), checkIssue({
      code: 'dependency-cycle', cycle: ['b', 'c', 'a', 'b'],
    }));
  });

  test('rejects invalid concurrency and failure modes', () => {
    for (const concurrency of [0, -1, -Infinity, 1.5, NaN]) {
      assert.throws(() => new DagScheduler([], { concurrency }).validate(), checkIssue({
        code: 'invalid-configuration', setting: 'concurrency',
      }));
    }

    assert.throws(() => new DagScheduler([], { failureMode: 'ignore' as never }).validate(), checkIssue({
      code: 'invalid-configuration', setting: 'failureMode',
    }));
  });

  test('rejects invalid retry counts and delays', () => {
    for (const maxRetries of [-1, 0.5, Infinity, NaN, undefined as never]) {
      assert.throws(() => new DagScheduler([{ id: 'a', retry: { maxRetries }, run }]).validate(), checkIssue({
        code: 'invalid-configuration', setting: 'retry.maxRetries', taskId: 'a',
      }));
    }

    for (const delayMs of [-1, Infinity, NaN, null as never]) {
      const scheduler = new DagScheduler([{ id: 'a', retry: { maxRetries: 0, delayMs }, run }]);
      assert.throws(() => scheduler.validate(), checkIssue({
        code: 'invalid-configuration', setting: 'retry.delayMs', taskId: 'a',
      }));
    }
  });

  test('validates the whole graph before any invocation, even if already cancelled', async () => {
    let called = false;
    const scheduler = new DagScheduler([
      { id: 'a', run: () => { called = true; } },
      { id: 'z', dependencies: ['missing'], run },
    ]);

    for (const options of [{}, { signal: AbortSignal.abort() }]) {
      await assert.rejects(scheduler.run(options), checkIssue({
        code: 'unknown-dependency', taskId: 'z', dependencyId: 'missing',
      }));
    }

    assert.equal(called, false);
  });

  test('chooses the smallest available ID at each topological step', () => {
    const scheduler = new DagScheduler([
      { id: 'ä', run }, { id: 'z', run },
      { id: 'b', dependencies: ['A', 'A'], run },
      { id: 'a', run }, { id: 'A', run },
      { id: '0', dependencies: ['a'], run },
    ]);

    scheduler.validate();
    assert.deepEqual(scheduler.topologicalOrder(), ['A', 'a', '0', 'b', 'z', 'ä']);
  });
});

describe('execution and dependency outputs', () => {
  test('succeeds for an empty graph, including a pre-aborted run', async () => {
    const scheduler = new DagScheduler([]);
    for (const options of [{}, { signal: AbortSignal.abort() }]) {
      assert.deepEqual(await scheduler.run(options), {
        success: true, results: new Map(), completionOrder: [],
      });
    }
  });

  test('runs a chain with a read-only direct dependency view, including special IDs', async () => {
    const scheduler = new DagScheduler([
      {
        id: 'final', dependencies: ['step', 'step'], run: ({ dependencyOutputs }) => {
          assert.deepEqual(Object.keys(dependencyOutputs), ['step']);
          assert.equal(dependencyOutputs.step, 6);
          assert.equal(dependencyOutputs.__proto__, undefined);
          assert.equal(Object.isFrozen(dependencyOutputs), true);
          return 7;
        },
      },
      {
        id: 'step', dependencies: ['__proto__'], run: async ({ taskId, attempt, dependencyOutputs, signal }) => {
          assert.equal(taskId, 'step');
          assert.equal(attempt, 1);
          assert.equal(signal.aborted, false);
          assert.equal(dependencyOutputs.__proto__, 3);
          return Number(dependencyOutputs.__proto__) * 2;
        },
      },
      { id: '__proto__', run: () => 3 },
      { id: 'unrelated', run: () => 9 },
    ]);

    const summary = await scheduler.run();
    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['__proto__', 'unrelated', 'step', 'final']);
    assert.deepEqual(summary.results.get('final'), {
      taskId: 'final', status: 'succeeded', attempts: 1, output: 7,
    });
  });

  test('waits for both sides of a diamond and preserves undefined outputs', async () => {
    const slow = createGate();
    const started: string[] = [];
    const scheduler = new DagScheduler([
      { id: 'root', run: () => 4 },
      {
        id: 'left', dependencies: ['root'], run: async ({ dependencyOutputs }) => {
          started.push('left');
          assert.deepEqual(Object.keys(dependencyOutputs), ['root']);
          await slow.promise;
          return dependencyOutputs.root;
        },
      },
      {
        id: 'right', dependencies: ['root'], run: ({ dependencyOutputs }) => {
          started.push('right');
          assert.equal(dependencyOutputs.root, 4);
        },
      },
      {
        id: 'join', dependencies: ['left', 'right'], run: ({ dependencyOutputs }) => {
          assert.deepEqual(Object.keys(dependencyOutputs), ['left', 'right']);
          assert.equal(dependencyOutputs.left, 4);
          assert.equal(dependencyOutputs.right, undefined);
        },
      },
    ]);

    const rightDone = createGate();
    scheduler.subscribe((event) => {
      if (event.type === 'completion' && event.taskId === 'right') {
        rightDone.open();
      }
    });

    const execution = scheduler.run();
    await rightDone.promise;
    assert.deepEqual(started, ['left', 'right']);
    slow.open();

    const summary = await execution;
    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['root', 'right', 'left', 'join']);
  });

  test('runs a fan-out and fan-in with independent overlapping executions', async () => {
    let roots = 0;
    const startFan = createGate();
    const definitions: readonly TaskDefinition[] = Object.freeze([
      Object.freeze({ id: 'root', run: () => ++roots }),
      ...['a', 'b', 'c', 'd'].map((id): TaskDefinition => Object.freeze({
        id, dependencies: Object.freeze(['root']),
        run: async ({ dependencyOutputs }: Parameters<TaskDefinition['run']>[0]) => {
          await startFan.promise;
          return Number(dependencyOutputs.root);
        },
      })),
      {
        id: 'join', dependencies: ['a', 'b', 'c', 'd'], run: ({ dependencyOutputs }) =>
          Object.values(dependencyOutputs).reduce<number>((sum, value) => sum + Number(value), 0),
      },
    ]);

    const scheduler = new DagScheduler(definitions);
    const first = scheduler.run();
    const second = scheduler.run();
    startFan.open();

    const [one, two] = await Promise.all([first, second]);
    assert.equal(one.success, true);
    assert.equal(two.success, true);
    assert.deepEqual(one.results.get('join'), { taskId: 'join', status: 'succeeded', attempts: 1, output: 4 });
    assert.deepEqual(two.results.get('join'), { taskId: 'join', status: 'succeeded', attempts: 1, output: 8 });
    assert.deepEqual(one.completionOrder, ['root', 'a', 'b', 'c', 'd', 'join']);
    assert.deepEqual(two.completionOrder, one.completionOrder);
  });
});

describe('dispatch and retries', () => {
  test('fills available slots in ID order across newly ready and queued tasks', async () => {
    const holdA = createGate();
    const holdB = createGate();
    const reachedC = createGate();
    const reachedD = createGate();
    const holdD = createGate();
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    const scheduler = new DagScheduler([
      { id: 'z', run: () => {} },
      {
        id: 'd', dependencies: ['b'], run: () => {
          reachedD.open();
          return holdD.promise;
        },
      },
      { id: 'c', dependencies: ['a'], run: reachedC.open },
      { id: 'b', run: () => holdB.promise },
      { id: 'a', run: () => holdA.promise },
    ], { concurrency: 2 });

    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        starts.push(event.taskId);
        active++;
        peak = Math.max(peak, active);
      } else if (event.type === 'completion') {
        active--;
      }
    });

    const execution = scheduler.run();
    assert.deepEqual(starts, ['a', 'b']);
    holdB.open();
    await reachedD.promise;
    holdA.open();
    await reachedC.promise;
    holdD.open();

    assert.equal((await execution).success, true);
    assert.deepEqual(starts, ['a', 'b', 'd', 'c', 'z']);
    assert.equal(peak, 2);
    assert.equal(active, 0);
  });

  test('settles synchronous tasks before dispatching the next ready task', async () => {
    const scheduler = new DagScheduler([
      { id: 'a', run: () => ({ value: 1 }) },
      { id: 'b', dependencies: ['a'], run: () => 2 },
      { id: 'z', run: () => { throw new Error('fatal'); } },
    ]);

    const summary = await scheduler.run();
    assert.deepEqual(summary.completionOrder, ['a', 'b', 'z']);
    assert.equal(summary.results.get('z')?.status, 'failed');
  });

  test('holds the concurrency slot for the retry delay and succeeds on the next attempt', async () => {
    const starts: string[] = [];
    const error = new Error('try again');
    let retryAt = 0;
    let nextAttemptAt = 0;
    const scheduler = new DagScheduler([
      { id: 'b', run: () => {} },
      {
        id: 'a', retry: { maxRetries: 1, delayMs: 20 }, run: ({ attempt }) => {
          if (attempt === 1) {
            throw error;
          }

          nextAttemptAt = performance.now();
          return 'done';
        },
      },
    ], { concurrency: 1 });

    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        starts.push(event.taskId + event.attempt);
      } else if (event.type === 'retry') {
        retryAt = performance.now();
      }
    });

    const summary = await scheduler.run();
    assert.deepEqual(starts, ['a1', 'a2', 'b1']);
    assert.ok(nextAttemptAt - retryAt >= 20);
    assert.deepEqual(summary.results.get('a'), {
      taskId: 'a', status: 'succeeded', attempts: 2, output: 'done',
    });
  });

  test('cancels a task during a long retry delay and releases its slot', async () => {
    const controller = new AbortController();
    const retrying = createGate();
    const scheduler = new DagScheduler([
      {
        id: 'a', retry: { maxRetries: 10, delayMs: 10_000 }, run: async () => {
          throw new Error('retry');
        },
      },
      { id: 'b', run: () => assert.fail('pending task invoked') },
    ], { concurrency: 1 });

    scheduler.subscribe((event) => {
      if (event.type === 'retry') {
        retrying.open();
      }
    });

    const execution = scheduler.run({ signal: controller.signal });
    await retrying.promise;
    controller.abort();
    const summary = await execution;

    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, []);
    assert.deepEqual(summary.results.get('a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
  });
});

describe('failure modes', () => {
  test('continues independent work and skips all descendants after exhausting retries', async () => {
    const error = new Error('exhausted');
    const scheduler = new DagScheduler([
      { id: 'a', retry: { maxRetries: 2 }, run: async () => { throw error; } },
      { id: 'b', dependencies: ['a'], run: () => assert.fail('invoked b') },
      { id: 'c', dependencies: ['b', 'a'], run: () => assert.fail('invoked c') },
      { id: 'd', dependencies: ['c', 'z'], run: () => assert.fail('invoked d') },
      { id: 'z', run: ({ signal }) => signal.aborted },
    ], { concurrency: 1, failureMode: 'continue-on-error' });

    const summary = await scheduler.run();
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['a', 'z']);
    assert.deepEqual(summary.results.get('a'), { taskId: 'a', status: 'failed', attempts: 3, error });
    for (const taskId of ['b', 'c', 'd']) {
      assert.deepEqual(summary.results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
    }

    assert.deepEqual(summary.results.get('z'), { taskId: 'z', status: 'succeeded', attempts: 1, output: false });
  });

  test('signals running tasks, waits for them, and distinguishes resolution from rejection', async () => {
    const fail = createGate();
    const succeed = createGate();
    const rejected = createGate();
    const error = new Error('fatal');
    const signals: AbortSignal[] = [];
    const scheduler = new DagScheduler([
      { id: 'a', run: async () => { await fail.promise; throw error; } },
      {
        id: 'b', run: async ({ signal }) => {
          signals.push(signal);
          await succeed.promise;
          return 'done';
        },
      },
      {
        id: 'c', retry: { maxRetries: 5 }, run: ({ signal }) => {
          signals.push(signal);
          return new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true });
          });
        },
      },
      { id: 'z', run: () => assert.fail('pending task invoked') },
    ], { concurrency: 3 });

    scheduler.subscribe((event) => {
      if (event.type === 'completion' && event.taskId === 'c') {
        rejected.open();
      }
    });

    const execution = scheduler.run();
    let settled = false;
    void execution.then(() => { settled = true; });
    fail.open();
    await rejected.promise;

    assert.equal(settled, false);
    assert.equal(signals.length, 2);
    assert.ok(signals.every((signal) => signal.aborted && signal.reason === error));
    succeed.open();

    const summary = await execution;
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['a', 'b']);
    assert.deepEqual(summary.results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error });
    assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: 'done' });
    assert.deepEqual(summary.results.get('c'), { taskId: 'c', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.results.get('z'), { taskId: 'z', status: 'cancelled', attempts: 0 });
  });
});

describe('external cancellation', () => {
  for (const source of ['scheduler', 'run'] as const) {
    test('cancels before starting via the ' + source + ' signal', async () => {
      const options = { signal: AbortSignal.abort() };
      const scheduler = new DagScheduler([
        { id: 'a', run: () => assert.fail('invoked a') },
        { id: 'b', dependencies: ['a'], run: () => assert.fail('invoked b') },
      ], source === 'scheduler' ? options : {});

      const summary = await scheduler.run(source === 'run' ? options : {});
      assert.equal(summary.success, false);
      assert.deepEqual(summary.completionOrder, []);
      assert.deepEqual([...summary.results.values()], [
        { taskId: 'a', status: 'cancelled', attempts: 0 },
        { taskId: 'b', status: 'cancelled', attempts: 0 },
      ]);
    });

    test('cancels a live run via the ' + source + ' signal when both are configured', async () => {
      const configured = new AbortController();
      const perRun = new AbortController();
      const finish = createGate();
      const reason = new Error(source);
      let observed: AbortSignal | undefined;
      let done = false;
      const scheduler = new DagScheduler([
        {
          id: 'a', run: async ({ signal }) => {
            observed = signal;
            await finish.promise;
            return signal.reason;
          },
        },
        {
          id: 'b', run: ({ signal }) => new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true });
          }),
        },
        { id: 'c', dependencies: ['a'], run: () => assert.fail('invoked c') },
      ], { signal: configured.signal, failureMode: 'continue-on-error' });

      const execution = scheduler.run({ signal: perRun.signal });
      void execution.then(() => { done = true; });
      const controller = source === 'scheduler' ? configured : perRun;
      controller.abort(reason);

      assert.equal(observed?.aborted, true);
      assert.equal(observed?.reason, reason);
      assert.equal(done, false);
      finish.open();

      const summary = await execution;
      assert.equal(summary.success, false);
      assert.deepEqual(summary.completionOrder, ['a']);
      assert.deepEqual(summary.results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: reason });
      assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
      assert.deepEqual(summary.results.get('c'), { taskId: 'c', status: 'cancelled', attempts: 0 });
    });
  }
});

describe('lifecycle notifications', () => {
  test('emits start before invocation, retry with the error, and one completion per task', async () => {
    const seen: (LifecycleEvent | string)[] = [];
    const error = new Error('retry');
    const scheduler = new DagScheduler([
      {
        id: 'a', retry: { maxRetries: 1 }, run: ({ attempt }) => {
          seen.push('invoke-' + attempt);
          throw error;
        },
      },
      { id: 'b', dependencies: ['a'], run: () => assert.fail('invoked b') },
    ], { failureMode: 'continue-on-error' });

    const unsubscribe = scheduler.subscribe((event) => seen.push(event));
    const removed = scheduler.subscribe(() => seen.push('removed'));
    removed();
    removed();

    const summary = await scheduler.run();
    assert.equal(summary.success, false);
    assert.deepEqual(seen, [
      { type: 'start', taskId: 'a', attempt: 1 },
      'invoke-1',
      { type: 'retry', taskId: 'a', attempt: 1, error },
      { type: 'start', taskId: 'a', attempt: 2 },
      'invoke-2',
      { type: 'completion', taskId: 'a', status: 'failed', attempts: 2 },
      { type: 'completion', taskId: 'b', status: 'skipped', attempts: 0 },
    ]);

    unsubscribe();
    unsubscribe();
    seen.length = 0;
    await scheduler.run({ signal: AbortSignal.abort() });
    assert.deepEqual(seen, []);
  });

  test('emits exactly one completion for successful and cancelled tasks', async () => {
    const controller = new AbortController();
    const events: LifecycleEvent[] = [];
    const scheduler = new DagScheduler([
      { id: 'a', run: () => { controller.abort(); return 1; } },
      { id: 'b', run: () => assert.fail('invoked b') },
    ], { concurrency: 1 });

    scheduler.subscribe((event) => events.push(event));
    await scheduler.run({ signal: controller.signal });

    assert.deepEqual(events, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'completion', taskId: 'a', status: 'succeeded', attempts: 1 },
      { type: 'completion', taskId: 'b', status: 'cancelled', attempts: 0 },
    ]);
  });
});
