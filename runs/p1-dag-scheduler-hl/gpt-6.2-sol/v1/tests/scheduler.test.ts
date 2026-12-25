import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createScheduler,
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from '../src/index.ts';

function gate() {
  let open!: () => void;
  const wait = new Promise<void>(resolve => {
    open = resolve;
  });
  return { wait, open };
}

describe('graph validation', () => {
  const noop = () => {};

  for (const id of ['', ' \t\n']) {
    it(`rejects invalid task ID ${JSON.stringify(id)}`, () => {
      const scheduler = createScheduler([{ id, run: noop }]);
      assert.throws(() => scheduler.validate(), InvalidConfigurationError);
    });
  }

  it('reports the duplicated task ID', () => {
    const task = { id: 'duplicate', run: noop };
    const scheduler = createScheduler([task, task]);
    assert.throws(() => scheduler.validate(), (error: unknown) => {
      assert.ok(error instanceof DuplicateTaskError);
      assert.equal(error.taskId, task.id);
      return true;
    });
  });

  it('identifies both ends of an unknown dependency', () => {
    const scheduler = createScheduler([
      { id: 'consumer', dependencies: ['missing'], run: noop },
    ]);
    assert.throws(() => scheduler.validate(), (error: unknown) => {
      assert.ok(error instanceof UnknownDependencyError);
      assert.equal(error.taskId, 'consumer');
      assert.equal(error.dependencyId, 'missing');
      return true;
    });
  });

  it('reports a self-loop as a closed cycle', () => {
    const scheduler = createScheduler([
      { id: 'self', dependencies: ['self'], run: noop },
    ]);
    assert.throws(() => scheduler.validate(), (error: unknown) => {
      assert.ok(error instanceof DependencyCycleError);
      assert.deepEqual(error.cycle, ['self', 'self']);
      return true;
    });
  });

  it('reports the ordered cycle without any prefix leading into it', () => {
    const scheduler = createScheduler([
      { id: 'a', dependencies: ['b'], run: noop },
      { id: 'b', dependencies: ['c'], run: noop },
      { id: 'c', dependencies: ['d'], run: noop },
      { id: 'd', dependencies: ['b'], run: noop },
    ]);
    const dependencies = new Map([['b', 'c'], ['c', 'd'], ['d', 'b']]);
    assert.throws(() => scheduler.validate(), (error: unknown) => {
      assert.ok(error instanceof DependencyCycleError);
      assert.equal(error.cycle.length, 4);
      assert.equal(error.cycle[0], error.cycle[3]);
      for (const [index, id] of error.cycle.slice(0, -1).entries()) {
        assert.equal(error.cycle[index + 1], dependencies.get(id));
      }
      return true;
    });
  });

  for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
    it(`rejects concurrency ${concurrency}`, () => {
      const scheduler = createScheduler([], { concurrency });
      assert.throws(() => scheduler.validate(), /concurrency/i);
    });
  }

  it('rejects an unsupported failure mode', () => {
    const failureMode = 'invalid' as 'fail-fast';
    const scheduler = createScheduler([], { failureMode });
    assert.throws(() => scheduler.validate(), /failure.?mode/i);
  });

  for (const retry of [
    { retries: -1 },
    { retries: 0.5 },
    { retries: Infinity },
    { retries: NaN },
    { retries: 1, delayMs: Infinity },
    { retries: 1, delayMs: -1 },
    { retries: 1, delayMs: NaN },
  ]) {
    it(`rejects retry settings ${retry.retries}, ${retry.delayMs}`, () => {
      const scheduler = createScheduler([{ id: 'task', retry, run: noop }]);
      assert.throws(() => scheduler.validate(), /retry/i);
    });
  }

  it('validates before checking cancellation or invoking work', async () => {
    let invocations = 0;
    const scheduler = createScheduler([
      { id: 'a', run: () => invocations++ },
      { id: 'b', dependencies: ['missing'], run: noop },
    ]);
    await assert.rejects(scheduler.run({ signal: AbortSignal.abort() }), UnknownDependencyError);
    assert.equal(invocations, 0);
  });

  it('orders all ready IDs by JavaScript string comparison', () => {
    const scheduler = createScheduler([
      { id: '_', run: noop },
      { id: 'B', dependencies: ['A'], run: noop },
      { id: 'a', run: noop },
      { id: 'A', run: noop },
    ], { concurrency: Infinity });
    assert.deepEqual(scheduler.topologicalOrder(), ['A', 'B', '_', 'a']);
  });
});

