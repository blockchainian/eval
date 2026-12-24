import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DagScheduler } from '../src/index.ts';
import type { RunSummary, SchedulerEvent, TaskContext, TaskDefinition } from '../src/index.ts';

interface Deferred {
  promise: Promise<unknown>;
  resolve: (output?: unknown) => void;
  reject: (error: unknown) => void;
}

function createDeferred(): Deferred {
  let resolve!: Deferred['resolve'];
  let reject!: Deferred['reject'];
  const promise = new Promise<unknown>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

// Lets every already-queued microtask finish before the test continues.
function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function recordEvents(scheduler: DagScheduler): SchedulerEvent[] {
  const events: SchedulerEvent[] = [];
  scheduler.subscribe((event) => {
    events.push(event);
  });
  return events;
}

function listStartedIds(events: SchedulerEvent[]): string[] {
  return events.filter((event) => event.type === 'start').map((event) => event.taskId);
}

function assertOutcome(
  summary: RunSummary,
  taskId: string,
  expectedStatus: string,
  expectedAttempts: number,
): void {
  const result = summary.results.get(taskId);
  assert.ok(result, `missing result for ${taskId}`);
  assert.equal(result.taskId, taskId);
  assert.equal(result.status, expectedStatus);
  assert.equal(result.attempts, expectedAttempts);
}

describe('graph execution', () => {
  it('succeeds with empty results for an empty graph', async () => {
    const summary = await new DagScheduler([]).run();

    assert.equal(summary.success, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  it('exposes only direct dependency outputs along a linear chain', async () => {
    let contextOfC: TaskContext | undefined;
    const scheduler = new DagScheduler([
      {
        id: 'c',
        dependencies: ['b'],
        run: (context) => {
          contextOfC = context;
          return 'output-c';
        },
      },
      { id: 'b', dependencies: ['a'], run: async () => 'output-b' },
      { id: 'a', run: () => 'output-a' },
    ]);

    const summary = await scheduler.run();

    assert.ok(contextOfC);
    assert.equal(contextOfC.taskId, 'c');
    assert.equal(contextOfC.attempt, 1);
    assert.equal(contextOfC.signal.aborted, false);
    assert.deepEqual([...contextOfC.dependencyOutputs], [['b', 'output-b']]);

    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['a', 'b', 'c']);
    assert.equal(summary.results.get('c')?.output, 'output-c');
  });

  it('starts the join of a diamond once, after both branches succeed', async () => {
    const leftBranch = createDeferred();
    const rightBranch = createDeferred();
    let joinOutputs: [string, unknown][] = [];
    const scheduler = new DagScheduler([
      { id: 'top', run: () => 'top' },
      { id: 'left', dependencies: ['top'], run: () => leftBranch.promise },
      { id: 'right', dependencies: ['top'], run: () => rightBranch.promise },
      {
        id: 'join',
        dependencies: ['left', 'right', 'left'],
        run: ({ dependencyOutputs }) => {
          joinOutputs = [...dependencyOutputs];
        },
      },
    ]);
    const events = recordEvents(scheduler);

    const running = scheduler.run();
    await flushMicrotasks();
    rightBranch.resolve('R');
    await flushMicrotasks();
    assert.deepEqual(listStartedIds(events), ['top', 'left', 'right']);

    leftBranch.resolve('L');
    const summary = await running;

    assert.deepEqual(listStartedIds(events), ['top', 'left', 'right', 'join']);
    assert.deepEqual(new Map(joinOutputs), new Map([['left', 'L'], ['right', 'R']]));
    assert.deepEqual(summary.completionOrder, ['top', 'right', 'left', 'join']);
  });

  it('fans out to parallel tasks and collects all their outputs', async () => {
    const workerIds = ['w1', 'w2', 'w3'];
    const workers = workerIds.map(
      (id): TaskDefinition => ({
        id,
        dependencies: ['source'],
        run: ({ dependencyOutputs }) => `${id}:${String(dependencyOutputs.get('source'))}`,
      }),
    );
    const scheduler = new DagScheduler([
      { id: 'source', run: () => 'seed' },
      ...workers,
      {
        id: 'sink',
        dependencies: workerIds,
        run: ({ dependencyOutputs }) => [...dependencyOutputs.values()].sort(),
      },
    ]);

    const summary = await scheduler.run();

    assert.deepEqual(summary.results.get('sink')?.output, ['w1:seed', 'w2:seed', 'w3:seed']);
  });

  it('runs repeatedly and concurrently without sharing state or mutating definitions', async () => {
    const dependencies = Object.freeze(['a', 'a']);
    const tasks: TaskDefinition[] = [
      Object.freeze({ id: 'b', dependencies, run: ({ attempt }: TaskContext) => attempt }),
      Object.freeze({
        id: 'a',
        retry: Object.freeze({ maxRetries: 1 }),
        run: ({ attempt }: TaskContext) => {
          if (attempt === 1) {
            throw new Error('first attempt');
          }
          return attempt;
        },
      }),
    ];
    const scheduler = new DagScheduler(Object.freeze(tasks) as TaskDefinition[]);

    const concurrentSummaries = await Promise.all([scheduler.run(), scheduler.run()]);
    const laterSummary = await scheduler.run();

    const [firstSummary, secondSummary] = concurrentSummaries;
    assert.notEqual(firstSummary.results, secondSummary.results);
    for (const summary of [...concurrentSummaries, laterSummary]) {
      assertOutcome(summary, 'a', 'succeeded', 2);
      assertOutcome(summary, 'b', 'succeeded', 1);
      assert.deepEqual(summary.completionOrder, ['a', 'b']);
    }
  });
});

describe('concurrency and dispatch', () => {
  it('starts every ready task in ID order when concurrency is unbounded', async () => {
    const gate = createDeferred();
    const tasks = ['c', 'a10', 'B', 'a2'].map((id) => ({ id, run: () => gate.promise }));
    const scheduler = new DagScheduler(tasks);
    const events = recordEvents(scheduler);

    const running = scheduler.run();
    await flushMicrotasks();
    assert.deepEqual(listStartedIds(events), ['B', 'a10', 'a2', 'c']);

    gate.resolve();
    await running;
  });

  it('fills but never exceeds the concurrency limit', async () => {
    let activeCount = 0;
    let peakActiveCount = 0;
    const tasks = ['a', 'b', 'c', 'd', 'e'].map((id) => ({
      id,
      run: async () => {
        activeCount += 1;
        peakActiveCount = Math.max(peakActiveCount, activeCount);
        await flushMicrotasks();
        activeCount -= 1;
      },
    }));

    const summary = await new DagScheduler(tasks, { concurrency: 2 }).run();

    assert.equal(summary.success, true);
    assert.equal(peakActiveCount, 2);
  });

  it('gives freed capacity to the smallest ready ID, including newly unblocked tasks', async () => {
    const scheduler = new DagScheduler(
      [
        { id: 'c', run: () => undefined },
        { id: 'b', dependencies: ['a'], run: () => undefined },
        { id: 'a', run: () => undefined },
      ],
      { concurrency: 1 },
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStartedIds(events), ['a', 'b', 'c']);
  });

  it('holds the concurrency slot during a retry delay', async () => {
    const scheduler = new DagScheduler(
      [
        {
          id: 'a',
          retry: { maxRetries: 1, delayMs: 10 },
          run: ({ attempt }) => {
            if (attempt === 1) {
              throw new Error('retry me');
            }
          },
        },
        { id: 'b', run: () => undefined },
      ],
      { concurrency: 1 },
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStartedIds(events), ['a', 'a', 'b']);
  });
});

describe('retries', () => {
  it('succeeds on a later attempt after a synchronous throw and a rejection', async () => {
    const attempts: number[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 3 },
        run: ({ attempt }) => {
          attempts.push(attempt);
          if (attempt === 1) {
            throw new Error('synchronous');
          }
          if (attempt === 2) {
            return Promise.reject(new Error('asynchronous'));
          }
          return 'done';
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.deepEqual(attempts, [1, 2, 3]);
    assertOutcome(summary, 'a', 'succeeded', 3);
    assert.equal(summary.results.get('a')?.output, 'done');
  });

  it('fails with the last error once retries are exhausted', async () => {
    const errors = [new Error('first'), new Error('second'), new Error('third')];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 2 },
        run: ({ attempt }) => {
          throw errors[attempt - 1];
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assertOutcome(summary, 'a', 'failed', 3);
    assert.equal(summary.results.get('a')?.error, errors[2]);
    assert.deepEqual(summary.completionOrder, ['a']);
  });

  it('does not retry by default', async () => {
    const scheduler = new DagScheduler([{ id: 'a', run: () => Promise.reject(new Error('once')) }]);

    const summary = await scheduler.run();

    assertOutcome(summary, 'a', 'failed', 1);
  });

  it('waits for the configured delay between attempts', async () => {
    const delayMs = 25;
    const attemptTimes: number[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs },
        run: ({ attempt }) => {
          attemptTimes.push(performance.now());
          if (attempt === 1) {
            throw new Error('retry me');
          }
        },
      },
    ]);

    await scheduler.run();

    const [firstAttemptTime = 0, secondAttemptTime = 0] = attemptTimes;
    // Timers may fire up to a millisecond early relative to performance.now().
    assert.ok(secondAttemptTime - firstAttemptTime >= delayMs - 1);
  });

  it('cancels immediately when aborted during a retry delay', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 60_000 },
        run: () => {
          throw new Error('retry me');
        },
      },
    ]);

    const running = scheduler.run({ signal: controller.signal });
    await flushMicrotasks();
    controller.abort();
    const summary = await running;

    assertOutcome(summary, 'a', 'cancelled', 1);
    assert.deepEqual(summary.completionOrder, []);
  });
});

