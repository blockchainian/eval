import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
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
import type { RunEvent, RunSummary, SchedulerOptions, TaskContext, TaskDefinition } from '../src/index.ts';

describe('graph validation', () => {
  const invalidTaskCases = [
    { name: 'a blank id', field: 'id', task: { id: '   ', run: () => 1 } },
    { name: 'a negative maxRetries', field: 'retry', task: { id: 'a', retry: { maxRetries: -1 }, run: () => 1 } },
    { name: 'a fractional maxRetries', field: 'retry', task: { id: 'a', retry: { maxRetries: 1.5 }, run: () => 1 } },
    {
      name: 'a non-finite delayMs',
      field: 'retry',
      task: { id: 'a', retry: { maxRetries: 1, delayMs: Infinity }, run: () => 1 },
    },
  ];
  for (const { name, field, task } of invalidTaskCases) {
    it(`rejects a task with ${name}`, () => {
      const scheduler = new DagScheduler();

      assert.throws(
        () => scheduler.addTask(task),
        (error: unknown) => error instanceof InvalidConfigError && error.field === field,
      );
    });
  }

  const invalidOptionCases: { name: string; field: string; options: SchedulerOptions }[] = [
    { name: 'zero concurrency', field: 'concurrency', options: { concurrency: 0 } },
    { name: 'fractional concurrency', field: 'concurrency', options: { concurrency: 1.5 } },
    { name: 'an unknown failureMode', field: 'failureMode', options: { failureMode: 'ignore' as 'fail-fast' } },
  ];
  for (const { name, field, options } of invalidOptionCases) {
    it(`rejects ${name}`, () => {
      assert.throws(
        () => new DagScheduler(options),
        (error: unknown) => error instanceof InvalidConfigError && error.field === field,
      );
    });
  }

  it('rejects a duplicate id on addTask', () => {
    const scheduler = new DagScheduler().addTask({ id: 'a', run: () => 1 });

    assert.throws(
      () => scheduler.addTask({ id: 'a', run: () => 2 }),
      (error: unknown) => error instanceof DuplicateTaskError && error.taskId === 'a',
    );
  });

  it('rejects a duplicate id in validateGraph', () => {
    const tasks = [
      { id: 'a', run: () => 1 },
      { id: 'a', run: () => 2 },
    ];

    assert.throws(() => validateGraph(tasks), DuplicateTaskError);
  });

  it('reports an unknown dependency', () => {
    const scheduler = new DagScheduler().addTask({ id: 'a', deps: ['ghost'], run: () => 1 });

    assert.throws(
      () => scheduler.validate(),
      (error: unknown) =>
        error instanceof UnknownDependencyError && error.taskId === 'a' && error.dependencyId === 'ghost',
    );
  });

  it('reports a self-loop as a two-entry cycle', () => {
    const scheduler = new DagScheduler().addTask({ id: 'a', deps: ['a'], run: () => 1 });

    assert.throws(
      () => scheduler.validate(),
      (error: unknown) => error instanceof CycleDetectedError && error.cycle.join() === 'a,a',
    );
  });

  it('reports only the members of a multi-node cycle, in edge order', () => {
    const tasks = [
      { id: 'a', deps: ['c'], run: () => 1 },
      { id: 'b', deps: ['a'], run: () => 1 },
      { id: 'c', deps: ['b'], run: () => 1 },
      { id: 'd', deps: ['c'], run: () => 1 },
    ];

    let cycle: readonly string[] = [];
    assert.throws(
      () => validateGraph(tasks),
      (error: unknown) => {
        if (!(error instanceof CycleDetectedError)) {
          return false;
        }
        cycle = error.cycle;
        return true;
      },
    );

    // Either edge direction is accepted, as long as the whole path follows it.
    const rotations = ['a,b,c,a', 'b,c,a,b', 'c,a,b,c', 'a,c,b,a', 'c,b,a,c', 'b,a,c,b'];
    assert.ok(rotations.includes(cycle.join()), `unexpected cycle: ${cycle.join()}`);
  });

  it('rejects run() without executing any task when the graph is invalid', async () => {
    let runCount = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => ++runCount })
      .addTask({ id: 'b', deps: ['ghost'], run: () => ++runCount });

    await assert.rejects(scheduler.run(), SchedulerError);

    assert.equal(runCount, 0);
  });
});

