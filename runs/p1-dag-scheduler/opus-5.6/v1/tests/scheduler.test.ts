import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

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
import type {
  FailureMode,
  RetryPolicy,
  RunEvent,
  RunSummary,
  TaskContext,
  TaskDefinition,
  TerminalTaskStatus,
} from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (error: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, durationMs);
  });
}

/** Lets every already queued promise callback run. */
function flushPromiseCallbacks(): Promise<void> {
  return sleep(0);
}

function defineTask(id: string, deps: readonly string[] = []): TaskDefinition<string> {
  return { id, deps, run: () => id };
}

function recordEvents(scheduler: DagScheduler): RunEvent[] {
  const events: RunEvent[] = [];
  scheduler.onEvent((event) => {
    events.push(event);
  });
  return events;
}

function listStartedTaskIds(events: readonly RunEvent[]): string[] {
  return events.filter((event) => event.type === 'task:start').map((event) => event.taskId);
}

function getStatuses(summary: RunSummary): Record<string, TerminalTaskStatus> {
  return Object.fromEntries([...summary.results].map(([id, result]) => [id, result.status]));
}

function getAttempts(summary: RunSummary): Record<string, number> {
  return Object.fromEntries([...summary.results].map(([id, result]) => [id, result.attempts]));
}

/** Checks that each task completed exactly once, with the outcome in the summary. */
function assertCompletionsMatchSummary(events: readonly RunEvent[], summary: RunSummary): void {
  const completions = events
    .filter((event) => event.type === 'task:complete')
    .map(({ taskId, status, attempts }) => ({ taskId, status, attempts }))
    .sort((left, right) => (left.taskId < right.taskId ? -1 : 1));
  const expectedCompletions = [...summary.results.values()]
    .map(({ id, status, attempts }) => ({ taskId: id, status, attempts }))
    .sort((left, right) => (left.taskId < right.taskId ? -1 : 1));

  assert.deepEqual(completions, expectedCompletions);
}

const BLANK_TASK_IDS = ['', '   '];

const INVALID_RETRY_POLICIES: readonly RetryPolicy[] = [
  { maxRetries: -1 },
  { maxRetries: 1.5 },
  { maxRetries: NaN },
  { maxRetries: Infinity },
  { maxRetries: 1, delayMs: -1 },
  { maxRetries: 1, delayMs: NaN },
  { maxRetries: 1, delayMs: Infinity },
];

describe('errors', () => {
  const errorCases: ReadonlyArray<{ name: string; error: SchedulerError }> = [
    { name: 'SchedulerError', error: new SchedulerError('message') },
    { name: 'DuplicateTaskError', error: new DuplicateTaskError('a') },
    { name: 'UnknownDependencyError', error: new UnknownDependencyError('a', 'b') },
    { name: 'CycleDetectedError', error: new CycleDetectedError(['a', 'a']) },
    { name: 'InvalidConfigError', error: new InvalidConfigError('id', 'message') },
  ];

  for (const { name, error } of errorCases) {
    it(name + ' extends SchedulerError and carries its class name', () => {
      assert.ok(error instanceof Error);
      assert.ok(error instanceof SchedulerError);
      assert.equal(error.name, name);
    });
  }
});