describe('fail-fast mode', () => {
  it('signals in-flight tasks, waits for them, and cancels unstarted tasks', async () => {
    const failure = createDeferred();
    const resolvesLate = createDeferred();
    const rejectsLate = createDeferred();
    const inFlightSignals: AbortSignal[] = [];
    const scheduler = new DagScheduler(
      [
        { id: 'a-fails', run: () => failure.promise },
        {
          id: 'b-resolves',
          run: ({ signal }) => {
            inFlightSignals.push(signal);
            return resolvesLate.promise;
          },
        },
        {
          id: 'c-rejects',
          retry: { maxRetries: 5 },
          run: ({ signal }) => {
            inFlightSignals.push(signal);
            return rejectsLate.promise;
          },
        },
        { id: 'd-queued', run: () => undefined },
        { id: 'e-dependent', dependencies: ['b-resolves'], run: () => undefined },
      ],
      { concurrency: 3 },
    );

    let hasSettled = false;
    const running = scheduler.run().then((summary) => {
      hasSettled = true;
      return summary;
    });
    await flushMicrotasks();
    const failureError = new Error('failure');
    failure.reject(failureError);
    await flushMicrotasks();

    assert.deepEqual(inFlightSignals.map((signal) => signal.aborted), [true, true]);
    assert.equal(hasSettled, false);

    resolvesLate.resolve('late output');
    await flushMicrotasks();
    assert.equal(hasSettled, false);

    rejectsLate.reject(new Error('stopped'));
    const summary = await running;

    assert.equal(summary.success, false);
    assertOutcome(summary, 'a-fails', 'failed', 1);
    assert.equal(summary.results.get('a-fails')?.error, failureError);
    assertOutcome(summary, 'b-resolves', 'succeeded', 1);
    assert.equal(summary.results.get('b-resolves')?.output, 'late output');
    assertOutcome(summary, 'c-rejects', 'cancelled', 1);
    assertOutcome(summary, 'd-queued', 'cancelled', 0);
    assertOutcome(summary, 'e-dependent', 'cancelled', 0);
    assert.deepEqual(summary.completionOrder, ['a-fails', 'b-resolves']);
  });
});

