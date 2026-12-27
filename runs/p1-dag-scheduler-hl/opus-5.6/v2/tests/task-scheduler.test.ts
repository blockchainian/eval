import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TaskScheduler } from '../src/index.ts';
import type {
  FailureMode,
  TaskDefinition,
  TaskLifecycleEvent,
  TaskRunOptions,
  TaskSchedulerOptions,
} from '../src/index.ts';

describe('TaskScheduler', () => {
  describe('configuration', () => {
    for (const concurrencyLimit of [0, -1, 1.5, NaN]) {
      it(`rejects a concurrency limit of ${concurrencyLimit}`, () => {
        assert.throws(() => new TaskScheduler({ concurrencyLimit }), {
          name: 'InvalidConfigurationError',
          settingName: 'concurrencyLimit',
        });
      });
    }

    it('rejects an unknown failure mode', () => {
      const failureMode = 'ignore-errors' as FailureMode;

      assert.throws(() => new TaskScheduler({ failureMode }), {
        name: 'InvalidConfigurationError',
        settingName: 'failureMode',
      });
    });
  });

  describe('task graph execution', () => {
    it('succeeds immediately for an empty graph', async () => {
      const summary = await new TaskScheduler().run([]);

      assert.equal(summary.isSuccessful, true);
      assert.equal(summary.outcomeByTaskId.size, 0);
      assert.deepEqual(summary.completedTaskIds, []);
    });

    it('rejects an invalid graph before invoking tasks, even when already cancelled', async () => {
      const invokedTaskIds: string[] = [];
      const taskDefinitions: TaskDefinition[] = [
        { id: 'a', run: ({ taskId }) => invokedTaskIds.push(taskId) },
        { id: 'b', dependencyIds: ['missing'], run: () => undefined },
      ];

      const runPromise = new TaskScheduler().run(taskDefinitions, { signal: AbortSignal.abort() });

      await assert.rejects(runPromise, { name: 'UnknownDependencyError' });
      assert.deepEqual(invokedTaskIds, []);
    });

    it('passes only direct dependency outputs along a linear graph', async () => {
      const taskDefinitions: TaskDefinition[] = [
        { id: 'c', dependencyIds: ['b'], run: ({ dependencyOutputs }) => ({ ...dependencyOutputs }) },
        { id: 'b', dependencyIds: ['a'], run: async () => 'b-output' },
        { id: 'a', run: () => 'a-output' },
      ];

      const summary = await new TaskScheduler().run(taskDefinitions);

      assert.equal(summary.isSuccessful, true);
      assert.deepEqual(summary.completedTaskIds, ['a', 'b', 'c']);
      assert.deepEqual(summary.outcomeByTaskId.get('c'), {
        taskId: 'c',
        status: 'succeeded',
        attemptCount: 1,
        output: { b: 'b-output' },
      });
    });

    it('joins both branches of a diamond graph', async () => {
      const taskDefinitions: TaskDefinition[] = [
        { id: 'top', run: () => 1 },
        { id: 'left', dependencyIds: ['top'], run: ({ dependencyOutputs }) => dependencyOutputs['top'] },
        { id: 'right', dependencyIds: ['top'], run: async () => 2 },
        {
          id: 'bottom',
          dependencyIds: ['left', 'right'],
          run: ({ dependencyOutputs }) => ({ ...dependencyOutputs }),
        },
      ];

      const summary = await new TaskScheduler().run(taskDefinitions);

      assert.deepEqual(summary.outcomeByTaskId.get('bottom'), {
        taskId: 'bottom',
        status: 'succeeded',
        attemptCount: 1,
        output: { left: 1, right: 2 },
      });
    });

    it('starts a fan-in task once, after every dependency, ignoring repeated dependency IDs', async () => {
      const invokedTaskIds: string[] = [];
      const workerRelease = createDeferred<void>();
      const runWorker: TaskDefinition['run'] = async ({ taskId }) => {
        invokedTaskIds.push(taskId);
        await workerRelease.promise;
      };
      const taskDefinitions: TaskDefinition[] = [
        {
          id: 'collect',
          dependencyIds: ['worker-1', 'worker-1', 'worker-2', 'worker-3', 'worker-1'],
          run: ({ taskId, dependencyOutputs }) => {
            invokedTaskIds.push(taskId);
            return Object.keys(dependencyOutputs).sort();
          },
        },
        { id: 'source', run: ({ taskId }) => invokedTaskIds.push(taskId) },
        { id: 'worker-1', dependencyIds: ['source', 'source'], run: runWorker },
        { id: 'worker-2', dependencyIds: ['source'], run: runWorker },
        {
          id: 'worker-3',
          dependencyIds: ['source'],
          run: ({ taskId }) => {
            invokedTaskIds.push(taskId);
            workerRelease.resolve();
          },
        },
      ];

      const summary = await new TaskScheduler().run(taskDefinitions);

      assert.deepEqual(invokedTaskIds, ['source', 'worker-1', 'worker-2', 'worker-3', 'collect']);
      assert.deepEqual(summary.outcomeByTaskId.get('collect'), {
        taskId: 'collect',
        status: 'succeeded',
        attemptCount: 1,
        output: ['worker-1', 'worker-2', 'worker-3'],
      });
    });

    it('exposes dependency outputs as a frozen record', async () => {
      const taskDefinitions: TaskDefinition[] = [
        { id: 'a', run: () => 'a-output' },
        {
          id: 'b',
          dependencyIds: ['a'],
          run: ({ dependencyOutputs }) => Object.isFrozen(dependencyOutputs),
        },
      ];

      const summary = await new TaskScheduler().run(taskDefinitions);

      assert.deepEqual(summary.outcomeByTaskId.get('b'), {
        taskId: 'b',
        status: 'succeeded',
        attemptCount: 1,
        output: true,
      });
    });

    it('repeats a run independently without changing the task definitions', async () => {
      const flakyTask: TaskDefinition = {
        id: 'flaky',
        dependencyIds: Object.freeze(['source']),
        retryPolicy: Object.freeze({ maxRetryCount: 1 }),
        run: ({ attemptNumber }) => {
          if (attemptNumber === 1) {
            throw new Error('first attempt');
          }

          return attemptNumber;
        },
      };
      const sourceTask: TaskDefinition = { id: 'source', run: () => 'source-output' };
      const taskDefinitions = Object.freeze([Object.freeze(flakyTask), Object.freeze(sourceTask)]);
      const scheduler = new TaskScheduler();

      const firstSummary = await scheduler.run(taskDefinitions);
      const secondSummary = await scheduler.run(taskDefinitions);

      assert.equal(firstSummary.isSuccessful, true);
      assert.deepEqual(secondSummary, firstSummary);
      assert.notEqual(secondSummary.outcomeByTaskId, firstSummary.outcomeByTaskId);
    });
  });

  describe('concurrency and dispatch', () => {
    it('runs every ready task at once by default', async () => {
      const lastTaskStart = createDeferred<void>();
      const taskDefinitions: TaskDefinition[] = [
        { id: 'a', run: () => lastTaskStart.promise },
        { id: 'b', run: () => lastTaskStart.promise },
        { id: 'c', run: () => lastTaskStart.resolve() },
      ];

      const summary = await new TaskScheduler().run(taskDefinitions);

      assert.equal(summary.isSuccessful, true);
    });

    it('never exceeds the limit, counting tasks that wait between retries', async () => {
      const scheduler = new TaskScheduler({ concurrencyLimit: 2 });
      const activeTaskIds = new Set<string>();
      let peakActiveTaskCount = 0;
      scheduler.subscribe((event) => {
        if (event.type === 'task-start') {
          activeTaskIds.add(event.taskId);
          peakActiveTaskCount = Math.max(peakActiveTaskCount, activeTaskIds.size);
        } else if (event.type === 'task-completion') {
          activeTaskIds.delete(event.taskId);
        }
      });
      const taskDefinitions: TaskDefinition[] = [
        {
          id: 'a-flaky',
          retryPolicy: { maxRetryCount: 1, delayMs: 15 },
          run: ({ attemptNumber }) => {
            if (attemptNumber === 1) {
              throw new Error('first attempt');
            }
          },
        },
        { id: 'b', run: async () => undefined },
        { id: 'c', run: async () => undefined },
        { id: 'd', run: async () => undefined },
      ];

      const summary = await scheduler.run(taskDefinitions);

      assert.equal(peakActiveTaskCount, 2);
      assert.deepEqual(summary.completedTaskIds, ['b', 'c', 'd', 'a-flaky']);
    });

    it('starts ready tasks in lexicographical order as capacity frees up', async () => {
      const startedTaskIds: string[] = [];
      const recordStart: TaskDefinition['run'] = async ({ taskId }) => {
        startedTaskIds.push(taskId);
      };
      const taskDefinitions: TaskDefinition[] = [
        { id: 'task-2', run: recordStart },
        { id: 'c', run: recordStart },
        { id: 'a', dependencyIds: ['b'], run: recordStart },
        { id: 'task-10', run: recordStart },
        { id: 'b', run: recordStart },
      ];

      await new TaskScheduler({ concurrencyLimit: 1 }).run(taskDefinitions);

      assert.deepEqual(startedTaskIds, ['b', 'a', 'c', 'task-10', 'task-2']);
    });

    it('finishes 20,000 synchronously failing tasks without exhausting the stack', async () => {
      const scheduler = new TaskScheduler({ concurrencyLimit: 1, failureMode: 'continue-on-error' });
      const taskDefinitions = Array.from({ length: 20_000 }, (_, idx) =>
        createFailingTask(`task-${idx}`, new Error('failure')),
      );

      const summary = await scheduler.run(taskDefinitions);

      assert.equal(summary.isSuccessful, false);
      assert.equal(summary.completedTaskIds.length, 20_000);
    });
  });

  describe('retries', () => {
    it('succeeds on a later attempt with 1-based attempt numbers', async () => {
      const attemptNumbers: number[] = [];
      const flakyTask: TaskDefinition = {
        id: 'flaky',
        retryPolicy: { maxRetryCount: 5 },
        run: async ({ attemptNumber }) => {
          attemptNumbers.push(attemptNumber);
          if (attemptNumber < 3) {
            throw new Error(`attempt ${attemptNumber}`);
          }

          return 'recovered';
        },
      };

      const summary = await new TaskScheduler().run([flakyTask]);

      assert.deepEqual(attemptNumbers, [1, 2, 3]);
      assert.deepEqual(summary.outcomeByTaskId.get('flaky'), {
        taskId: 'flaky',
        status: 'succeeded',
        attemptCount: 3,
        output: 'recovered',
      });
    });

    it('fails with the last error once retries are exhausted', async () => {
      const attemptErrors = [new Error('attempt 1'), new Error('attempt 2'), new Error('attempt 3')];
      const failingTask: TaskDefinition = {
        id: 'failing',
        retryPolicy: { maxRetryCount: 2 },
        run: ({ attemptNumber }) => {
          throw attemptErrors[attemptNumber - 1];
        },
      };

      const summary = await new TaskScheduler().run([failingTask]);
      const failingOutcome = summary.outcomeByTaskId.get('failing');

      assert.equal(summary.isSuccessful, false);
      assert.deepEqual(summary.completedTaskIds, ['failing']);
      assert.ok(failingOutcome?.status === 'failed');
      assert.equal(failingOutcome.attemptCount, 3);
      assert.equal(failingOutcome.error, attemptErrors[2]);
    });

    it('waits for the configured delay before the next attempt', async () => {
      const attemptStartTimes: number[] = [];
      const flakyTask: TaskDefinition = {
        id: 'flaky',
        retryPolicy: { maxRetryCount: 1, delayMs: 30 },
        run: ({ attemptNumber }) => {
          attemptStartTimes.push(performance.now());
          if (attemptNumber === 1) {
            throw new Error('first attempt');
          }
        },
      };

      await new TaskScheduler().run([flakyTask]);
      const [firstStartTime = NaN, secondStartTime = NaN] = attemptStartTimes;
      const elapsedMs = secondStartTime - firstStartTime;

      // Timers have millisecond resolution and may fire marginally early.
      assert.ok(elapsedMs >= 28, `retried after ${elapsedMs} ms`);
    });

    it('cancels a task immediately when the run is cancelled during its retry delay', async () => {
      const abortController = new AbortController();
      const scheduler = new TaskScheduler();
      const retryNotification = createDeferred<void>();
      scheduler.subscribe((event) => {
        if (event.type === 'task-retry') {
          retryNotification.resolve();
        }
      });
      const failingTask: TaskDefinition = {
        ...createFailingTask('failing', new Error('failure')),
        retryPolicy: { maxRetryCount: 1, delayMs: 5_000 },
      };

      const runPromise = scheduler.run([failingTask], { signal: abortController.signal });
      await retryNotification.promise;
      await waitForMacrotask();
      const abortTime = performance.now();
      abortController.abort();
      const summary = await runPromise;
      const elapsedMs = performance.now() - abortTime;

      assert.ok(elapsedMs < 1_000, `settled after ${elapsedMs} ms`);
      assert.deepEqual(summary.completedTaskIds, []);
      assert.deepEqual(summary.outcomeByTaskId.get('failing'), {
        taskId: 'failing',
        status: 'cancelled',
        attemptCount: 1,
      });
    });
  });

  describe('fail-fast mode', () => {
    it('signals in-flight tasks and keeps the output of those that still resolve', async () => {
      const failure = new Error('failure');
      const taskDefinitions: TaskDefinition[] = [
        {
          id: 'a-in-flight',
          run: async ({ signal }) => {
            await waitForAbort(signal);
            return 'finished';
          },
        },
        createFailingTask('b-failing', failure),
      ];

      const summary = await new TaskScheduler().run(taskDefinitions);

      assert.equal(summary.isSuccessful, false);
      assert.deepEqual(summary.completedTaskIds, ['b-failing', 'a-in-flight']);
      assert.deepEqual(summary.outcomeByTaskId.get('a-in-flight'), {
        taskId: 'a-in-flight',
        status: 'succeeded',
        attemptCount: 1,
        output: 'finished',
      });
    });

    it('cancels in-flight tasks that reject afterwards, without retrying them', async () => {
      const taskDefinitions: TaskDefinition[] = [
        {
          id: 'a-in-flight',
          retryPolicy: { maxRetryCount: 3 },
          run: async ({ signal }) => {
            await waitForAbort(signal);
            throw new Error('interrupted');
          },
        },
        createFailingTask('b-failing', new Error('failure')),
      ];

      const summary = await new TaskScheduler().run(taskDefinitions);

      assert.deepEqual(summary.completedTaskIds, ['b-failing']);
      assert.deepEqual(summary.outcomeByTaskId.get('a-in-flight'), {
        taskId: 'a-in-flight',
        status: 'cancelled',
        attemptCount: 1,
      });
    });

    it('cancels unstarted tasks without invoking them', async () => {
      const failure = new Error('failure');
      const invokedTaskIds: string[] = [];
      const recordInvocation: TaskDefinition['run'] = ({ taskId }) => invokedTaskIds.push(taskId);
      const taskDefinitions: TaskDefinition[] = [
        createFailingTask('a-failing', failure),
        { id: 'b-queued', run: recordInvocation },
        { id: 'c-dependent', dependencyIds: ['a-failing'], run: recordInvocation },
      ];

      const summary = await new TaskScheduler({ concurrencyLimit: 1 }).run(taskDefinitions);

      assert.deepEqual(invokedTaskIds, []);
      assert.deepEqual(
        [...summary.outcomeByTaskId.values()],
        [
          { taskId: 'a-failing', status: 'failed', attemptCount: 1, error: failure },
          { taskId: 'b-queued', status: 'cancelled', attemptCount: 0 },
          { taskId: 'c-dependent', status: 'cancelled', attemptCount: 0 },
        ],
      );
    });

    it('waits for in-flight tasks before the run completes', async () => {
      const inFlightRelease = createDeferred<void>();
      const runCancellation = createDeferred<void>();
      const progressLog: string[] = [];
      const taskDefinitions: TaskDefinition[] = [
        {
          id: 'a-in-flight',
          run: async ({ signal }) => {
            await waitForAbort(signal);
            runCancellation.resolve();
            await inFlightRelease.promise;
          },
        },
        createFailingTask('b-failing', new Error('failure')),
      ];

      const runPromise = new TaskScheduler().run(taskDefinitions).then(() => {
        progressLog.push('run completed');
      });
      await runCancellation.promise;
      await waitForMacrotask();
      progressLog.push('in-flight task released');
      inFlightRelease.resolve();
      await runPromise;

      assert.deepEqual(progressLog, ['in-flight task released', 'run completed']);
    });
  });

  describe('continue-on-error mode', () => {
    it('skips direct and transitive dependents while independent branches succeed', async () => {
      const failure = new Error('failure');
      const taskDefinitions: TaskDefinition[] = [
        createFailingTask('a-failing', failure),
        { id: 'b-direct', dependencyIds: ['a-failing', 'd-independent'], run: () => undefined },
        { id: 'c-transitive', dependencyIds: ['b-direct'], run: () => undefined },
        { id: 'd-independent', run: async ({ signal }) => signal.aborted },
        { id: 'e-independent', dependencyIds: ['d-independent'], run: ({ signal }) => signal.aborted },
      ];

      const summary = await new TaskScheduler({ failureMode: 'continue-on-error' }).run(taskDefinitions);

      assert.equal(summary.isSuccessful, false);
      assert.deepEqual(summary.completedTaskIds, ['a-failing', 'd-independent', 'e-independent']);
      assert.deepEqual(
        summary.outcomeByTaskId,
        new Map<string, unknown>([
          ['a-failing', { taskId: 'a-failing', status: 'failed', attemptCount: 1, error: failure }],
          ['b-direct', { taskId: 'b-direct', status: 'skipped', attemptCount: 0 }],
          ['c-transitive', { taskId: 'c-transitive', status: 'skipped', attemptCount: 0 }],
          ['d-independent', { taskId: 'd-independent', status: 'succeeded', attemptCount: 1, output: false }],
          ['e-independent', { taskId: 'e-independent', status: 'succeeded', attemptCount: 1, output: false }],
        ]),
      );
    });
  });

  describe('external cancellation', () => {
    const cancellationSources: {
      description: string;
      createOptions(signal: AbortSignal): {
        schedulerOptions: TaskSchedulerOptions;
        runOptions: TaskRunOptions;
      };
    }[] = [
      {
        description: 'scheduler signal',
        createOptions: (signal) => ({
          schedulerOptions: { signal },
          runOptions: { signal: new AbortController().signal },
        }),
      },
      {
        description: 'run signal',
        createOptions: (signal) => ({
          schedulerOptions: { signal: new AbortController().signal },
          runOptions: { signal },
        }),
      },
    ];

    for (const { description, createOptions } of cancellationSources) {
      describe(description, () => {
        it('cancels every task without invoking any when already aborted', async () => {
          const { schedulerOptions, runOptions } = createOptions(AbortSignal.abort());
          const invokedTaskIds: string[] = [];
          const recordInvocation: TaskDefinition['run'] = ({ taskId }) => invokedTaskIds.push(taskId);
          const taskDefinitions: TaskDefinition[] = [
            { id: 'a', run: recordInvocation },
            { id: 'b', dependencyIds: ['a'], run: recordInvocation },
          ];

          const summary = await new TaskScheduler(schedulerOptions).run(taskDefinitions, runOptions);

          assert.equal(summary.isSuccessful, false);
          assert.deepEqual(invokedTaskIds, []);
          assert.deepEqual(
            [...summary.outcomeByTaskId.values()],
            [
              { taskId: 'a', status: 'cancelled', attemptCount: 0 },
              { taskId: 'b', status: 'cancelled', attemptCount: 0 },
            ],
          );
        });

        it('settles in-flight and unstarted tasks when aborted mid-run', async () => {
          const abortController = new AbortController();
          const { schedulerOptions, runOptions } = createOptions(abortController.signal);
          const inFlightStart = createDeferred<void>();
          const taskDefinitions: TaskDefinition[] = [
            {
              id: 'a-resolving',
              run: async ({ signal }) => {
                await waitForAbort(signal);
                return 'finished';
              },
            },
            {
              id: 'b-rejecting',
              run: async ({ signal }) => {
                inFlightStart.resolve();
                await waitForAbort(signal);
                throw new Error('interrupted');
              },
            },
            { id: 'c-unstarted', dependencyIds: ['a-resolving'], run: () => undefined },
          ];

          const runPromise = new TaskScheduler(schedulerOptions).run(taskDefinitions, runOptions);
          await inFlightStart.promise;
          abortController.abort();
          const summary = await runPromise;

          assert.equal(summary.isSuccessful, false);
          assert.deepEqual(summary.completedTaskIds, ['a-resolving']);
          assert.deepEqual(
            [...summary.outcomeByTaskId.values()],
            [
              { taskId: 'a-resolving', status: 'succeeded', attemptCount: 1, output: 'finished' },
              { taskId: 'b-rejecting', status: 'cancelled', attemptCount: 1 },
              { taskId: 'c-unstarted', status: 'cancelled', attemptCount: 0 },
            ],
          );
        });
      });
    }
  });

  describe('lifecycle notifications', () => {
    it('reports starts before invocation, then retries and completion', async () => {
      const firstError = new Error('first attempt');
      const scheduler = new TaskScheduler();
      const progressLog: (TaskLifecycleEvent | string)[] = [];
      scheduler.subscribe((event) => progressLog.push(event));
      const flakyTask: TaskDefinition = {
        id: 'flaky',
        retryPolicy: { maxRetryCount: 1 },
        run: ({ attemptNumber }) => {
          progressLog.push(`invocation ${attemptNumber}`);
          if (attemptNumber === 1) {
            throw firstError;
          }
        },
      };

      await scheduler.run([flakyTask]);

      assert.deepEqual(progressLog, [
        { type: 'task-start', taskId: 'flaky', attemptNumber: 1 },
        'invocation 1',
        { type: 'task-retry', taskId: 'flaky', failedAttemptNumber: 1, error: firstError },
        { type: 'task-start', taskId: 'flaky', attemptNumber: 2 },
        'invocation 2',
        { type: 'task-completion', taskId: 'flaky', status: 'succeeded', attemptCount: 2 },
      ]);
    });

    it('reports completion exactly once per task, even with several failed dependencies', async () => {
      const scheduler = new TaskScheduler({ failureMode: 'continue-on-error' });
      const completionDescriptions: string[] = [];
      scheduler.subscribe((event) => {
        if (event.type === 'task-completion') {
          completionDescriptions.push(`${event.taskId} ${event.status} ${event.attemptCount}`);
        }
      });
      const taskDefinitions: TaskDefinition[] = [
        createFailingTask('a', new Error('failure')),
        createFailingTask('b', new Error('failure')),
        { id: 'c', dependencyIds: ['a', 'b'], run: () => undefined },
        { id: 'd', dependencyIds: ['b', 'c'], run: () => undefined },
        { id: 'e', run: () => undefined },
      ];

      await scheduler.run(taskDefinitions);

      assert.deepEqual(completionDescriptions.sort(), [
        'a failed 1',
        'b failed 1',
        'c skipped 0',
        'd skipped 0',
        'e succeeded 1',
      ]);
    });

    it('stops notifying an unsubscribed listener, even when unsubscribed twice', async () => {
      const scheduler = new TaskScheduler();
      const removedListenerEvents: TaskLifecycleEvent[] = [];
      const remainingListenerEvents: TaskLifecycleEvent[] = [];
      const unsubscribe = scheduler.subscribe((event) => removedListenerEvents.push(event));
      scheduler.subscribe((event) => remainingListenerEvents.push(event));

      unsubscribe();
      unsubscribe();
      await scheduler.run([{ id: 'a', run: () => undefined }]);

      assert.equal(removedListenerEvents.length, 0);
      assert.equal(remainingListenerEvents.length, 2);
    });

    it('isolates a throwing listener from the run and other listeners', async () => {
      const scheduler = new TaskScheduler();
      const receivedEventTypes: string[] = [];
      scheduler.subscribe(() => {
        throw new Error('listener failure');
      });
      scheduler.subscribe((event) => receivedEventTypes.push(event.type));

      const summary = await scheduler.run([{ id: 'a', run: () => undefined }]);

      assert.equal(summary.isSuccessful, true);
      assert.deepEqual(receivedEventTypes, ['task-start', 'task-completion']);
    });

    it('does not invoke a task whose start listener cancels the run', async () => {
      const abortController = new AbortController();
      const scheduler = new TaskScheduler();
      const invokedTaskIds: string[] = [];
      scheduler.subscribe((event) => {
        if (event.type === 'task-start') {
          abortController.abort();
        }
      });
      const taskDefinition: TaskDefinition = {
        id: 'a',
        run: ({ taskId }) => invokedTaskIds.push(taskId),
      };

      const summary = await scheduler.run([taskDefinition], { signal: abortController.signal });

      assert.deepEqual(invokedTaskIds, []);
      assert.deepEqual(summary.outcomeByTaskId.get('a'), {
        taskId: 'a',
        status: 'cancelled',
        attemptCount: 0,
      });
    });
  });
});

interface Deferred<Result> {
  readonly promise: Promise<Result>;
  readonly resolve: (result: Result) => void;
}

function createDeferred<Result>(): Deferred<Result> {
  let resolve!: (result: Result) => void;
  const promise = new Promise<Result>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

function createFailingTask(id: string, error: Error): TaskDefinition {
  return {
    id,
    run: () => {
      throw error;
    },
  };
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

/** Lets every pending promise reaction run. */
function waitForMacrotask(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
