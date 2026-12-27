import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  computeTopologicalOrder,
  DuplicateTaskIdError,
  InvalidTaskConfigError,
  TaskDependencyCycleError,
  TaskScheduler,
  TaskSchedulerError,
  UnknownTaskDependencyError,
  validateTaskGraph,
  type TaskDefinition,
  type TaskExecutionSummary,
  type TaskFailureMode,
  type TaskLifecycleEvent,
  type TaskOutcome,
  type TaskRetryPolicy,
} from '../src/index.ts';

interface DeferredControl<T = void> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T | PromiseLike<T>) => void;
  readonly reject: (reason?: unknown) => void;
}

function createDeferredControl<T = void>(): DeferredControl<T> {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function createNoopTask(
  id: string,
  dependencies?: readonly string[],
): TaskDefinition<string> {
  return {
    id,
    dependencies,
    run: () => id,
  };
}

function getTaskOutcome(summary: TaskExecutionSummary, taskId: string): TaskOutcome {
  const outcome = summary.outcomes[taskId];
  assert.ok(outcome, `Expected outcome for task "${taskId}"`);
  return outcome;
}

describe('TaskScheduler validation', () => {
  it('rejects empty and whitespace-only task IDs', () => {
    const invalidTaskIds = ['', '   ', '\t\n'];

    for (const invalidId of invalidTaskIds) {
      assert.throws(
        () => new TaskScheduler([createNoopTask(invalidId)]),
        (error: unknown) => {
          assert.ok(error instanceof TaskSchedulerError);
          assert.ok(error instanceof InvalidTaskConfigError);
          assert.ok(error.setting.length > 0);
          return true;
        },
      );
    }
  });

  it('rejects duplicate task IDs with the duplicated ID', () => {
    const duplicateTasks = [
      createNoopTask('build'),
      createNoopTask('test'),
      createNoopTask('build'),
    ];

    assert.throws(
      () => validateTaskGraph(duplicateTasks),
      (error: unknown) => {
        assert.ok(error instanceof DuplicateTaskIdError);
        assert.equal(error.taskId, 'build');
        return true;
      },
    );
  });

  it('rejects unknown dependencies with task ID and missing dependency ID', () => {
    const tasksWithUnknownDep = [
      createNoopTask('compile'),
      createNoopTask('deploy', ['compile', 'package']),
    ];

    assert.throws(
      () => validateTaskGraph(tasksWithUnknownDep),
      (error: unknown) => {
        assert.ok(error instanceof UnknownTaskDependencyError);
        assert.equal(error.taskId, 'deploy');
        assert.equal(error.missingDependencyId, 'package');
        return true;
      },
    );
  });

  it('rejects self-loop dependencies with a two-element cycle sequence', () => {
    const selfLoopTasks = [createNoopTask('a', ['a'])];

    assert.throws(
      () => validateTaskGraph(selfLoopTasks),
      (error: unknown) => {
        assert.ok(error instanceof TaskDependencyCycleError);
        assert.deepEqual(error.cycleTaskIds, ['a', 'a']);
        return true;
      },
    );
  });

  it('rejects multi-node cycles with an ordered cycle sequence', () => {
    const cyclicTasks = [
      createNoopTask('entry'),
      createNoopTask('a', ['c']),
      createNoopTask('b', ['a']),
      createNoopTask('c', ['b']),
    ];
    const dependencyEdges = new Map<string, string>([
      ['a', 'c'],
      ['b', 'a'],
      ['c', 'b'],
    ]);
    const dependentEdges = new Map<string, string>([
      ['c', 'a'],
      ['a', 'b'],
      ['b', 'c'],
    ]);

    assert.throws(
      () => validateTaskGraph(cyclicTasks),
      (error: unknown) => {
        assert.ok(error instanceof TaskDependencyCycleError);

        const cycle = error.cycleTaskIds;
        assert.equal(cycle.length, 4);
        assert.equal(cycle[0], cycle[cycle.length - 1]);
        assert.deepEqual(new Set(cycle.slice(0, 3)), new Set(['a', 'b', 'c']));

        let followsDependencyDirection = true;
        let followsDependentDirection = true;

        for (let idx = 0; idx < cycle.length - 1; idx += 1) {
          const fromId = cycle[idx];
          const toId = cycle[idx + 1];

          assert.ok(fromId !== undefined && toId !== undefined);

          if (dependencyEdges.get(fromId) !== toId) {
            followsDependencyDirection = false;
          }
          if (dependentEdges.get(fromId) !== toId) {
            followsDependentDirection = false;
          }
        }

        assert.ok(followsDependencyDirection || followsDependentDirection);
        return true;
      },
    );
  });

  it('rejects invalid concurrency limits', () => {
    const invalidConcurrencyValues = [0, -1, 1.5, Number.NaN, -Infinity];

    for (const concurrency of invalidConcurrencyValues) {
      assert.throws(
        () => new TaskScheduler([createNoopTask('a')], { concurrency }),
        (error: unknown) => {
          assert.ok(error instanceof InvalidTaskConfigError);
          assert.ok(error.setting.length > 0);
          return true;
        },
      );
    }
  });

  it('rejects an invalid failure mode', () => {
    const invalidFailureMode = 'ignore-all' as unknown as TaskFailureMode;

    assert.throws(
      () => new TaskScheduler([createNoopTask('a')], { failureMode: invalidFailureMode }),
      (error: unknown) => {
        assert.ok(error instanceof InvalidTaskConfigError);
        assert.ok(error.setting.length > 0);
        return true;
      },
    );
  });

  it('rejects invalid retry policies', () => {
    const invalidPolicies: readonly TaskRetryPolicy[] = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Number.NaN },
      { maxRetries: Infinity },
      { maxRetries: 1, delayMs: -5 },
      { maxRetries: 1, delayMs: Number.NaN },
      { maxRetries: 1, delayMs: Infinity },
    ];

    for (const retryPolicy of invalidPolicies) {
      const taskWithBadPolicy: TaskDefinition = {
        id: 'flaky',
        retryPolicy,
        run: () => 'ok',
      };

      assert.throws(
        () => new TaskScheduler([taskWithBadPolicy]),
        (error: unknown) => {
          assert.ok(error instanceof InvalidTaskConfigError);
          assert.ok(error.setting.length > 0);
          return true;
        },
      );
    }
  });

  it('fails validation before executing any task even with a pre-aborted signal', () => {
    let invocationCount = 0;
    const preAbortedController = new AbortController();
    preAbortedController.abort(new Error('already cancelled'));

    const invalidTasks: readonly TaskDefinition[] = [
      {
        id: 'a',
        dependencies: ['missing'],
        run: () => {
          invocationCount += 1;
          return 'a';
        },
      },
    ];

    assert.throws(
      () => new TaskScheduler(invalidTasks, { signal: preAbortedController.signal }),
      UnknownTaskDependencyError,
    );
    assert.equal(invocationCount, 0);
  });
});