describe('continue-on-error mode', () => {
  it('skips all dependents of a failure while independent branches finish', async () => {
    let independentSignal: AbortSignal | undefined;
    const scheduler = new DagScheduler(
      [
        { id: 'a-fails', run: () => Promise.reject(new Error('failure')) },
        { id: 'b-direct', dependencies: ['a-fails'], run: () => undefined },
        { id: 'c-transitive', dependencies: ['b-direct', 'x-independent'], run: () => undefined },
        { id: 'x-independent', run: flushMicrotasks },
        {
          id: 'y-independent',
          dependencies: ['x-independent'],
          run: ({ signal }) => {
            independentSignal = signal;
          },
        },
      ],
      { failureMode: 'continue-on-error' },
    );

    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assertOutcome(summary, 'a-fails', 'failed', 1);
    assertOutcome(summary, 'b-direct', 'skipped', 0);
    assertOutcome(summary, 'c-transitive', 'skipped', 0);
    assertOutcome(summary, 'x-independent', 'succeeded', 1);
    assertOutcome(summary, 'y-independent', 'succeeded', 1);
    assert.equal(independentSignal?.aborted, false);
    assert.deepEqual(summary.completionOrder, ['a-fails', 'x-independent', 'y-independent']);
  });
});

describe('external cancellation', () => {
  // Both signal sources must behave the same, so each scenario runs against each source.
  const signalSources = [
    {
      name: 'scheduler-level',
      startRun: (tasks: TaskDefinition[], signal: AbortSignal) =>
        new DagScheduler(tasks, { signal }).run({ signal: new AbortController().signal }),
    },
    {
      name: 'per-run',
      startRun: (tasks: TaskDefinition[], signal: AbortSignal) =>
        new DagScheduler(tasks, { signal: new AbortController().signal }).run({ signal }),
    },
  ];

  for (const { name, startRun } of signalSources) {
    describe(`${name} signal`, () => {
      it('invokes nothing when already aborted', async () => {
        let invocationCount = 0;
        const countInvocation = () => {
          invocationCount += 1;
        };
        const tasks = [
          { id: 'a', run: countInvocation },
          { id: 'b', dependencies: ['a'], run: countInvocation },
        ];

        const summary = await startRun(tasks, AbortSignal.abort());

        assert.equal(invocationCount, 0);
        assert.equal(summary.success, false);
        assertOutcome(summary, 'a', 'cancelled', 0);
        assertOutcome(summary, 'b', 'cancelled', 0);
        assert.deepEqual(summary.completionOrder, []);
      });

      it('settles in-flight tasks by outcome and cancels unstarted tasks mid-run', async () => {
        const controller = new AbortController();
        const resolvesLate = createDeferred();
        const tasks: TaskDefinition[] = [
          {
            id: 'a-rejects',
            run: ({ signal }) =>
              new Promise((_, reject) => {
                signal.addEventListener('abort', () => reject(new Error('stopped')));
              }),
          },
          { id: 'b-resolves', run: () => resolvesLate.promise },
          { id: 'c-dependent', dependencies: ['b-resolves'], run: () => undefined },
        ];

        const running = startRun(tasks, controller.signal);
        await flushMicrotasks();
        controller.abort();
        await flushMicrotasks();
        resolvesLate.resolve();
        const summary = await running;

        assert.equal(summary.success, false);
        assertOutcome(summary, 'a-rejects', 'cancelled', 1);
        assertOutcome(summary, 'b-resolves', 'succeeded', 1);
        assertOutcome(summary, 'c-dependent', 'cancelled', 0);
        assert.deepEqual(summary.completionOrder, ['b-resolves']);
      });
    });
  }
});

