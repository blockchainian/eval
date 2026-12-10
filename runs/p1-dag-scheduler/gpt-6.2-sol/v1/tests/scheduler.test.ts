import assert from 'node:assert/strict';
import test from 'node:test';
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
import type { RetryPolicy, RunEvent, SchedulerOptions, TaskContext, TaskDefinition } from '../src/index.ts';

function task(id: string, ...deps: string[]): TaskDefinition<string> {
  return { id, deps, run: () => id };
}

function invalidField(field: string) {
  return (error: unknown) =>
    error instanceof InvalidConfigError && error.name === 'InvalidConfigError' && error.field === field;
}

test('validates task IDs and rejects duplicate registrations', () => {
  for (const id of ['', ' \t\n', 7 as unknown as string]) {
    assert.throws(() => validateGraph([task(id)]), invalidField('id'));
    assert.throws(() => new DagScheduler().addTask(task(id)), invalidField('id'));
  }

  const duplicate = (error: unknown) =>
    error instanceof DuplicateTaskError &&
    error instanceof SchedulerError &&
    error.name === 'DuplicateTaskError' &&
    error.taskId === 'a';
  assert.throws(() => validateGraph([task('a'), task('a')]), duplicate);
  assert.throws(() => new DagScheduler().addTask(task('a')).addTask(task('a')), duplicate);
  validateGraph([task(' a '), task('a')]);
});

test('rejects unknown dependencies before invoking any tasks, even when pre-aborted', async () => {
  let calls = 0;
  const scheduler = new DagScheduler()
    .addTask({ id: 'root', run: () => ++calls })
    .addTask(task('child', 'missing'));
  const unknownDependency = (error: unknown) =>
    error instanceof UnknownDependencyError &&
    error.name === 'UnknownDependencyError' &&
    error.taskId === 'child' &&
    error.dependencyId === 'missing';

  assert.throws(() => scheduler.validate(), unknownDependency);
  await assert.rejects(scheduler.run(AbortSignal.abort()), unknownDependency);
  assert.equal(calls, 0);
});

test('reports an ordered, closed cycle without its leading path', () => {
  function isCycle(expected: string[]) {
    return (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      assert.equal(error.name, 'CycleDetectedError');
      assert.deepEqual(error.cycle, expected);
      return true;
    };
  }

  assert.throws(() => validateGraph([task('a', 'a')]), isCycle(['a', 'a']));
  assert.throws(
    () => topologicalSort([task('lead', 'a'), task('a', 'b'), task('b', 'c'), task('c', 'a')]),
    isCycle(['a', 'b', 'c', 'a']),
  );
});

test('validates scheduler options and retry policy values', () => {
  for (const concurrency of [0, -1, -Infinity, 1.5, NaN, '2' as unknown as number]) {
    assert.throws(() => new DagScheduler({ concurrency }), invalidField('concurrency'));
  }
  const failureMode = 'other' as SchedulerOptions['failureMode'];
  assert.throws(() => new DagScheduler({ failureMode }), invalidField('failureMode'));

  const invalidPolicies: RetryPolicy[] = [
    ...[-1, 0.5, NaN, Infinity].map((maxRetries) => ({ maxRetries })),
    ...[-1, NaN, Infinity].map((delayMs) => ({ maxRetries: 1, delayMs })),
  ];
  for (const retry of invalidPolicies) {
    const definition = { ...task('a'), retry };
    assert.throws(() => validateGraph([definition]), invalidField('retry'));
    assert.throws(() => new DagScheduler().addTask(definition), invalidField('retry'));
  }
  validateGraph([{ ...task('a'), retry: { maxRetries: 0, delayMs: 0.5 } }]);
});

test('topological sort picks the smallest currently ready ID using string comparison', () => {
  const graph = [task('z'), task('a', 'B', 'B'), task('B'), task('A', 'a'), task('b')];

  assert.deepEqual(topologicalSort(graph), ['B', 'a', 'A', 'b', 'z']);
  assert.deepEqual(topologicalSort([...graph].reverse()), ['B', 'a', 'A', 'b', 'z']);
});

test('an empty scheduler succeeds even with an aborted signal', async () => {
  const scheduler = new DagScheduler();
  const expected = { succeeded: true, results: new Map(), order: [] };
  assert.deepEqual(await scheduler.run(), expected);
  assert.deepEqual(await scheduler.run(AbortSignal.abort()), expected);
});

