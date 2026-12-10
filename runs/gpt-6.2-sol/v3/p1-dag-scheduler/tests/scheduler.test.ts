import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  SchedulerError,
  UnknownDependencyError,
  topologicalSort,
  validateGraph,
} from '../src/index.ts';
import type { RunEvent, SchedulerOptions, TaskDefinition } from '../src/index.ts';

function task(id: string, deps: readonly string[] = []): TaskDefinition {
  return { id, deps, run: () => id };
}

function gate() {
  const { promise, resolve } = Promise.withResolvers<void>();
  return { promise, release: () => resolve() };
}

describe('graph validation', () => {
  test('rejects invalid and duplicate IDs during validation and registration', () => {
    for (const id of ['', ' \t\n', 42 as unknown as string]) {
      const invalid = task(id);
      assert.throws(() => validateGraph([invalid]), (error: unknown) =>
        error instanceof InvalidConfigError &&
        error.name === 'InvalidConfigError' &&
        error.field === 'id',
      );
      assert.throws(() => new DagScheduler().addTask(invalid), InvalidConfigError);
    }

    const a = task('a');
    const duplicate = (error: unknown) =>
      error instanceof DuplicateTaskError &&
      error instanceof SchedulerError &&
      error.name === 'DuplicateTaskError' &&
      error.taskId === 'a';
    assert.throws(() => validateGraph([a, a]), duplicate);
    assert.throws(() => new DagScheduler().addTask(a).addTask(a), duplicate);

    assert.deepEqual(topologicalSort([task(' a'), a]), [' a', 'a']);
  });

  test('rejects an unknown dependency before any task is invoked', async () => {
    let invoked = false;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run() {
          invoked = true;
        },
      })
      .addTask(task('b', ['missing']));
    const unknown = (error: unknown) =>
      error instanceof UnknownDependencyError &&
      error.name === 'UnknownDependencyError' &&
      error.taskId === 'b' &&
      error.dependencyId === 'missing';

    assert.throws(() => scheduler.validate(), unknown);
    await assert.rejects(scheduler.run(AbortSignal.abort()), unknown);
    assert.equal(invoked, false);
  });

  test('reports a self-loop and a closed path through a multi-node cycle', () => {
    assert.throws(() => topologicalSort([task('self', ['self'])]), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      assert.equal(error.name, 'CycleDetectedError');
      assert.deepEqual(error.cycle, ['self', 'self']);
      return true;
    });

    const tasks = [task('outer', ['b']), task('a', ['b']), task('b', ['c']), task('c', ['a'])];
    const edges = new Map(tasks.map(({ id, deps }) => [id, deps]));
    assert.throws(() => validateGraph(tasks), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      const { cycle } = error;
      assert.equal(cycle.length, 4);
      assert.equal(cycle[0], cycle[cycle.length - 1]);
      assert.deepEqual([...cycle.slice(0, -1)].sort(), ['a', 'b', 'c']);

      const followsDependencies = cycle.slice(1).every((id, index) =>
        edges.get(cycle[index])?.includes(id),
      );
      const followsDependents = cycle.slice(1).every((id, index) =>
        edges.get(id)?.includes(cycle[index]),
      );
      assert.ok(followsDependencies || followsDependents);
      return true;
    });
  });

  test('validates concurrency and failure mode', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(() => new DagScheduler({ concurrency }), (error: unknown) =>
        error instanceof InvalidConfigError && error.field === 'concurrency',
      );
    }
    const failureMode = 'invalid' as SchedulerOptions['failureMode'];
    assert.throws(() => new DagScheduler({ failureMode }), (error: unknown) =>
      error instanceof InvalidConfigError && error.field === 'failureMode',
    );
    new DagScheduler({ concurrency: Infinity });
  });

  test('validates retry counts and delays through both entry points', () => {
    const invalidPolicies = [
      { maxRetries: -1 },
      { maxRetries: 0.5 },
      { maxRetries: Infinity },
      { maxRetries: NaN },
      { maxRetries: 1, delayMs: -1 },
      { maxRetries: 1, delayMs: Infinity },
      { maxRetries: 1, delayMs: NaN },
    ];
    const invalidRetry = (error: unknown) =>
      error instanceof InvalidConfigError && error.field === 'retry';

    for (const retry of invalidPolicies) {
      const definition = { ...task('a'), retry };
      assert.throws(() => validateGraph([definition]), invalidRetry);
      assert.throws(() => new DagScheduler().addTask(definition), invalidRetry);
    }
    validateGraph([{ ...task('a'), retry: { maxRetries: 0, delayMs: 0.5 } }]);
  });

  test('selects the smallest available ID after each extraction', () => {
    const tasks = [task('b'), task('a', ['A', 'A']), task('ä'), task('A')];
    assert.deepEqual(topologicalSort(tasks), ['A', 'a', 'b', 'ä']);
  });
});