describe('dependency execution', () => {
  it('succeeds immediately for an empty graph', async () => {
    const summary = await createScheduler([]).run({ signal: AbortSignal.abort() });
    assert.equal(summary.success, true);
    assert.deepEqual([...summary.results], []);
    assert.deepEqual(summary.order, []);
  });

  it('passes only direct dependency outputs through a linear chain', async () => {
    const scheduler = createScheduler([
      { id: 'unrelated', run: () => 99 },
      { id: 'a', run: () => 3 },
      {
        id: 'b', dependencies: ['a'], run: ({ id, attempt, dependencyOutputs }) => {
          assert.equal(id, 'b');
          assert.equal(attempt, 1);
          assert.deepEqual([...dependencyOutputs], [['a', 3]]);
          return 5;
        },
      },
      {
        id: 'c', dependencies: ['b'], run: ({ dependencyOutputs }) => {
          assert.deepEqual([...dependencyOutputs], [['b', 5]]);
          return 8;
        },
      },
    ]);

    const summary = await scheduler.run();
    assert.equal(summary.success, true);
    assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'succeeded', attempts: 1, output: 8 });
  });

  it('deduplicates dependencies in a diamond', async () => {
    const scheduler = createScheduler([
      { id: 'root', run: () => 2 },
      { id: 'left', dependencies: ['root', 'root'], run: ({ dependencyOutputs }) => dependencyOutputs.size },
      { id: 'right', dependencies: ['root'], run: () => 3 },
      {
        id: 'join', dependencies: ['left', 'right', 'left'], run: ({ dependencyOutputs }) => {
          assert.deepEqual(new Map(dependencyOutputs), new Map([['left', 1], ['right', 3]]));
        },
      },
    ]);

    assert.deepEqual(scheduler.topologicalOrder(), ['root', 'left', 'right', 'join']);
    const summary = await scheduler.run();
    assert.equal(summary.success, true);
    assert.deepEqual(summary.order, ['root', 'left', 'right', 'join']);
  });

  it('runs a fan-in only after every fan-out branch settles successfully', async () => {
    const branchIDs = ['left', 'middle', 'right'];
    const branches = new Map(branchIDs.map(id => [id, gate()]));
    const allStarted = gate();
    const started: string[] = [];
    let joined = false;
    const scheduler = createScheduler([
      { id: 'root', run: () => 2 },
      ...branchIDs.map(id => ({
        id,
        dependencies: ['root'],
        run: async ({ dependencyOutputs }: { dependencyOutputs: ReadonlyMap<string, unknown> }) => {
          assert.deepEqual([...dependencyOutputs], [['root', 2]]);
          started.push(id);
          if (started.length === branchIDs.length) {
            allStarted.open();
          }
          await branches.get(id)!.wait;
          return id;
        },
      })),
      {
        id: 'join', dependencies: branchIDs, run: ({ dependencyOutputs }) => {
          joined = true;
          assert.deepEqual(new Map(dependencyOutputs), new Map(branchIDs.map(id => [id, id])));
        },
      },
    ]);
    const leftCompleted = gate();
    scheduler.subscribe(event => {
      if (event.type === 'task:complete' && event.taskId === 'left') {
        leftCompleted.open();
      }
    });

    const running = scheduler.run();
    await allStarted.wait;
    assert.deepEqual(started, branchIDs);
    branches.get('middle')!.open();
    branches.get('left')!.open();
    await leftCompleted.wait;
    assert.equal(joined, false);
    branches.get('right')!.open();
    const summary = await running;
    assert.equal(summary.success, true);
    assert.deepEqual(summary.order, ['root', 'middle', 'left', 'right', 'join']);
  });
});