describe('TaskScheduler topological ordering', () => {
  it('computes a deterministic topological order with lexicographical tie-breaking', () => {
    const tasks = [
      createNoopTask('d'),
      createNoopTask('b', ['d']),
      createNoopTask('a', ['c']),
      createNoopTask('c'),
    ];

    const computedOrder = computeTopologicalOrder(tasks);
    const validatedGraph = validateTaskGraph(tasks);
    const scheduler = new TaskScheduler(tasks);
    const schedulerOrder = scheduler.getTopologicalOrder();

    assert.deepEqual(computedOrder, ['c', 'a', 'd', 'b']);
    assert.deepEqual(validatedGraph.topologicalOrder, ['c', 'a', 'd', 'b']);
    assert.deepEqual(schedulerOrder, ['c', 'a', 'd', 'b']);
  });
});

describe('TaskScheduler graph execution and dependency outputs', () => {
  it('succeeds immediately on an empty task graph', async () => {
    const scheduler = new TaskScheduler([]);

    const summary = await scheduler.run();

    assert.deepEqual(scheduler.getTopologicalOrder(), []);
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.outcomes, {});
    assert.deepEqual(summary.completionOrder, []);
  });

  it('passes direct-only read-only dependency outputs along a linear chain', async () => {
    const seenKeysByTask: Record<string, readonly string[]> = {};
    let isDependencyOutputsReadOnly = false;

    const linearTasks: readonly TaskDefinition[] = [
      {
        id: 'step-a',
        run: (context) => {
          assert.equal(context.taskId, 'step-a');
          assert.equal(context.attempt, 1);
          seenKeysByTask[context.taskId] = Object.keys(context.dependencyOutputs);
          return 10;
        },
      },
      {
        id: 'step-b',
        dependencies: ['step-a'],
        run: (context) => {
          seenKeysByTask[context.taskId] = Object.keys(context.dependencyOutputs);
          return (context.dependencyOutputs['step-a'] as number) * 2;
        },
      },
      {
        id: 'step-c',
        dependencies: ['step-b'],
        run: (context) => {
          seenKeysByTask[context.taskId] = Object.keys(context.dependencyOutputs);
          isDependencyOutputsReadOnly = Object.isFrozen(context.dependencyOutputs);

          assert.throws(() => {
            (context.dependencyOutputs as Record<string, unknown>)['step-b'] = 999;
          }, TypeError);

          return (context.dependencyOutputs['step-b'] as number) + 5;
        },
      },
    ];
    const scheduler = new TaskScheduler(linearTasks);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.completionOrder, ['step-a', 'step-b', 'step-c']);
    assert.equal(getTaskOutcome(summary, 'step-c').output, 25);
    assert.deepEqual(seenKeysByTask, {
      'step-a': [],
      'step-b': ['step-a'],
      'step-c': ['step-b'],
    });
    assert.equal(isDependencyOutputsReadOnly, true);
  });

  it('deduplicates repeated dependencies in a diamond graph', async () => {
    let sinkRunCount = 0;
    let sinkDependencyKeys: readonly string[] = [];

    const diamondTasks: readonly TaskDefinition[] = [
      {
        id: 'root',
        run: () => 'base',
      },
      {
        id: 'left',
        dependencies: ['root'],
        run: async (context) => `${String(context.dependencyOutputs['root'])}-L`,
      },
      {
        id: 'right',
        dependencies: ['root', 'root'],
        run: async (context) => `${String(context.dependencyOutputs['root'])}-R`,
      },
      {
        id: 'sink',
        dependencies: ['left', 'right', 'left', 'right'],
        run: (context) => {
          sinkRunCount += 1;
          sinkDependencyKeys = Object.keys(context.dependencyOutputs).sort();
          return `${String(context.dependencyOutputs['left'])}+${String(context.dependencyOutputs['right'])}`;
        },
      },
    ];
    const scheduler = new TaskScheduler(diamondTasks);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(sinkRunCount, 1);
    assert.deepEqual(sinkDependencyKeys, ['left', 'right']);
    assert.equal(getTaskOutcome(summary, 'sink').output, 'base-L+base-R');
    assert.equal(summary.completionOrder[0], 'root');
    assert.equal(summary.completionOrder[summary.completionOrder.length - 1], 'sink');
  });

  it('executes fan-out and fan-in graphs with direct dependency isolation', async () => {
    const fanTasks: readonly TaskDefinition[] = [
      {
        id: 'source',
        run: () => 3,
      },
      {
        id: 'worker-1',
        dependencies: ['source'],
        run: async (context) => (context.dependencyOutputs['source'] as number) + 1,
      },
      {
        id: 'worker-2',
        dependencies: ['source'],
        run: async (context) => (context.dependencyOutputs['source'] as number) + 2,
      },
      {
        id: 'worker-3',
        dependencies: ['source'],
        run: async (context) => (context.dependencyOutputs['source'] as number) + 3,
      },
      {
        id: 'merge',
        dependencies: ['worker-1', 'worker-2', 'worker-3'],
        run: (context) => {
          assert.equal('source' in context.dependencyOutputs, false);
          return (
            (context.dependencyOutputs['worker-1'] as number) +
            (context.dependencyOutputs['worker-2'] as number) +
            (context.dependencyOutputs['worker-3'] as number)
          );
        },
      },
    ];
    const scheduler = new TaskScheduler(fanTasks);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(getTaskOutcome(summary, 'merge').output, 15);
    assert.equal(summary.completionOrder[0], 'source');
    assert.equal(summary.completionOrder[4], 'merge');
  });
});