describe('topologicalSort', () => {
  it('breaks ties by plain string comparison and respects dependencies', () => {
    const tasks = [
      { id: 'c', run: () => 1 },
      { id: 'b', run: () => 1 },
      { id: 'a', deps: ['b'], run: () => 1 },
      { id: 'B', run: () => 1 },
    ];

    const sortedIds = topologicalSort(tasks);

    assert.deepEqual(sortedIds, ['B', 'b', 'a', 'c']);
  });
});

describe('execution', () => {
  it('resolves an empty scheduler as succeeded', async () => {
    const summary = await new DagScheduler().run();

    assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
  });

  const dagCases: { name: string; depsById: Record<string, string[]> }[] = [
    { name: 'linear', depsById: { a: [], b: ['a'], c: ['b'] } },
    { name: 'diamond', depsById: { a: [], b: ['a'], c: ['a'], d: ['b', 'c'] } },
    { name: 'fan-out/fan-in', depsById: { a: [], b: ['a'], c: ['a'], d: ['a'], e: ['b', 'c', 'd'] } },
  ];
  for (const { name, depsById } of dagCases) {
    it(`passes only direct dependency results through a ${name} DAG`, async () => {
      const seenResultsById = new Map<string, [string, unknown][]>();
      const scheduler = new DagScheduler();
      for (const [id, deps] of Object.entries(depsById)) {
        scheduler.addTask({
          id,
          deps,
          run: (ctx) => {
            seenResultsById.set(id, [...ctx.results].sort());
            return `${id}-value`;
          },
        });
      }

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      for (const [id, deps] of Object.entries(depsById)) {
        const expectedResults = deps.map((depId) => [depId, `${depId}-value`]);
        assert.deepEqual(seenResultsById.get(id), expectedResults);
        assert.deepEqual(summary.results.get(id), readSuccess(id, `${id}-value`));
      }
    });
  }

  it('treats repeated dependency ids as one dependency', async () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => 1 })
      .addTask({ id: 'b', deps: ['a', 'a'], run: (ctx) => ctx.results.size });

    const summary = await scheduler.run();

    assert.equal(summary.results.get('b')?.value, 1);
  });

  it('records order by settle time rather than by id', async () => {
    const gate = createDeferred();
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => gate.promise })
      .addTask({ id: 'b', run: () => 1 })
      .addTask({ id: 'c', deps: ['b'], run: () => gate.resolve() });

    const summary = await scheduler.run();

    assert.equal(summary.order[0], 'b');
    assert.deepEqual([...summary.order].sort(), ['a', 'b', 'c']);
    assert.ok(summary.order.indexOf('c') > summary.order.indexOf('b'));
  });

  it('produces independent results on each run of the same scheduler', async () => {
    let runCount = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => ++runCount })
      .addTask({ id: 'b', deps: ['a'], run: (ctx) => ctx.results.get('a') });

    const firstSummary = await scheduler.run();
    const secondSummary = await scheduler.run();

    assert.equal(firstSummary.results.get('b')?.value, 1);
    assert.equal(secondSummary.results.get('b')?.value, 2);
    assert.deepEqual(secondSummary.order, ['a', 'b']);
  });
});

describe('concurrency and dispatch', () => {
  it('never exceeds the concurrency limit', async () => {
    let activeCount = 0;
    let peakActiveCount = 0;
    const scheduler = new DagScheduler({ concurrency: 2 });
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      scheduler.addTask({
        id,
        run: async () => {
          activeCount++;
          peakActiveCount = Math.max(peakActiveCount, activeCount);
          await flushTimers();
          activeCount--;
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(peakActiveCount, 2);
  });

  it('starts ready tasks in id order, including newly unblocked ones', async () => {
    const startedIds: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 });
    const record = (ctx: TaskContext) => {
      startedIds.push(ctx.taskId);
    };
    scheduler
      .addTask({ id: 'c', run: record })
      .addTask({ id: 'a', deps: ['b'], run: record })
      .addTask({ id: 'b', run: record });

    await scheduler.run();

    assert.deepEqual(startedIds, ['b', 'a', 'c']);
  });

  it('keeps the slot occupied during a retry delay', async () => {
    const startedAttempts: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs: 5 },
        run: (ctx) => {
          startedAttempts.push(`a${ctx.attempt}`);
          if (ctx.attempt === 1) {
            throw new Error('flaky');
          }
        },
      })
      .addTask({
        id: 'b',
        run: () => {
          startedAttempts.push('b');
        },
      });

    await scheduler.run();

    assert.deepEqual(startedAttempts, ['a1', 'a2', 'b']);
  });
});

