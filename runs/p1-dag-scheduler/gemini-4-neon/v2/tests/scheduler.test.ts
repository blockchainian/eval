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
import type { FailureMode, RetryPolicy, RunEvent, TaskDefinition } from '../src/index.ts';

interface DeferredGate<T = void> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T | PromiseLike<T>) => void;
  readonly reject: (reason?: unknown) => void;
}

function createDeferredGate<T = void>(): DeferredGate<T> {
  let resolveGate!: (value: T | PromiseLike<T>) => void;
  let rejectGate!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolveGate = resolve;
    rejectGate = reject;
  });

  return { promise, resolve: resolveGate, reject: rejectGate };
}

function waitDelay(durationMs: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, durationMs);
  });
}

function createNoopTask(
  id: string,
  deps?: readonly string[],
  retry?: RetryPolicy
): TaskDefinition<string> {
  return {
    id,
    deps,
    retry,
    run: () => id,
  };
}

describe('graph validation', () => {
  it('rejects empty and whitespace-only task IDs with InvalidConfigError', () => {
    const invalidTaskIds = ['', '   ', '\t\n'];

    for (const invalidTaskId of invalidTaskIds) {
      assert.throws(
        () => validateGraph([createNoopTask(invalidTaskId)]),
        (err: unknown) => {
          return (
            err instanceof InvalidConfigError &&
            err instanceof SchedulerError &&
            err.name === 'InvalidConfigError' &&
            err.field === 'id'
          );
        }
      );
    }
  });

  it('rejects duplicate task IDs with DuplicateTaskError', () => {
    const duplicateTasks = [createNoopTask('build'), createNoopTask('build')];

    assert.throws(
      () => validateGraph(duplicateTasks),
      (err: unknown) => {
        return (
          err instanceof DuplicateTaskError &&
          err instanceof SchedulerError &&
          err.name === 'DuplicateTaskError' &&
          err.taskId === 'build'
        );
      }
    );
  });

  it('rejects unknown dependencies with UnknownDependencyError', () => {
    const tasksWithMissingDep = [createNoopTask('deploy', ['missing-build'])];

    assert.throws(
      () => validateGraph(tasksWithMissingDep),
      (err: unknown) => {
        return (
          err instanceof UnknownDependencyError &&
          err instanceof SchedulerError &&
          err.name === 'UnknownDependencyError' &&
          err.taskId === 'deploy' &&
          err.dependencyId === 'missing-build'
        );
      }
    );
  });

  it('rejects self-loop dependencies with CycleDetectedError', () => {
    const selfLoopTasks = [createNoopTask('self', ['self'])];

    assert.throws(
      () => validateGraph(selfLoopTasks),
      (err: unknown) => {
        if (
          !(err instanceof CycleDetectedError) ||
          !(err instanceof SchedulerError) ||
          err.name !== 'CycleDetectedError'
        ) {
          return false;
        }
        assert.deepEqual(err.cycle, ['self', 'self']);
        return true;
      }
    );
  });

  it('rejects multi-node cycles and reports the exact cycle path', () => {
    const cyclicTasks = [
      createNoopTask('root'),
      createNoopTask('a', ['c', 'root']),
      createNoopTask('b', ['a']),
      createNoopTask('c', ['b']),
    ];

    const dependencyEdgeByTaskId = new Map<string, string>([
      ['a', 'c'],
      ['b', 'a'],
      ['c', 'b'],
    ]);
    const dependentEdgeByTaskId = new Map<string, string>([
      ['c', 'a'],
      ['a', 'b'],
      ['b', 'c'],
    ]);

    assert.throws(
      () => validateGraph(cyclicTasks),
      (err: unknown) => {
        if (!(err instanceof CycleDetectedError)) {
          return false;
        }

        const cyclePath = err.cycle;
        assert.equal(cyclePath.length, 4);

        const firstTaskId = cyclePath[0];
        const lastTaskId = cyclePath[cyclePath.length - 1];
        assert.ok(firstTaskId !== undefined);
        assert.equal(firstTaskId, lastTaskId);

        const uniqueTaskIds = [...new Set(cyclePath.slice(0, -1))].sort();
        assert.deepEqual(uniqueTaskIds, ['a', 'b', 'c']);

        let matchesDependencyDirection = true;
        let matchesDependentDirection = true;
        for (let idx = 0; idx < cyclePath.length - 1; idx += 1) {
          const fromId = cyclePath[idx];
          const toId = cyclePath[idx + 1];
          assert.ok(fromId !== undefined && toId !== undefined);
          if (dependencyEdgeByTaskId.get(fromId) !== toId) {
            matchesDependencyDirection = false;
          }
          if (dependentEdgeByTaskId.get(fromId) !== toId) {
            matchesDependentDirection = false;
          }
        }

        assert.ok(matchesDependencyDirection || matchesDependentDirection);
        return true;
      }
    );
  });

  it('rejects invalid retry policies with InvalidConfigError', () => {
    const invalidRetryPolicies: readonly RetryPolicy[] = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Number.NaN },
      { maxRetries: Number.POSITIVE_INFINITY },
      { maxRetries: 1, delayMs: -10 },
      { maxRetries: 1, delayMs: Number.NaN },
      { maxRetries: 1, delayMs: Number.POSITIVE_INFINITY },
    ];

    for (const invalidPolicy of invalidRetryPolicies) {
      assert.throws(
        () => validateGraph([createNoopTask('flaky', undefined, invalidPolicy)]),
        (err: unknown) => {
          return err instanceof InvalidConfigError && err.field === 'retry';
        }
      );
    }
  });
});

