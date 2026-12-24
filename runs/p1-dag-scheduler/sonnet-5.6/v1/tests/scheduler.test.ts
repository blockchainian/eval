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

// Helpers

function defineTask(
  id: string,
  deps: readonly string[] = [],
  run: TaskDefinition['run'] = () => id,
): TaskDefinition {
  return { id, deps, run };
}

function createDeferred() {
  let resolve!: (value?: unknown) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<unknown>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

/** Lets every pending microtask and zero-delay timer run. */
function flushTasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function failTask(): never {
  throw new Error('boom');
}

function rejectOnAbort({ signal }: TaskContext): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  });
}

function collectStatuses(summary: RunSummary): Record<string, string> {
  return Object.fromEntries([...summary.results].map(([id, result]) => [id, result.status]));
}

function recordEvents(scheduler: DagScheduler): RunEvent[] {
  const events: RunEvent[] = [];
  scheduler.onEvent((event) => events.push(event));
  return events;
}

function buildChain(length: number, run: TaskDefinition['run'] = () => null): TaskDefinition[] {
  return Array.from({ length }, (_, index) =>
    defineTask(`t${index}`, index === 0 ? [] : [`t${index - 1}`], run),
  );
}

function createSchedulerWith(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}): DagScheduler {
  const scheduler = new DagScheduler(options);
  for (const task of tasks) {
    scheduler.addTask(task);
  }
  return scheduler;
}

// Tests

describe('graph validation', () => {
  it('rejects a blank task id', () => {
    const isIdError = (error: unknown) =>
      error instanceof InvalidConfigError && error.field === 'id' && error.name === 'InvalidConfigError';

    assert.throws(() => validateGraph([defineTask('  ')]), isIdError);
    assert.throws(() => new DagScheduler().addTask(defineTask('')), isIdError);
  });

  it('rejects a duplicate task id', () => {
    const isDuplicateError = (error: unknown) =>
      error instanceof DuplicateTaskError && error instanceof SchedulerError && error.taskId === 'a';

    assert.throws(() => validateGraph([defineTask('a'), defineTask('a')]), isDuplicateError);
    assert.throws(() => createSchedulerWith([defineTask('a'), defineTask('a')]), isDuplicateError);
  });

  it('rejects an unknown dependency', () => {
    const scheduler = createSchedulerWith([defineTask('a', ['missing'])]);

    assert.throws(
      () => scheduler.validate(),
      (error: unknown) =>
        error instanceof UnknownDependencyError && error.taskId === 'a' && error.dependencyId === 'missing',
    );
  });

  it('reports a self-loop as a cycle', () => {
    assert.throws(
      () => validateGraph([defineTask('a', ['a'])]),
      (error: unknown) => {
        assert.ok(error instanceof CycleDetectedError);
        assert.deepEqual(error.cycle, ['a', 'a']);
        return true;
      },
    );
  });

  it('reports only the members of a multi-node cycle, following dependency edges', () => {
    const tasks = [defineTask('entry', ['a']), defineTask('a', ['b']), defineTask('b', ['c']), defineTask('c', ['a'])];

    assert.throws(
      () => validateGraph(tasks),
      (error: unknown) => {
        assert.ok(error instanceof CycleDetectedError);
        const { cycle } = error;
        assert.equal(cycle.length, 4);
        assert.equal(cycle[0], cycle[3]);
        assert.deepEqual(cycle.slice(0, 3).sort(), ['a', 'b', 'c']);

        // Either edge direction is a valid ordering of the cycle
        const edges = cycle.slice(1).map((id, index) => `${cycle[index]}>${id}`).sort();
        const forwardEdges = ['a>b', 'b>c', 'c>a'];
        const backwardEdges = ['a>c', 'b>a', 'c>b'];
        assert.deepEqual(edges, edges[0] === 'a>b' ? forwardEdges : backwardEdges);
        return true;
      },
    );
  });

  it('rejects run() on an invalid graph without executing any task', async () => {
    let runCount = 0;
    const scheduler = createSchedulerWith([
      defineTask('a', [], () => (runCount += 1)),
      defineTask('b', ['missing']),
    ]);

    await assert.rejects(scheduler.run(), UnknownDependencyError);

    assert.equal(runCount, 0);
  });

  it('rejects an invalid concurrency', () => {
    for (const concurrency of [0, -1, 1.5, Number.NaN]) {
      assert.throws(
        () => new DagScheduler({ concurrency }),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'concurrency',
      );
    }
  });

  it('rejects an invalid failure mode', () => {
    const options = { failureMode: 'ignore' } as unknown as SchedulerOptions;

    assert.throws(
      () => new DagScheduler(options),
      (error: unknown) => error instanceof InvalidConfigError && error.field === 'failureMode',
    );
  });

  it('rejects an invalid retry policy', () => {
    const invalidPolicies = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Number.POSITIVE_INFINITY },
      { maxRetries: 1, delayMs: -1 },
      { maxRetries: 1, delayMs: Number.NaN },
    ];
    const isRetryError = (error: unknown) => error instanceof InvalidConfigError && error.field === 'retry';

    for (const retry of invalidPolicies) {
      const task = { ...defineTask('a'), retry };
      assert.throws(() => validateGraph([task]), isRetryError);
      assert.throws(() => new DagScheduler().addTask(task), isRetryError);
    }
  });
});