describe('TaskScheduler concurrency and deterministic dispatch', () => {
  it('enforces the concurrency limit including during retry delays', async () => {
    let activeTaskCount = 0;
    let peakActiveTaskCount = 0;
    const timeline: string[] = [];

    const tasks: readonly TaskDefinition[] = [
      {
        id: 'a-retrying',
        retryPolicy: { maxRetries: 1, delayMs: 35 },
        run: async (context) => {
          activeTaskCount += 1;
          peakActiveTaskCount = Math.max(peakActiveTaskCount, activeTaskCount);
          timeline.push(`a-start-${context.attempt}`);

          try {
            if (context.attempt === 1) {
              throw new Error('transient');
            }
            return 'a-done';
          } finally {
            activeTaskCount -= 1;
          }
        },
      },
      {
        id: 'b-waiting',
        run: async () => {
          activeTaskCount += 1;
          peakActiveTaskCount = Math.max(peakActiveTaskCount, activeTaskCount);
          timeline.push('b-start');

          try {
            return 'b-done';
          } finally {
            activeTaskCount -= 1;
          }
        },
      },
    ];
    const scheduler = new TaskScheduler(tasks, { concurrency: 1 });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(peakActiveTaskCount, 1);
    assert.deepEqual(timeline, ['a-start-1', 'a-start-2', 'b-start']);
  });

  it('dispatches ready tasks in lexicographical ID order', async () => {
    const dispatchOrder: string[] = [];
    const releaseGates = new Map<string, DeferredControl>([
      ['alpha', createDeferredControl()],
      ['bravo', createDeferredControl()],
      ['charlie', createDeferredControl()],
      ['delta', createDeferredControl()],
    ]);

    const unorderedTasks: readonly TaskDefinition[] = [
      'delta',
      'charlie',
      'alpha',
      'bravo',
    ].map((taskId) => ({
      id: taskId,
      run: async () => {
        dispatchOrder.push(taskId);
        const gate = releaseGates.get(taskId);
        assert.ok(gate);
        await gate.promise;
        return taskId;
      },
    }));
    const scheduler = new TaskScheduler(unorderedTasks, { concurrency: 2 });

    const runPromise = scheduler.run();
    await Promise.resolve();

    assert.deepEqual(dispatchOrder, ['alpha', 'bravo']);

    releaseGates.get('alpha')?.resolve();
    releaseGates.get('bravo')?.resolve();
    releaseGates.get('charlie')?.resolve();
    releaseGates.get('delta')?.resolve();

    const summary = await runPromise;

    assert.equal(summary.succeeded, true);
    assert.deepEqual(dispatchOrder, ['alpha', 'bravo', 'charlie', 'delta']);
  });
});