describe('topologicalSort', () => {
  it('returns an empty array for an empty graph', () => {
    const sortedTaskIds = topologicalSort([]);
    assert.deepEqual(sortedTaskIds, []);
  });

  it('breaks ties deterministically in lexicographical ID order', () => {
    const taskDefinitions = [
      createNoopTask('z-leaf', ['m-mid', 'a-mid']),
      createNoopTask('b-root'),
      createNoopTask('a-root'),
      createNoopTask('m-mid', ['a-root']),
      createNoopTask('a-mid', ['b-root']),
      createNoopTask('c-root'),
    ];

    const sortedTaskIds = topologicalSort(taskDefinitions);

    assert.deepEqual(sortedTaskIds, [
      'a-root',
      'b-root',
      'a-mid',
      'c-root',
      'm-mid',
      'z-leaf',
    ]);
  });
});

describe('DagScheduler configuration', () => {
  it('validates concurrency option and accepts positive integers or Infinity', () => {
    const invalidConcurrencies = [0, -1, 1.5, Number.NaN, Number.NEGATIVE_INFINITY];

    for (const invalidConcurrency of invalidConcurrencies) {
      assert.throws(
        () => new DagScheduler({ concurrency: invalidConcurrency }),
        (err: unknown) => {
          return err instanceof InvalidConfigError && err.field === 'concurrency';
        }
      );
    }

    const boundedScheduler = new DagScheduler({ concurrency: 2 });
    const unboundedScheduler = new DagScheduler({ concurrency: Number.POSITIVE_INFINITY });
    assert.ok(boundedScheduler instanceof DagScheduler);
    assert.ok(unboundedScheduler instanceof DagScheduler);
  });

  it('rejects invalid failureMode with InvalidConfigError', () => {
    const invalidFailureMode = 'ignore-errors' as unknown as FailureMode;

    assert.throws(
      () => new DagScheduler({ failureMode: invalidFailureMode }),
      (err: unknown) => {
        return err instanceof InvalidConfigError && err.field === 'failureMode';
      }
    );
  });

  it('validates addTask inputs eagerly and supports fluent chaining', () => {
    const scheduler = new DagScheduler();
    const returnedScheduler = scheduler.addTask(createNoopTask('first'));
    assert.equal(returnedScheduler, scheduler);

    assert.throws(
      () => scheduler.addTask(createNoopTask('   ')),
      (err: unknown) => err instanceof InvalidConfigError && err.field === 'id'
    );
    assert.throws(
      () => scheduler.addTask(createNoopTask('first')),
      (err: unknown) => err instanceof DuplicateTaskError && err.taskId === 'first'
    );
    assert.throws(
      () => scheduler.addTask(createNoopTask('second', undefined, { maxRetries: -1 })),
      (err: unknown) => err instanceof InvalidConfigError && err.field === 'retry'
    );
  });

  it('rejects run() without invoking any task when graph validation fails', async () => {
    let executedTaskCount = 0;
    const scheduler = new DagScheduler();

    scheduler
      .addTask({
        id: 'valid-root',
        run: () => {
          executedTaskCount += 1;
          return 'ok';
        },
      })
      .addTask({
        id: 'broken',
        deps: ['nonexistent'],
        run: () => {
          executedTaskCount += 1;
          return 'never';
        },
      });

    await assert.rejects(
      () => scheduler.run(),
      (err: unknown) => {
        return (
          err instanceof UnknownDependencyError &&
          err.taskId === 'broken' &&
          err.dependencyId === 'nonexistent'
        );
      }
    );
    assert.equal(executedTaskCount, 0);
  });
});