describe('topologicalSort', () => {
  it('picks the lexicographically smallest ready id first', () => {
    const tasks = [
      defineTask('c'),
      defineTask('b', ['c']),
      defineTask('a', ['c']),
      defineTask('d'),
      defineTask('B'),
      defineTask('a10'),
      defineTask('a2'),
    ];

    const sortedIds = topologicalSort(tasks);

    assert.deepEqual(sortedIds, ['B', 'a10', 'a2', 'c', 'a', 'b', 'd']);
  });
});

describe('dependency resolution', () => {
  it('resolves an empty scheduler', async () => {
    const summary = await new DagScheduler().run();

    assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
  });

  it('runs a linear chain in order and reports every result', async () => {
    const scheduler = createSchedulerWith([defineTask('c', ['b']), defineTask('b', ['a']), defineTask('a')]);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['a', 'b', 'c']);
    assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'succeeded', attempts: 1, value: 'c' });
  });

  it('passes only direct dependency values through a diamond', async () => {
    const seenResults = new Map<string, [string, unknown][]>();
    const captureResults = ({ taskId, results }: TaskContext) => {
      seenResults.set(taskId, [...results].sort());
      return taskId.toUpperCase();
    };
    const scheduler = createSchedulerWith([
      defineTask('a', [], captureResults),
      defineTask('b', ['a'], captureResults),
      defineTask('c', ['a'], captureResults),
      defineTask('d', ['b', 'c', 'b'], captureResults),
    ]);

    await scheduler.run();

    assert.deepEqual(seenResults.get('a'), []);
    assert.deepEqual(seenResults.get('b'), [['a', 'A']]);
    assert.deepEqual(seenResults.get('d'), [['b', 'B'], ['c', 'C']]);
  });

  it('waits for every branch of a fan-out before the fan-in task starts', async () => {
    const slowBranch = createDeferred();
    let joinResults: [string, unknown][] | undefined;
    const scheduler = createSchedulerWith([
      defineTask('root'),
      defineTask('fast', ['root']),
      defineTask('slow', ['root'], () => slowBranch.promise),
      defineTask('join', ['fast', 'slow'], ({ results }) => {
        joinResults = [...results].sort();
      }),
    ]);

    const running = scheduler.run();
    await flushTasks();
    assert.equal(joinResults, undefined);
    slowBranch.resolve('done');
    await running;

    assert.deepEqual(joinResults, [['fast', 'fast'], ['slow', 'done']]);
  });
});

describe('concurrency and dispatch', () => {
  it('never exceeds the concurrency limit', async () => {
    let activeCount = 0;
    let peakCount = 0;
    const trackActive = async () => {
      activeCount += 1;
      peakCount = Math.max(peakCount, activeCount);
      await flushTasks();
      activeCount -= 1;
    };
    const tasks = ['a', 'b', 'c', 'd', 'e'].map((id) => defineTask(id, [], trackActive));

    const summary = await createSchedulerWith(tasks, { concurrency: 2 }).run();

    assert.equal(peakCount, 2);
    assert.equal(summary.succeeded, true);
  });

  it('starts ready tasks in lexicographical order', async () => {
    const startedIds: string[] = [];
    const recordStart = ({ taskId }: TaskContext) => startedIds.push(taskId);
    const tasks = ['c', 'a', 'd', 'b'].map((id) => defineTask(id, [], recordStart));

    await createSchedulerWith(tasks, { concurrency: 1 }).run();

    assert.deepEqual(startedIds, ['a', 'b', 'c', 'd']);
  });

  it('orders results by settle time', async () => {
    const first = createDeferred();
    const second = createDeferred();
    const scheduler = createSchedulerWith([
      defineTask('a', [], () => first.promise),
      defineTask('b', [], () => second.promise),
    ]);

    const running = scheduler.run();
    second.resolve();
    await flushTasks();
    first.resolve();
    const summary = await running;

    assert.deepEqual(summary.order, ['b', 'a']);
  });

  it('keeps the slot occupied during a retry delay', async () => {
    const startedIds: string[] = [];
    const scheduler = createSchedulerWith(
      [
        {
          id: 'a',
          retry: { maxRetries: 1, delayMs: 5 },
          run: ({ attempt }) => {
            startedIds.push(`a${attempt}`);
            if (attempt === 1) {
              failTask();
            }
          },
        },
        defineTask('b', [], () => startedIds.push('b')),
      ],
      { concurrency: 1 },
    );

    await scheduler.run();

    assert.deepEqual(startedIds, ['a1', 'a2', 'b']);
  });
});

