import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler, topologicalSort, validateGraph } from '../src/index.ts';
import type {
  FailureMode,
  RetryPolicy,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
} from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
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

/** Lets every pending microtask run before continuing. */
function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function defineTask(id: string, deps: readonly string[] = []): TaskDefinition<string> {
  return { id, deps, run: () => `${id}-value` };
}

function getResult(summary: RunSummary, taskId: string): TaskResult {
  const result = summary.results.get(taskId);
  assert.ok(result, `missing result for task "${taskId}"`);

  return result;
}

/** Maps every task ID to "<status>:<attempts>". */
function describeOutcomes(summary: RunSummary): Record<string, string> {
  const outcomes: Record<string, string> = {};
  for (const [taskId, result] of summary.results) {
    outcomes[taskId] = `${result.status}:${result.attempts}`;
  }

  return outcomes;
}

function recordEvents(scheduler: DagScheduler): RunEvent[] {
  const events: RunEvent[] = [];
  scheduler.onEvent((event) => {
    events.push(event);
  });

  return events;
}

function listCompletedTaskIds(events: readonly RunEvent[]): string[] {
  return events.filter((event) => event.type === 'task:complete').map((event) => event.taskId);
}

const invalidRetryPolicies: readonly RetryPolicy[] = [
  { maxRetries: -1 },
  { maxRetries: 1.5 },
  { maxRetries: Infinity },
  { maxRetries: 1, delayMs: -1 },
  { maxRetries: 1, delayMs: Infinity },
];

describe('graph', () => {
  describe('validateGraph', () => {
    it('rejects a blank task ID', () => {
      assert.throws(() => validateGraph([defineTask('  ')]), {
        name: 'InvalidConfigError',
        field: 'id',
      });
    });

    it('rejects a duplicate task ID', () => {
      assert.throws(() => validateGraph([defineTask('a'), defineTask('a')]), {
        name: 'DuplicateTaskError',
        taskId: 'a',
      });
    });

    it('rejects an unknown dependency', () => {
      assert.throws(() => validateGraph([defineTask('a', ['missing'])]), {
        name: 'UnknownDependencyError',
        taskId: 'a',
        dependencyId: 'missing',
      });
    });

    it('rejects invalid retry policies', () => {
      for (const retry of invalidRetryPolicies) {
        assert.throws(() => validateGraph([{ ...defineTask('a'), retry }]), {
          name: 'InvalidConfigError',
          field: 'retry',
        });
      }
    });

    it('reports a self-dependency as a cycle', () => {
      assert.throws(() => validateGraph([defineTask('a', ['a'])]), {
        name: 'CycleDetectedError',
        cycle: ['a', 'a'],
      });
    });

    it('reports a multi-node cycle in dependency direction', () => {
      const tasks = [defineTask('a', ['b']), defineTask('b', ['c']), defineTask('c', ['a'])];

      assert.throws(() => validateGraph(tasks), {
        name: 'CycleDetectedError',
        cycle: ['a', 'b', 'c', 'a'],
      });
    });

    it('excludes the path leading into a cycle', () => {
      const tasks = [defineTask('entry', ['a']), defineTask('a', ['b']), defineTask('b', ['a'])];

      assert.throws(() => validateGraph(tasks), {
        name: 'CycleDetectedError',
        cycle: ['a', 'b', 'a'],
      });
    });
  });

  describe('topologicalSort', () => {
    it('picks the lexicographically smallest ready task', () => {
      const tasks = [
        defineTask('z'),
        defineTask('b', ['z']),
        defineTask('c'),
        defineTask('a', ['c']),
        defineTask('B'),
      ];

      const order = topologicalSort(tasks);

      assert.deepEqual(order, ['B', 'c', 'a', 'z', 'b']);
    });

    it('rejects an invalid graph', () => {
      assert.throws(() => topologicalSort([defineTask('a', ['a'])]), {
        name: 'CycleDetectedError',
      });
    });
  });

  describe('deep graphs', () => {
    it('validates, sorts and detects a closing cycle in a 20k-task chain', () => {
      const chainLength = 20_000;
      const taskIds = Array.from({ length: chainLength }, (_, index) => `task-${index}`);
      const chain = taskIds.map((id, index) => {
        const nextId = taskIds[index + 1];
        return defineTask(id, nextId === undefined ? [] : [nextId]);
      });
      const closedChain = [...chain.slice(0, -1), defineTask(`task-${chainLength - 1}`, ['task-0'])];

      const order = topologicalSort(chain);

      assert.deepEqual(order, [...taskIds].reverse());
      assert.throws(() => validateGraph(closedChain), {
        name: 'CycleDetectedError',
        cycle: [...taskIds, 'task-0'],
      });
    });
  });
});