describe('execution and dependencies', () => {
  it('resolves immediately for an empty scheduler', async () => {
    const scheduler = new DagScheduler();

    const runSummary = await scheduler.run();

    assert.equal(runSummary.succeeded, true);
    assert.equal(runSummary.results.size, 0);
    assert.deepEqual(runSummary.order, []);
  });

  it('executes a linear chain of sync and async tasks with direct-only ctx.results', async () => {
    const observedDepKeysByTaskId = new Map<string, string[]>();
    const scheduler = new DagScheduler();

    scheduler
      .addTask({
        id: 'step-1',
        run: (ctx) => {
          observedDepKeysByTaskId.set(ctx.taskId, [...ctx.results.keys()]);
          return 10;
        },
      })
      .addTask({
        id: 'step-2',
        deps: ['step-1'],
        run: async (ctx) => {
          observedDepKeysByTaskId.set(ctx.taskId, [...ctx.results.keys()]);
          await waitDelay(5);
          return (ctx.results.get('step-1') as number) * 2;
        },
      })
      .addTask({
        id: 'step-3',
        deps: ['step-2'],
        run: (ctx) => {
          observedDepKeysByTaskId.set(ctx.taskId, [...ctx.results.keys()]);
          return (ctx.results.get('step-2') as number) + 5;
        },
      });

    const runSummary = await scheduler.run();

    assert.equal(runSummary.succeeded, true);
    assert.deepEqual(runSummary.order, ['step-1', 'step-2', 'step-3']);
    assert.deepEqual(observedDepKeysByTaskId.get('step-1'), []);
    assert.deepEqual(observedDepKeysByTaskId.get('step-2'), ['step-1']);
    assert.deepEqual(observedDepKeysByTaskId.get('step-3'), ['step-2']);
    assert.equal(runSummary.results.get('step-3')?.value, 25);
  });

  it('executes a diamond DAG and isolates ctx.results to direct dependencies', async () => {
    const observedJoinResults = new Map<string, unknown>();
    const scheduler = new DagScheduler();

    scheduler
      .addTask({
        id: 'root',
        run: () => 'root-value',
      })
      .addTask({
        id: 'left',
        deps: ['root'],
        run: async (ctx) => {
          await waitDelay(10);
          return `${ctx.results.get('root') as string}:left`;
        },
      })
      .addTask({
        id: 'right',
        deps: ['root'],
        run: async (ctx) => {
          await waitDelay(5);
          return `${ctx.results.get('root') as string}:right`;
        },
      })
      .addTask({
        id: 'join',
        deps: ['left', 'right'],
        run: (ctx) => {
          for (const [depId, depValue] of ctx.results.entries()) {
            observedJoinResults.set(depId, depValue);
          }
          return `${ctx.results.get('left') as string}+${ctx.results.get('right') as string}`;
        },
      });

    const runSummary = await scheduler.run();

    assert.equal(runSummary.succeeded, true);
    assert.equal(observedJoinResults.has('root'), false);
    assert.equal(observedJoinResults.get('left'), 'root-value:left');
    assert.equal(observedJoinResults.get('right'), 'root-value:right');
    assert.equal(runSummary.results.get('join')?.value, 'root-value:left+root-value:right');
    assert.equal(runSummary.order[0], 'root');
    assert.equal(runSummary.order[3], 'join');
  });

  it('executes a fan-out/fan-in DAG and deduplicates repeated deps', async () => {
    let observedDepCount = 0;
    const scheduler = new DagScheduler();

    scheduler
      .addTask({ id: 'source', run: () => 3 })
      .addTask({
        id: 'worker-1',
        deps: ['source', 'source'],
        run: (ctx) => {
          observedDepCount = ctx.results.size;
          return (ctx.results.get('source') as number) + 1;
        },
      })
      .addTask({
        id: 'worker-2',
        deps: ['source'],
        run: (ctx) => (ctx.results.get('source') as number) + 2,
      })
      .addTask({
        id: 'worker-3',
        deps: ['source'],
        run: (ctx) => (ctx.results.get('source') as number) + 3,
      })
      .addTask({
        id: 'aggregate',
        deps: ['worker-1', 'worker-2', 'worker-3', 'worker-2'],
        run: (ctx) => {
          const v1 = ctx.results.get('worker-1') as number;
          const v2 = ctx.results.get('worker-2') as number;
          const v3 = ctx.results.get('worker-3') as number;
          return v1 + v2 + v3;
        },
      });

    const runSummary = await scheduler.run();

    assert.equal(runSummary.succeeded, true);
    assert.equal(observedDepCount, 1);
    assert.equal(runSummary.results.get('aggregate')?.value, 15);
  });
});