describe('TaskScheduler retries', () => {
  it('retries synchronous throws and async rejections until a task succeeds', async () => {
    const observedAttempts: number[] = [];

    const retryingTask: TaskDefinition<string> = {
      id: 'flaky',
      retryPolicy: { maxRetries: 2 },
      run: (context) => {
        observedAttempts.push(context.attempt);

        if (context.attempt === 1) {
          throw new Error('sync failure');
        }
        if (context.attempt === 2) {
          return Promise.reject(new Error('async failure'));
        }
        return 'recovered';
      },
    };
    const scheduler = new TaskScheduler([retryingTask]);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(observedAttempts, [1, 2, 3]);
    assert.deepEqual(getTaskOutcome(summary, 'flaky'), {
      taskId: 'flaky',
      status: 'succeeded',
      attempts: 3,
      output: 'recovered',
    });
  });

  it('fails with the final error once retries are exhausted', async () => {
    const finalError = new Error('final attempt failure');

    const alwaysFailingTask: TaskDefinition = {
      id: 'broken',
      retryPolicy: { maxRetries: 2, delayMs: 0 },
      run: async (context) => {
        if (context.attempt < 3) {
          throw new Error(`attempt ${context.attempt} failed`);
        }
        throw finalError;
      },
    };
    const scheduler = new TaskScheduler([alwaysFailingTask]);

    const summary = await scheduler.run();
    const brokenOutcome = getTaskOutcome(summary, 'broken');

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.completionOrder, ['broken']);
    assert.equal(brokenOutcome.status, 'failed');
    assert.equal(brokenOutcome.attempts, 3);
    assert.equal(brokenOutcome.error, finalError);
  });

  it('waits for the configured retry delay before the next attempt', async () => {
    const attemptTimestamps: number[] = [];

    const delayedRetryTask: TaskDefinition<string> = {
      id: 'delayed',
      retryPolicy: { maxRetries: 1, delayMs: 35 },
      run: (context) => {
        attemptTimestamps.push(performance.now());

        if (context.attempt === 1) {
          throw new Error('retry me');
        }
        return 'done';
      },
    };
    const scheduler = new TaskScheduler([delayedRetryTask]);

    const summary = await scheduler.run();
    const firstTimestamp = attemptTimestamps[0];
    const secondTimestamp = attemptTimestamps[1];

    assert.equal(summary.succeeded, true);
    assert.equal(attemptTimestamps.length, 2);
    assert.ok(firstTimestamp !== undefined && secondTimestamp !== undefined);

    const elapsedMs = secondTimestamp - firstTimestamp;
    assert.ok(elapsedMs >= 25, `Expected retry delay >= 25ms, got ${elapsedMs}ms`);
  });

  it('cancels immediately during a retry delay without invoking the next attempt', async () => {
    let invocationCount = 0;
    const runController = new AbortController();

    const longDelayTask: TaskDefinition = {
      id: 'slow-retry',
      retryPolicy: { maxRetries: 2, delayMs: 5000 },
      run: () => {
        invocationCount += 1;
        throw new Error('transient');
      },
    };
    const scheduler = new TaskScheduler([longDelayTask]);

    scheduler.subscribe((event) => {
      if (event.type === 'retry') {
        setTimeout(() => {
          runController.abort(new Error('cancel during delay'));
        }, 10);
      }
    });

    const startTime = performance.now();
    const summary = await scheduler.run({ signal: runController.signal });
    const elapsedMs = performance.now() - startTime;
    const outcome = getTaskOutcome(summary, 'slow-retry');

    assert.equal(summary.succeeded, false);
    assert.equal(invocationCount, 1);
    assert.equal(outcome.status, 'cancelled');
    assert.equal(outcome.attempts, 1);
    assert.deepEqual(summary.completionOrder, []);
    assert.ok(elapsedMs < 500, `Expected fast cancellation, got ${elapsedMs}ms`);
  });
});