test('a linear DAG passes only direct dependency values, including undefined', async () => {
  const scheduler = new DagScheduler()
    .addTask({
      id: 'last',
      deps: ['middle'],
      run: ({ results }) => {
        assert.deepEqual(results, new Map([['middle', undefined]]));
        return 3;
      },
    })
    .addTask({
      id: 'middle',
      deps: ['first', 'first'],
      run: async ({ results }) => {
        assert.deepEqual(results, new Map([['first', 1]]));
      },
    })
    .addTask({
      id: 'first',
      run: ({ results }) => {
        assert.deepEqual(results, new Map());
        return 1;
      },
    });

  const summary = await scheduler.run();
  assert.equal(summary.succeeded, true);
  assert.deepEqual(summary.order, ['first', 'middle', 'last']);
  assert.deepEqual(summary.results.get('last'), { id: 'last', status: 'succeeded', attempts: 1, value: 3 });
});

test('a diamond joins both branches without exposing the root to the join', async () => {
  const scheduler = new DagScheduler().addTask(task('root'));
  for (const id of ['right', 'left']) {
    scheduler.addTask({
      id,
      deps: ['root'],
      run: ({ taskId, results }) => {
        assert.deepEqual(results, new Map([['root', 'root']]));
        return taskId;
      },
    });
  }
  scheduler.addTask({
    id: 'join',
    deps: ['right', 'left'],
    run: ({ results }) => {
      assert.deepEqual(results, new Map([['right', 'right'], ['left', 'left']]));
      return [...results.values()].join('+');
    },
  });

  const summary = await scheduler.run();
  assert.equal(summary.succeeded, true);
  assert.deepEqual(summary.order, ['root', 'left', 'right', 'join']);
  assert.equal(summary.results.get('join')?.value, 'right+left');
});

test('fan-out and fan-in work with the concurrency limit and newly ready IDs', async () => {
  const scheduler = new DagScheduler({ concurrency: 2 });
  const startOrder: string[] = [];
  let active = 0;
  let peak = 0;
  const gates = new Map(['a', 'b', 'm', 'z'].map((id) => [id, {
    started: Promise.withResolvers<void>(),
    finish: Promise.withResolvers<void>(),
  }]));

  for (const [id, gate] of [...gates].reverse()) {
    const dependency = id === 'm' ? 'b' : 'root';
    scheduler.addTask({
      id,
      deps: [dependency],
      run: async ({ results }) => {
        assert.deepEqual(results, new Map([[dependency, dependency]]));
        startOrder.push(id);
        peak = Math.max(peak, ++active);
        gate.started.resolve();
        await gate.finish.promise;
        active--;
        return id;
      },
    });
  }
  scheduler.addTask(task('root')).addTask({
    id: 'join',
    deps: ['a', 'm', 'z'],
    run: ({ results }) => {
      assert.deepEqual(results, new Map([['a', 'a'], ['m', 'm'], ['z', 'z']]));
    },
  });

  const summaryPromise = scheduler.run();
  await Promise.all([gates.get('a')!.started.promise, gates.get('b')!.started.promise]);
  assert.deepEqual(startOrder, ['a', 'b']);
  gates.get('b')!.finish.resolve();
  await gates.get('m')!.started.promise;
  assert.deepEqual(startOrder, ['a', 'b', 'm']);
  gates.get('m')!.finish.resolve();
  await gates.get('z')!.started.promise;
  assert.deepEqual(startOrder, ['a', 'b', 'm', 'z']);
  gates.get('z')!.finish.resolve();
  gates.get('a')!.finish.resolve();

  const summary = await summaryPromise;
  assert.equal(peak, 2);
  assert.equal(summary.succeeded, true);
  assert.deepEqual(summary.order, ['root', 'b', 'm', 'z', 'a', 'join']);
});

test('retries after the configured delay and keeps its slot while waiting', async () => {
  const scheduler = new DagScheduler({ concurrency: 1 }).addTask(task('z'));
  const events: RunEvent[] = [];
  const firstError = new Error('first attempt');
  let retryAt = 0;
  let secondAttemptAt = 0;
  const delayMs = 15;
  scheduler.onEvent((event) => {
    if (event.type === 'task:retry') retryAt = performance.now();
    events.push(event);
  });
  scheduler.addTask({
    id: 'a',
    retry: { maxRetries: 1, delayMs },
    run: ({ attempt }) => {
      if (attempt === 1) throw firstError;
      secondAttemptAt = performance.now();
      return 'done';
    },
  });

  const summary = await scheduler.run();
  assert.ok(secondAttemptAt - retryAt >= delayMs);
  assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, value: 'done' });
  assert.deepEqual(events, [
    { type: 'task:start', taskId: 'a', attempt: 1 },
    { type: 'task:retry', taskId: 'a', attempt: 1, error: firstError },
    { type: 'task:start', taskId: 'a', attempt: 2 },
    { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    { type: 'task:start', taskId: 'z', attempt: 1 },
    { type: 'task:complete', taskId: 'z', status: 'succeeded', attempts: 1 },
  ]);
});

