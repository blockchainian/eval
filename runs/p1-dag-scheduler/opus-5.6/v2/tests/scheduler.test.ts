import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CycleDetectedError, DagScheduler, topologicalSort, validateGraph } from '../src/index.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TerminalTaskStatus,
} from '../src/index.ts';

describe('graph validation', () => {
  const invalidGraphCases = [
    {
      description: 'a blank task ID',
      tasks: [createTask('   ')],
      expectedError: { name: 'InvalidConfigError', field: 'id' },
    },
    {
      description: 'a duplicate task ID',
      tasks: [createTask('a'), createTask('a')],
      expectedError: { name: 'DuplicateTaskError', taskId: 'a' },
    },
    {
      description: 'an unknown dependency',
      tasks: [createTask('a', ['missing'])],
      expectedError: { name: 'UnknownDependencyError', taskId: 'a', dependencyId: 'missing' },
    },
    {
      description: 'a self-loop',
      tasks: [createTask('a', ['a'])],
      expectedError: { name: 'CycleDetectedError', cycle: ['a', 'a'] },
    },
    {
      description: 'a negative maxRetries',
      tasks: [{ ...createTask('a'), retry: { maxRetries: -1 } }],
      expectedError: { name: 'InvalidConfigError', field: 'retry' },
    },
    {
      description: 'a non-finite delayMs',
      tasks: [{ ...createTask('a'), retry: { maxRetries: 1, delayMs: Infinity } }],
      expectedError: { name: 'InvalidConfigError', field: 'retry' },
    },
  ];

  for (const { description, tasks, expectedError } of invalidGraphCases) {
    it(`rejects ${description}`, () => {
      assert.throws(() => validateGraph(tasks), expectedError);
    });
  }

  it('reports only the members of a multi-node cycle as a closed path', () => {
    const tasks = [
      createTask('downstream', ['a']),
      createTask('a', ['b']),
      createTask('b', ['c']),
      createTask('c', ['a', 'upstream']),
      createTask('upstream'),
    ];

    const cycleError = captureThrownError(() => validateGraph(tasks));

    assert.ok(cycleError instanceof CycleDetectedError);
    const { cycle } = cycleError;
    const cycleMemberIds = cycle.slice(1).sort();
    assert.equal(cycle[0], cycle[cycle.length - 1]);
    assert.deepEqual(cycleMemberIds, ['a', 'b', 'c']);
  });

  it('rejects run() without executing any task when the graph is invalid', async () => {
    const startedTaskIds: string[] = [];
    const scheduler = createScheduler([
      { id: 'valid', run: (ctx) => startedTaskIds.push(ctx.taskId) },
      createTask('invalid', ['missing']),
    ]);

    await assert.rejects(scheduler.run(), { name: 'UnknownDependencyError' });

    assert.deepEqual(startedTaskIds, []);
  });
});

describe('scheduler configuration', () => {
  const invalidOptionCases: { field: string; options: SchedulerOptions }[] = [
    { field: 'concurrency', options: { concurrency: 0 } },
    { field: 'failureMode', options: { failureMode: 'unsupported' as FailureMode } },
  ];

  for (const { field, options } of invalidOptionCases) {
    it(`rejects an invalid ${field}`, () => {
      assert.throws(() => new DagScheduler(options), { name: 'InvalidConfigError', field });
    });
  }

  const invalidRegistrationCases = [
    {
      description: 'a blank ID',
      task: createTask(' '),
      expectedError: { name: 'InvalidConfigError', field: 'id' },
    },
    {
      description: 'an already registered ID',
      task: createTask('existing'),
      expectedError: { name: 'DuplicateTaskError', taskId: 'existing' },
    },
    {
      description: 'an invalid retry policy',
      task: { ...createTask('a'), retry: { maxRetries: 1.5 } },
      expectedError: { name: 'InvalidConfigError', field: 'retry' },
    },
  ];

  for (const { description, task, expectedError } of invalidRegistrationCases) {
    it(`rejects adding a task with ${description}`, () => {
      const scheduler = createScheduler([createTask('existing')]);

      assert.throws(() => scheduler.addTask(task), expectedError);
    });
  }
});