describe('TaskScheduler failure modes', () => {
  it('signals in-flight tasks, settles unstarted tasks as cancelled, and waits in fail-fast mode', async () => {
    const failingGate = createDeferredControl();
    const resolvingGate = createDeferredControl<string>();
    const rejectingGate = createDeferredControl();
    let unstartedInvocations = 0;
    let resolvingSignalAborted = false;
    let rejectingSignalAborted = false;
    let inFlightSettledBeforeRunFinished = false;

    const tasks: readonly TaskDefinition[] = [
      {
        id: 'a-fails',
        run: async () => {
          await failingGate.promise;
          throw new Error('boom');
        },
      },
      {
        id: 'b-resolves-after-cancel',
        run: async (context) => {
          const result = await resolvingGate.promise;
          resolvingSignalAborted = context.signal.aborted;
          return result;
        },
      },
      {
        id: 'c-rejects-after-cancel',
        run: async (context) => {
          try {
            await rejectingGate.promise;
          } finally {
            rejectingSignalAborted = context.signal.aborted;
          }
        },
      },
      {
        id: 'd-unstarted',
        dependencies: ['b-resolves-after-cancel'],
        run: () => {
          unstartedInvocations += 1;
          return 'never';
        },
      },
    ];
    const scheduler = new TaskScheduler(tasks);

    const runPromise = scheduler.run();
    let isRunFinished = false;
    runPromise.then(() => {
      isRunFinished = true;
    });

    failingGate.resolve();
    await new Promise((resolve) => setTimeout(resolve, 15));

    assert.equal(isRunFinished, false);

    resolvingGate.resolve('graceful-finish');
    rejectingGate.reject(new Error('aborted work'));
    inFlightSettledBeforeRunFinished = !isRunFinished;

    const summary = await runPromise;

    assert.equal(inFlightSettledBeforeRunFinished, true);
    assert.equal(resolvingSignalAborted, true);
    assert.equal(rejectingSignalAborted, true);
    assert.equal(unstartedInvocations, 0);
    assert.equal(summary.succeeded, false);
    assert.equal(getTaskOutcome(summary, 'a-fails').status, 'failed');
    assert.equal(getTaskOutcome(summary, 'b-resolves-after-cancel').status, 'succeeded');
    assert.equal(
      getTaskOutcome(summary, 'b-resolves-after-cancel').output,
      'graceful-finish',
    );
    assert.equal(getTaskOutcome(summary, 'c-rejects-after-cancel').status, 'cancelled');
    assert.equal(getTaskOutcome(summary, 'c-rejects-after-cancel').attempts, 1);
    assert.equal(getTaskOutcome(summary, 'd-unstarted').status, 'cancelled');
    assert.equal(getTaskOutcome(summary, 'd-unstarted').attempts, 0);
    assert.deepEqual(summary.completionOrder, ['a-fails', 'b-resolves-after-cancel']);
  });

  it('skips direct and transitive dependents while independent branches succeed in continue-on-error mode', async () => {
    let skippedInvocations = 0;
    let independentObservedAbort = false;

    const tasks: readonly TaskDefinition[] = [
      {
        id: 'fail-root',
        run: async () => {
          throw new Error('root failure');
        },
      },
      {
        id: 'direct-dep',
        dependencies: ['fail-root'],
        run: () => {
          skippedInvocations += 1;
          return 'direct';
        },
      },
      {
        id: 'transitive-dep',
        dependencies: ['direct-dep'],
        run: () => {
          skippedInvocations += 1;
          return 'transitive';
        },
      },
      {
        id: 'independent-a',
        run: async (context) => {
          await new Promise((resolve) => setTimeout(resolve, 15));
          independentObservedAbort = context.signal.aborted;
          return 'ok-a';
        },
      },
      {
        id: 'independent-b',
        dependencies: ['independent-a'],
        run: (context) => `${String(context.dependencyOutputs['independent-a'])}-b`,
      },
    ];
    const scheduler = new TaskScheduler(tasks, { failureMode: 'continue-on-error' });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(skippedInvocations, 0);
    assert.equal(independentObservedAbort, false);
    assert.equal(getTaskOutcome(summary, 'fail-root').status, 'failed');
    assert.equal(getTaskOutcome(summary, 'direct-dep').status, 'skipped');
    assert.equal(getTaskOutcome(summary, 'direct-dep').attempts, 0);
    assert.equal(getTaskOutcome(summary, 'transitive-dep').status, 'skipped');
    assert.equal(getTaskOutcome(summary, 'transitive-dep').attempts, 0);
    assert.equal(getTaskOutcome(summary, 'independent-a').status, 'succeeded');
    assert.equal(getTaskOutcome(summary, 'independent-b').status, 'succeeded');
    assert.equal(getTaskOutcome(summary, 'independent-b').output, 'ok-a-b');
    assert.deepEqual(summary.completionOrder, [
      'fail-root',
      'independent-a',
      'independent-b',
    ]);
  });
});

