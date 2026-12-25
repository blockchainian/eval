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
  TaskDefinition,
} from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (result: T) => void;
  readonly reject: (reason?: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolveFn: (result: T) => void = () => {};
  let rejectFn: (reason?: unknown) => void = () => {};

  const promise = new Promise<T>((resolve, reject) => {
    resolveFn = resolve;
    rejectFn = reject;
  });

  return { promise, resolve: resolveFn, reject: rejectFn };
}

function waitMs(durationMs: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, durationMs);
  });
}

function createNoopTask(
  id: string,
  deps?: readonly string[],
  retry?: RetryPolicy,
): TaskDefinition<string> {
  return {
    id,
    deps,
    retry,
    run: () => id,
  };
}

describe('Graph validation', () => {
  it('rejects empty or whitespace task IDs', () => {
    const invalidIds = ['', '   ', '\t\n'];

    for (const invalidId of invalidIds) {
      const task = createNoopTask(invalidId);

      assert.throws(
        () => validateGraph([task]),
        (err: unknown) =>
          err instanceof InvalidConfigError &&
          err instanceof SchedulerError &&
          err.name === 'InvalidConfigError' &&
          err.field === 'id',
      );

      const scheduler = new DagScheduler();
      assert.throws(
        () => scheduler.addTask(task),
        (err: unknown) =>
          err instanceof InvalidConfigError && err.field === 'id',
      );
    }
  });

  it('rejects duplicate task IDs', () => {
    const firstTask = createNoopTask('dup');
    const secondTask = createNoopTask('dup');

    assert.throws(
      () => validateGraph([firstTask, secondTask]),
      (err: unknown) =>
        err instanceof DuplicateTaskError &&
        err instanceof SchedulerError &&
        err.name === 'DuplicateTaskError' &&
        err.taskId === 'dup',
    );

    const scheduler = new DagScheduler();
    scheduler.addTask(firstTask);

    assert.throws(
      () => scheduler.addTask(secondTask),
      (err: unknown) =>
        err instanceof DuplicateTaskError && err.taskId === 'dup',
    );
  });

  it('rejects unknown dependencies and does not execute tasks on run', async () => {
    const tasks = [createNoopTask('b', ['missing'])];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) =>
        err instanceof UnknownDependencyError &&
        err instanceof SchedulerError &&
        err.name === 'UnknownDependencyError' &&
        err.taskId === 'b' &&
        err.dependencyId === 'missing',
    );

    let executed = false;
    const scheduler = new DagScheduler();
    scheduler.addTask({
      id: 'a',
      run: () => {
        executed = true;
        return 'ok';
      },
    });
    scheduler.addTask(createNoopTask('b', ['missing']));

    await assert.rejects(
      () => scheduler.run(),
      (err: unknown) =>
        err instanceof UnknownDependencyError &&
        err.taskId === 'b' &&
        err.dependencyId === 'missing',
    );
    assert.equal(executed, false);
  });

  it('rejects self-loop dependencies with exact cycle path', () => {
    const tasks = [createNoopTask('self', ['self'])];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        if (!(err instanceof CycleDetectedError)) {
          return false;
        }

        assert.equal(err.name, 'CycleDetectedError');
        assert.deepEqual(err.cycle, ['self', 'self']);
        return true;
      },
    );
  });

  it('rejects multi-node cycles and reports a valid closed cycle path', () => {
    const depsByTask = new Map<string, readonly string[]>([
      ['root', []],
      ['a', ['root', 'c']],
      ['b', ['a']],
      ['c', ['b']],
    ]);

    const tasks = Array.from(depsByTask.entries(), ([id, deps]) =>
      createNoopTask(id, deps),
    );

    let detectedCycle: readonly string[] | undefined;

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        if (!(err instanceof CycleDetectedError)) {
          return false;
        }
        detectedCycle = err.cycle;
        return true;
      },
    );

    assert.ok(detectedCycle !== undefined);
    assert.equal(detectedCycle.length, 4);
    assert.equal(detectedCycle[0], detectedCycle[detectedCycle.length - 1]);

    const uniqueNodes = new Set(detectedCycle.slice(0, -1));
    assert.deepEqual(uniqueNodes, new Set(['a', 'b', 'c']));

    // Verify every consecutive pair follows a consistent directed edge in the cycle.
    let allFollowDeps = true;
    let allFollowDependents = true;

    for (let i = 0; i < detectedCycle.length - 1; i += 1) {
      const current = detectedCycle[i];
      const next = detectedCycle[i + 1];
      assert.ok(current !== undefined && next !== undefined);

      const currentDeps = depsByTask.get(current) ?? [];
      const nextDeps = depsByTask.get(next) ?? [];

      if (!currentDeps.includes(next)) {
        allFollowDeps = false;
      }
      if (!nextDeps.includes(current)) {
        allFollowDependents = false;
      }
    }

    assert.ok(allFollowDeps || allFollowDependents);
  });

  it('rejects invalid concurrency options', () => {
    const invalidValues = [0, -1, 1.5, Number.NaN, -Infinity];

    for (const concurrency of invalidValues) {
      assert.throws(
        () => new DagScheduler({ concurrency }),
        (err: unknown) =>
          err instanceof InvalidConfigError && err.field === 'concurrency',
      );
    }

    assert.ok(new DagScheduler({ concurrency: 1 }) instanceof DagScheduler);
    assert.ok(new DagScheduler({ concurrency: Infinity }) instanceof DagScheduler);
  });

  it('rejects invalid failureMode options', () => {
    const invalidMode = 'ignore-all' as FailureMode;

    assert.throws(
      () => new DagScheduler({ failureMode: invalidMode }),
      (err: unknown) =>
        err instanceof InvalidConfigError && err.field === 'failureMode',
    );
  });

  it('rejects invalid retry policies', () => {
    const invalidPolicies: readonly RetryPolicy[] = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Number.NaN },
      { maxRetries: Infinity },
      { maxRetries: 1, delayMs: -5 },
      { maxRetries: 1, delayMs: Number.NaN },
      { maxRetries: 1, delayMs: Infinity },
    ];

    for (const policy of invalidPolicies) {
      const task = createNoopTask('retry-check', undefined, policy);

      assert.throws(
        () => validateGraph([task]),
        (err: unknown) =>
          err instanceof InvalidConfigError && err.field === 'retry',
      );

      const scheduler = new DagScheduler();
      assert.throws(
        () => scheduler.addTask(task),
        (err: unknown) =>
          err instanceof InvalidConfigError && err.field === 'retry',
      );
    }
  });
});