describe('topological sort', () => {
  it('picks the lexicographically smallest ready task at every step', () => {
    const tasks = [
      createTask('z'),
      createTask('a', ['m']),
      createTask('m'),
      createTask('b', ['z']),
      createTask('B'),
    ];

    const sortedTaskIds = topologicalSort(tasks);

    assert.deepEqual(sortedTaskIds, ['B', 'm', 'a', 'z', 'b']);
  });

  it('handles a 20,000-task dependency chain without a stack overflow', () => {
    const chainTaskIds = Array.from({ length: 20_000 }, (_, idx) => `task-${idx}`);
    const chainTasks = chainTaskIds.map((id, idx) =>
      createTask(id, chainTaskIds.slice(Math.max(0, idx - 1), idx)),
    );
    chainTasks.reverse();

    const sortedTaskIds = topologicalSort(chainTasks);

    assert.deepEqual(sortedTaskIds, chainTaskIds);
  });
});

describe('run summary', () => {
  it('resolves an empty scheduler to an empty successful summary', async () => {
    const summary = await new DagScheduler().run();

    assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
  });

  it('lists tasks in the order they settled', async () => {
    const releaseTaskA = createDeferred();
    const scheduler = createScheduler([
      { id: 'a', run: () => releaseTaskA.promise },
      createTask('b'),
    ]);
    scheduler.onEvent((event) => {
      if (event.type === 'task:complete' && event.taskId === 'b') {
        releaseTaskA.resolve();
      }
    });

    const summary = await scheduler.run();

    assert.deepEqual(summary.order, ['b', 'a']);
  });
});

describe('dependency results', () => {
  const graphShapeCases: { shape: string; depsByTaskId: Record<string, string[]> }[] = [
    { shape: 'linear', depsByTaskId: { a: [], b: ['a'], c: ['b'] } },
    { shape: 'diamond', depsByTaskId: { a: [], b: ['a'], c: ['a'], d: ['b', 'c'] } },
    {
      shape: 'fan-out/fan-in',
      depsByTaskId: { a: [], b: ['a'], c: ['a'], d: ['a'], e: ['b', 'c', 'd'], unrelated: [] },
    },
  ];

  for (const { shape, depsByTaskId } of graphShapeCases) {
    it(`passes only direct dependency values through a ${shape} graph`, async () => {
      const receivedResultsByTaskId: Record<string, Record<string, unknown>> = {};
      const tasks = Object.entries(depsByTaskId).map(([id, deps]) => ({
        id,
        deps,
        run: (ctx: TaskContext) => {
          receivedResultsByTaskId[id] = Object.fromEntries(ctx.results);
          return `${id}-output`;
        },
      }));

      const summary = await createScheduler(tasks).run();

      const expectedResultsByTaskId = Object.fromEntries(
        Object.entries(depsByTaskId).map(([id, deps]) => [
          id,
          Object.fromEntries(deps.map((depId) => [depId, `${depId}-output`])),
        ]),
      );
      assert.equal(summary.succeeded, true);
      assert.deepEqual(receivedResultsByTaskId, expectedResultsByTaskId);
    });
  }

  it('runs a task whose deps contain duplicates', async () => {
    const scheduler = createScheduler([createTask('a'), createTask('b', ['a', 'a'])]);

    const summary = await scheduler.run();

    assert.deepEqual(summary.order, ['a', 'b']);
    assert.equal(summary.succeeded, true);
  });
});