describe('concurrency and retries', () => {
  it('enforces the active limit and immediately dispatches the smallest ready ID', async () => {
    const releases = new Map(['a', 'b', 'c', 'd'].map(id => [id, gate()]));
    const entered = new Map(['a', 'b', 'c', 'd'].map(id => [id, gate()]));
    let active = 0;
    let peak = 0;
    const starts: string[] = [];
    const scheduler = createScheduler(['d', 'c', 'b', 'a'].map(id => ({
      id,
      dependencies: id === 'c' ? ['b'] : [],
      run: async () => {
        active++;
        peak = Math.max(peak, active);
        starts.push(id);
        entered.get(id)!.open();
        await releases.get(id)!.wait;
        active--;
      },
    })), { concurrency: 2 });

    const running = scheduler.run();
    await entered.get('b')!.wait;
    assert.deepEqual(starts, ['a', 'b']);
    releases.get('b')!.open();
    await entered.get('c')!.wait;
    assert.deepEqual(starts, ['a', 'b', 'c']);
    releases.get('c')!.open();
    await entered.get('d')!.wait;
    releases.get('d')!.open();
    releases.get('a')!.open();
    const summary = await running;
    assert.equal(peak, 2);
    assert.deepEqual(summary.order, ['b', 'c', 'd', 'a']);
  });

  it('holds the slot during the retry delay and records every invocation', async () => {
    const starts: string[] = [];
    const delayMs = 20;
    let retryAt = 0;
    let secondAttemptAt = 0;
    const scheduler = createScheduler([
      { id: 'b', run: () => starts.push('b') },
      {
        id: 'a', retry: { retries: 1, delayMs }, run: ({ attempt }) => {
          starts.push(`a:${attempt}`);
          if (attempt === 1) {
            throw new Error('temporary');
          }
          secondAttemptAt = performance.now();
          return 'done';
        },
      },
    ], { concurrency: 1 });
    scheduler.subscribe(event => {
      if (event.type === 'task:retry') {
        retryAt = performance.now();
      }
    });

    const summary = await scheduler.run();
    assert.deepEqual(starts, ['a:1', 'a:2', 'b']);
    assert.ok(retryAt > 0);
    assert.ok(secondAttemptAt - retryAt >= delayMs - 1);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, output: 'done' });
  });

  it('preserves the last rejection when retries are exhausted', async () => {
    const first = new Error('first');
    const last = new Error('last');
    const scheduler = createScheduler([{
      id: 'a',
      retry: { retries: 1 },
      run: ({ attempt }) => Promise.reject(attempt === 1 ? first : last),
    }]);

    const summary = await scheduler.run();
    assert.equal(summary.success, false);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'failed', attempts: 2, error: last });
  });

  it('immediately cancels a task waiting for a retry', async () => {
    const controller = new AbortController();
    const retryAnnounced = gate();
    const scheduler = createScheduler([{
      id: 'a',
      retry: { retries: 1, delayMs: 60_000 },
      run: () => Promise.reject(new Error('try again')),
    }]);
    scheduler.subscribe(event => {
      if (event.type === 'task:retry') {
        retryAnnounced.open();
      }
    });

    const running = scheduler.run({ signal: controller.signal });
    await retryAnnounced.wait;
    controller.abort();
    const summary = await running;
    assert.equal(summary.success, false);
    assert.deepEqual(summary.order, []);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
  });
});