describe('retries', () => {
  it('succeeds when a later attempt succeeds', async () => {
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 3 },
      run: (ctx) => {
        if (ctx.attempt < 3) {
          throw new Error('flaky');
        }
        return ctx.attempt;
      },
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.results.get('a'), { ...readSuccess('a', 3), attempts: 3 });
  });

  it('fails with the last error once retries are exhausted', async () => {
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 2 },
      run: async (ctx) => {
        throw new Error(`attempt ${ctx.attempt}`);
      },
    });

    const summary = await scheduler.run();

    const taskResult = summary.results.get('a');
    assert.equal(summary.succeeded, false);
    assert.equal(taskResult?.status, 'failed');
    assert.equal(taskResult?.attempts, 3);
    assert.deepEqual(taskResult?.error, new Error('attempt 3'));
    assert.deepEqual(summary.order, ['a']);
  });

  it('waits delayMs before the next attempt', async () => {
    const attemptTimes: number[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 1, delayMs: 30 },
      run: () => {
        attemptTimes.push(performance.now());
        if (attemptTimes.length === 1) {
          throw new Error('flaky');
        }
      },
    });

    await scheduler.run();

    const [firstTime = 0, secondTime = 0] = attemptTimes;
    // Timers may fire slightly early relative to performance.now().
    assert.ok(secondTime - firstTime >= 25);
  });

  it('cancels promptly when aborted during a retry delay', async () => {
    const controller = new AbortController();
    const retryScheduled = createDeferred();
    let runCount = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 1, delayMs: 1000 },
      run: () => {
        runCount++;
        throw new Error('flaky');
      },
    });
    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        retryScheduled.resolve();
      }
    });

    const runPromise = scheduler.run(controller.signal);
    await retryScheduled.promise;
    await flushTimers();
    const abortTime = performance.now();
    controller.abort();
    const summary = await runPromise;

    assert.ok(performance.now() - abortTime < 500);
    assert.equal(runCount, 1);
    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 1);
  });
});

describe('fail-fast mode', () => {
  it('aborts in-flight tasks, cancels pending ones and waits for cleanup', async () => {
    const abortSeen = createDeferred();
    const cleanupGate = createDeferred();
    let isResolved = false;
    let pendingRunCount = 0;
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a',
        run: () => {
          throw new Error('boom');
        },
      })
      .addTask({
        id: 'b',
        retry: { maxRetries: 2 },
        run: async (ctx) => {
          await waitForAbort(ctx.signal);
          abortSeen.resolve();
          await cleanupGate.promise;
          throw new Error('aborted');
        },
      })
      .addTask({
        id: 'c',
        run: async (ctx) => {
          await waitForAbort(ctx.signal);
          return 'finished anyway';
        },
      })
      .addTask({ id: 'd', run: () => ++pendingRunCount })
      .addTask({ id: 'e', deps: ['a'], run: () => ++pendingRunCount });

    const runPromise = scheduler.run().then((summary) => {
      isResolved = true;
      return summary;
    });
    await abortSeen.promise;
    await flushTimers();
    const wasResolvedBeforeCleanup = isResolved;
    cleanupGate.resolve();
    const summary = await runPromise;

    assert.equal(wasResolvedBeforeCleanup, false);
    assert.equal(pendingRunCount, 0);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(readOutcomes(summary), {
      a: ['failed', 1],
      b: ['cancelled', 1],
      c: ['succeeded', 1],
      d: ['cancelled', 0],
      e: ['cancelled', 0],
    });
    assert.equal(summary.results.get('c')?.value, 'finished anyway');
    assert.deepEqual([...summary.order].sort(), ['a', 'c']);
  });
});