describe('concurrency', () => {
  it('fills but never exceeds the concurrency limit', async () => {
    let activeTaskCount = 0;
    let peakActiveTaskCount = 0;
    const tasks = ['a', 'b', 'c', 'd', 'e'].map((id) => ({
      id,
      run: async () => {
        activeTaskCount += 1;
        peakActiveTaskCount = Math.max(peakActiveTaskCount, activeTaskCount);
        await waitForNextMacrotask();
        activeTaskCount -= 1;
      },
    }));

    const summary = await createScheduler(tasks, { concurrency: 2 }).run();

    assert.equal(summary.succeeded, true);
    assert.equal(peakActiveTaskCount, 2);
  });

  it('dispatches ready tasks in lexicographical order, including newly ready ones', async () => {
    const scheduler = createScheduler(
      [createTask('z'), createTask('a', ['m']), createTask('n'), createTask('m')],
      { concurrency: 1 },
    );
    const runEvents = recordRunEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStartedTaskIds(runEvents), ['m', 'a', 'n', 'z']);
  });

  it('keeps the slot occupied while a task waits to retry', async () => {
    const scheduler = createScheduler(
      [
        { id: 'a', retry: { maxRetries: 1, delayMs: 1 }, run: failFirstAttempt },
        createTask('b'),
      ],
      { concurrency: 1 },
    );
    const runEvents = recordRunEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStartedTaskIds(runEvents), ['a', 'a', 'b']);
  });
});

describe('retries', () => {
  it('succeeds on a later attempt', async () => {
    const scheduler = createScheduler([
      { id: 'flaky', retry: { maxRetries: 3 }, run: failFirstAttempt },
    ]);

    const summary = await scheduler.run();

    const flakyResult = summary.results.get('flaky');
    assert.equal(flakyResult?.status, 'succeeded');
    assert.equal(flakyResult?.attempts, 2);
    assert.equal(flakyResult?.value, 'attempt-2-output');
  });

  it('fails with the last error once retries are exhausted', async () => {
    const attemptErrors = [new Error('first'), new Error('second'), new Error('third')];
    const scheduler = createScheduler([
      {
        id: 'broken',
        retry: { maxRetries: 2 },
        run: (ctx) => {
          throw attemptErrors[ctx.attempt - 1];
        },
      },
    ]);

    const summary = await scheduler.run();

    const brokenResult = summary.results.get('broken');
    assert.equal(summary.succeeded, false);
    assert.equal(brokenResult?.status, 'failed');
    assert.equal(brokenResult?.attempts, 3);
    assert.equal(brokenResult?.error, attemptErrors[2]);
  });

  it('waits delayMs between attempts', async () => {
    const attemptStartTimes: number[] = [];
    const scheduler = createScheduler([
      {
        id: 'flaky',
        retry: { maxRetries: 1, delayMs: 30 },
        run: (ctx) => {
          attemptStartTimes.push(performance.now());
          return failFirstAttempt(ctx);
        },
      },
    ]);

    await scheduler.run();

    const [firstStartTime = NaN, secondStartTime = NaN] = attemptStartTimes;
    const elapsedMs = secondStartTime - firstStartTime;
    const timerToleranceMs = 2;
    assert.ok(elapsedMs >= 30 - timerToleranceMs, `retried after only ${elapsedMs}ms`);
  });

  it('cancels promptly when aborted during a retry delay', async () => {
    const abortController = new AbortController();
    const retryScheduled = createDeferred();
    const scheduler = createScheduler([
      { id: 'flaky', retry: { maxRetries: 1, delayMs: 60_000 }, run: failFirstAttempt },
    ]);
    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        retryScheduled.resolve();
      }
    });

    const summaryPromise = scheduler.run(abortController.signal);
    await retryScheduled.promise;
    await waitForNextMacrotask();
    const abortTime = performance.now();
    abortController.abort();
    const summary = await summaryPromise;

    const cancellationMs = performance.now() - abortTime;
    assert.deepEqual(collectOutcomes(summary), { flaky: { status: 'cancelled', attempts: 1 } });
    assert.ok(cancellationMs < 5_000, `cancelled only after ${cancellationMs}ms`);
  });

  it('lets a timer abort a task that keeps failing without a delay', async () => {
    const abortController = new AbortController();
    const maxRetries = 10_000;
    const scheduler = createScheduler([
      {
        id: 'broken',
        retry: { maxRetries },
        run: () => {
          throw new Error('attempt failure');
        },
      },
    ]);

    setTimeout(() => abortController.abort(), 1);
    const summary = await scheduler.run(abortController.signal);

    assert.equal(summary.results.get('broken')?.status, 'cancelled');
  });
});