describe('execution and dependency results', () => {
  test('returns a successful empty summary', async () => {
    assert.deepEqual(await new DagScheduler().run(), {
      succeeded: true,
      results: new Map(),
      order: [],
    });
  });

  test('executes a linear graph and passes only direct dependency values', async () => {
    const scheduler = new DagScheduler()
      .addTask({
        id: 'end',
        deps: ['middle', 'middle'],
        run({ results }) {
          assert.deepEqual(new Map(results), new Map([['middle', undefined]]));
          return 'done';
        },
      })
      .addTask({
        id: 'middle',
        deps: ['root'],
        async run({ results }) {
          assert.deepEqual(new Map(results), new Map([['root', 7]]));
        },
      })
      .addTask({
        id: 'root',
        run({ taskId, attempt, results }) {
          assert.equal(taskId, 'root');
          assert.equal(attempt, 1);
          assert.equal(results.size, 0);
          return 7;
        },
      });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['root', 'middle', 'end']);
    assert.equal(summary.results.size, 3);
    assert.deepEqual(summary.results.get('end'), {
      id: 'end', status: 'succeeded', attempts: 1, value: 'done',
    });
  });

  test('passes both diamond branches to their join', async () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'seed', run: () => 2 })
      .addTask({
        id: 'left',
        deps: ['seed'],
        run({ results }) {
          assert.deepEqual(new Map(results), new Map([['seed', 2]]));
          return 3;
        },
      })
      .addTask({
        id: 'right',
        deps: ['seed'],
        run({ results }) {
          assert.deepEqual(new Map(results), new Map([['seed', 2]]));
          return 5;
        },
      })
      .addTask({
        id: 'join',
        deps: ['left', 'right'],
        run({ results }) {
          assert.deepEqual(new Map(results), new Map([['left', 3], ['right', 5]]));
          return 8;
        },
      });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.get('join')?.value, 8);
  });

  test('limits fan-out concurrency, dispatches ready tasks by ID, and records settlement order', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 }).addTask(task('seed'));
    const controls = Array.from({ length: 4 }, () => ({ started: gate(), finish: gate() }));
    const starts: string[] = [];
    let active = 0;
    let peak = 0;

    for (const index of [3, 1, 2, 0]) {
      const id = `branch-${index}`;
      const { started, finish } = controls[index];
      scheduler.addTask({
        id,
        deps: ['seed'],
        async run({ results }) {
          starts.push(id);
          peak = Math.max(peak, ++active);
          started.release();
          await finish.promise;
          active -= 1;
          assert.deepEqual(new Map(results), new Map([['seed', 'seed']]));
          return index;
        },
      });
    }

    scheduler.addTask({
      id: 'join',
      deps: ['branch-0', 'branch-1', 'branch-2', 'branch-3'],
      run({ results }) {
        assert.deepEqual(new Map(results), new Map([
          ['branch-0', 0], ['branch-1', 1], ['branch-2', 2], ['branch-3', 3],
        ]));
        return 'joined';
      },
    });

    const branch3Completed = gate();
    scheduler.onEvent((event) => {
      if (event.type === 'task:complete' && event.taskId === 'branch-3') {
        branch3Completed.release();
      }
    });
    const run = scheduler.run();
    try {
      await Promise.all([controls[0].started.promise, controls[1].started.promise]);
      assert.deepEqual(starts, ['branch-0', 'branch-1']);
      controls[1].finish.release();
      await controls[2].started.promise;
      assert.deepEqual(starts, ['branch-0', 'branch-1', 'branch-2']);
      controls[2].finish.release();
      await controls[3].started.promise;
      assert.equal(peak, 2);
      controls[3].finish.release();
      await branch3Completed.promise;
    } finally {
      for (const { finish } of controls) finish.release();
    }

    const summary = await run;
    assert.equal(summary.succeeded, true);
    assert.deepEqual(starts, ['branch-0', 'branch-1', 'branch-2', 'branch-3']);
    assert.deepEqual(summary.order, ['seed', 'branch-1', 'branch-2', 'branch-3', 'branch-0', 'join']);
    assert.equal(summary.results.get('join')?.value, 'joined');
  });
});

