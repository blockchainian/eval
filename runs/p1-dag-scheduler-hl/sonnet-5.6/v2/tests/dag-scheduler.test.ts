import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DagScheduler,
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from '../src/index.ts';
import type {
  ExecutionSummary,
  SchedulerEvent,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskStatus,
} from '../src/index.ts';

function defineTask(
  id: string,
  dependencyIds: string[] = [],
  run: TaskDefinition['run'] = () => id,
): TaskDefinition {
  return { id, dependencyIds, run };
}

function createDeferred() {
  let resolve: (output?: unknown) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<unknown>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function waitForMilliseconds(delayMs = 0): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}

function failTask(): never {
  throw new Error('task failure');
}

function listOutcomes(summary: ExecutionSummary): [string, TaskStatus, number][] {
  return [...summary.outcomesByTaskId.values()]
    .map((outcome): [string, TaskStatus, number] => [outcome.taskId, outcome.status, outcome.attempts])
    .sort(([leftId], [rightId]) => (leftId < rightId ? -1 : 1));
}

describe('DagScheduler', () => {
  describe('validation', () => {
    it('reports which setting is invalid', () => {
      const invalidCases: [string, TaskDefinition[], SchedulerOptions][] = [
        ['taskId', [defineTask('')], {}],
        ['taskId', [defineTask('  \t')], {}],
        ['concurrency', [defineTask('a')], { concurrency: 0 }],
        ['concurrency', [defineTask('a')], { concurrency: 1.5 }],
        ['failureMode', [defineTask('a')], { failureMode: 'ignore' as SchedulerOptions['failureMode'] }],
        ['retryPolicy', [{ ...defineTask('a'), retryPolicy: { maxRetries: -1 } }], {}],
        ['retryPolicy', [{ ...defineTask('a'), retryPolicy: { maxRetries: 1, delayMs: Infinity } }], {}],
      ];

      for (const [setting, tasks, options] of invalidCases) {
        const scheduler = new DagScheduler(tasks, options);

        assert.throws(
          () => scheduler.getTopologicalOrder(),
          (error: unknown) => error instanceof InvalidConfigurationError && error.setting === setting,
          setting,
        );
      }
    });

    it('identifies a duplicated task ID', () => {
      const scheduler = new DagScheduler([defineTask('a'), defineTask('a')]);

      assert.throws(
        () => scheduler.getTopologicalOrder(),
        (error: unknown) => error instanceof DuplicateTaskError && error.taskId === 'a',
      );
    });

    it('identifies the task and its unknown dependency', () => {
      const scheduler = new DagScheduler([defineTask('a', ['missing'])]);

      assert.throws(
        () => scheduler.getTopologicalOrder(),
        (error: unknown) =>
          error instanceof UnknownDependencyError && error.taskId === 'a' && error.dependencyId === 'missing',
      );
    });

    it('reports a self-dependency as a cycle', () => {
      const scheduler = new DagScheduler([defineTask('a', ['a'])]);

      assert.throws(
        () => scheduler.getTopologicalOrder(),
        (error: unknown) => error instanceof DependencyCycleError && error.cycleTaskIds.join() === 'a,a',
      );
    });

    it('reports a multi-node cycle in dependency direction', () => {
      const scheduler = new DagScheduler([defineTask('a', ['b']), defineTask('b', ['c']), defineTask('c', ['a'])]);

      assert.throws(
        () => scheduler.getTopologicalOrder(),
        (error: unknown) => {
          assert.ok(error instanceof DependencyCycleError);
          const rotations = ['a,b,c,a', 'b,c,a,b', 'c,a,b,c'];
          return rotations.includes(error.cycleTaskIds.join());
        },
      );
    });

    it('rejects an invalid graph before running any task, even when already cancelled', async () => {
      let invocationCount = 0;
      const scheduler = new DagScheduler([
        defineTask('a', [], () => invocationCount++),
        defineTask('b', ['missing']),
      ]);

      const runPromise = scheduler.run({ signal: AbortSignal.abort() });

      await assert.rejects(runPromise, UnknownDependencyError);
      assert.equal(invocationCount, 0);
    });
  });

  describe('topological order', () => {
    it('breaks ties by the smallest task ID', () => {
      const scheduler = new DagScheduler([
        defineTask('b'),
        defineTask('a', ['c']),
        defineTask('c'),
        defineTask('B'),
        defineTask('d', ['b']),
      ]);

      const topologicalOrder = scheduler.getTopologicalOrder();

      assert.deepEqual(topologicalOrder, ['B', 'b', 'c', 'a', 'd']);
    });
  });

  describe('execution', () => {
    it('succeeds immediately for an empty graph', async () => {
      const scheduler = new DagScheduler([]);

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(summary.outcomesByTaskId.size, 0);
      assert.deepEqual(summary.completionOrder, []);
    });

    it('passes only direct dependency outputs after duplicate dependencies are merged', async () => {
      const contextsByTaskId = new Map<string, TaskContext>();
      const recordContext = (context: TaskContext) => {
        contextsByTaskId.set(context.taskId, context);
        return `${context.taskId}-output`;
      };
      const scheduler = new DagScheduler([
        defineTask('a', [], recordContext),
        defineTask('b', ['a'], recordContext),
        defineTask('c', ['a'], recordContext),
        defineTask('d', ['b', 'c', 'b'], recordContext),
      ]);

      const summary = await scheduler.run();

      const joinContext = contextsByTaskId.get('d');
      assert.ok(joinContext);
      assert.deepEqual({ ...joinContext.dependencyOutputs }, { b: 'b-output', c: 'c-output' });
      assert.equal(joinContext.attempt, 1);
      assert.equal(joinContext.signal.aborted, false);
      assert.equal(summary.succeeded, true);
      assert.equal(summary.outcomesByTaskId.get('d')?.output, 'd-output');
      assert.deepEqual(summary.completionOrder, ['a', 'b', 'c', 'd']);
    });

    it('records completion order chronologically and waits for dependencies', async () => {
      const slowDeferred = createDeferred();
      const startedTaskIds: string[] = [];
      const scheduler = new DagScheduler([
        defineTask('a', [], () => slowDeferred.promise),
        defineTask('b'),
        defineTask('c', ['a', 'b'], () => startedTaskIds.push('c')),
      ]);

      const runPromise = scheduler.run();
      await waitForMilliseconds();
      const startedCountBeforeRelease = startedTaskIds.length;
      slowDeferred.resolve();
      const summary = await runPromise;

      assert.equal(startedCountBeforeRelease, 0);
      assert.deepEqual(summary.completionOrder, ['b', 'a', 'c']);
    });

    it('produces independent results across runs without mutating definitions', async () => {
      let runCount = 0;
      const dependencyIds = ['a', 'a'];
      const scheduler = new DagScheduler([defineTask('a', [], () => ++runCount), defineTask('b', dependencyIds)]);

      const firstSummary = await scheduler.run();
      const secondSummary = await scheduler.run();

      assert.equal(firstSummary.outcomesByTaskId.get('a')?.output, 1);
      assert.equal(secondSummary.outcomesByTaskId.get('a')?.output, 2);
      assert.deepEqual(secondSummary.completionOrder, ['a', 'b']);
      assert.deepEqual(dependencyIds, ['a', 'a']);
    });
  });

  describe('concurrency', () => {
    it('is unbounded by default', async () => {
      const releaseDeferred = createDeferred();
      const startedTaskIds: string[] = [];
      const tasks = ['c', 'a', 'b'].map((id) =>
        defineTask(id, [], () => {
          startedTaskIds.push(id);
          return releaseDeferred.promise;
        }),
      );

      const runPromise = new DagScheduler(tasks).run();
      await waitForMilliseconds();
      const startedBeforeRelease = [...startedTaskIds];
      releaseDeferred.resolve();
      await runPromise;

      assert.deepEqual(startedBeforeRelease, ['a', 'b', 'c']);
    });

    it('holds a slot through retry delays and dispatches ready tasks by ID', async () => {
      const startLog: string[] = [];
      const retryingTask: TaskDefinition = {
        id: 'a',
        retryPolicy: { maxRetries: 1, delayMs: 5 },
        run: ({ attempt }) => {
          startLog.push(`a${attempt}`);
          if (attempt === 1) {
            failTask();
          }
        },
      };
      const tasks = [
        defineTask('c', [], () => startLog.push('c')),
        retryingTask,
        defineTask('b', [], () => startLog.push('b')),
      ];
      const scheduler = new DagScheduler(tasks, { concurrency: 1 });

      await scheduler.run();

      assert.deepEqual(startLog, ['a1', 'a2', 'b', 'c']);
    });

    it('never exceeds a finite limit', async () => {
      let activeCount = 0;
      let peakActiveCount = 0;
      const tasks = ['a', 'b', 'c', 'd', 'e'].map((id) =>
        defineTask(id, [], async () => {
          activeCount++;
          peakActiveCount = Math.max(peakActiveCount, activeCount);
          await waitForMilliseconds(2);
          activeCount--;
        }),
      );
      const scheduler = new DagScheduler(tasks, { concurrency: 2 });

      const summary = await scheduler.run();

      assert.equal(peakActiveCount, 2);
      assert.equal(summary.completionOrder.length, 5);
    });
  });

  describe('retries', () => {
    it('succeeds on a later attempt after waiting the configured delay', async () => {
      const attemptTimes: number[] = [];
      const scheduler = new DagScheduler([
        {
          id: 'a',
          retryPolicy: { maxRetries: 2, delayMs: 15 },
          run: ({ attempt }) => {
            attemptTimes.push(performance.now());
            if (attempt === 1) {
              failTask();
            }
            return 'recovered';
          },
        },
      ]);

      const summary = await scheduler.run();

      assert.deepEqual(listOutcomes(summary), [['a', 'succeeded', 2]]);
      assert.equal(summary.outcomesByTaskId.get('a')?.output, 'recovered');
      const [firstAttemptTime = 0, secondAttemptTime = 0] = attemptTimes;
      assert.ok(secondAttemptTime - firstAttemptTime >= 13);
    });

    it('fails with the last error once retries are exhausted', async () => {
      const scheduler = new DagScheduler([
        {
          id: 'a',
          retryPolicy: { maxRetries: 2 },
          run: async ({ attempt }) => {
            throw `error-${attempt}`;
          },
        },
      ]);

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual(listOutcomes(summary), [['a', 'failed', 3]]);
      assert.equal(summary.outcomesByTaskId.get('a')?.error, 'error-3');
      assert.deepEqual(summary.completionOrder, ['a']);
    });

    it('cancels a task immediately when aborted during its retry delay', async () => {
      const abortController = new AbortController();
      const scheduler = new DagScheduler([
        { id: 'a', retryPolicy: { maxRetries: 1, delayMs: 2000 }, run: failTask },
      ]);

      const startTime = performance.now();
      const runPromise = scheduler.run({ signal: abortController.signal });
      await waitForMilliseconds(5);
      abortController.abort();
      const summary = await runPromise;

      assert.ok(performance.now() - startTime < 1000);
      assert.deepEqual(listOutcomes(summary), [['a', 'cancelled', 1]]);
      assert.deepEqual(summary.completionOrder, []);
    });
  });

  describe('fail-fast mode', () => {
    it('signals in-flight tasks, waits for them, and cancels unstarted tasks', async () => {
      const resolvingDeferred = createDeferred();
      const rejectingDeferred = createDeferred();
      const signals: AbortSignal[] = [];
      const scheduler = new DagScheduler(
        [
          defineTask('a', [], ({ signal }) => {
            signals.push(signal);
            return resolvingDeferred.promise;
          }),
          defineTask('b', [], () => rejectingDeferred.promise),
          defineTask('c', [], failTask),
          defineTask('d'),
          defineTask('e', ['c']),
        ],
        { concurrency: 3 },
      );

      let isSettled = false;
      const runPromise = scheduler.run().then((summary) => {
        isSettled = true;
        return summary;
      });
      await waitForMilliseconds();
      const isSettledWhileInFlight = isSettled;
      const isAbortedWhileInFlight = signals[0]?.aborted;
      resolvingDeferred.resolve('done');
      rejectingDeferred.reject(new Error('aborted'));
      const summary = await runPromise;

      assert.equal(isSettledWhileInFlight, false);
      assert.equal(isAbortedWhileInFlight, true);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(listOutcomes(summary), [
        ['a', 'succeeded', 1],
        ['b', 'cancelled', 1],
        ['c', 'failed', 1],
        ['d', 'cancelled', 0],
        ['e', 'cancelled', 0],
      ]);
      assert.deepEqual(summary.completionOrder, ['c', 'a']);
    });
  });

  describe('continue-on-error mode', () => {
    it('skips all dependents of a failed task while independent branches succeed', async () => {
      const scheduler = new DagScheduler(
        [
          defineTask('a', [], failTask),
          defineTask('b', ['a']),
          defineTask('c', ['b']),
          defineTask('d'),
          defineTask('e', ['d']),
          defineTask('f', ['c', 'e']),
        ],
        { failureMode: 'continue-on-error' },
      );

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual(listOutcomes(summary), [
        ['a', 'failed', 1],
        ['b', 'skipped', 0],
        ['c', 'skipped', 0],
        ['d', 'succeeded', 1],
        ['e', 'succeeded', 1],
        ['f', 'skipped', 0],
      ]);
      assert.deepEqual(summary.completionOrder, ['a', 'd', 'e']);
    });
  });

  describe('external cancellation', () => {
    it('invokes nothing when either signal is already aborted', async () => {
      let invocationCount = 0;
      const tasks = [defineTask('a', [], () => invocationCount++), defineTask('b', ['a'])];
      const configuredScheduler = new DagScheduler(tasks, { signal: AbortSignal.abort() });
      const plainScheduler = new DagScheduler(tasks);

      const configuredSummary = await configuredScheduler.run();
      const perRunSummary = await plainScheduler.run({ signal: AbortSignal.abort() });

      for (const summary of [configuredSummary, perRunSummary]) {
        assert.equal(summary.succeeded, false);
        assert.deepEqual(listOutcomes(summary), [
          ['a', 'cancelled', 0],
          ['b', 'cancelled', 0],
        ]);
      }
      assert.equal(invocationCount, 0);
    });

    for (const abortSource of ['scheduler', 'run']) {
      it(`settles in-flight and unstarted tasks when the ${abortSource} signal aborts mid-run`, async () => {
        const schedulerAbortController = new AbortController();
        const runAbortController = new AbortController();
        const resolvingDeferred = createDeferred();
        const scheduler = new DagScheduler(
          [
            defineTask('a', [], () => resolvingDeferred.promise),
            defineTask(
              'b',
              [],
              ({ signal }) =>
                new Promise((_resolve, reject) => {
                  signal.addEventListener('abort', () => reject(signal.reason));
                }),
            ),
            defineTask('c', ['a']),
          ],
          { signal: schedulerAbortController.signal },
        );

        const runPromise = scheduler.run({ signal: runAbortController.signal });
        await waitForMilliseconds();
        const abortController = abortSource === 'run' ? runAbortController : schedulerAbortController;
        abortController.abort();
        resolvingDeferred.resolve();
        const summary = await runPromise;

        assert.deepEqual(listOutcomes(summary), [
          ['a', 'succeeded', 1],
          ['b', 'cancelled', 1],
          ['c', 'cancelled', 0],
        ]);
      });
    }
  });

  describe('lifecycle notifications', () => {
    it('emits start, retry, and exactly one completion per task synchronously', async () => {
      const taskError = new Error('first attempt');
      const eventLog: string[] = [];
      const events: SchedulerEvent[] = [];
      const scheduler = new DagScheduler(
        [
          {
            id: 'a',
            retryPolicy: { maxRetries: 1 },
            run: ({ attempt }) => {
              eventLog.push(`run ${attempt}`);
              if (attempt === 1) {
                throw taskError;
              }
            },
          },
          defineTask('b', ['a'], failTask),
          defineTask('c', ['b']),
        ],
        { failureMode: 'continue-on-error' },
      );
      scheduler.subscribe((event) => {
        events.push(event);
        eventLog.push(`${event.type} ${event.taskId}`);
      });

      await scheduler.run();

      assert.deepEqual(eventLog, [
        'task-start a',
        'run 1',
        'task-retry a',
        'task-start a',
        'run 2',
        'task-complete a',
        'task-start b',
        'task-complete b',
        'task-complete c',
      ]);
      assert.deepEqual(events[1], { type: 'task-retry', taskId: 'a', attempt: 1, error: taskError });
      assert.deepEqual(events.at(-1), { type: 'task-complete', taskId: 'c', status: 'skipped', attempts: 0 });
    });

    it('stops notifying after an idempotent unsubscribe', async () => {
      const scheduler = new DagScheduler([defineTask('a')]);
      let removedCount = 0;
      let retainedCount = 0;
      const unsubscribe = scheduler.subscribe(() => removedCount++);
      scheduler.subscribe(() => retainedCount++);

      unsubscribe();
      unsubscribe();
      await scheduler.run();

      assert.equal(removedCount, 0);
      assert.equal(retainedCount, 2);
    });

    it('ignores errors thrown by a listener', async () => {
      const scheduler = new DagScheduler([defineTask('a')]);
      let notificationCount = 0;
      scheduler.subscribe(failTask);
      scheduler.subscribe(() => notificationCount++);

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(notificationCount, 2);
    });
  });
});