test('supports task methods and retry policies implemented with getters', async () => {
  class RetriedTask implements TaskDefinition<number> {
    readonly id = 'a';
    #value = 42;
    get retry(): RetryPolicy {
      return {
        get maxRetries() { return 1; },
      };
    }

    run({ attempt }: TaskContext): number {
      if (attempt === 1) throw new Error('retry');
      return this.#value;
    }
  }

  const summary = await new DagScheduler().addTask(new RetriedTask()).run();
  assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, value: 42 });
});

test('exhausted retries preserve the final rejection and attempt count', async () => {
  const errors = [new Error('one'), new Error('two'), new Error('three')];
  const attempted: number[] = [];
  const scheduler = new DagScheduler().addTask({
    id: 'a',
    retry: { maxRetries: 2 },
    run: async ({ attempt }) => {
      attempted.push(attempt);
      throw errors[attempt - 1];
    },
  });

  const summary = await scheduler.run();
  assert.deepEqual(attempted, [1, 2, 3]);
  assert.equal(summary.succeeded, false);
  assert.deepEqual(summary.order, ['a']);
  assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'failed', attempts: 3, error: errors[2] });
});

test('aborting during a retry delay cancels the wait and leaves its next attempt unstarted', async () => {
  const controller = new AbortController();
  const waiting = Promise.withResolvers<void>();
  const calls: number[] = [];
  const failure = new Error('retryable');
  const events: RunEvent[] = [];
  const scheduler = new DagScheduler().addTask({
    id: 'a',
    retry: { maxRetries: 1, delayMs: 60_000 },
    run: ({ attempt }) => {
      calls.push(attempt);
      throw failure;
    },
  });
  scheduler.onEvent((event) => {
    events.push(event);
    if (event.type === 'task:retry') waiting.resolve();
  });

  const run = scheduler.run(controller.signal);
  await waiting.promise;
  controller.abort();
  const summary = await run;

  assert.deepEqual(calls, [1]);
  assert.deepEqual(summary.order, []);
  assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
  assert.deepEqual(events, [
    { type: 'task:start', taskId: 'a', attempt: 1 },
    { type: 'task:retry', taskId: 'a', attempt: 1, error: failure },
    { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 1 },
  ]);
});

test('fail-fast aborts in-flight tasks, cancels pending tasks, and waits for cleanup', async () => {
  const releaseFailure = Promise.withResolvers<void>();
  const sawAbort = Promise.withResolvers<void>();
  const pendingCancelled = Promise.withResolvers<void>();
  const cleanup = Promise.withResolvers<void>();
  const resolveNormally = Promise.withResolvers<string>();
  const failure = new Error('fatal');
  let inFlightSignal: AbortSignal | undefined;
  let pendingCalls = 0;
  let resolved = false;

  const scheduler = new DagScheduler({ concurrency: 3 })
    .addTask({ id: 'z', run: () => ++pendingCalls })
    .addTask({
      id: 'a',
      run: async () => {
        await releaseFailure.promise;
        throw failure;
      },
    })
    .addTask({
      id: 'b',
      run: async ({ signal }) => {
        signal.addEventListener('abort', () => sawAbort.resolve(), { once: true });
        await cleanup.promise;
        throw new Error('cleanup finished');
      },
    })
    .addTask({
      id: 'c',
      run: ({ signal }) => {
        inFlightSignal = signal;
        return resolveNormally.promise;
      },
    });
  scheduler.onEvent((event) => {
    if (event.type === 'task:complete' && event.taskId === 'z' && event.status === 'cancelled') {
      pendingCancelled.resolve();
    }
  });

  const run = scheduler.run().then((summary) => {
    resolved = true;
    return summary;
  });
  releaseFailure.resolve();
  await Promise.all([sawAbort.promise, pendingCancelled.promise]);
  assert.equal(inFlightSignal?.aborted, true);
  assert.equal(resolved, false);
  assert.equal(pendingCalls, 0);

  cleanup.resolve();
  resolveNormally.resolve('kept');
  const summary = await run;
  assert.equal(summary.succeeded, false);
  assert.deepEqual(summary.order, ['a', 'c']);
  assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'failed', attempts: 1, error: failure });
  assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 1 });
  assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'succeeded', attempts: 1, value: 'kept' });
  assert.deepEqual(summary.results.get('z'), { id: 'z', status: 'cancelled', attempts: 0 });
});