describe('DagScheduler', () => {
  describe('configuration', () => {
    it('rejects an invalid concurrency', () => {
      for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
        assert.throws(() => new DagScheduler({ concurrency }), {
          name: 'InvalidConfigError',
          field: 'concurrency',
        });
      }
    });

    it('rejects an unknown failure mode', () => {
      const failureMode = 'ignore' as unknown as FailureMode;

      assert.throws(() => new DagScheduler({ failureMode }), {
        name: 'InvalidConfigError',
        field: 'failureMode',
      });
    });
  });

  describe('addTask', () => {
    it('returns the scheduler for chaining', () => {
      const scheduler = new DagScheduler();

      const returned = scheduler.addTask(defineTask('a'));

      assert.equal(returned, scheduler);
    });

    it('rejects a blank task ID', () => {
      assert.throws(() => new DagScheduler().addTask(defineTask(' ')), {
        name: 'InvalidConfigError',
        field: 'id',
      });
    });

    it('rejects a duplicate task ID', () => {
      const scheduler = new DagScheduler().addTask(defineTask('a'));

      assert.throws(() => scheduler.addTask(defineTask('a')), {
        name: 'DuplicateTaskError',
        taskId: 'a',
      });
    });

    it('rejects invalid retry policies', () => {
      for (const retry of invalidRetryPolicies) {
        assert.throws(() => new DagScheduler().addTask({ ...defineTask('a'), retry }), {
          name: 'InvalidConfigError',
          field: 'retry',
        });
      }
    });

    it('runs a task with duplicate deps once, after the dependency', async () => {
      const calls: string[] = [];
      const scheduler = new DagScheduler()
        .addTask({ id: 'b', deps: ['a', 'a'], run: () => calls.push('b') })
        .addTask({ id: 'a', run: () => calls.push('a') });

      await scheduler.run();

      assert.deepEqual(calls, ['a', 'b']);
    });

    it('ignores later mutation of the original deps array', async () => {
      const deps = ['a'];
      const scheduler = new DagScheduler().addTask(defineTask('a')).addTask(defineTask('b', deps));

      deps.push('missing');
      const summary = await scheduler.run();

      assert.deepEqual(summary.order, ['a', 'b']);
    });

    it('keeps `this` for a class-based task', async () => {
      class GreetingTask {
        readonly id = 'greeting';
        readonly greeting = 'hello';

        run(): string {
          return this.greeting;
        }
      }
      const scheduler = new DagScheduler().addTask(new GreetingTask());

      const summary = await scheduler.run();

      assert.equal(getResult(summary, 'greeting').value, 'hello');
    });
  });

  describe('validate', () => {
    it('throws for an unknown dependency among the registered tasks', () => {
      const scheduler = new DagScheduler().addTask(defineTask('a', ['missing']));

      assert.throws(() => scheduler.validate(), {
        name: 'UnknownDependencyError',
        dependencyId: 'missing',
      });
    });
  });

  describe('dependency resolution', () => {
    it('resolves an empty scheduler to an empty successful summary', async () => {
      const summary = await new DagScheduler().run();

      assert.equal(summary.succeeded, true);
      assert.equal(summary.results.size, 0);
      assert.deepEqual(summary.order, []);
    });

    it('rejects an invalid graph without executing any task', async () => {
      let callCount = 0;
      const scheduler = new DagScheduler()
        .addTask({ id: 'independent', run: () => callCount++ })
        .addTask(defineTask('a', ['b']))
        .addTask(defineTask('b', ['a']));

      await assert.rejects(scheduler.run(), { name: 'CycleDetectedError' });

      assert.equal(callCount, 0);
    });

    it('passes only the direct dependency along a linear chain', async () => {
      let receivedResults = new Map<string, unknown>();
      const scheduler = new DagScheduler()
        .addTask(defineTask('a'))
        .addTask(defineTask('b', ['a']))
        .addTask({
          id: 'c',
          deps: ['b'],
          run: (ctx) => {
            receivedResults = new Map(ctx.results);
          },
        });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['a', 'b', 'c']);
      assert.deepEqual(receivedResults, new Map([['b', 'b-value']]));
    });

    it('passes both branches, but not the root, to the bottom of a diamond', async () => {
      let receivedResults = new Map<string, unknown>();
      const scheduler = new DagScheduler()
        .addTask(defineTask('root'))
        .addTask(defineTask('left', ['root']))
        .addTask(defineTask('right', ['root']))
        .addTask({
          id: 'bottom',
          deps: ['left', 'right'],
          run: (ctx) => {
            receivedResults = new Map(ctx.results);
          },
        });

      await scheduler.run();

      assert.deepEqual(
        receivedResults,
        new Map([
          ['left', 'left-value'],
          ['right', 'right-value'],
        ]),
      );
    });

    it('starts a fan-in task only after every fanned-out task succeeded', async () => {
      const slowWorkerGate = createDeferred();
      const fastWorkersDone = createDeferred();
      let receivedResults = new Map<string, unknown>();
      let collectorStarted = false;
      const scheduler = new DagScheduler()
        .addTask(defineTask('source'))
        .addTask(defineTask('worker-1', ['source']))
        .addTask({
          id: 'worker-2',
          deps: ['source'],
          run: async () => {
            await slowWorkerGate.promise;
            return 'slow-value';
          },
        })
        .addTask({
          id: 'collector',
          deps: ['worker-1', 'worker-2'],
          run: (ctx) => {
            collectorStarted = true;
            receivedResults = new Map(ctx.results);
          },
        });
      scheduler.onEvent((event) => {
        if (event.type === 'task:complete' && event.taskId === 'worker-1') {
          fastWorkersDone.resolve();
        }
      });

      const run = scheduler.run();
      await fastWorkersDone.promise;
      await flushMicrotasks();
      const startedBeforeSlowWorker = collectorStarted;
      slowWorkerGate.resolve();
      await run;

      assert.equal(startedBeforeSlowWorker, false);
      assert.deepEqual(
        receivedResults,
        new Map([
          ['worker-1', 'worker-1-value'],
          ['worker-2', 'slow-value'],
        ]),
      );
    });

    it('reports order by settlement rather than by start', async () => {
      const fastSettled = createDeferred();
      const scheduler = new DagScheduler()
        .addTask({ id: 'a-slow', run: () => fastSettled.promise })
        .addTask(defineTask('b-fast'));
      scheduler.onEvent((event) => {
        if (event.type === 'task:complete' && event.taskId === 'b-fast') {
          fastSettled.resolve();
        }
      });

      const summary = await scheduler.run();

      assert.deepEqual(summary.order, ['b-fast', 'a-slow']);
    });
  });

  describe('concurrency and dispatch', () => {
    it('fills, but never exceeds, the concurrency limit', async () => {
      let activeCount = 0;
      let peakActiveCount = 0;
      const scheduler = new DagScheduler({ concurrency: 2 });
      for (const id of ['a', 'b', 'c', 'd', 'e']) {
        scheduler.addTask({
          id,
          run: async () => {
            activeCount++;
            peakActiveCount = Math.max(peakActiveCount, activeCount);
            await flushMicrotasks();
            activeCount--;
          },
        });
      }

      await scheduler.run();

      assert.equal(peakActiveCount, 2);
    });

    it('starts ready tasks in lexicographical order', async () => {
      const startedIds: string[] = [];
      const recordStart = (ctx: TaskContext): void => {
        startedIds.push(ctx.taskId);
      };
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({ id: 'd', run: recordStart })
        .addTask({ id: 'c', run: recordStart })
        .addTask({ id: 'b', deps: ['c'], run: recordStart })
        .addTask({ id: 'a', deps: ['d'], run: recordStart });

      await scheduler.run();

      assert.deepEqual(startedIds, ['c', 'b', 'd', 'a']);
    });

    it('keeps the slot occupied during a retry delay', async () => {
      const startedIds: string[] = [];
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({
          id: 'a',
          retry: { maxRetries: 1, delayMs: 5 },
          run: (ctx) => {
            startedIds.push(ctx.taskId);
            if (ctx.attempt === 1) {
              throw new Error('first attempt');
            }
          },
        })
        .addTask({ id: 'b', run: (ctx) => startedIds.push(ctx.taskId) });

      await scheduler.run();

      assert.deepEqual(startedIds, ['a', 'a', 'b']);
    });
  });

  describe('retries', () => {
    it('succeeds on a later attempt', async () => {
      const scheduler = new DagScheduler().addTask({
        id: 'flaky',
        retry: { maxRetries: 3 },
        run: (ctx) => {
          if (ctx.attempt < 3) {
            throw new Error(`attempt ${ctx.attempt}`);
          }
          return 'recovered';
        },
      });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(describeOutcomes(summary), { flaky: 'succeeded:3' });
      assert.equal(getResult(summary, 'flaky').value, 'recovered');
    });

    it('fails with the last error once retries are exhausted', async () => {
      const attemptErrors = [new Error('first'), new Error('second'), new Error('third')];
      const scheduler = new DagScheduler().addTask({
        id: 'broken',
        retry: { maxRetries: 2 },
        run: (ctx) => Promise.reject(attemptErrors[ctx.attempt - 1]),
      });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual(describeOutcomes(summary), { broken: 'failed:3' });
      assert.equal(getResult(summary, 'broken').error, attemptErrors[2]);
    });

    it('waits delayMs before the next attempt', async () => {
      const delayMs = 30;
      const timerToleranceMs = 2;
      const attemptTimes: number[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'flaky',
        retry: { maxRetries: 1, delayMs },
        run: (ctx) => {
          attemptTimes.push(performance.now());
          if (ctx.attempt === 1) {
            throw new Error('first attempt');
          }
        },
      });

      await scheduler.run();

      const [firstAttemptTime = 0, secondAttemptTime = 0] = attemptTimes;
      assert.ok(secondAttemptTime - firstAttemptTime >= delayMs - timerToleranceMs);
    });

    it('cancels immediately when aborted during the retry delay', async () => {
      const delayMs = 5_000;
      const controller = new AbortController();
      const scheduler = new DagScheduler().addTask({
        id: 'flaky',
        retry: { maxRetries: 1, delayMs },
        run: () => {
          throw new Error('always fails');
        },
      });
      scheduler.onEvent((event) => {
        if (event.type === 'task:retry') {
          setTimeout(() => controller.abort(), 5);
        }
      });

      const startTime = performance.now();
      const summary = await scheduler.run(controller.signal);
      const elapsedMs = performance.now() - startTime;

      assert.deepEqual(describeOutcomes(summary), { flaky: 'cancelled:1' });
      assert.ok(elapsedMs < delayMs / 2, `run took ${elapsedMs}ms`);
    });
  });

  describe('fail-fast mode', () => {
    it('aborts in-flight tasks and cancels those that reject', async () => {
      const inFlightStarted = createDeferred();
      const scheduler = new DagScheduler()
        .addTask({
          id: 'in-flight',
          retry: { maxRetries: 3 },
          run: async (ctx) => {
            inFlightStarted.resolve();
            await waitForAbort(ctx.signal);
            throw new Error('interrupted');
          },
        })
        .addTask({
          id: 'failing',
          run: async () => {
            await inFlightStarted.promise;
            throw new Error('boom');
          },
        });

      const summary = await scheduler.run();

      assert.deepEqual(describeOutcomes(summary), {
        'in-flight': 'cancelled:1',
        failing: 'failed:1',
      });
    });

    it('cancels tasks that have not started', async () => {
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({
          id: 'a',
          run: () => {
            throw new Error('boom');
          },
        })
        .addTask(defineTask('dependent', ['a']))
        .addTask(defineTask('independent'));
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      assert.deepEqual(describeOutcomes(summary), {
        a: 'failed:1',
        dependent: 'cancelled:0',
        independent: 'cancelled:0',
      });
      assert.deepEqual(listCompletedTaskIds(events).sort(), ['a', 'dependent', 'independent']);
      assert.deepEqual(summary.order, ['a']);
    });

    it('waits for in-flight cleanup and keeps its successful value', async () => {
      const cleanupStarted = createDeferred();
      const cleanupGate = createDeferred();
      let runSettled = false;
      const scheduler = new DagScheduler()
        .addTask({
          id: 'cleaning',
          run: async (ctx) => {
            await waitForAbort(ctx.signal);
            cleanupStarted.resolve();
            await cleanupGate.promise;
            return 'cleaned';
          },
        })
        .addTask({ id: 'failing', run: () => Promise.reject(new Error('boom')) });

      const run = scheduler.run().finally(() => {
        runSettled = true;
      });
      await cleanupStarted.promise;
      await flushMicrotasks();
      const settledBeforeCleanup = runSettled;
      cleanupGate.resolve();
      const summary = await run;

      assert.equal(settledBeforeCleanup, false);
      assert.deepEqual(describeOutcomes(summary), { cleaning: 'succeeded:1', failing: 'failed:1' });
      assert.equal(getResult(summary, 'cleaning').value, 'cleaned');
    });
  });

  describe('continue-on-error mode', () => {
    it('skips direct and transitive dependents while independent branches succeed', async () => {
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error', concurrency: 1 })
        .addTask({
          id: 'failing',
          run: () => {
            throw new Error('boom');
          },
        })
        .addTask(defineTask('direct', ['failing', 'other-root']))
        .addTask(defineTask('transitive', ['direct']))
        .addTask(defineTask('other-root'))
        .addTask(defineTask('other-leaf', ['other-root']));
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual(describeOutcomes(summary), {
        failing: 'failed:1',
        direct: 'skipped:0',
        transitive: 'skipped:0',
        'other-root': 'succeeded:1',
        'other-leaf': 'succeeded:1',
      });
      assert.deepEqual(summary.order, ['failing', 'other-root', 'other-leaf']);
      assert.deepEqual(listCompletedTaskIds(events).sort(), [
        'direct',
        'failing',
        'other-leaf',
        'other-root',
        'transitive',
      ]);
    });

    it('does not abort in-flight tasks', async () => {
      const failureSettled = createDeferred();
      let abortedAfterFailure = true;
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask({ id: 'failing', run: () => Promise.reject(new Error('boom')) })
        .addTask({
          id: 'in-flight',
          run: async (ctx) => {
            await failureSettled.promise;
            abortedAfterFailure = ctx.signal.aborted;
          },
        });
      scheduler.onEvent((event) => {
        if (event.type === 'task:complete' && event.taskId === 'failing') {
          failureSettled.resolve();
        }
      });

      await scheduler.run();

      assert.equal(abortedAfterFailure, false);
    });
  });

  describe('external cancellation', () => {
    interface SignalSource {
      readonly name: string;
      readonly createOptions: (signal: AbortSignal) => SchedulerOptions;
      readonly selectRunSignal: (signal: AbortSignal) => AbortSignal | undefined;
    }

    const signalSources: readonly SignalSource[] = [
      {
        name: 'constructor signal',
        createOptions: (signal) => ({ signal }),
        selectRunSignal: () => undefined,
      },
      {
        name: 'run signal',
        createOptions: () => ({}),
        selectRunSignal: (signal) => signal,
      },
    ];

    for (const source of signalSources) {
      describe(source.name, () => {
        it('cancels every task without running it when already aborted', async () => {
          const controller = new AbortController();
          controller.abort();
          const scheduler = new DagScheduler(source.createOptions(controller.signal))
            .addTask(defineTask('a'))
            .addTask(defineTask('b', ['a']));
          const events = recordEvents(scheduler);

          const summary = await scheduler.run(source.selectRunSignal(controller.signal));

          assert.equal(summary.succeeded, false);
          assert.deepEqual(describeOutcomes(summary), { a: 'cancelled:0', b: 'cancelled:0' });
          assert.deepEqual(events.map((event) => event.type), ['task:complete', 'task:complete']);
        });

        it('aborts in-flight tasks and cancels unstarted ones mid-run', async () => {
          const controller = new AbortController();
          const resolvingStarted = createDeferred();
          const rejectingStarted = createDeferred();
          const scheduler = new DagScheduler(source.createOptions(controller.signal))
            .addTask({
              id: 'resolving',
              run: async (ctx) => {
                resolvingStarted.resolve();
                await waitForAbort(ctx.signal);
              },
            })
            .addTask({
              id: 'rejecting',
              run: async (ctx) => {
                rejectingStarted.resolve();
                await waitForAbort(ctx.signal);
                throw new Error('interrupted');
              },
            })
            .addTask(defineTask('unstarted', ['resolving']));

          const run = scheduler.run(source.selectRunSignal(controller.signal));
          await Promise.all([resolvingStarted.promise, rejectingStarted.promise]);
          controller.abort();
          const summary = await run;

          assert.deepEqual(describeOutcomes(summary), {
            resolving: 'succeeded:1',
            rejecting: 'cancelled:1',
            unstarted: 'cancelled:0',
          });
        });
      });
    }

    it('prevents the invocation when a listener aborts on task:start', async () => {
      const controller = new AbortController();
      let callCount = 0;
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: () => callCount++ })
        .addTask(defineTask('b', ['a']))
        .addTask(defineTask('c'));
      const events = recordEvents(scheduler);
      scheduler.onEvent((event) => {
        if (event.type === 'task:start') {
          controller.abort();
        }
      });

      const summary = await scheduler.run(controller.signal);

      assert.equal(callCount, 0);
      assert.deepEqual(describeOutcomes(summary), {
        a: 'cancelled:0',
        b: 'cancelled:0',
        c: 'cancelled:0',
      });
      assert.deepEqual(listCompletedTaskIds(events).sort(), ['a', 'b', 'c']);
    });
  });

  describe('events', () => {
    it('emits start, retry and complete in order for a retried task', async () => {
      const firstError = new Error('first attempt');
      const scheduler = new DagScheduler().addTask({
        id: 'flaky',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            throw firstError;
          }
        },
      });
      const events = recordEvents(scheduler);

      await scheduler.run();

      assert.deepEqual(events, [
        { type: 'task:start', taskId: 'flaky', attempt: 1 },
        { type: 'task:retry', taskId: 'flaky', attempt: 1, error: firstError },
        { type: 'task:start', taskId: 'flaky', attempt: 2 },
        { type: 'task:complete', taskId: 'flaky', status: 'succeeded', attempts: 2 },
      ]);
    });

    it('stops notifying only the unsubscribed listener, even if unsubscribed twice', async () => {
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

    it('isolates a throwing listener from the run and other listeners', async () => {
      const scheduler = new DagScheduler().addTask(defineTask('a'));
      scheduler.onEvent(() => {
        throw new Error('listener failure');
      });
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(events.map((event) => event.type), ['task:start', 'task:complete']);
    });
  });

  describe('reuse', () => {
    it('starts every run with fresh state', async () => {
      let shouldFail = true;
      const scheduler = new DagScheduler()
        .addTask({
          id: 'a',
          run: () => {
            if (shouldFail) {
              throw new Error('first run fails');
            }
          },
        })
        .addTask(defineTask('b', ['a']));

      const firstSummary = await scheduler.run();
      shouldFail = false;
      const secondSummary = await scheduler.run();

      assert.deepEqual(describeOutcomes(firstSummary), { a: 'failed:1', b: 'cancelled:0' });
      assert.deepEqual(describeOutcomes(secondSummary), { a: 'succeeded:1', b: 'succeeded:1' });
    });

    it('keeps overlapping runs independent', async () => {
      const controller = new AbortController();
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        run: async (ctx) => {
          await flushMicrotasks();
          if (ctx.signal.aborted) {
            throw new Error('interrupted');
          }
        },
      });

      const abortedRun = scheduler.run(controller.signal);
      const untouchedRun = scheduler.run();
      controller.abort();
      const [abortedSummary, untouchedSummary] = await Promise.all([abortedRun, untouchedRun]);

      assert.equal(abortedSummary.succeeded, false);
      assert.equal(untouchedSummary.succeeded, true);
    });
  });
});