describe('lifecycle notifications', () => {
  it('reports start, retry, and completion in order', async () => {
    const retryError = new Error('retry me');
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1 },
        run: ({ attempt }) => {
          if (attempt === 1) {
            throw retryError;
          }
        },
      },
    ]);
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'retry', taskId: 'a', attempt: 1, error: retryError },
      { type: 'start', taskId: 'a', attempt: 2 },
      { type: 'complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);
  });

  it('delivers the start notification synchronously before the task is invoked', async () => {
    const timeline: string[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: () => {
          timeline.push('invoked');
        },
      },
    ]);
    scheduler.subscribe((event) => {
      timeline.push(event.type);
    });

    await scheduler.run();

    assert.deepEqual(timeline, ['start', 'invoked', 'complete']);
  });

  it('completes each task exactly once, including tasks that never started', async () => {
    const scheduler = new DagScheduler(
      [
        { id: 'a', run: () => Promise.reject(new Error('failure')) },
        { id: 'b', run: () => Promise.reject(new Error('failure')) },
        { id: 'c', dependencies: ['a', 'b'], run: () => undefined },
        { id: 'd', dependencies: ['c'], run: () => undefined },
      ],
      { failureMode: 'continue-on-error' },
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    const completions = events.filter((event) => event.type === 'complete');
    const completedIds = completions.map((event) => event.taskId).sort();
    assert.deepEqual(completedIds, ['a', 'b', 'c', 'd']);
    assert.deepEqual(
      completions.find((event) => event.taskId === 'd'),
      { type: 'complete', taskId: 'd', status: 'skipped', attempts: 0 },
    );
  });

  it('stops notifying an unsubscribed listener and tolerates repeated unsubscription', async () => {
    const scheduler = new DagScheduler([{ id: 'a', run: () => undefined }]);
    let removedListenerCalls = 0;
    const unsubscribe = scheduler.subscribe(() => {
      removedListenerCalls += 1;
    });
    const remainingListenerEvents = recordEvents(scheduler);

    unsubscribe();
    unsubscribe();
    await scheduler.run();

    assert.equal(removedListenerCalls, 0);
    assert.equal(remainingListenerEvents.length, 2);
  });
});