describe('fail-fast mode', () => {
  it('aborts in-flight tasks and cancels those that reject', async () => {
    const scheduler = createScheduler([
      createFailingTask('late-failure'),
      { id: 'in-flight', run: rejectOnAbort },
    ]);

    const summary = await scheduler.run();

    assert.deepEqual(collectOutcomes(summary), {
      'late-failure': { status: 'failed', attempts: 1 },
      'in-flight': { status: 'cancelled', attempts: 1 },
    });
    assert.deepEqual(summary.order, ['late-failure']);
  });

  it('reports only the first of several simultaneous failures as failed', async () => {
    const scheduler = createScheduler([createFailingTask('a'), createFailingTask('b')]);

    const summary = await scheduler.run();

    assert.deepEqual(collectOutcomes(summary), {
      a: { status: 'failed', attempts: 1 },
      b: { status: 'cancelled', attempts: 1 },
    });
  });

  it('cancels pending tasks without starting them', async () => {
    const scheduler = createScheduler(
      [createFailingTask('broken'), createTask('dependent', ['broken']), createTask('queued')],
      { concurrency: 1 },
    );
    const runEvents = recordRunEvents(scheduler);

    const summary = await scheduler.run();

    assert.deepEqual(listStartedTaskIds(runEvents), ['broken']);
    assert.deepEqual(collectOutcomes(summary), {
      broken: { status: 'failed', attempts: 1 },
      dependent: { status: 'cancelled', attempts: 0 },
      queued: { status: 'cancelled', attempts: 0 },
    });
  });

  it('waits for in-flight cleanup and keeps its successful value', async () => {
    const cleanupStarted = createDeferred();
    const releaseCleanup = createDeferred();
    const settledSteps: string[] = [];
    const scheduler = createScheduler([
      createFailingTask('late-failure'),
      {
        id: 'in-flight',
        run: async (ctx) => {
          await waitForAbort(ctx.signal);
          cleanupStarted.resolve();
          await releaseCleanup.promise;
          settledSteps.push('cleanup');
          return 'cleaned-up';
        },
      },
    ]);

    const summaryPromise = scheduler.run().finally(() => settledSteps.push('run'));
    await cleanupStarted.promise;
    await waitForNextMacrotask();
    releaseCleanup.resolve();
    const summary = await summaryPromise;

    const inFlightResult = summary.results.get('in-flight');
    assert.deepEqual(settledSteps, ['cleanup', 'run']);
    assert.equal(inFlightResult?.status, 'succeeded');
    assert.equal(inFlightResult?.value, 'cleaned-up');
  });
});

describe('continue-on-error mode', () => {
  it('skips direct and transitive dependents while independent branches succeed', async () => {
    const scheduler = createScheduler(
      [
        createFailingTask('broken'),
        createTask('direct', ['broken']),
        createTask('transitive', ['direct']),
        createTask('independent'),
        createTask('independent-child', ['independent']),
      ],
      { failureMode: 'continue-on-error' },
    );

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(collectOutcomes(summary), {
      broken: { status: 'failed', attempts: 1 },
      direct: { status: 'skipped', attempts: 0 },
      transitive: { status: 'skipped', attempts: 0 },
      independent: { status: 'succeeded', attempts: 1 },
      'independent-child': { status: 'succeeded', attempts: 1 },
    });
  });

  it('skips a dependent of two failed tasks exactly once', async () => {
    const scheduler = createScheduler(
      [
        createFailingTask('broken-a'),
        createFailingTask('broken-b'),
        createTask('joined', ['broken-a', 'broken-b']),
      ],
      { failureMode: 'continue-on-error' },
    );
    const runEvents = recordRunEvents(scheduler);

    await scheduler.run();

    const joinedEvents = runEvents.filter((event) => event.taskId === 'joined');
    assert.deepEqual(joinedEvents, [
      { type: 'task:complete', taskId: 'joined', status: 'skipped', attempts: 0 },
    ]);
  });
});