describe('validateGraph', () => {
  for (const blankTaskId of BLANK_TASK_IDS) {
    it('rejects the blank id ' + JSON.stringify(blankTaskId), () => {
      assert.throws(() => validateGraph([defineTask(blankTaskId)]), {
        name: 'InvalidConfigError',
        field: 'id',
      });
    });
  }

  it('rejects a duplicate id', () => {
    assert.throws(() => validateGraph([defineTask('a'), defineTask('a')]), {
      name: 'DuplicateTaskError',
      taskId: 'a',
    });
  });

  for (const { maxRetries, delayMs } of INVALID_RETRY_POLICIES) {
    it('rejects maxRetries ' + maxRetries + ' with delayMs ' + delayMs, () => {
      const task = { ...defineTask('a'), retry: { maxRetries, delayMs } };

      assert.throws(() => validateGraph([task]), { name: 'InvalidConfigError', field: 'retry' });
    });
  }

  it('rejects an unknown dependency', () => {
    assert.throws(() => validateGraph([defineTask('a'), defineTask('b', ['a', 'missing'])]), {
      name: 'UnknownDependencyError',
      taskId: 'b',
      dependencyId: 'missing',
    });
  });

  it('reports a self-loop as a cycle', () => {
    assert.throws(() => validateGraph([defineTask('a', ['a'])]), {
      name: 'CycleDetectedError',
      cycle: ['a', 'a'],
    });
  });

  it('reports only the tasks that form a multi-node cycle', () => {
    const depsByTaskId = new Map([
      ['entry', ['root', 'a']],
      ['root', []],
      ['a', ['root', 'b']],
      ['b', ['c']],
      ['c', ['a']],
    ]);
    const tasks = [...depsByTaskId].map(([id, deps]) => defineTask(id, deps));

    assert.throws(
      () => validateGraph(tasks),
      (error: unknown) => {
        assert.ok(error instanceof CycleDetectedError);
        const { cycle } = error;

        assert.equal(cycle.length, 4);
        assert.equal(cycle[0], cycle[3]);
        assert.deepEqual([...new Set(cycle)].sort(), ['a', 'b', 'c']);
        for (let index = 0; index < cycle.length - 1; index += 1) {
          const deps: readonly string[] = depsByTaskId.get(cycle[index]!)!;
          assert.ok(deps.includes(cycle[index + 1]!), 'each task depends on the next one');
        }
        return true;
      },
    );
  });
});

describe('topologicalSort', () => {
  it('picks the smallest available id by plain string comparison', () => {
    const tasks = ['a', 'task2', 'B', 'task10'].map((id) => defineTask(id));

    assert.deepEqual(topologicalSort(tasks), ['B', 'a', 'task10', 'task2']);
  });

  it('considers newly available tasks before larger ids that were already available', () => {
    const tasks = [defineTask('d'), defineTask('b', ['c']), defineTask('c'), defineTask('a', ['d'])];

    assert.deepEqual(topologicalSort(tasks), ['c', 'b', 'd', 'a']);
  });

  it('lists a task with repeated deps once', () => {
    const tasks = [defineTask('a', ['b', 'b']), defineTask('b')];

    assert.deepEqual(topologicalSort(tasks), ['b', 'a']);
  });

  it('validates the graph first', () => {
    assert.throws(() => topologicalSort([defineTask('a', ['missing'])]), UnknownDependencyError);
  });
});

describe('DagScheduler configuration', () => {
  for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
    it('rejects concurrency ' + concurrency, () => {
      assert.throws(() => new DagScheduler({ concurrency }), {
        name: 'InvalidConfigError',
        field: 'concurrency',
      });
    });
  }

  it('rejects an unknown failure mode', () => {
    const failureMode = 'ignore' as FailureMode;

    assert.throws(() => new DagScheduler({ failureMode }), {
      name: 'InvalidConfigError',
      field: 'failureMode',
    });
  });

  for (const blankTaskId of BLANK_TASK_IDS) {
    it('addTask rejects the blank id ' + JSON.stringify(blankTaskId), () => {
      assert.throws(() => new DagScheduler().addTask(defineTask(blankTaskId)), {
        name: 'InvalidConfigError',
        field: 'id',
      });
    });
  }

  it('addTask rejects a duplicate id', () => {
    const scheduler = new DagScheduler().addTask(defineTask('a'));

    assert.throws(() => scheduler.addTask(defineTask('a')), {
      name: 'DuplicateTaskError',
      taskId: 'a',
    });
  });

  it('addTask rejects an invalid retry policy', () => {
    const task = { ...defineTask('a'), retry: { maxRetries: -1 } };

    assert.throws(() => new DagScheduler().addTask(task), {
      name: 'InvalidConfigError',
      field: 'retry',
    });
  });

  it('addTask returns the scheduler for chaining', () => {
    const scheduler = new DagScheduler();

    assert.equal(scheduler.addTask(defineTask('a')), scheduler);
  });

  it('validate accepts dependencies registered after their dependents', () => {
    const scheduler = new DagScheduler().addTask(defineTask('a', ['b'])).addTask(defineTask('b'));

    scheduler.validate();
  });

  it('an invalid graph fails validate and rejects run without executing any task', async () => {
    const scheduler = new DagScheduler()
      .addTask(defineTask('independent'))
      .addTask(defineTask('a', ['b']))
      .addTask(defineTask('b', ['a']));
    const events = recordEvents(scheduler);

    assert.throws(() => scheduler.validate(), CycleDetectedError);
    await assert.rejects(scheduler.run(), CycleDetectedError);
    assert.deepEqual(events, []);
  });
});