describe('Topological sort', () => {
  it('breaks ties deterministically in lexicographical order', () => {
    const tasks = [
      createNoopTask('e', ['a', 'c', 'd']),
      createNoopTask('d'),
      createNoopTask('c', ['b']),
      createNoopTask('a', ['b']),
      createNoopTask('b'),
    ];

    const sortedOrder = topologicalSort(tasks);

    assert.deepEqual(sortedOrder, ['b', 'a', 'c', 'd', 'e']);
  });
});

describe('Basic DAG execution', () => {
  it('resolves immediately for an empty scheduler', async () => {
    const scheduler = new DagScheduler();

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.order, []);
  });

  it('executes a linear chain and passes only direct dependency results', async () => {
    const seenKeysByTask = new Map<string, string[]>();
    const scheduler = new DagScheduler();

    scheduler
      .addTask({
        id: 'step-1',
        run: (ctx) => {
          seenKeysByTask.set(ctx.taskId, Array.from(ctx.results.keys()));
          return 10;
        },
      })
      .addTask({
        id: 'step-2',
        deps: ['step-1'],
        run: async (ctx) => {
          seenKeysByTask.set(ctx.taskId, Array.from(ctx.results.keys()));
          const previous = ctx.results.get('step-1') as number;
          return previous * 2;
        },
      })
      .addTask({
        id: 'step-3',
        deps: ['step-2'],
        run: (ctx) => {
          seenKeysByTask.set(ctx.taskId, Array.from(ctx.results.keys()));
          const previous = ctx.results.get('step-2') as number;
          return previous + 5;
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['step-1', 'step-2', 'step-3']);
    assert.equal(summary.results.get('step-3')?.value, 25);
    assert.deepEqual(seenKeysByTask.get('step-1'), []);
    assert.deepEqual(seenKeysByTask.get('step-2'), ['step-1']);
    assert.deepEqual(seenKeysByTask.get('step-3'), ['step-2']);
  });

  it('executes a diamond DAG, deduplicates deps, and isolates direct results', async () => {
    let joinDepKeys: string[] = [];
    const scheduler = new DagScheduler();

    scheduler
      .addTask({
        id: 'root',
        run: () => 'base',
      })
      .addTask({
        id: 'left',
        deps: ['root'],
        run: async (ctx) => `${String(ctx.results.get('root'))}-L`,
      })
      .addTask({
        id: 'right',
        deps: ['root'],
        run: async (ctx) => `${String(ctx.results.get('root'))}-R`,
      })
      .addTask({
        id: 'join',
        deps: ['left', 'left', 'right'],
        run: (ctx) => {
          joinDepKeys = Array.from(ctx.results.keys()).sort();
          return `${String(ctx.results.get('left'))}+${String(ctx.results.get('right'))}`;
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.order[0], 'root');
    assert.equal(summary.order[summary.order.length - 1], 'join');
    assert.deepEqual(joinDepKeys, ['left', 'right']);
    assert.equal(summary.results.get('join')?.value, 'base-L+base-R');
  });

  it('executes a fan-out/fan-in DAG and collects all branch values at the sink', async () => {
    const scheduler = new DagScheduler();

    scheduler
      .addTask({
        id: 'source',
        run: () => 1,
      })
      .addTask({
        id: 'branch-a',
        deps: ['source'],
        run: async (ctx) => (ctx.results.get('source') as number) + 1,
      })
      .addTask({
        id: 'branch-b',
        deps: ['source'],
        run: async (ctx) => (ctx.results.get('source') as number) + 2,
      })
      .addTask({
        id: 'branch-c',
        deps: ['source'],
        run: async (ctx) => (ctx.results.get('source') as number) + 3,
      })
      .addTask({
        id: 'sink',
        deps: ['branch-a', 'branch-b', 'branch-c'],
        run: (ctx) => {
          assert.equal(ctx.results.has('source'), false);
          return (
            (ctx.results.get('branch-a') as number) +
            (ctx.results.get('branch-b') as number) +
            (ctx.results.get('branch-c') as number)
          );
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.get('sink')?.value, 9);
    assert.equal(summary.order[0], 'source');
    assert.equal(summary.order[summary.order.length - 1], 'sink');
  });
});

describe('Concurrency and deterministic dispatch', () => {
  it('enforces concurrency limit across concurrent tasks', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 });
    let activeCount = 0;
    let peakActiveCount = 0;

    for (const id of ['t1', 't2', 't3', 't4', 't5']) {
      scheduler.addTask({
        id,
        run: async () => {
          activeCount += 1;
          if (activeCount > peakActiveCount) {
            peakActiveCount = activeCount;
          }

          await waitMs(15);

          activeCount -= 1;
          return id;
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(peakActiveCount, 2);
  });

  it('holds the concurrency slot while a task waits on its retry delay', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 });
    const timeline: string[] = [];

    scheduler
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs: 25 },
        run: (ctx) => {
          timeline.push(`a:${ctx.attempt}`);
          if (ctx.attempt === 1) {
            throw new Error('transient');
          }
          return 'a-done';
        },
      })
      .addTask({
        id: 'b',
        run: () => {
          timeline.push('b:1');
          return 'b-done';
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(timeline, ['a:1', 'a:2', 'b:1']);
  });

  it('dispatches ready tasks in lexicographical ID order', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 });
    const dispatchOrder: string[] = [];

    scheduler
      .addTask({
        id: 'z',
        run: () => {
          dispatchOrder.push('z');
          return 'z';
        },
      })
      .addTask({
        id: 'b',
        run: () => {
          dispatchOrder.push('b');
          return 'b';
        },
      })
      .addTask({
        id: 'a',
        run: () => {
          dispatchOrder.push('a');
          return 'a';
        },
      })
      .addTask({
        id: 'd',
        deps: ['a'],
        run: () => {
          dispatchOrder.push('d');
          return 'd';
        },
      })
      .addTask({
        id: 'c',
        deps: ['a'],
        run: () => {
          dispatchOrder.push('c');
          return 'c';
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(dispatchOrder, ['a', 'b', 'c', 'd', 'z']);
  });
});

describe('Retries', () => {
  it('succeeds when a subsequent retry attempt resolves', async () => {
    const attemptsSeen: number[] = [];
    const scheduler = new DagScheduler();

    scheduler.addTask({
      id: 'flaky',
      retry: { maxRetries: 2, delayMs: 10 },
      run: (ctx) => {
        attemptsSeen.push(ctx.attempt);
        if (ctx.attempt < 3) {
          throw new Error(`attempt ${ctx.attempt} failed`);
        }
        return 'recovered';
      },
    });

    const summary = await scheduler.run();
    const taskResult = summary.results.get('flaky');

    assert.equal(summary.succeeded, true);
    assert.deepEqual(attemptsSeen, [1, 2, 3]);
    assert.equal(taskResult?.status, 'succeeded');
    assert.equal(taskResult?.attempts, 3);
    assert.equal(taskResult?.value, 'recovered');
  });

  it('fails after exhausting maxRetries and records the final error', async () => {
    const finalError = new Error('permanent failure');
    const scheduler = new DagScheduler();

    scheduler.addTask({
      id: 'always-fails',
      retry: { maxRetries: 2, delayMs: 5 },
      run: (ctx) => {
        if (ctx.attempt === 3) {
          throw finalError;
        }
        throw new Error(`attempt ${ctx.attempt}`);
      },
    });

    const summary = await scheduler.run();
    const taskResult = summary.results.get('always-fails');

    assert.equal(summary.succeeded, false);
    assert.equal(taskResult?.status, 'failed');
    assert.equal(taskResult?.attempts, 3);
    assert.equal(taskResult?.error, finalError);
    assert.deepEqual(summary.order, ['always-fails']);
  });

  it('waits for delayMs between retry attempts', async () => {
    const attemptTimestamps: number[] = [];
    const scheduler = new DagScheduler();

    scheduler.addTask({
      id: 'delayed-retry',
      retry: { maxRetries: 1, delayMs: 30 },
      run: (ctx) => {
        attemptTimestamps.push(performance.now());
        if (ctx.attempt === 1) {
          throw new Error('retry me');
        }
        return 'ok';
      },
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(attemptTimestamps.length, 2);

    const firstStart = attemptTimestamps[0];
    const secondStart = attemptTimestamps[1];
    assert.ok(firstStart !== undefined && secondStart !== undefined);
    assert.ok(secondStart - firstStart >= 20);
  });

  it('cancels cleanly when aborted during a retry delay', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler();

    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        controller.abort();
      }
    });

    scheduler.addTask({
      id: 'long-backoff',
      retry: { maxRetries: 3, delayMs: 5000 },
      run: () => {
        throw new Error('will retry after long delay');
      },
    });

    const startedAt = performance.now();
    const summary = await scheduler.run(controller.signal);
    const elapsedMs = performance.now() - startedAt;
    const taskResult = summary.results.get('long-backoff');

    assert.ok(elapsedMs < 500);
    assert.equal(summary.succeeded, false);
    assert.equal(taskResult?.status, 'cancelled');
    assert.equal(taskResult?.attempts, 1);
    assert.deepEqual(summary.order, []);
  });
});

describe('Failure modes', () => {
  it('fail-fast aborts in-flight tasks, cancels pending tasks, and waits for cleanup', async () => {
    const scheduler = new DagScheduler();
    const inFlightRejectStarted = createDeferred<void>();
    const inFlightResolveStarted = createDeferred<void>();
    let rejectCleanupDone = false;
    let resolveCleanupDone = false;
    let pendingRan = false;

    scheduler
      .addTask({
        id: 'failing',
        run: async () => {
          await Promise.all([
            inFlightRejectStarted.promise,
            inFlightResolveStarted.promise,
          ]);
          throw new Error('boom');
        },
      })
      .addTask({
        id: 'in-flight-reject',
        run: async (ctx) => {
          inFlightRejectStarted.resolve();
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener('abort', () => {
              setTimeout(() => {
                rejectCleanupDone = true;
                reject(new Error('aborted'));
              }, 15);
            });
          });
        },
      })
      .addTask({
        id: 'in-flight-resolve',
        run: async (ctx) => {
          inFlightResolveStarted.resolve();
          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => {
              setTimeout(() => {
                resolveCleanupDone = true;
                resolve();
              }, 15);
            });
          });
          return 'clean-finish';
        },
      })
      .addTask({
        id: 'pending',
        deps: ['in-flight-resolve'],
        run: () => {
          pendingRan = true;
          return 'never';
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(rejectCleanupDone, true);
    assert.equal(resolveCleanupDone, true);
    assert.equal(pendingRan, false);

    assert.equal(summary.results.get('failing')?.status, 'failed');
    assert.equal(summary.results.get('failing')?.attempts, 1);

    assert.equal(summary.results.get('in-flight-reject')?.status, 'cancelled');
    assert.equal(summary.results.get('in-flight-reject')?.attempts, 1);

    assert.equal(summary.results.get('in-flight-resolve')?.status, 'succeeded');
    assert.equal(summary.results.get('in-flight-resolve')?.attempts, 1);
    assert.equal(summary.results.get('in-flight-resolve')?.value, 'clean-finish');

    assert.equal(summary.results.get('pending')?.status, 'cancelled');
    assert.equal(summary.results.get('pending')?.attempts, 0);

    assert.deepEqual(summary.order, ['failing', 'in-flight-resolve']);
  });

  it('continue-on-error skips direct and transitive dependents while independent branches succeed', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' });
    const skippedIdsRun: string[] = [];

    scheduler
      .addTask({
        id: 'failing',
        run: () => {
          throw new Error('branch failed');
        },
      })
      .addTask({
        id: 'direct-dep',
        deps: ['failing'],
        run: () => {
          skippedIdsRun.push('direct-dep');
          return 'skip';
        },
      })
      .addTask({
        id: 'transitive-dep',
        deps: ['direct-dep'],
        run: () => {
          skippedIdsRun.push('transitive-dep');
          return 'skip';
        },
      })
      .addTask({
        id: 'independent-root',
        run: async () => {
          await waitMs(10);
          return 'ok-root';
        },
      })
      .addTask({
        id: 'independent-leaf',
        deps: ['independent-root'],
        run: (ctx) => `${String(ctx.results.get('independent-root'))}-leaf`,
      })
      .addTask({
        id: 'mixed-dep',
        deps: ['failing', 'independent-root'],
        run: () => {
          skippedIdsRun.push('mixed-dep');
          return 'skip';
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(skippedIdsRun, []);

    assert.equal(summary.results.get('failing')?.status, 'failed');
    assert.equal(summary.results.get('direct-dep')?.status, 'skipped');
    assert.equal(summary.results.get('direct-dep')?.attempts, 0);
    assert.equal(summary.results.get('transitive-dep')?.status, 'skipped');
    assert.equal(summary.results.get('transitive-dep')?.attempts, 0);
    assert.equal(summary.results.get('mixed-dep')?.status, 'skipped');
    assert.equal(summary.results.get('mixed-dep')?.attempts, 0);

    assert.equal(summary.results.get('independent-root')?.status, 'succeeded');
    assert.equal(summary.results.get('independent-leaf')?.status, 'succeeded');
    assert.equal(summary.results.get('independent-leaf')?.value, 'ok-root-leaf');

    assert.equal(summary.order.includes('failing'), true);
    assert.equal(summary.order.includes('independent-root'), true);
    assert.equal(summary.order.includes('independent-leaf'), true);
    assert.equal(summary.order.includes('direct-dep'), false);
    assert.equal(summary.order.includes('transitive-dep'), false);
    assert.equal(summary.order.includes('mixed-dep'), false);
  });
});

describe('External cancellation', () => {
  it('cancels all tasks without invoking them when pre-aborted via constructor or run signal', async () => {
    const constructorController = new AbortController();
    constructorController.abort();

    const runController = new AbortController();
    runController.abort();

    const scenarios = [
      {
        scheduler: new DagScheduler({ signal: constructorController.signal }),
        runSignal: undefined,
      },
      {
        scheduler: new DagScheduler(),
        runSignal: runController.signal,
      },
    ];

    for (const scenario of scenarios) {
      let invoked = false;
      const events: RunEvent[] = [];

      scenario.scheduler.onEvent((event) => {
        events.push(event);
      });
      scenario.scheduler
        .addTask({
          id: 'a',
          run: () => {
            invoked = true;
            return 'a';
          },
        })
        .addTask({
          id: 'b',
          deps: ['a'],
          run: () => {
            invoked = true;
            return 'b';
          },
        });

      const summary = await scenario.scheduler.run(scenario.runSignal);

      assert.equal(invoked, false);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assert.equal(summary.results.get('a')?.status, 'cancelled');
      assert.equal(summary.results.get('a')?.attempts, 0);
      assert.equal(summary.results.get('b')?.status, 'cancelled');
      assert.equal(summary.results.get('b')?.attempts, 0);

      const completeEvents = events.filter((event) => event.type === 'task:complete');
      assert.equal(completeEvents.length, 2);
      for (const event of completeEvents) {
        assert.equal(event.status, 'cancelled');
        assert.equal(event.attempts, 0);
      }
    }
  });

  it('cancels mid-run via run(signal) and settles in-flight tasks according to outcome', async () => {
    const runController = new AbortController();
    const scheduler = new DagScheduler();
    const abortAwareStarted = createDeferred<void>();
    const finishOnAbortStarted = createDeferred<void>();
    let downstreamRan = false;

    scheduler
      .addTask({
        id: 'abort-aware',
        run: async (ctx) => {
          abortAwareStarted.resolve();
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener('abort', () => {
              reject(new Error('cancelled by run signal'));
            });
          });
        },
      })
      .addTask({
        id: 'finish-on-abort',
        run: async (ctx) => {
          finishOnAbortStarted.resolve();
          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => {
              resolve();
            });
          });
          return 'graceful';
        },
      })
      .addTask({
        id: 'downstream',
        deps: ['finish-on-abort'],
        run: () => {
          downstreamRan = true;
          return 'never';
        },
      });

    const runPromise = scheduler.run(runController.signal);
    await Promise.all([abortAwareStarted.promise, finishOnAbortStarted.promise]);
    runController.abort();

    const summary = await runPromise;

    assert.equal(summary.succeeded, false);
    assert.equal(downstreamRan, false);
    assert.equal(summary.results.get('abort-aware')?.status, 'cancelled');
    assert.equal(summary.results.get('abort-aware')?.attempts, 1);
    assert.equal(summary.results.get('finish-on-abort')?.status, 'succeeded');
    assert.equal(summary.results.get('finish-on-abort')?.value, 'graceful');
    assert.equal(summary.results.get('downstream')?.status, 'cancelled');
    assert.equal(summary.results.get('downstream')?.attempts, 0);
  });

  it('cancels mid-run via constructor signal', async () => {
    const constructorController = new AbortController();
    const scheduler = new DagScheduler({ signal: constructorController.signal });
    const taskStarted = createDeferred<void>();
    let downstreamRan = false;

    scheduler
      .addTask({
        id: 'active',
        run: async (ctx) => {
          taskStarted.resolve();
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener('abort', () => {
              reject(new Error('cancelled by constructor signal'));
            });
          });
        },
      })
      .addTask({
        id: 'downstream',
        deps: ['active'],
        run: () => {
          downstreamRan = true;
          return 'never';
        },
      });

    const runPromise = scheduler.run();
    await taskStarted.promise;
    constructorController.abort();

    const summary = await runPromise;

    assert.equal(summary.succeeded, false);
    assert.equal(downstreamRan, false);
    assert.equal(summary.results.get('active')?.status, 'cancelled');
    assert.equal(summary.results.get('active')?.attempts, 1);
    assert.equal(summary.results.get('downstream')?.status, 'cancelled');
    assert.equal(summary.results.get('downstream')?.attempts, 0);
  });
});