describe('concurrency and dispatch order', () => {
  it('enforces concurrency limit across concurrent tasks', async () => {
    let activeTaskCount = 0;
    let peakActiveTaskCount = 0;
    const scheduler = new DagScheduler({ concurrency: 2 });

    for (let idx = 1; idx <= 5; idx += 1) {
      scheduler.addTask({
        id: `task-${idx}`,
        run: async () => {
          activeTaskCount += 1;
          if (activeTaskCount > peakActiveTaskCount) {
            peakActiveTaskCount = activeTaskCount;
          }
          await waitDelay(15);
          activeTaskCount -= 1;
          return idx;
        },
      });
    }

    const runSummary = await scheduler.run();

    assert.equal(runSummary.succeeded, true);
    assert.equal(peakActiveTaskCount, 2);
  });

  it('keeps the concurrency slot occupied during retry delays', async () => {
    const timeline: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 });

    scheduler
      .addTask({
        id: 'a-retrying',
        retry: { maxRetries: 1, delayMs: 25 },
        run: (ctx) => {
          timeline.push(`a:attempt-${ctx.attempt}`);
          if (ctx.attempt === 1) {
            throw new Error('transient');
          }
          return 'recovered';
        },
      })
      .addTask({
        id: 'b-waiting',
        run: () => {
          timeline.push('b:start');
          return 'done';
        },
      });

    const runSummary = await scheduler.run();

    assert.equal(runSummary.succeeded, true);
    assert.deepEqual(timeline, ['a:attempt-1', 'a:attempt-2', 'b:start']);
  });

  it('dispatches ready tasks in deterministic lexicographical ID order', async () => {
    const dispatchedTaskIds: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 });

    scheduler
      .addTask({
        id: 'delta',
        run: () => {
          dispatchedTaskIds.push('delta');
        },
      })
      .addTask({
        id: 'alpha',
        run: () => {
          dispatchedTaskIds.push('alpha');
        },
      })
      .addTask({
        id: 'charlie',
        deps: ['alpha'],
        run: () => {
          dispatchedTaskIds.push('charlie');
        },
      })
      .addTask({
        id: 'bravo',
        deps: ['alpha'],
        run: () => {
          dispatchedTaskIds.push('bravo');
        },
      });

    const runSummary = await scheduler.run();

    assert.equal(runSummary.succeeded, true);
    assert.deepEqual(dispatchedTaskIds, ['alpha', 'bravo', 'charlie', 'delta']);
  });
});