describe('dependency resolution', () => {
  it('resolves an empty graph immediately', async () => {
    const summary = await new DagScheduler().run();

    assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
  });

  it('passes only the direct dependency along a linear chain', async () => {
    const receivedResults = new Map<string, ReadonlyMap<string, unknown>>();
    const runAndRecord = (ctx: TaskContext): string => {
      receivedResults.set(ctx.taskId, new Map(ctx.results));
      return ctx.taskId + '-value';
    };
    const scheduler = new DagScheduler()
      .addTask({ id: 'c', deps: ['b'], run: runAndRecord })
      .addTask({ id: 'b', deps: ['a'], run: runAndRecord })
      .addTask({ id: 'a', run: runAndRecord });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['a', 'b', 'c']);
    assert.deepEqual(receivedResults.get('a'), new Map());
    assert.deepEqual(receivedResults.get('b'), new Map([['a', 'a-value']]));
    assert.deepEqual(receivedResults.get('c'), new Map([['b', 'b-value']]));
  });

  it('runs the join of a diamond after both branches', async () => {
    const leftBranch = createDeferred<number>();
    const rightBranch = createDeferred<number>();
    let joinResults: ReadonlyMap<string, unknown> | undefined;
    const scheduler = new DagScheduler()
      .addTask({ id: 'source', run: () => 1 })
      .addTask({ id: 'left', deps: ['source'], run: () => leftBranch.promise })
      .addTask({ id: 'right', deps: ['source'], run: () => rightBranch.promise })
      .addTask({
        id: 'join',
        deps: ['left', 'right'],
        run: (ctx) => {
          joinResults = ctx.results;
        },
      });
    const running = scheduler.run();

    rightBranch.resolve(3);
    await flushPromiseCallbacks();
    assert.ok(joinResults === undefined, 'join waits for the left branch');

    leftBranch.resolve(2);
    const summary = await running;

    assert.deepEqual(joinResults, new Map([['left', 2], ['right', 3]]));
    assert.deepEqual(summary.order, ['source', 'right', 'left', 'join']);
  });

  it('collects every fan-out branch at the fan-in, including undefined values', async () => {
    const branchIds = ['branch0', 'branch1', 'branch2', 'branch3'];
    const scheduler = new DagScheduler().addTask({ id: 'source', run: () => 10 });
    for (const [branchIndex, branchId] of branchIds.entries()) {
      scheduler.addTask({
        id: branchId,
        deps: ['source'],
        run: async (ctx) => {
          return branchIndex === 0 ? undefined : (ctx.results.get('source') as number) + branchIndex;
        },
      });
    }
    scheduler.addTask({ id: 'sink', deps: branchIds, run: (ctx) => [...ctx.results] });

    const summary = await scheduler.run();

    const sinkEntries = summary.results.get('sink')?.value as Array<[string, unknown]>;
    assert.deepEqual(
      new Map(sinkEntries),
      new Map([['branch0', undefined], ['branch1', 11], ['branch2', 12], ['branch3', 13]]),
    );
  });

  it('treats a repeated dependency as one', async () => {
    const scheduler = new DagScheduler()
      .addTask(defineTask('a'))
      .addTask({ id: 'b', deps: ['a', 'a'], run: (ctx) => [...ctx.results] });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.deepEqual(listStartedTaskIds(events), ['a', 'b']);
    assert.deepEqual(summary.results.get('b')?.value, [['a', 'a']]);
  });
});