describe('Event stream', () => {
  it('emits task:start, task:retry, and task:complete events in sequence', async () => {
    const retryError = new Error('transient');
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler();

    scheduler.onEvent((event) => {
      events.push(event);
    });

    scheduler
      .addTask({
        id: 'first',
        retry: { maxRetries: 1, delayMs: 5 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            throw retryError;
          }
          return 'first-ok';
        },
      })
      .addTask({
        id: 'second',
        deps: ['first'],
        run: () => 'second-ok',
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'first', attempt: 1 },
      { type: 'task:retry', taskId: 'first', attempt: 1, error: retryError },
      { type: 'task:start', taskId: 'first', attempt: 2 },
      { type: 'task:complete', taskId: 'first', status: 'succeeded', attempts: 2 },
      { type: 'task:start', taskId: 'second', attempt: 1 },
      { type: 'task:complete', taskId: 'second', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('supports idempotent unsubscribe from onEvent', async () => {
    const firstListenerEvents: RunEvent[] = [];
    const secondListenerEvents: RunEvent[] = [];
    const scheduler = new DagScheduler();

    const unsubscribeFirst = scheduler.onEvent((event) => {
      firstListenerEvents.push(event);
      unsubscribeFirst();
      unsubscribeFirst();
    });

    scheduler.onEvent((event) => {
      secondListenerEvents.push(event);
    });

    scheduler
      .addTask({ id: 'a', run: () => 'a' })
      .addTask({ id: 'b', deps: ['a'], run: () => 'b' });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(firstListenerEvents.length, 1);
    assert.equal(secondListenerEvents.length, 4);
  });
});

describe('Reusable scheduler', () => {
  it('produces independent runs without mutating registered task definitions', async () => {
    let runCount = 0;
    const frozenDeps = Object.freeze(['first']);
    const scheduler = new DagScheduler();

    scheduler
      .addTask({
        id: 'first',
        run: () => {
          runCount += 1;
          if (runCount === 1) {
            throw new Error('fail on first run');
          }
          return `run-${runCount}`;
        },
      })
      .addTask({
        id: 'second',
        deps: frozenDeps,
        run: (ctx) => `${String(ctx.results.get('first'))}-done`,
      });

    const firstSummary = await scheduler.run();
    const secondSummary = await scheduler.run();

    assert.equal(firstSummary.succeeded, false);
    assert.equal(firstSummary.results.get('first')?.status, 'failed');
    assert.equal(firstSummary.results.get('second')?.status, 'cancelled');

    assert.equal(secondSummary.succeeded, true);
    assert.equal(secondSummary.results.get('first')?.status, 'succeeded');
    assert.equal(secondSummary.results.get('first')?.value, 'run-2');
    assert.equal(secondSummary.results.get('second')?.status, 'succeeded');
    assert.equal(secondSummary.results.get('second')?.value, 'run-2-done');

    assert.notEqual(firstSummary.results, secondSummary.results);
    assert.deepEqual(frozenDeps, ['first']);
  });
});