test('continue-on-error skips all descendants while independent work succeeds', async () => {
  const scheduler = new DagScheduler({ failureMode: 'continue-on-error', concurrency: 1 });
  const failure = new Error('branch failed');
  const called: string[] = [];
  const completed: RunEvent[] = [];
  scheduler.onEvent((event) => {
    if (event.type === 'task:complete') completed.push(event);
  });
  for (const [id, ...deps] of [['grandchild', 'child', 'sibling'], ['child', 'bad'], ['sibling', 'bad'], ['good', 'root'], ['root']]) {
    scheduler.addTask({
      id,
      deps,
      run: ({ signal }) => {
        assert.equal(signal.aborted, false);
        called.push(id);
        return id;
      },
    });
  }
  scheduler.addTask({ id: 'bad', run: () => { throw failure; } });

  const summary = await scheduler.run();
  assert.equal(summary.succeeded, false);
  assert.deepEqual(summary.order, ['bad', 'root', 'good']);
  assert.deepEqual(called, ['root', 'good']);
  for (const id of ['child', 'sibling', 'grandchild']) {
    assert.deepEqual(summary.results.get(id), { id, status: 'skipped', attempts: 0 });
    assert.deepEqual(completed.filter((event) => event.taskId === id), [
      { type: 'task:complete', taskId: id, status: 'skipped', attempts: 0 },
    ]);
  }
});

for (const source of ['constructor', 'run'] as const) {
  test(`a pre-aborted ${source} signal cancels all tasks without invoking them`, async () => {
    const aborted = AbortSignal.abort();
    const other = new AbortController();
    const scheduler = new DagScheduler({ signal: source === 'constructor' ? aborted : other.signal });
    const events: RunEvent[] = [];
    let calls = 0;
    scheduler.addTask({ id: 'a', run: () => ++calls }).addTask({ id: 'b', deps: ['a'], run: () => ++calls });
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run(source === 'run' ? aborted : other.signal);
    assert.equal(summary.succeeded, false);
    assert.equal(calls, 0);
    assert.deepEqual(summary.order, []);
    assert.equal(summary.results.size, 2);
    for (const id of ['a', 'b']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
    }
    assert.deepEqual(events, [
      { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
      { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
    ]);
  });

  test(`mid-run cancellation propagates from the ${source} signal`, async () => {
    const controller = new AbortController();
    const other = new AbortController();
    const scheduler = new DagScheduler({
      concurrency: 2,
      signal: source === 'constructor' ? controller.signal : other.signal,
    });
    const normally = Promise.withResolvers<string>();
    let observedReason: unknown;
    let remainingCalls = 0;
    scheduler
      .addTask({
        id: 'a',
        run: ({ signal }) => new Promise((_, reject) => {
          signal.addEventListener('abort', () => {
            observedReason = signal.reason;
            reject(signal.reason);
          }, { once: true });
        }),
      })
      .addTask({ id: 'b', run: () => normally.promise })
      .addTask({ id: 'c', run: () => ++remainingCalls });

    const run = scheduler.run(source === 'run' ? controller.signal : other.signal);
    const reason = new Error('cancel run');
    controller.abort(reason);
    normally.resolve('finished');
    const summary = await run;

    assert.equal(observedReason, reason);
    assert.equal(other.signal.aborted, false);
    assert.equal(remainingCalls, 0);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['b']);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'succeeded', attempts: 1, value: 'finished' });
    assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'cancelled', attempts: 0 });
  });
}

test('start events are synchronous and unsubscribe is idempotent', async () => {
  const observed: RunEvent[] = [];
  const scheduler = new DagScheduler();
  const unsubscribe = scheduler.onEvent((event) => observed.push(event));
  scheduler.addTask({
    id: 'a',
    run: () => {
      assert.deepEqual(observed, [{ type: 'task:start', taskId: 'a', attempt: 1 }]);
      unsubscribe();
      unsubscribe();
    },
  });

  assert.equal((await scheduler.run()).succeeded, true);
  assert.deepEqual(observed, [{ type: 'task:start', taskId: 'a', attempt: 1 }]);
});

test('overlapping and later runs have independent state and cancellation', async () => {
  const firstGate = Promise.withResolvers<number>();
  const secondGate = Promise.withResolvers<number>();
  const controller = new AbortController();
  let calls = 0;
  const scheduler = new DagScheduler()
    .addTask({ id: 'a', run: () => [firstGate.promise, secondGate.promise, 3][calls++] })
    .addTask({ id: 'b', deps: ['a'], run: ({ results }) => results.get('a') });

  const first = scheduler.run(controller.signal);
  const second = scheduler.run();
  controller.abort();
  secondGate.resolve(2);
  const secondSummary = await second;

  firstGate.resolve(1);
  const firstSummary = await first;
  const thirdSummary = await scheduler.run();

  assert.equal(calls, 3);
  assert.deepEqual(firstSummary.order, ['a']);
  assert.equal(firstSummary.results.get('a')?.value, 1);
  assert.equal(firstSummary.results.get('b')?.status, 'cancelled');
  assert.equal(secondSummary.succeeded, true);
  assert.deepEqual(secondSummary.order, ['a', 'b']);
  assert.equal(secondSummary.results.get('b')?.value, 2);
  assert.equal(thirdSummary.succeeded, true);
  assert.equal(thirdSummary.results.get('b')?.value, 3);
});