describe('retries', () => {
  it('succeeds on a retry with an incremented attempt number', async () => {
    const seenAttempts: number[] = [];
    const scheduler = createSchedulerWith([
      {
        id: 'a',
        retry: { maxRetries: 3 },
        run: ({ attempt }) => {
          seenAttempts.push(attempt);
          if (attempt < 3) {
            failTask();
          }
          return 'ok';
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.deepEqual(seenAttempts, [1, 2, 3]);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 3, value: 'ok' });
  });

  it('fails with the last error once retries are exhausted', async () => {
    const scheduler = createSchedulerWith([
      {
        id: 'a',
        retry: { maxRetries: 2 },
        run: async ({ attempt }) => {
          throw new Error(`attempt ${attempt}`);
        },
      },
    ]);

    const summary = await scheduler.run();

    const result = summary.results.get('a');
    assert.equal(result?.status, 'failed');
    assert.equal(result?.attempts, 3);
    assert.equal((result?.error as Error).message, 'attempt 3');
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a']);
  });

  it('waits for the retry delay before the next attempt', async () => {
    const startTimes: number[] = [];
    const scheduler = createSchedulerWith([
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 30 },
        run: () => {
          startTimes.push(performance.now());
          failTask();
        },
      },
    ]);

    await scheduler.run();

    // Timers may fire slightly early relative to performance.now()
    assert.ok(startTimes[1]! - startTimes[0]! >= 25);
  });

  it('cancels cleanly when aborted during the retry delay', async () => {
    const controller = new AbortController();
    const scheduler = createSchedulerWith([{ id: 'a', retry: { maxRetries: 1, delayMs: 60_000 }, run: failTask }]);
    const events = recordEvents(scheduler);

    const running = scheduler.run(controller.signal);
    await flushTasks();
    controller.abort();
    const summary = await running;

    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 1);
    assert.deepEqual(events.map((event) => event.type), ['task:start', 'task:retry', 'task:complete']);
  });
});

describe('fail-fast mode', () => {
  it('aborts in-flight tasks and cancels pending ones', async () => {
    const scheduler = createSchedulerWith(
      [
        defineTask('a', [], rejectOnAbort),
        defineTask('b', [], failTask),
        defineTask('c'),
        defineTask('d', ['b']),
      ],
      { concurrency: 2 },
    );

    const summary = await scheduler.run();

    assert.deepEqual(collectStatuses(summary), { a: 'cancelled', b: 'failed', c: 'cancelled', d: 'cancelled' });
    assert.equal(summary.results.get('a')?.attempts, 1);
    assert.equal(summary.results.get('c')?.attempts, 0);
    assert.deepEqual(summary.order, ['b']);
    assert.equal(summary.succeeded, false);
  });

  it('waits for in-flight cleanup and keeps a late success', async () => {
    const cleanup = createDeferred();
    let taskSignal: AbortSignal | undefined;
    const scheduler = createSchedulerWith([
      defineTask('a', [], ({ signal }) => {
        taskSignal = signal;
        return cleanup.promise;
      }),
      defineTask('b', [], failTask),
    ]);
    let isResolved = false;

    const running = scheduler.run().then((summary) => {
      isResolved = true;
      return summary;
    });
    await flushTasks();
    assert.equal(taskSignal?.aborted, true);
    assert.equal(isResolved, false);
    cleanup.resolve('cleaned');
    const summary = await running;

    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, value: 'cleaned' });
  });
});

describe('continue-on-error mode', () => {
  it('skips direct and transitive dependents while other branches succeed', async () => {
    const scheduler = createSchedulerWith(
      [
        defineTask('a', [], failTask),
        defineTask('b', ['a']),
        defineTask('c', ['b', 'x']),
        defineTask('x'),
        defineTask('y', ['x']),
      ],
      { failureMode: 'continue-on-error', concurrency: 1 },
    );
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.deepEqual(collectStatuses(summary), {
      a: 'failed',
      b: 'skipped',
      c: 'skipped',
      x: 'succeeded',
      y: 'succeeded',
    });
    assert.equal(summary.results.get('c')?.attempts, 0);
    assert.deepEqual(summary.order, ['a', 'x', 'y']);
    assert.equal(summary.succeeded, false);
    const completedIds = events.flatMap((event) => (event.type === 'task:complete' ? [event.taskId] : []));
    assert.deepEqual(completedIds.sort(), ['a', 'b', 'c', 'x', 'y']);
  });
});