describe('retries', () => {
  it('succeeds when a subsequent retry attempt resolves', async () => {
    const observedAttempts: number[] = [];
    const scheduler = new DagScheduler();

    scheduler.addTask({
      id: 'flaky',
      retry: { maxRetries: 2, delayMs: 5 },
      run: (ctx) => {
        observedAttempts.push(ctx.attempt);
        if (ctx.attempt < 3) {
          throw new Error(`failure-${ctx.attempt}`);
        }
        return 'ok-on-third';
      },
    });

    const runSummary = await scheduler.run();
    const taskResult = runSummary.results.get('flaky');

    assert.equal(runSummary.succeeded, true);
    assert.deepEqual(observedAttempts, [1, 2, 3]);
    assert.equal(taskResult?.status, 'succeeded');
    assert.equal(taskResult?.attempts, 3);
    assert.equal(taskResult?.value, 'ok-on-third');
  });

  it('fails with the final error after exhausting maxRetries', async () => {
    const finalError = new Error('permanent-failure');
    const scheduler = new DagScheduler();

    scheduler.addTask({
      id: 'always-fails',
      retry: { maxRetries: 2, delayMs: 0 },
      run: (ctx) => {
        if (ctx.attempt === 3) {
          throw finalError;
        }
        throw new Error(`attempt-${ctx.attempt}`);
      },
    });

    const runSummary = await scheduler.run();
    const taskResult = runSummary.results.get('always-fails');

    assert.equal(runSummary.succeeded, false);
    assert.equal(taskResult?.status, 'failed');
    assert.equal(taskResult?.attempts, 3);
    assert.equal(taskResult?.error, finalError);
    assert.deepEqual(runSummary.order, ['always-fails']);
  });

  it('waits at least delayMs between retry attempts', async () => {
    const attemptTimestamps: number[] = [];
    const retryDelayMs = 35;
    const scheduler = new DagScheduler();

    scheduler.addTask({
      id: 'delayed-retry',
      retry: { maxRetries: 1, delayMs: retryDelayMs },
      run: (ctx) => {
        attemptTimestamps.push(Date.now());
        if (ctx.attempt === 1) {
          throw new Error('retry-me');
        }
        return 'done';
      },
    });

    const runSummary = await scheduler.run();
    const firstTimestamp = attemptTimestamps[0];
    const secondTimestamp = attemptTimestamps[1];

    assert.equal(runSummary.succeeded, true);
    assert.ok(firstTimestamp !== undefined && secondTimestamp !== undefined);
    assert.ok(secondTimestamp - firstTimestamp >= retryDelayMs - 5);
  });

  it('cancels cleanly when aborted during a retry delay without starting the next attempt', async () => {
    let invocationCount = 0;
    const abortController = new AbortController();
    const retryScheduledGate = createDeferredGate();
    const scheduler = new DagScheduler();

    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        retryScheduledGate.resolve();
      }
    });

    scheduler.addTask({
      id: 'retry-abort',
      retry: { maxRetries: 3, delayMs: 200 },
      run: () => {
        invocationCount += 1;
        throw new Error('transient');
      },
    });

    const runPromise = scheduler.run(abortController.signal);
    await retryScheduledGate.promise;
    const abortStartedAt = Date.now();
    abortController.abort();

    const runSummary = await runPromise;
    const elapsedAfterAbortMs = Date.now() - abortStartedAt;
    const taskResult = runSummary.results.get('retry-abort');

    assert.equal(runSummary.succeeded, false);
    assert.equal(invocationCount, 1);
    assert.equal(taskResult?.status, 'cancelled');
    assert.equal(taskResult?.attempts, 1);
    assert.ok(elapsedAfterAbortMs < 150);
  });
});