describe('external cancellation', () => {
  const signalSourceCases = [
    {
      signalSource: 'constructor signal',
      runTasks: (tasks: TaskDefinition[], signal: AbortSignal) =>
        createScheduler(tasks, { signal }).run(),
    },
    {
      signalSource: 'run(signal)',
      runTasks: (tasks: TaskDefinition[], signal: AbortSignal) =>
        createScheduler(tasks).run(signal),
    },
  ];

  for (const { signalSource, runTasks } of signalSourceCases) {
    describe(`via ${signalSource}`, () => {
      it('cancels every task without invoking any when already aborted', async () => {
        const invokedTaskIds: string[] = [];
        const recordInvocation = (ctx: TaskContext) => invokedTaskIds.push(ctx.taskId);
        const tasks = [
          { id: 'a', run: recordInvocation },
          { id: 'b', deps: ['a'], run: recordInvocation },
        ];

        const summary = await runTasks(tasks, AbortSignal.abort());

        assert.deepEqual(invokedTaskIds, []);
        assert.equal(summary.succeeded, false);
        assert.deepEqual(collectOutcomes(summary), {
          a: { status: 'cancelled', attempts: 0 },
          b: { status: 'cancelled', attempts: 0 },
        });
      });

      it('settles in-flight and unstarted tasks when aborted mid-run', async () => {
        const abortController = new AbortController();
        const inFlightTaskStarted = createDeferred();
        const tasks: TaskDefinition[] = [
          { id: 'graceful', run: (ctx) => waitForAbort(ctx.signal) },
          {
            id: 'interrupted',
            run: (ctx) => {
              inFlightTaskStarted.resolve();
              return rejectOnAbort(ctx);
            },
          },
          createTask('unstarted', ['graceful']),
        ];

        const summaryPromise = runTasks(tasks, abortController.signal);
        await inFlightTaskStarted.promise;
        abortController.abort();
        const summary = await summaryPromise;

        assert.deepEqual(collectOutcomes(summary), {
          graceful: { status: 'succeeded', attempts: 1 },
          interrupted: { status: 'cancelled', attempts: 1 },
          unstarted: { status: 'cancelled', attempts: 0 },
        });
      });
    });
  }

  it('prevents the invocation when a task:start listener aborts the signal', async () => {
    const abortController = new AbortController();
    let invocationCount = 0;
    const scheduler = createScheduler([
      {
        id: 'a',
        run: () => {
          invocationCount += 1;
        },
      },
    ]);
    scheduler.onEvent((event) => {
      if (event.type === 'task:start') {
        abortController.abort();
      }
    });

    const summary = await scheduler.run(abortController.signal);

    assert.equal(invocationCount, 0);
    assert.deepEqual(collectOutcomes(summary), { a: { status: 'cancelled', attempts: 0 } });
  });
});