describe('external cancellation', () => {
  const signalSources = [
    {
      source: 'constructor signal',
      startRun: (tasks: TaskDefinition[], signal: AbortSignal) => {
        const scheduler = createSchedulerWith(tasks, { signal });
        const events = recordEvents(scheduler);
        return { running: scheduler.run(), events };
      },
    },
    {
      source: 'run(signal)',
      startRun: (tasks: TaskDefinition[], signal: AbortSignal) => {
        const scheduler = createSchedulerWith(tasks);
        const events = recordEvents(scheduler);
        return { running: scheduler.run(signal), events };
      },
    },
  ];

  for (const { source, startRun } of signalSources) {
    it(`cancels everything without running when the ${source} is already aborted`, async () => {
      let runCount = 0;
      const countRun = () => (runCount += 1);
      const tasks = [defineTask('a', [], countRun), defineTask('b', ['a'], countRun)];

      const { running, events } = startRun(tasks, AbortSignal.abort());
      const summary = await running;

      assert.equal(runCount, 0);
      assert.deepEqual(collectStatuses(summary), { a: 'cancelled', b: 'cancelled' });
      assert.equal(summary.results.get('a')?.attempts, 0);
      assert.deepEqual(summary.order, []);
      assert.deepEqual(events, [
        { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
        { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
      ]);
    });

    it(`aborts in-flight tasks and cancels pending ones when the ${source} aborts mid-run`, async () => {
      const controller = new AbortController();
      const stubbornTask = createDeferred();
      const tasks = [
        defineTask('a', [], rejectOnAbort),
        defineTask('b', [], () => stubbornTask.promise),
        defineTask('c', ['a']),
      ];

      const { running } = startRun(tasks, controller.signal);
      await flushTasks();
      controller.abort();
      stubbornTask.resolve('finished');
      const summary = await running;

      assert.deepEqual(collectStatuses(summary), { a: 'cancelled', b: 'succeeded', c: 'cancelled' });
      assert.equal(summary.results.get('c')?.attempts, 0);
    });
  }
});

describe('events', () => {
  it('emits start, retry and complete events in order', async () => {
    const error = new Error('first attempt');
    const scheduler = new DagScheduler();
    const events = recordEvents(scheduler);
    scheduler.addTask({
      id: 'a',
      retry: { maxRetries: 1 },
      run: ({ attempt }) => {
        if (attempt === 1) {
          throw error;
        }
      },
    });

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);
  });

  it('stops notifying an unsubscribed listener, even when unsubscribed twice', async () => {
    const scheduler = createSchedulerWith([defineTask('a')]);
    let removedCount = 0;
    const unsubscribe = scheduler.onEvent(() => (removedCount += 1));
    const keptEvents = recordEvents(scheduler);

    unsubscribe();
    unsubscribe();
    await scheduler.run();

    assert.equal(removedCount, 0);
    assert.equal(keptEvents.length, 2);
  });

  it('is unaffected by a throwing listener', async () => {
    const scheduler = createSchedulerWith([defineTask('a'), defineTask('b', ['a'])]);
    scheduler.onEvent(failTask);
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['a', 'b']);
    assert.equal(events.length, 4);
  });
});

describe('reuse', () => {
  it('produces independent results on each run', async () => {
    let runCount = 0;
    const scheduler = createSchedulerWith([defineTask('a', [], () => (runCount += 1))]);

    const firstSummary = await scheduler.run();
    const secondSummary = await scheduler.run();

    assert.equal(firstSummary.results.get('a')?.value, 1);
    assert.equal(secondSummary.results.get('a')?.value, 2);
    assert.deepEqual(secondSummary.order, ['a']);
  });
});

describe('long dependency chains', () => {
  const chainLength = 20_000;

  it('sorts and runs without exhausting the call stack', async () => {
    const tasks = buildChain(chainLength);

    const sortedIds = topologicalSort(tasks);
    const summary = await createSchedulerWith(tasks).run();

    assert.equal(sortedIds.length, chainLength);
    assert.equal(summary.succeeded, true);
    assert.equal(summary.order.length, chainLength);
  });

  it('skips every transitive dependent without exhausting the call stack', async () => {
    const tasks = buildChain(chainLength);
    tasks[0] = defineTask('t0', [], failTask);

    const summary = await createSchedulerWith(tasks, { failureMode: 'continue-on-error' }).run();

    assert.equal(summary.results.get(`t${chainLength - 1}`)?.status, 'skipped');
    assert.deepEqual(summary.order, ['t0']);
  });
});