describe('failure modes', () => {
  it('fail-fast aborts in-flight tasks, cancels pending tasks, and waits for in-flight cleanup', async () => {
    const failTriggerGate = createDeferredGate();
    const cleanupDoneGate = createDeferredGate();
    let inFlightCleanupCompleted = false;
    let pendingTaskInvoked = false;
    let abortableSawSignal = false;

    const scheduler = new DagScheduler({ failureMode: 'fail-fast' });

    scheduler
      .addTask({
        id: 'a-failing',
        run: async () => {
          await failTriggerGate.promise;
          throw new Error('boom');
        },
      })
      .addTask({
        id: 'b-abortable',
        run: (ctx) => {
          return new Promise<string>((_resolve, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => {
                abortableSawSignal = true;
                reject(new Error('aborted-in-flight'));
              },
              { once: true }
            );
          });
        },
      })
      .addTask({
        id: 'c-completing',
        run: async (ctx) => {
          ctx.signal.addEventListener(
            'abort',
            () => {
              setTimeout(() => {
                inFlightCleanupCompleted = true;
                cleanupDoneGate.resolve();
              }, 20);
            },
            { once: true }
          );
          await cleanupDoneGate.promise;
          return 'cleaned-up';
        },
      })
      .addTask({
        id: 'd-pending',
        deps: ['c-completing'],
        run: () => {
          pendingTaskInvoked = true;
          return 'never';
        },
      });

    const runPromise = scheduler.run();
    await waitDelay(10);
    failTriggerGate.resolve();

    const runSummary = await runPromise;

    assert.equal(runSummary.succeeded, false);
    assert.equal(abortableSawSignal, true);
    assert.equal(inFlightCleanupCompleted, true);
    assert.equal(pendingTaskInvoked, false);

    assert.equal(runSummary.results.get('a-failing')?.status, 'failed');
    assert.equal(runSummary.results.get('a-failing')?.attempts, 1);

    assert.equal(runSummary.results.get('b-abortable')?.status, 'cancelled');
    assert.equal(runSummary.results.get('b-abortable')?.attempts, 1);

    assert.equal(runSummary.results.get('c-completing')?.status, 'succeeded');
    assert.equal(runSummary.results.get('c-completing')?.value, 'cleaned-up');
    assert.equal(runSummary.results.get('c-completing')?.attempts, 1);

    assert.equal(runSummary.results.get('d-pending')?.status, 'cancelled');
    assert.equal(runSummary.results.get('d-pending')?.attempts, 0);

    assert.deepEqual(runSummary.order, ['a-failing', 'c-completing']);
  });

  it('continue-on-error skips direct and transitive dependents while independent branches succeed', async () => {
    let directDepInvoked = false;
    let transitiveDepInvoked = false;
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' });

    scheduler
      .addTask({
        id: 'failing-root',
        run: () => {
          throw new Error('root-failed');
        },
      })
      .addTask({
        id: 'direct-dependent',
        deps: ['failing-root'],
        run: () => {
          directDepInvoked = true;
          return 'never';
        },
      })
      .addTask({
        id: 'transitive-dependent',
        deps: ['direct-dependent'],
        run: () => {
          transitiveDepInvoked = true;
          return 'never';
        },
      })
      .addTask({
        id: 'independent-a',
        run: async () => {
          await waitDelay(15);
          return 'ok-a';
        },
      })
      .addTask({
        id: 'independent-b',
        deps: ['independent-a'],
        run: (ctx) => `${ctx.results.get('independent-a') as string}-b`,
      });

    const runSummary = await scheduler.run();

    assert.equal(runSummary.succeeded, false);
    assert.equal(directDepInvoked, false);
    assert.equal(transitiveDepInvoked, false);

    assert.equal(runSummary.results.get('failing-root')?.status, 'failed');
    assert.equal(runSummary.results.get('direct-dependent')?.status, 'skipped');
    assert.equal(runSummary.results.get('direct-dependent')?.attempts, 0);
    assert.equal(runSummary.results.get('transitive-dependent')?.status, 'skipped');
    assert.equal(runSummary.results.get('transitive-dependent')?.attempts, 0);
    assert.equal(runSummary.results.get('independent-a')?.status, 'succeeded');
    assert.equal(runSummary.results.get('independent-b')?.status, 'succeeded');
    assert.equal(runSummary.results.get('independent-b')?.value, 'ok-a-b');
    assert.deepEqual(runSummary.order, ['failing-root', 'independent-a', 'independent-b']);
  });
});