describe('events', () => {
  it('emits the full stream for retried, failed, skipped, and succeeded tasks', async () => {
    const taskError = new Error('broken');
    const scheduler = createScheduler(
      [
        {
          id: 'a-broken',
          retry: { maxRetries: 1 },
          run: () => {
            throw taskError;
          },
        },
        createTask('b-dependent', ['a-broken']),
        createTask('c-independent'),
      ],
      { concurrency: 1, failureMode: 'continue-on-error' },
    );
    const runEvents = recordRunEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(runEvents, [
      { type: 'task:start', taskId: 'a-broken', attempt: 1 },
      { type: 'task:retry', taskId: 'a-broken', attempt: 1, error: taskError },
      { type: 'task:start', taskId: 'a-broken', attempt: 2 },
      { type: 'task:complete', taskId: 'a-broken', status: 'failed', attempts: 2 },
      { type: 'task:complete', taskId: 'b-dependent', status: 'skipped', attempts: 0 },
      { type: 'task:start', taskId: 'c-independent', attempt: 1 },
      { type: 'task:complete', taskId: 'c-independent', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('emits only task:complete for a task cancelled before it starts', async () => {
    const scheduler = createScheduler([createTask('a')]);
    const runEvents = recordRunEvents(scheduler);

    await scheduler.run(AbortSignal.abort());

    assert.deepEqual(runEvents, [
      { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
    ]);
  });

  it('unsubscribes only the given listener, idempotently', async () => {
    const scheduler = createScheduler([createTask('a')]);
    const removedListenerEvents: RunEvent[] = [];
    const unsubscribe = scheduler.onEvent((event) => removedListenerEvents.push(event));
    const remainingListenerEvents = recordRunEvents(scheduler);

    unsubscribe();
    unsubscribe();
    await scheduler.run();

    assert.equal(removedListenerEvents.length, 0);
    assert.equal(remainingListenerEvents.length, 2);
  });

  it('isolates the run and other listeners from a throwing listener', async () => {
    const scheduler = createScheduler([createTask('a')]);
    scheduler.onEvent(() => {
      throw new Error('listener failure');
    });
    const runEvents = recordRunEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(
      runEvents.map((event) => event.type),
      ['task:start', 'task:complete'],
    );
  });
});

describe('reuse', () => {
  it('runs again with fresh state after a failed run', async () => {
    let invocationCount = 0;
    const scheduler = createScheduler([
      {
        id: 'a',
        run: () => {
          invocationCount += 1;
          if (invocationCount === 1) {
            throw new Error('first run failure');
          }
        },
      },
      createTask('b', ['a']),
    ]);

    const firstSummary = await scheduler.run();
    const secondSummary = await scheduler.run();

    assert.deepEqual(collectOutcomes(firstSummary), {
      a: { status: 'failed', attempts: 1 },
      b: { status: 'cancelled', attempts: 0 },
    });
    assert.deepEqual(collectOutcomes(secondSummary), {
      a: { status: 'succeeded', attempts: 1 },
      b: { status: 'succeeded', attempts: 1 },
    });
    assert.deepEqual(firstSummary.order, ['a']);
    assert.deepEqual(secondSummary.order, ['a', 'b']);
  });
});

interface Deferred {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
}

interface TaskOutcome {
  readonly status: TerminalTaskStatus;
  readonly attempts: number;
}

function createScheduler(
  tasks: readonly TaskDefinition[],
  options?: SchedulerOptions,
): DagScheduler {
  const scheduler = new DagScheduler(options);
  for (const task of tasks) {
    scheduler.addTask(task);
  }
  return scheduler;
}

function createTask(id: string, deps: readonly string[] = []): TaskDefinition {
  return { id, deps, run: () => `${id}-output` };
}

function createFailingTask(id: string): TaskDefinition {
  return {
    id,
    run: () => {
      throw new Error(`${id} failure`);
    },
  };
}

function failFirstAttempt(ctx: TaskContext): string {
  if (ctx.attempt === 1) {
    throw new Error('first attempt failure');
  }
  return `attempt-${ctx.attempt}-output`;
}

async function rejectOnAbort(ctx: TaskContext): Promise<never> {
  await waitForAbort(ctx.signal);
  throw new Error('interrupted by abort');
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

function waitForNextMacrotask(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function createDeferred(): Deferred {
  let resolveDeferred!: () => void;
  const promise = new Promise<void>((resolve) => {
    resolveDeferred = resolve;
  });
  return { promise, resolve: resolveDeferred };
}

function recordRunEvents(scheduler: DagScheduler): RunEvent[] {
  const runEvents: RunEvent[] = [];
  scheduler.onEvent((event) => runEvents.push(event));
  return runEvents;
}

function listStartedTaskIds(runEvents: readonly RunEvent[]): string[] {
  return runEvents.filter((event) => event.type === 'task:start').map((event) => event.taskId);
}

function collectOutcomes(summary: RunSummary): Record<string, TaskOutcome> {
  const outcomesByTaskId: Record<string, TaskOutcome> = {};
  for (const [id, { status, attempts }] of summary.results) {
    outcomesByTaskId[id] = { status, attempts };
  }
  return outcomesByTaskId;
}

function captureThrownError(operation: () => void): unknown {
  try {
    operation();
  } catch (error) {
    return error;
  }
  return assert.fail('expected the operation to throw');
}