describe('TaskScheduler external cancellation', () => {
  it('cancels all tasks without invoking them when scheduler signal is pre-aborted', async () => {
    let invocationCount = 0;
    const schedulerController = new AbortController();
    schedulerController.abort();

    const tasks: readonly TaskDefinition[] = [
      {
        id: 'a',
        run: () => {
          invocationCount += 1;
          return 'a';
        },
      },
      {
        id: 'b',
        dependencies: ['a'],
        run: () => {
          invocationCount += 1;
          return 'b';
        },
      },
    ];
    const scheduler = new TaskScheduler(tasks, { signal: schedulerController.signal });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(invocationCount, 0);
    assert.equal(getTaskOutcome(summary, 'a').status, 'cancelled');
    assert.equal(getTaskOutcome(summary, 'a').attempts, 0);
    assert.equal(getTaskOutcome(summary, 'b').status, 'cancelled');
    assert.equal(getTaskOutcome(summary, 'b').attempts, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  it('cancels all tasks without invoking them when per-run signal is pre-aborted', async () => {
    let invocationCount = 0;
    const runController = new AbortController();
    runController.abort();

    const tasks: readonly TaskDefinition[] = [
      {
        id: 'a',
        run: () => {
          invocationCount += 1;
          return 'a';
        },
      },
    ];
    const scheduler = new TaskScheduler(tasks);

    const summary = await scheduler.run({ signal: runController.signal });

    assert.equal(summary.succeeded, false);
    assert.equal(invocationCount, 0);
    assert.equal(getTaskOutcome(summary, 'a').status, 'cancelled');
    assert.equal(getTaskOutcome(summary, 'a').attempts, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  it('handles mid-run cancellation from the scheduler-level signal', async () => {
    const schedulerController = new AbortController();
    const resolvingGate = createDeferredControl<string>();
    const rejectingGate = createDeferredControl();
    let unstartedInvocations = 0;

    const tasks: readonly TaskDefinition[] = [
      {
        id: 'in-flight-ok',
        run: async () => await resolvingGate.promise,
      },
      {
        id: 'in-flight-abort',
        run: async () => {
          await rejectingGate.promise;
        },
      },
      {
        id: 'pending',
        dependencies: ['in-flight-ok'],
        run: () => {
          unstartedInvocations += 1;
          return 'never';
        },
      },
    ];
    const scheduler = new TaskScheduler(tasks, { signal: schedulerController.signal });

    const runPromise = scheduler.run();
    await Promise.resolve();

    schedulerController.abort(new Error('scheduler aborted'));
    resolvingGate.resolve('completed-anyway');
    rejectingGate.reject(new Error('stopped'));

    const summary = await runPromise;

    assert.equal(summary.succeeded, false);
    assert.equal(unstartedInvocations, 0);
    assert.equal(getTaskOutcome(summary, 'in-flight-ok').status, 'succeeded');
    assert.equal(getTaskOutcome(summary, 'in-flight-ok').output, 'completed-anyway');
    assert.equal(getTaskOutcome(summary, 'in-flight-abort').status, 'cancelled');
    assert.equal(getTaskOutcome(summary, 'pending').status, 'cancelled');
    assert.equal(getTaskOutcome(summary, 'pending').attempts, 0);
  });

  it('handles mid-run cancellation from the per-run signal', async () => {
    const runController = new AbortController();
    const inFlightGate = createDeferredControl();
    let observedAbort = false;
    let unstartedInvocations = 0;

    const tasks: readonly TaskDefinition[] = [
      {
        id: 'active',
        run: async (context) => {
          try {
            await inFlightGate.promise;
          } finally {
            observedAbort = context.signal.aborted;
          }
        },
      },
      {
        id: 'queued',
        dependencies: ['active'],
        run: () => {
          unstartedInvocations += 1;
          return 'queued';
        },
      },
    ];
    const scheduler = new TaskScheduler(tasks);

    const runPromise = scheduler.run({ signal: runController.signal });
    await Promise.resolve();

    runController.abort(new Error('run aborted'));
    inFlightGate.reject(new Error('cancelled'));

    const summary = await runPromise;

    assert.equal(observedAbort, true);
    assert.equal(unstartedInvocations, 0);
    assert.equal(summary.succeeded, false);
    assert.equal(getTaskOutcome(summary, 'active').status, 'cancelled');
    assert.equal(getTaskOutcome(summary, 'active').attempts, 1);
    assert.equal(getTaskOutcome(summary, 'queued').status, 'cancelled');
    assert.equal(getTaskOutcome(summary, 'queued').attempts, 0);
  });
});

describe('TaskScheduler lifecycle notifications', () => {
  it('delivers start, retry, and single complete events synchronously', async () => {
    const recordedEvents: TaskLifecycleEvent[] = [];
    const retryError = new Error('first attempt failed');
    let startEventDeliveredBeforeBody = false;

    const tasks: readonly TaskDefinition[] = [
      {
        id: 'retrying-task',
        retryPolicy: { maxRetries: 1 },
        run: (context) => {
          if (context.attempt === 1) {
            const firstEvent = recordedEvents[0];
            startEventDeliveredBeforeBody =
              recordedEvents.length === 1 &&
              firstEvent !== undefined &&
              firstEvent.type === 'start' &&
              firstEvent.taskId === 'retrying-task' &&
              firstEvent.attempt === 1;
            throw retryError;
          }
          return 'ok';
        },
      },
      {
        id: 'failing-task',
        dependencies: ['retrying-task'],
        run: () => {
          throw new Error('terminal failure');
        },
      },
      {
        id: 'skipped-task',
        dependencies: ['failing-task'],
        run: () => 'never',
      },
    ];
    const scheduler = new TaskScheduler(tasks, { failureMode: 'continue-on-error' });
    scheduler.subscribe((event) => {
      recordedEvents.push(event);
    });

    await scheduler.run();

    assert.equal(startEventDeliveredBeforeBody, true);
    assert.deepEqual(recordedEvents, [
      { type: 'start', taskId: 'retrying-task', attempt: 1 },
      { type: 'retry', taskId: 'retrying-task', attempt: 1, error: retryError },
      { type: 'start', taskId: 'retrying-task', attempt: 2 },
      { type: 'complete', taskId: 'retrying-task', status: 'succeeded', attempts: 2 },
      { type: 'start', taskId: 'failing-task', attempt: 1 },
      { type: 'complete', taskId: 'failing-task', status: 'failed', attempts: 1 },
      { type: 'complete', taskId: 'skipped-task', status: 'skipped', attempts: 0 },
    ]);
  });

  it('stops delivering events after unsubscribing and supports idempotent unsubscribe', async () => {
    const receivedEvents: TaskLifecycleEvent[] = [];
    const scheduler = new TaskScheduler([createNoopTask('a')]);

    const unsubscribe = scheduler.subscribe((event) => {
      receivedEvents.push(event);
    });

    await scheduler.run();
    const eventCountAfterFirstRun = receivedEvents.length;

    unsubscribe();
    unsubscribe();

    await scheduler.run();

    assert.equal(eventCountAfterFirstRun, 2);
    assert.equal(receivedEvents.length, 2);
  });
});

describe('TaskScheduler reusability', () => {
  it('supports multiple independent runs without mutating original task definitions', async () => {
    let runCounter = 0;
    const originalDependencies = ['base', 'base'];
    const originalRetryPolicy: TaskRetryPolicy = { maxRetries: 1 };

    const taskDefinitions: TaskDefinition[] = [
      {
        id: 'base',
        run: () => {
          runCounter += 1;
          return runCounter;
        },
      },
      {
        id: 'derived',
        dependencies: originalDependencies,
        retryPolicy: originalRetryPolicy,
        run: (context) => (context.dependencyOutputs['base'] as number) * 10,
      },
    ];
    const scheduler = new TaskScheduler(taskDefinitions);

    const abortedController = new AbortController();
    abortedController.abort();

    const cancelledSummary = await scheduler.run({ signal: abortedController.signal });
    const firstSuccessSummary = await scheduler.run();
    const secondSuccessSummary = await scheduler.run();

    assert.equal(cancelledSummary.succeeded, false);
    assert.equal(firstSuccessSummary.succeeded, true);
    assert.equal(getTaskOutcome(firstSuccessSummary, 'derived').output, 10);
    assert.equal(secondSuccessSummary.succeeded, true);
    assert.equal(getTaskOutcome(secondSuccessSummary, 'derived').output, 20);
    assert.deepEqual(originalDependencies, ['base', 'base']);
    assert.deepEqual(originalRetryPolicy, { maxRetries: 1 });
  });
});