describe('external cancellation', () => {
  it('cancels all tasks immediately when constructor signal is already aborted', async () => {
    let executedTaskCount = 0;
    const abortController = new AbortController();
    abortController.abort();

    const scheduler = new DagScheduler({ signal: abortController.signal });
    scheduler
      .addTask({
        id: 'task-a',
        run: () => {
          executedTaskCount += 1;
        },
      })
      .addTask({
        id: 'task-b',
        deps: ['task-a'],
        run: () => {
          executedTaskCount += 1;
        },
      });

    const runSummary = await scheduler.run();

    assert.equal(runSummary.succeeded, false);
    assert.equal(executedTaskCount, 0);
    assert.deepEqual(runSummary.order, []);
    assert.equal(runSummary.results.get('task-a')?.status, 'cancelled');
    assert.equal(runSummary.results.get('task-a')?.attempts, 0);
    assert.equal(runSummary.results.get('task-b')?.status, 'cancelled');
    assert.equal(runSummary.results.get('task-b')?.attempts, 0);
  });

  it('cancels all tasks immediately when run(signal) is already aborted', async () => {
    let executedTaskCount = 0;
    const abortController = new AbortController();
    abortController.abort();

    const scheduler = new DagScheduler();
    scheduler.addTask({
      id: 'task-a',
      run: () => {
        executedTaskCount += 1;
      },
    });

    const runSummary = await scheduler.run(abortController.signal);

    assert.equal(runSummary.succeeded, false);
    assert.equal(executedTaskCount, 0);
    assert.equal(runSummary.results.get('task-a')?.status, 'cancelled');
    assert.equal(runSummary.results.get('task-a')?.attempts, 0);
  });

  it('aborts in-flight tasks and cancels pending tasks on mid-run constructor signal abort', async () => {
    const abortController = new AbortController();
    const taskStartedGate = createDeferredGate();
    const scheduler = new DagScheduler({ signal: abortController.signal });

    scheduler
      .addTask({
        id: 'in-flight',
        run: (ctx) => {
          taskStartedGate.resolve();
          return new Promise<string>((_resolve, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => {
                reject(new Error('cancelled-by-constructor-signal'));
              },
              { once: true }
            );
          });
        },
      })
      .addTask({
        id: 'downstream',
        deps: ['in-flight'],
        run: () => 'never',
      });

    const runPromise = scheduler.run();
    await taskStartedGate.promise;
    abortController.abort();

    const runSummary = await runPromise;

    assert.equal(runSummary.succeeded, false);
    assert.equal(runSummary.results.get('in-flight')?.status, 'cancelled');
    assert.equal(runSummary.results.get('in-flight')?.attempts, 1);
    assert.equal(runSummary.results.get('downstream')?.status, 'cancelled');
    assert.equal(runSummary.results.get('downstream')?.attempts, 0);
  });

  it('aborts in-flight tasks and cancels pending tasks on mid-run run(signal) abort', async () => {
    const abortController = new AbortController();
    const taskStartedGate = createDeferredGate();
    const scheduler = new DagScheduler();

    scheduler
      .addTask({
        id: 'in-flight-resolves',
        run: async (ctx) => {
          taskStartedGate.resolve();
          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => resolve(), { once: true });
          });
          return 'graceful-finish';
        },
      })
      .addTask({
        id: 'downstream',
        deps: ['in-flight-resolves'],
        run: () => 'never',
      });

    const runPromise = scheduler.run(abortController.signal);
    await taskStartedGate.promise;
    abortController.abort();

    const runSummary = await runPromise;

    assert.equal(runSummary.succeeded, false);
    assert.equal(runSummary.results.get('in-flight-resolves')?.status, 'succeeded');
    assert.equal(runSummary.results.get('in-flight-resolves')?.value, 'graceful-finish');
    assert.equal(runSummary.results.get('downstream')?.status, 'cancelled');
    assert.equal(runSummary.results.get('downstream')?.attempts, 0);
  });
});