describe('failure modes', () => {
  it('signals active tasks, cancels queued tasks, and awaits active success or rejection', async () => {
    const rejectTask = new Error('failure');
    const aStarted = gate();
    const bAborted = gate();
    const allowFailure = gate();
    const allowSuccess = gate();
    let finished = false;
    let abortObserved = false;
    let queuedInvocations = 0;
    const scheduler = createScheduler([
      {
        id: 'a', run: async () => {
          aStarted.open();
          await allowFailure.wait;
          throw rejectTask;
        },
      },
      {
        id: 'b', run: async ({ signal }) => {
          signal.addEventListener('abort', () => {
            abortObserved = signal.aborted;
            bAborted.open();
          }, { once: true });
          await bAborted.wait;
          throw new Error('post-cancel rejection');
        },
      },
      {
        id: 'c', run: async ({ signal }) => {
          await allowSuccess.wait;
          assert.equal(signal.aborted, true);
          return 'finished';
        },
      },
      { id: 'd', run: () => queuedInvocations++ },
    ], { concurrency: 3 });
    const cStarted = gate();
    const bCompleted = gate();
    scheduler.subscribe(event => {
      if (event.type === 'task:start' && event.taskId === 'c') {
        cStarted.open();
      }
      if (event.type === 'task:complete' && event.taskId === 'b') {
        bCompleted.open();
      }
    });

    const running = scheduler.run().then(summary => {
      finished = true;
      return summary;
    });
    await aStarted.wait;
    await cStarted.wait;
    allowFailure.open();
    await bAborted.wait;
    await bCompleted.wait;
    assert.equal(abortObserved, true);
    assert.equal(finished, false);
    allowSuccess.open();
    const summary = await running;

    assert.equal(queuedInvocations, 0);
    assert.deepEqual(summary.order, ['a', 'c']);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'failed', attempts: 1, error: rejectTask });
    assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'succeeded', attempts: 1, output: 'finished' });
    assert.deepEqual(summary.results.get('d'), { id: 'd', status: 'cancelled', attempts: 0 });
  });

  it('skips direct and transitive dependents while independent tasks succeed', async () => {
    const failure = new Error('branch failure');
    let dependentInvocations = 0;
    const scheduler = createScheduler([
      { id: 'a', run: () => { throw failure; } },
      { id: 'b', dependencies: ['a'], run: () => dependentInvocations++ },
      { id: 'c', dependencies: ['b', 'z'], run: () => dependentInvocations++ },
      { id: 'z', run: ({ signal }) => signal.aborted },
    ], { failureMode: 'continue-on-error' });

    const summary = await scheduler.run();
    assert.equal(summary.success, false);
    assert.equal(dependentInvocations, 0);
    assert.deepEqual(summary.order, ['a', 'z']);
    assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'skipped', attempts: 0 });
    assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'skipped', attempts: 0 });
    assert.deepEqual(summary.results.get('z'), { id: 'z', status: 'succeeded', attempts: 1, output: false });
  });

  it('keeps synchronous successes and throws in chronological order', async () => {
    const scheduler = createScheduler([
      { id: 'a', run: () => 1 },
      { id: 'b', run: () => { throw new Error('failure'); } },
    ]);
    const completions: string[] = [];
    scheduler.subscribe(event => {
      if (event.type === 'task:complete') {
        completions.push(event.taskId);
      }
    });
    const summary = await scheduler.run();
    assert.deepEqual(summary.order, ['a', 'b']);
    assert.deepEqual(completions, ['a', 'b']);
  });
});

describe('external cancellation', () => {
  const signalLocations = [
    {
      name: 'configured',
      options: (signal: AbortSignal) => ({
        configured: { signal },
        perRun: { signal: new AbortController().signal },
      }),
    },
    {
      name: 'per-run',
      options: (signal: AbortSignal) => ({
        configured: { signal: new AbortController().signal },
        perRun: { signal },
      }),
    },
  ];

  for (const location of signalLocations) {
    it(`cancels all unstarted tasks with a pre-aborted ${location.name} signal`, async () => {
      const { configured, perRun } = location.options(AbortSignal.abort());
      let invocations = 0;
      const scheduler = createScheduler([
        { id: 'a', run: () => invocations++ },
        { id: 'b', dependencies: ['a'], run: () => invocations++ },
      ], configured);

      const summary = await scheduler.run(perRun);
      assert.equal(invocations, 0);
      assert.equal(summary.success, false);
      assert.deepEqual(summary.order, []);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
    });

    it(`signals active tasks when the ${location.name} signal aborts mid-run`, async () => {
      const controller = new AbortController();
      const { configured, perRun } = location.options(controller.signal);
      const readyToAbort = gate();
      const allowSuccess = gate();
      let queuedInvocations = 0;
      const scheduler = createScheduler([
        {
          id: 'a', run: async ({ signal }) => {
            const observedAbort = gate();
            signal.addEventListener('abort', observedAbort.open, { once: true });
            readyToAbort.open();
            await observedAbort.wait;
            throw new Error('cancelled');
          },
        },
        {
          id: 'b', run: async ({ signal }) => {
            await allowSuccess.wait;
            return signal.aborted;
          },
        },
        { id: 'c', run: () => queuedInvocations++ },
      ], { ...configured, concurrency: 2 });
      const bStarted = gate();
      scheduler.subscribe(event => {
        if (event.type === 'task:start' && event.taskId === 'b') {
          bStarted.open();
        }
      });

      const running = scheduler.run(perRun);
      await readyToAbort.wait;
      await bStarted.wait;
      controller.abort();
      allowSuccess.open();
      const summary = await running;
      assert.equal(queuedInvocations, 0);
      assert.deepEqual(summary.order, ['b']);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'succeeded', attempts: 1, output: true });
      assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'cancelled', attempts: 0 });
    });
  }
});