describe('continue-on-error mode', () => {
  it('skips direct and transitive dependents while other branches succeed', async () => {
    const completedStatusById = new Map<string, string>();
    let skippedRunCount = 0;
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({
        id: 'a',
        run: () => {
          throw new Error('boom');
        },
      })
      .addTask({ id: 'b', deps: ['a'], run: () => ++skippedRunCount })
      .addTask({ id: 'c', deps: ['b', 'd'], run: () => ++skippedRunCount })
      .addTask({
        id: 'd',
        run: async (ctx) => {
          await flushTimers();
          return ctx.signal.aborted;
        },
      })
      .addTask({ id: 'e', deps: ['d'], run: () => 'done' });
    scheduler.onEvent((event) => {
      if (event.type === 'task:complete') {
        completedStatusById.set(event.taskId, event.status);
      }
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(skippedRunCount, 0);
    assert.deepEqual(readOutcomes(summary), {
      a: ['failed', 1],
      b: ['skipped', 0],
      c: ['skipped', 0],
      d: ['succeeded', 1],
      e: ['succeeded', 1],
    });
    assert.equal(summary.results.get('d')?.value, false);
    assert.equal(completedStatusById.get('b'), 'skipped');
    assert.equal(completedStatusById.get('c'), 'skipped');
    assert.deepEqual(summary.order, ['a', 'd', 'e']);
  });
});

describe('external cancellation', () => {
  const signalSources = [
    {
      name: 'the constructor signal',
      startRun: (signal: AbortSignal, tasks: TaskDefinition[]) => addAll(new DagScheduler({ signal }), tasks).run(),
    },
    {
      name: 'the run() signal',
      startRun: (signal: AbortSignal, tasks: TaskDefinition[]) => addAll(new DagScheduler(), tasks).run(signal),
    },
  ];

  for (const { name, startRun } of signalSources) {
    it(`invokes nothing when ${name} is already aborted`, async () => {
      let runCount = 0;
      const tasks = [
        { id: 'a', run: () => ++runCount },
        { id: 'b', deps: ['a'], run: () => ++runCount },
      ];

      const summary = await startRun(AbortSignal.abort(), tasks);

      assert.equal(runCount, 0);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(readOutcomes(summary), { a: ['cancelled', 0], b: ['cancelled', 0] });
      assert.deepEqual(summary.order, []);
    });

    it(`cancels the run when ${name} aborts mid-run`, async () => {
      const controller = new AbortController();
      const bothStarted = createDeferred();
      const tasks: TaskDefinition[] = [
        { id: 'a', run: (ctx) => waitForAbort(ctx.signal).then(() => 'kept') },
        {
          id: 'b',
          run: async (ctx) => {
            bothStarted.resolve();
            await waitForAbort(ctx.signal);
            throw new Error('aborted');
          },
        },
        { id: 'c', deps: ['a'], run: () => 'never' },
      ];

      const runPromise = startRun(controller.signal, tasks);
      await bothStarted.promise;
      controller.abort();
      const summary = await runPromise;

      assert.deepEqual(readOutcomes(summary), { a: ['succeeded', 1], b: ['cancelled', 1], c: ['cancelled', 0] });
    });
  }
});

describe('events', () => {
  it('emits start, retry and complete events in sequence', async () => {
    const retryError = new Error('flaky');
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 1 },
      run: (ctx) => {
        if (ctx.attempt === 1) {
          throw retryError;
        }
      },
    });
    scheduler.onEvent((event) => {
      events.push(event);
    });

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error: retryError },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);
  });

  it('stops notifying only the unsubscribed listener', async () => {
    let removedCount = 0;
    let keptCount = 0;
    const scheduler = new DagScheduler().addTask({ id: 'a', run: () => 1 });
    const unsubscribe = scheduler.onEvent(() => {
      removedCount++;
    });
    scheduler.onEvent(() => {
      keptCount++;
    });

    unsubscribe();
    unsubscribe();
    await scheduler.run();

    assert.equal(removedCount, 0);
    assert.equal(keptCount, 2);
  });
});

function addAll(scheduler: DagScheduler, tasks: readonly TaskDefinition[]): DagScheduler {
  for (const task of tasks) {
    scheduler.addTask(task);
  }
  return scheduler;
}

function readSuccess(id: string, value: unknown) {
  return { id, status: 'succeeded', attempts: 1, value };
}

function readOutcomes(summary: RunSummary): Record<string, [string, number]> {
  return Object.fromEntries(
    [...summary.results].map(([id, result]): [string, [string, number]] => [id, [result.status, result.attempts]]),
  );
}

function createDeferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

function flushTimers(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function waitForAbort(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    signal.addEventListener('abort', () => resolve(), { once: true });
  });
}