describe('concurrency and dispatch', () => {
  it('never exceeds the concurrency limit, and uses all of it', async () => {
    let activeCount = 0;
    let peakActiveCount = 0;
    const scheduler = new DagScheduler({ concurrency: 3 });
    for (let taskIndex = 0; taskIndex < 12; taskIndex += 1) {
      scheduler.addTask({
        id: 'task' + taskIndex,
        run: async () => {
          activeCount += 1;
          peakActiveCount = Math.max(peakActiveCount, activeCount);
          await flushPromiseCallbacks();
          activeCount -= 1;
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(peakActiveCount, 3);
  });

  it('starts every ready task at once by default', async () => {
    const release = createDeferred();
    const scheduler = new DagScheduler();
    for (const id of ['c', 'a', 'b']) {
      scheduler.addTask({ id, run: () => release.promise });
    }
    const events = recordEvents(scheduler);
    const running = scheduler.run();

    await flushPromiseCallbacks();
    assert.deepEqual(listStartedTaskIds(events), ['a', 'b', 'c']);

    release.resolve();
    await running;
  });

  it('starts the smallest ready id whenever a slot frees up', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask(defineTask('c'))
      .addTask(defineTask('b'))
      .addTask(defineTask('aa', ['a']))
      .addTask(defineTask('a'));
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStartedTaskIds(events), ['a', 'aa', 'b', 'c']);
  });

  it('keeps the slot of a task that waits for its retry', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs: 10 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            throw new Error('first attempt fails');
          }
        },
      })
      .addTask(defineTask('b'));
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStartedTaskIds(events), ['a', 'a', 'b']);
  });
});

describe('retries', () => {
  it('succeeds on a later attempt, numbering attempts from 1', async () => {
    const attemptNumbers: number[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'flaky',
      retry: { maxRetries: 5 },
      run: (ctx) => {
        attemptNumbers.push(ctx.attempt);
        if (ctx.attempt < 3) {
          throw new Error('not yet');
        }
        return 'done';
      },
    });

    const summary = await scheduler.run();

    assert.deepEqual(attemptNumbers, [1, 2, 3]);
    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.get('flaky')?.attempts, 3);
    assert.equal(summary.results.get('flaky')?.value, 'done');
  });

  it('fails with the last error once retries are exhausted', async () => {
    const attemptErrors = [new Error('first'), new Error('second'), new Error('third')];
    const scheduler = new DagScheduler().addTask({
      id: 'broken',
      retry: { maxRetries: 2 },
      run: async (ctx) => {
        throw attemptErrors[ctx.attempt - 1];
      },
    });

    const summary = await scheduler.run();

    const brokenResult = summary.results.get('broken');
    assert.equal(summary.succeeded, false);
    assert.equal(brokenResult?.status, 'failed');
    assert.equal(brokenResult?.attempts, 3);
    assert.equal(brokenResult?.error, attemptErrors[2]);
    assert.deepEqual(summary.order, ['broken']);
  });

  it('waits delayMs between attempts', async () => {
    const delayMs = 20;
    const attemptTimes: number[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'flaky',
      retry: { maxRetries: 1, delayMs },
      run: (ctx) => {
        attemptTimes.push(performance.now());
        if (ctx.attempt === 1) {
          throw new Error('first attempt fails');
        }
      },
    });

    await scheduler.run();

    const [firstAttemptTime, secondAttemptTime] = attemptTimes;
    // Timers may fire up to a millisecond early.
    assert.ok(secondAttemptTime! - firstAttemptTime! >= delayMs - 1);
  });

  // The second delay is above the longest timer the runtime supports.
  for (const delayMs of [60_000, 2 ** 31]) {
    it('keeps waiting for a delay of ' + delayMs + ' ms until an abort cancels it', async () => {
      const abortController = new AbortController();
      const scheduler = new DagScheduler().addTask({
        id: 'waiting',
        retry: { maxRetries: 3, delayMs },
        run: () => {
          throw new Error('always fails');
        },
      });
      const events = recordEvents(scheduler);
      const running = scheduler.run(abortController.signal);

      await sleep(20);
      assert.deepEqual(listStartedTaskIds(events), ['waiting']);

      abortController.abort();
      const summary = await running;

      assert.deepEqual(getStatuses(summary), { waiting: 'cancelled' });
      assert.deepEqual(getAttempts(summary), { waiting: 1 });
      assert.deepEqual(summary.order, []);
      assert.deepEqual(listStartedTaskIds(events), ['waiting']);
      assertCompletionsMatchSummary(events, summary);
    });
  }
});