describe('retries and events', () => {
  test('retries once, waits the configured delay, holds its slot, and emits events in order', async () => {
    const failure = new Error('first attempt');
    const delayMs = 30;
    const events: RunEvent[] = [];
    const invocations: number[] = [];
    let failedAt = 0;
    let retriedAt = 0;
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask(task('b'))
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs },
        run({ attempt }) {
          assert.deepEqual(events[events.length - 1], { type: 'task:start', taskId: 'a', attempt });
          invocations.push(attempt);
          if (attempt === 1) {
            failedAt = performance.now();
            throw failure;
          }
          retriedAt = performance.now();
          return 42;
        },
      });
    scheduler.onEvent((event) => events.push(event));
    let unsubscribedCalls = 0;
    const unsubscribe = scheduler.onEvent(() => { unsubscribedCalls += 1; });
    unsubscribe();
    unsubscribe();

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(invocations, [1, 2]);
    assert.ok(retriedAt - failedAt >= delayMs - 1);
    assert.equal(unsubscribedCalls, 0);
    assert.deepEqual(summary.results.get('a'), {
      id: 'a', status: 'succeeded', attempts: 2, value: 42,
    });
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error: failure },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'task:start', taskId: 'b', attempt: 1 },
      { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
  });

  test('reports the final error after exhausting retries', async () => {
    const errors = [new Error('first'), new Error('second'), new Error('last')];
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 2 },
      async run({ attempt }) {
        throw errors[attempt - 1];
      },
    });
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a']);
    const result = summary.results.get('a');
    assert.equal(result?.status, 'failed');
    assert.equal(result?.attempts, 3);
    assert.equal(result?.error, errors[2]);
    assert.deepEqual(events.filter(({ type }) => type === 'task:retry'), [
      { type: 'task:retry', taskId: 'a', attempt: 1, error: errors[0] },
      { type: 'task:retry', taskId: 'a', attempt: 2, error: errors[1] },
    ]);
  });

  test('aborts an ongoing retry delay without another invocation', async () => {
    const controller = new AbortController();
    const retrying = gate();
    let invocations = 0;
    const scheduler = new DagScheduler({ signal: controller.signal }).addTask({
      id: 'a',
      retry: { maxRetries: 2, delayMs: 250 },
      run() {
        invocations += 1;
        throw new Error('retryable');
      },
    });
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => {
      events.push(event);
      if (event.type === 'task:retry') retrying.release();
    });

    const run = scheduler.run();
    await retrying.promise;
    const abortAt = performance.now();
    controller.abort();
    const summary = await run;

    assert.ok(performance.now() - abortAt < 250);
    assert.equal(invocations, 1);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, []);
    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 1);
    assert.deepEqual(events.map(({ type }) => type), ['task:start', 'task:retry', 'task:complete']);
  });
});