describe('notifications and independent runs', () => {
  it('emits each lifecycle event synchronously and unsubscribes idempotently', async () => {
    const failure = new Error('transient');
    const events: unknown[] = [];
    let calls = 0;
    const scheduler = createScheduler([{
      id: 'a',
      retry: { retries: 1 },
      run: ({ attempt }) => {
        assert.deepEqual(events.at(-1), { type: 'task:start', taskId: 'a', attempt });
        if (attempt === 1) {
          throw failure;
        }
      },
    }]);
    scheduler.subscribe(event => events.push(event));
    const unsubscribe = scheduler.subscribe(() => {
      calls++;
      unsubscribe();
    });

    const summary = await scheduler.run();
    unsubscribe();
    assert.equal(calls, 1);
    assert.equal(summary.success, true);
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error: failure },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);
  });

  it('completes failed, skipped, and cancelled tasks exactly once', async () => {
    const controller = new AbortController();
    const completions = new Map<string, string[]>();
    const scheduler = createScheduler([
      { id: 'a', run: () => { throw new Error('failure'); } },
      { id: 'b', dependencies: ['a'], run: () => {} },
      { id: 'z', run: () => {} },
    ], { failureMode: 'continue-on-error', concurrency: 1 });
    scheduler.subscribe(event => {
      if (event.type !== 'task:complete') {
        return;
      }
      const statuses = completions.get(event.taskId) ?? [];
      statuses.push(event.status);
      completions.set(event.taskId, statuses);
      if (event.taskId === 'b') {
        controller.abort();
      }
    });

    await scheduler.run({ signal: controller.signal });
    assert.deepEqual(completions, new Map([['a', ['failed']], ['b', ['skipped']], ['z', ['cancelled']]]));
  });

  it('isolates overlapping runs without changing frozen task definitions', async () => {
    const releases = [gate(), gate()];
    const entered = [gate(), gate()];
    let invocations = 0;
    const tasks = Object.freeze([
      Object.freeze({
        id: 'a',
        retry: Object.freeze({ retries: 0 }),
        run: async ({ attempt }: { attempt: number }) => {
          assert.equal(attempt, 1);
          const index = invocations++;
          entered[index]!.open();
          await releases[index]!.wait;
          return index;
        },
      }),
      Object.freeze({ id: 'b', dependencies: Object.freeze(['a']), run: () => {} }),
    ]);
    const scheduler = createScheduler(tasks);

    const first = scheduler.run();
    await entered[0]!.wait;
    const second = scheduler.run();
    await entered[1]!.wait;
    releases[1]!.open();
    const secondSummary = await second;
    releases[0]!.open();
    const firstSummary = await first;
    assert.equal(firstSummary.success, true);
    assert.equal(secondSummary.success, true);
    assert.deepEqual(firstSummary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, output: 0 });
    assert.deepEqual(secondSummary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, output: 1 });
    assert.notEqual(firstSummary.results, secondSummary.results);
  });
});