describe('fail-fast mode', () => {
  it('aborts in-flight tasks, cancels unstarted ones and waits for cleanup', async () => {
    const failure = new Error('failure');
    const failingTask = createDeferred();
    const resolvingTask = createDeferred<string>();
    const rejectingTask = createDeferred();
    const inFlightSignals: AbortSignal[] = [];
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({ id: 'failing', run: () => failingTask.promise })
      .addTask({
        id: 'inflight-resolving',
        run: (ctx) => {
          inFlightSignals.push(ctx.signal);
          return resolvingTask.promise;
        },
      })
      .addTask({
        id: 'inflight-rejecting',
        retry: { maxRetries: 2 },
        run: (ctx) => {
          inFlightSignals.push(ctx.signal);
          return rejectingTask.promise;
        },
      })
      .addTask(defineTask('unstarted-dependent', ['inflight-resolving']))
      .addTask(defineTask('unstarted-independent'));
    const events = recordEvents(scheduler);
    let runSettled = false;
    const running = scheduler.run().finally(() => {
      runSettled = true;
    });

    await flushPromiseCallbacks();
    assert.deepEqual(inFlightSignals.map((signal) => signal.aborted), [false, false]);

    failingTask.reject(failure);
    await flushPromiseCallbacks();
    assert.deepEqual(inFlightSignals.map((signal) => signal.aborted), [true, true]);

    rejectingTask.reject(new Error('stopped by abort'));
    await flushPromiseCallbacks();
    assert.ok(!runSettled, 'run waits for the last in-flight task');

    resolvingTask.resolve('cleaned up');
    const summary = await running;

    assert.equal(summary.succeeded, false);
    assert.deepEqual(getStatuses(summary), {
      failing: 'failed',
      'inflight-resolving': 'succeeded',
      'inflight-rejecting': 'cancelled',
      'unstarted-dependent': 'cancelled',
      'unstarted-independent': 'cancelled',
    });
    assert.deepEqual(getAttempts(summary), {
      failing: 1,
      'inflight-resolving': 1,
      'inflight-rejecting': 1,
      'unstarted-dependent': 0,
      'unstarted-independent': 0,
    });
    assert.equal(summary.results.get('failing')?.error, failure);
    assert.equal(summary.results.get('inflight-resolving')?.value, 'cleaned up');
    assert.deepEqual(summary.order, ['failing', 'inflight-resolving']);
    assertCompletionsMatchSummary(events, summary);
  });
});

describe('continue-on-error mode', () => {
  it('skips direct and transitive dependents while independent branches succeed', async () => {
    const independentTask = createDeferred();
    let independentSignal: AbortSignal | undefined;
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({
        id: 'failing',
        run: () => {
          throw new Error('failure');
        },
      })
      .addTask(defineTask('direct', ['failing']))
      .addTask(defineTask('transitive', ['direct']))
      .addTask({
        id: 'independent',
        run: (ctx) => {
          independentSignal = ctx.signal;
          return independentTask.promise;
        },
      })
      .addTask(defineTask('independent-dependent', ['independent']))
      .addTask(defineTask('mixed', ['independent', 'transitive']));
    const events = recordEvents(scheduler);
    const running = scheduler.run();

    await flushPromiseCallbacks();
    independentTask.resolve();
    const summary = await running;

    assert.equal(independentSignal?.aborted, false);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(getStatuses(summary), {
      failing: 'failed',
      direct: 'skipped',
      transitive: 'skipped',
      independent: 'succeeded',
      'independent-dependent': 'succeeded',
      mixed: 'skipped',
    });
    assert.deepEqual(getAttempts(summary), {
      failing: 1,
      direct: 0,
      transitive: 0,
      independent: 1,
      'independent-dependent': 1,
      mixed: 0,
    });
    assert.deepEqual(summary.order, ['failing', 'independent', 'independent-dependent']);
    assertCompletionsMatchSummary(events, summary);
  });
});