describe('failure and cancellation', () => {
  test('fail-fast aborts in-flight tasks and waits for their cleanup', async () => {
    const fail = gate();
    const cleanup = gate();
    const aborted = gate();
    const started = gate();
    const error = new Error('failure');
    let lateCalls = 0;
    let settled = false;
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a-failure',
        async run() {
          await fail.promise;
          throw error;
        },
      })
      .addTask({
        id: 'b-rejects',
        async run({ signal }) {
          signal.addEventListener('abort', aborted.release, { once: true });
          await cleanup.promise;
          assert.equal(signal.aborted, true);
          throw new Error('cleanup complete');
        },
      })
      .addTask({
        id: 'c-resolves',
        async run({ signal }) {
          started.release();
          await cleanup.promise;
          assert.equal(signal.aborted, true);
          return 'cleaned up';
        },
      })
      .addTask({ id: 'd-pending', run: () => { lateCalls += 1; } })
      .addTask({ id: 'e-dependent', deps: ['a-failure'], run: () => { lateCalls += 1; } });
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => events.push(event));
    const run = scheduler.run().then((summary) => {
      settled = true;
      return summary;
    });

    try {
      await started.promise;
      fail.release();
      await aborted.promise;
      await Promise.resolve();
      assert.equal(settled, false);
      assert.equal(lateCalls, 0);
    } finally {
      cleanup.release();
    }

    const summary = await run;
    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.size, 5);
    assert.equal(summary.results.get('a-failure')?.error, error);
    assert.equal(summary.results.get('a-failure')?.status, 'failed');
    assert.equal(summary.results.get('b-rejects')?.status, 'cancelled');
    assert.equal(summary.results.get('b-rejects')?.attempts, 1);
    assert.deepEqual(summary.results.get('c-resolves'), {
      id: 'c-resolves', status: 'succeeded', attempts: 1, value: 'cleaned up',
    });
    for (const id of ['d-pending', 'e-dependent']) {
      assert.equal(summary.results.get(id)?.status, 'cancelled');
      assert.equal(summary.results.get(id)?.attempts, 0);
    }
    assert.deepEqual(summary.order, ['a-failure', 'c-resolves']);
    const completed = events.filter((event) => event.type === 'task:complete');
    assert.deepEqual(completed.map(({ taskId }) => taskId).sort(), [
      'a-failure', 'b-rejects', 'c-resolves', 'd-pending', 'e-dependent',
    ]);
  });

  test('continue-on-error skips transitive dependents and preserves independent work', async () => {
    const invoked: string[] = [];
    const record = (id: string, deps: string[]) => ({
      id,
      deps,
      run({ signal }: { signal: AbortSignal }) {
        assert.equal(signal.aborted, false);
        invoked.push(id);
        return id;
      },
    });
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error', concurrency: 1 })
      .addTask(record('e-independent-child', ['d-independent']))
      .addTask(record('c-transitive', ['b-direct', 'd-independent']))
      .addTask(record('b-direct', ['a-failure']))
      .addTask({
        id: 'a-failure',
        run() { throw new Error('failure'); },
      })
      .addTask(record('d-independent', []));
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(invoked, ['d-independent', 'e-independent-child']);
    assert.deepEqual(summary.order, ['a-failure', 'd-independent', 'e-independent-child']);
    for (const id of ['b-direct', 'c-transitive']) {
      assert.equal(summary.results.get(id)?.status, 'skipped');
      assert.equal(summary.results.get(id)?.attempts, 0);
    }
    assert.deepEqual(events
      .filter((event) => event.type === 'task:complete' && event.status === 'skipped')
      .map(({ taskId }) => taskId).sort(), ['b-direct', 'c-transitive']);
  });

  for (const source of ['constructor', 'run'] as const) {
    test(`cancels all tasks for an already-aborted ${source} signal`, async () => {
      const aborted = AbortSignal.abort();
      const live = new AbortController().signal;
      let invoked = false;
      const scheduler = new DagScheduler({ signal: source === 'constructor' ? aborted : live })
        .addTask({ id: 'a', run: () => { invoked = true; } })
        .addTask(task('b', ['a']));
      const events: RunEvent[] = [];
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run(source === 'run' ? aborted : live);
      assert.equal(invoked, false);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assert.equal(summary.results.size, 2);
      for (const id of ['a', 'b']) {
        assert.equal(summary.results.get(id)?.status, 'cancelled');
        assert.equal(summary.results.get(id)?.attempts, 0);
      }
      assert.deepEqual(events.sort((a, b) => a.taskId < b.taskId ? -1 : a.taskId > b.taskId ? 1 : 0), [
        { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
        { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
      ]);
    });

    test(`aborts in flight on cancellation through the ${source} signal`, async () => {
      const constructorController = new AbortController();
      const runController = new AbortController();
      const started = gate();
      const finish = gate();
      const scheduler = new DagScheduler({
        signal: constructorController.signal,
        concurrency: 1,
        failureMode: 'continue-on-error',
      })
        .addTask({
          id: 'a',
          async run({ signal }) {
            started.release();
            await finish.promise;
            assert.equal(signal.aborted, true);
            return 10;
          },
        })
        .addTask(task('b', ['a']));
      const run = scheduler.run(runController.signal);

      await started.promise;
      const controller = source === 'constructor' ? constructorController : runController;
      controller.abort();
      finish.release();

      const summary = await run;
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, ['a']);
      assert.deepEqual(summary.results.get('a'), {
        id: 'a', status: 'succeeded', attempts: 1, value: 10,
      });
      assert.equal(summary.results.get('b')?.status, 'cancelled');
      assert.equal(summary.results.get('b')?.attempts, 0);
    });
  }
});

describe('scheduler reuse', () => {
  test('keeps overlapping and subsequent runs independent', async () => {
    const finish = gate();
    const firstTwoStarted = gate();
    let invocations = 0;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        async run({ attempt }) {
          assert.equal(attempt, 1);
          const value = ++invocations;
          if (value === 2) firstTwoStarted.release();
          await finish.promise;
          return value;
        },
      })
      .addTask({
        id: 'b',
        deps: ['a'],
        run: ({ results }) => results.get('a'),
      });

    const controller = new AbortController();
    const firstRun = scheduler.run(controller.signal);
    const secondRun = scheduler.run();
    await firstTwoStarted.promise;
    controller.abort();
    finish.release();
    const [first, second] = await Promise.all([firstRun, secondRun]);
    const third = await scheduler.run();

    assert.equal(first.succeeded, false);
    assert.equal(first.results.get('a')?.value, 1);
    assert.equal(first.results.get('b')?.status, 'cancelled');
    assert.equal(second.succeeded, true);
    assert.equal(second.results.get('b')?.value, 2);
    assert.equal(third.succeeded, true);
    assert.equal(third.results.get('b')?.value, 3);
  });
});