describe('events', () => {
  it('emits task:start, task:retry, and task:complete in order with one complete event per task', async () => {
    const runEvents: RunEvent[] = [];
    const retryError = new Error('temporary');
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' });

    scheduler.onEvent((event) => {
      runEvents.push(event);
    });

    scheduler
      .addTask({
        id: 'a-retry-then-pass',
        retry: { maxRetries: 1, delayMs: 5 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            throw retryError;
          }
          return 'ok';
        },
      })
      .addTask({
        id: 'b-fail',
        deps: ['a-retry-then-pass'],
        run: () => {
          throw new Error('hard-fail');
        },
      })
      .addTask({
        id: 'c-skipped',
        deps: ['b-fail'],
        run: () => 'never',
      });

    await scheduler.run();

    assert.deepEqual(runEvents, [
      { type: 'task:start', taskId: 'a-retry-then-pass', attempt: 1 },
      { type: 'task:retry', taskId: 'a-retry-then-pass', attempt: 1, error: retryError },
      { type: 'task:start', taskId: 'a-retry-then-pass', attempt: 2 },
      { type: 'task:complete', taskId: 'a-retry-then-pass', status: 'succeeded', attempts: 2 },
      { type: 'task:start', taskId: 'b-fail', attempt: 1 },
      { type: 'task:complete', taskId: 'b-fail', status: 'failed', attempts: 1 },
      { type: 'task:complete', taskId: 'c-skipped', status: 'skipped', attempts: 0 },
    ]);
  });

  it('supports idempotent unsubscribe from onEvent', async () => {
    const capturedEvents: RunEvent[] = [];
    const scheduler = new DagScheduler();
    const unsubscribe = scheduler.onEvent((event) => {
      capturedEvents.push(event);
    });

    scheduler.addTask({ id: 'solo', run: () => 'ok' });

    unsubscribe();
    unsubscribe();

    await scheduler.run();

    assert.deepEqual(capturedEvents, []);
  });
});

describe('reusability', () => {
  it('produces independent runs on repeated run() calls without mutating task definitions', async () => {
    let externalCounter = 0;
    const depsList: readonly string[] = ['first', 'first'];
    const firstTask: TaskDefinition<number> = {
      id: 'first',
      run: () => {
        externalCounter += 1;
        return externalCounter;
      },
    };
    const secondTask: TaskDefinition<number> = {
      id: 'second',
      deps: depsList,
      run: (ctx) => (ctx.results.get('first') as number) * 10,
    };

    const scheduler = new DagScheduler();
    scheduler.addTask(firstTask).addTask(secondTask);

    const firstRunSummary = await scheduler.run();
    const secondRunSummary = await scheduler.run();

    assert.equal(firstRunSummary.succeeded, true);
    assert.equal(secondRunSummary.succeeded, true);
    assert.equal(firstRunSummary.results.get('first')?.value, 1);
    assert.equal(firstRunSummary.results.get('second')?.value, 10);
    assert.equal(secondRunSummary.results.get('first')?.value, 2);
    assert.equal(secondRunSummary.results.get('second')?.value, 20);
    assert.deepEqual(depsList, ['first', 'first']);
    assert.notEqual(firstRunSummary.results, secondRunSummary.results);
  });
});