describe('external cancellation', () => {
  // Both signals are always supplied, and only one of them aborts.
  for (const abortedSource of ['constructor', 'run'] as const) {
    describe('through the ' + abortedSource + ' signal', () => {
      it('starts nothing when already aborted', async () => {
        const controllers = { constructor: new AbortController(), run: new AbortController() };
        const scheduler = new DagScheduler({ signal: controllers.constructor.signal })
          .addTask(defineTask('a'))
          .addTask(defineTask('b', ['a']));
        const events = recordEvents(scheduler);

        controllers[abortedSource].abort();
        const summary = await scheduler.run(controllers.run.signal);

        assert.equal(summary.succeeded, false);
        assert.deepEqual(getStatuses(summary), { a: 'cancelled', b: 'cancelled' });
        assert.deepEqual(getAttempts(summary), { a: 0, b: 0 });
        assert.deepEqual(summary.order, []);
        assert.deepEqual(listStartedTaskIds(events), []);
        assertCompletionsMatchSummary(events, summary);
      });

      it('cancels unstarted tasks and waits for in-flight ones when aborted mid-run', async () => {
        const controllers = { constructor: new AbortController(), run: new AbortController() };
        const resolvingTask = createDeferred();
        const scheduler = new DagScheduler({
          signal: controllers.constructor.signal,
          failureMode: 'continue-on-error',
        })
          .addTask({
            id: 'rejecting',
            retry: { maxRetries: 2 },
            run: (ctx) => {
              return new Promise((_resolve, reject) => {
                ctx.signal.addEventListener('abort', () => reject(new Error('stopped by abort')));
              });
            },
          })
          .addTask({ id: 'resolving', run: () => resolvingTask.promise })
          .addTask(defineTask('unstarted', ['resolving']));
        const events = recordEvents(scheduler);
        const running = scheduler.run(controllers.run.signal);

        await flushPromiseCallbacks();
        controllers[abortedSource].abort();
        await flushPromiseCallbacks();
        resolvingTask.resolve();
        const summary = await running;

        assert.equal(summary.succeeded, false);
        assert.deepEqual(getStatuses(summary), {
          rejecting: 'cancelled',
          resolving: 'succeeded',
          unstarted: 'cancelled',
        });
        assert.deepEqual(getAttempts(summary), { rejecting: 1, resolving: 1, unstarted: 0 });
        assert.deepEqual(summary.order, ['resolving']);
        assertCompletionsMatchSummary(events, summary);
      });
    });
  }
});

describe('events', () => {
  it('emits starts, retries and completions around each invocation', async () => {
    const firstAttemptError = new Error('first attempt fails');
    const timeline: unknown[] = [];
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          timeline.push('run a ' + ctx.attempt);
          if (ctx.attempt === 1) {
            throw firstAttemptError;
          }
        },
      })
      .addTask({
        id: 'b',
        deps: ['a'],
        run: () => {
          timeline.push('run b');
        },
      });
    scheduler.onEvent((event) => {
      timeline.push(event);
    });

    await scheduler.run();

    assert.deepEqual(timeline, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      'run a 1',
      { type: 'task:retry', taskId: 'a', attempt: 1, error: firstAttemptError },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      'run a 2',
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'task:start', taskId: 'b', attempt: 1 },
      'run b',
      { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('unsubscribes only the given listener, and tolerates repeated calls', async () => {
    const removedListenerEvents: RunEvent[] = [];
    const scheduler = new DagScheduler().addTask(defineTask('a'));
    const unsubscribe = scheduler.onEvent((event) => {
      removedListenerEvents.push(event);
    });
    const remainingListenerEvents = recordEvents(scheduler);

    unsubscribe();
    unsubscribe();
    await scheduler.run();

    assert.deepEqual(removedListenerEvents, []);
    assert.equal(remainingListenerEvents.length, 2);
  });

  it('isolates the run and other listeners from a listener that throws', async () => {
    const scheduler = new DagScheduler();
    scheduler.onEvent(() => {
      throw new Error('listener failure');
    });
    const events = recordEvents(scheduler);
    scheduler
      .addTask({
        id: 'a',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            throw new Error('first attempt fails');
          }
        },
      })
      .addTask(defineTask('b', ['a']));

    const summary = await scheduler.run();

    assert.deepEqual(getStatuses(summary), { a: 'succeeded', b: 'succeeded' });
    assert.deepEqual(getAttempts(summary), { a: 2, b: 1 });
    assertCompletionsMatchSummary(events, summary);
  });

  describe('when a listener aborts the run on task:complete', () => {
    function abortOnFirstCompletion(scheduler: DagScheduler): AbortSignal {
      const abortController = new AbortController();
      scheduler.onEvent((event) => {
        if (event.type === 'task:complete') {
          abortController.abort();
        }
      });
      return abortController.signal;
    }

    it('completes each task once after a success', async () => {
      const inFlightTask = createDeferred();
      const scheduler = new DagScheduler()
        .addTask(defineTask('first'))
        .addTask(defineTask('dependent', ['first']))
        .addTask({ id: 'inflight', run: () => inFlightTask.promise });
      const signal = abortOnFirstCompletion(scheduler);
      const events = recordEvents(scheduler);
      const running = scheduler.run(signal);

      await flushPromiseCallbacks();
      inFlightTask.resolve();
      const summary = await running;

      assert.deepEqual(getStatuses(summary), {
        first: 'succeeded',
        dependent: 'cancelled',
        inflight: 'succeeded',
      });
      assertCompletionsMatchSummary(events, summary);
    });

    it('completes each task once after a failure that skips dependents', async () => {
      const scheduler = new DagScheduler({ concurrency: 1, failureMode: 'continue-on-error' })
        .addTask({
          id: 'failing',
          run: () => {
            throw new Error('failure');
          },
        })
        .addTask(defineTask('dependent', ['failing']))
        .addTask(defineTask('transitive', ['dependent']))
        .addTask(defineTask('independent'));
      // "dependent" is not ready, so "failing" is the smallest ready id.
      const signal = abortOnFirstCompletion(scheduler);
      const events = recordEvents(scheduler);

      const summary = await scheduler.run(signal);

      assert.deepEqual(listStartedTaskIds(events), ['failing']);
      assert.equal(summary.results.size, 4);
      assert.equal(summary.results.get('independent')?.status, 'cancelled');
      assertCompletionsMatchSummary(events, summary);
    });
  });
});

describe('repeated runs', () => {
  it('starts each run from fresh state', async () => {
    let invocationCount = 0;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run: () => {
          invocationCount += 1;
          if (invocationCount === 1) {
            throw new Error('first run fails');
          }
          return invocationCount;
        },
      })
      .addTask(defineTask('b', ['a']));

    const firstSummary = await scheduler.run();
    const secondSummary = await scheduler.run();

    assert.deepEqual(getStatuses(firstSummary), { a: 'failed', b: 'cancelled' });
    assert.deepEqual(firstSummary.order, ['a']);
    assert.deepEqual(getStatuses(secondSummary), { a: 'succeeded', b: 'succeeded' });
    assert.deepEqual(getAttempts(secondSummary), { a: 1, b: 1 });
    assert.equal(secondSummary.results.get('a')?.value, 2);
    assert.deepEqual(secondSummary.order, ['a', 'b']);
  });

  it('keeps overlapping runs independent when one is aborted', async () => {
    const release = createDeferred();
    const abortController = new AbortController();
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({ id: 'a', run: () => release.promise })
      .addTask(defineTask('b', ['a']));
    const abortedRun = scheduler.run(abortController.signal);
    const untouchedRun = scheduler.run();

    await flushPromiseCallbacks();
    abortController.abort();
    release.resolve();
    const [abortedSummary, untouchedSummary] = await Promise.all([abortedRun, untouchedRun]);

    assert.deepEqual(getStatuses(abortedSummary), { a: 'succeeded', b: 'cancelled' });
    assert.deepEqual(getStatuses(untouchedSummary), { a: 'succeeded', b: 'succeeded' });
  });
});

describe('long dependency chains', () => {
  const CHAIN_LENGTH = 30_000;

  /** Registers dependents first, so that validation walks the whole chain at once. */
  function addTaskChain(scheduler: DagScheduler, runFirstTask: () => number): void {
    for (let position = CHAIN_LENGTH - 1; position > 0; position -= 1) {
      const previousId = 'task' + (position - 1);
      scheduler.addTask({
        id: 'task' + position,
        deps: [previousId],
        run: (ctx) => (ctx.results.get(previousId) as number) + 1,
      });
    }
    scheduler.addTask({ id: 'task0', run: runFirstTask });
  }

  it('runs to the end without exhausting the call stack', async () => {
    const scheduler = new DagScheduler();
    addTaskChain(scheduler, () => 1);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.get('task' + (CHAIN_LENGTH - 1))?.value, CHAIN_LENGTH);
  });

  it('skips every transitive dependent without exhausting the call stack', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' });
    addTaskChain(scheduler, () => {
      throw new Error('failure');
    });

    const summary = await scheduler.run();

    const skippedResults = [...summary.results.values()].filter(({ status }) => status === 'skipped');
    assert.equal(skippedResults.length, CHAIN_LENGTH - 1);
  });
});
