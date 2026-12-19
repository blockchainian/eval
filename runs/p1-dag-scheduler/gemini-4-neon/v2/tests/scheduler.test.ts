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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function createDeferred<T = void>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
} {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function noopTask(id: string, deps?: readonly string[], retry?: RetryPolicy): TaskDefinition<string> {
  return {
    id,
    deps,
    retry,
    run: () => id,
  };
}

describe('Graph validation and topological sort', () => {
  it('validates task IDs, duplicates, retry policies, unknown dependencies, and error hierarchy', () => {
    for (const badId of ['', '   ', '\t\n']) {
      assert.throws(
        () => validateGraph([noopTask(badId)]),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.ok(err instanceof SchedulerError);
          assert.ok(err instanceof Error);
          assert.equal(err.name, 'InvalidConfigError');
          assert.equal(err.field, 'id');
          return true;
        },
      );
    }

    assert.throws(
      () => validateGraph([noopTask('a'), noopTask('a')]),
      (err: unknown) => {
        assert.ok(err instanceof DuplicateTaskError);
        assert.ok(err instanceof SchedulerError);
        assert.equal(err.name, 'DuplicateTaskError');
        assert.equal(err.taskId, 'a');
        return true;
      },
    );

    const invalidRetries: RetryPolicy[] = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Number.NaN },
      { maxRetries: Number.POSITIVE_INFINITY },
      { maxRetries: 1, delayMs: -5 },
      { maxRetries: 1, delayMs: Number.NaN },
      { maxRetries: 1, delayMs: Number.POSITIVE_INFINITY },
    ];

    for (const retry of invalidRetries) {
      assert.throws(
        () => validateGraph([noopTask('a', undefined, retry)]),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.field, 'retry');
          return true;
        },
      );
    }

    assert.throws(
      () => validateGraph([noopTask('a', ['missing'])]),
      (err: unknown) => {
        assert.ok(err instanceof UnknownDependencyError);
        assert.ok(err instanceof SchedulerError);
        assert.equal(err.name, 'UnknownDependencyError');
        assert.equal(err.taskId, 'a');
        assert.equal(err.dependencyId, 'missing');
        return true;
      },
    );
  });

  it('detects self-loops and multi-node cycles with accurate cycle paths', () => {
    assert.throws(
      () => validateGraph([noopTask('self', ['self'])]),
      (err: unknown) => {
        assert.ok(err instanceof CycleDetectedError);
        assert.ok(err instanceof SchedulerError);
        assert.equal(err.name, 'CycleDetectedError');
        assert.deepEqual(err.cycle, ['self', 'self']);
        return true;
      },
    );

    const cycleTasks: TaskDefinition[] = [
      noopTask('root'),
      noopTask('a', ['c', 'root']),
      noopTask('b', ['a']),
      noopTask('c', ['b']),
      noopTask('leaf', ['b']),
    ];

    assert.throws(
      () => validateGraph(cycleTasks),
      (err: unknown) => {
        assert.ok(err instanceof CycleDetectedError);
        assert.ok(err.cycle.length === 4);
        assert.equal(err.cycle[0], err.cycle[err.cycle.length - 1]);
        assert.deepEqual(new Set(err.cycle), new Set(['a', 'b', 'c']));
        return true;
      },
    );
  });

  it('produces deterministic lexicographical tie-breaking in topologicalSort', () => {
    const tasks: TaskDefinition[] = [
      noopTask('z'),
      noopTask('m'),
      noopTask('a'),
      noopTask('d', ['z', 'a', 'a']),
      noopTask('b', ['a']),
      noopTask('c', ['b', 'm']),
    ];

    const sorted = topologicalSort(tasks);
    assert.deepEqual(sorted, ['a', 'b', 'm', 'c', 'z', 'd']);
  });

  it('validates scheduler options and rejects run() on invalid graphs without executing tasks', async () => {
    const invalidConcurrencies = [0, -1, 1.5, Number.NaN, Number.NEGATIVE_INFINITY];

    for (const concurrency of invalidConcurrencies) {
      assert.throws(
        () => new DagScheduler({ concurrency }),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.field, 'concurrency');
          return true;
        },
      );
    }

    assert.throws(
      () => new DagScheduler({ failureMode: 'invalid' as FailureMode }),
      (err: unknown) => {
        assert.ok(err instanceof InvalidConfigError);
        assert.equal(err.field, 'failureMode');
        return true;
      },
    );

    const scheduler = new DagScheduler();
    assert.throws(() => scheduler.addTask(noopTask('')), InvalidConfigError);
    assert.throws(() => scheduler.addTask(noopTask('a', undefined, { maxRetries: -1 })), InvalidConfigError);

    let executed = false;
    scheduler
      .addTask({
        id: 'a',
        run: () => {
          executed = true;
          return 1;
        },
      })
      .addTask({
        id: 'b',
        deps: ['nonexistent'],
        run: () => {
          executed = true;
          return 2;
        },
      });

    assert.throws(() => scheduler.addTask(noopTask('a')), DuplicateTaskError);

    await assert.rejects(
      () => scheduler.run(),
      (err: unknown) => err instanceof UnknownDependencyError && err.dependencyId === 'nonexistent',
    );
    assert.equal(executed, false);
  });
});

describe('DagScheduler execution and dependency resolution', () => {
  it('resolves immediately for an empty scheduler', async () => {
    const scheduler = new DagScheduler();
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.order, []);
    assert.deepEqual(events, []);
  });

  it('executes linear, diamond, and fan-out/fan-in DAGs and passes only direct dependency results', async () => {
    const observedDepKeys = new Map<string, string[]>();
    const scheduler = new DagScheduler();

    scheduler
      .addTask({
        id: 'root',
        run: (ctx) => {
          observedDepKeys.set(ctx.taskId, [...ctx.results.keys()]);
          return 10;
        },
      })
      .addTask({
        id: 'left',
        deps: ['root', 'root'],
        run: async (ctx) => {
          observedDepKeys.set(ctx.taskId, [...ctx.results.keys()]);
          await sleep(5);
          return (ctx.results.get('root') as number) + 5;
        },
      })
      .addTask({
        id: 'right',
        deps: ['root'],
        run: async (ctx) => {
          observedDepKeys.set(ctx.taskId, [...ctx.results.keys()]);
          await sleep(5);
          return (ctx.results.get('root') as number) * 2;
        },
      })
      .addTask({
        id: 'join',
        deps: ['left', 'right'],
        run: (ctx) => {
          observedDepKeys.set(ctx.taskId, [...ctx.results.keys()]);
          return (ctx.results.get('left') as number) + (ctx.results.get('right') as number);
        },
      })
      .addTask({
        id: 'final',
        deps: ['join'],
        run: (ctx) => {
          observedDepKeys.set(ctx.taskId, [...ctx.results.keys()]);
          return `total:${ctx.results.get('join') as number}`;
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.get('final')?.value, 'total:35');
    assert.equal(summary.results.get('final')?.status, 'succeeded');
    assert.equal(summary.results.get('final')?.attempts, 1);

    assert.deepEqual(observedDepKeys.get('root'), []);
    assert.deepEqual(observedDepKeys.get('left'), ['root']);
    assert.deepEqual(observedDepKeys.get('right'), ['root']);
    assert.deepEqual(observedDepKeys.get('join')?.sort(), ['left', 'right']);
    assert.deepEqual(observedDepKeys.get('final'), ['join']);

    assert.equal(summary.order[0], 'root');
    assert.equal(summary.order[3], 'join');
    assert.equal(summary.order[4], 'final');
  });

  it('enforces concurrency limits and dispatches ready tasks in lexicographical order', async () => {
    const startOrder: string[] = [];
    let active = 0;
    let peakActive = 0;

    const scheduler = new DagScheduler({ concurrency: 2 });

    for (const id of ['delta', 'alpha', 'charlie', 'bravo', 'echo']) {
      scheduler.addTask({
        id,
        run: async () => {
          startOrder.push(id);
          active++;
          peakActive = Math.max(peakActive, active);
          await sleep(15);
          active--;
          return id;
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(peakActive, 2);
    assert.deepEqual(startOrder, ['alpha', 'bravo', 'charlie', 'delta', 'echo']);
  });
});

describe('DagScheduler retries', () => {
  it('succeeds on retry, exhausts retries on persistent failure, and respects retry delay', async () => {
    const retryEvents: RunEvent[] = [];
    let flakyAttempts = 0;
    const flakyTimestamps: number[] = [];

    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' });
    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        retryEvents.push(event);
      }
    });

    const fatalError = new Error('permanent failure');

    scheduler
      .addTask({
        id: 'flaky',
        retry: { maxRetries: 2, delayMs: 25 },
        run: (ctx) => {
          flakyAttempts++;
          flakyTimestamps.push(Date.now());

          if (ctx.attempt < 3) {
            throw new Error(`transient-${ctx.attempt}`);
          }

          return 'recovered';
        },
      })
      .addTask({
        id: 'always-fails',
        retry: { maxRetries: 1, delayMs: 10 },
        run: () => {
          throw fatalError;
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(flakyAttempts, 3);
    assert.ok(flakyTimestamps[1]! - flakyTimestamps[0]! >= 15);
    assert.ok(flakyTimestamps[2]! - flakyTimestamps[1]! >= 15);

    assert.deepEqual(summary.results.get('flaky'), {
      id: 'flaky',
      status: 'succeeded',
      attempts: 3,
      value: 'recovered',
    });

    const failedResult = summary.results.get('always-fails');
    assert.equal(failedResult?.status, 'failed');
    assert.equal(failedResult?.attempts, 2);
    assert.equal(failedResult?.error, fatalError);

    assert.equal(retryEvents.filter((e) => e.taskId === 'flaky').length, 2);
    assert.equal(retryEvents.filter((e) => e.taskId === 'always-fails').length, 1);
  });

  it('cancels immediately when aborted during a retry delay without starting the next attempt', async () => {
    const controller = new AbortController();
    const retryStarted = createDeferred();
    let invocations = 0;

    const scheduler = new DagScheduler();
    scheduler.onEvent((event) => {
      if (event.type === 'task:retry' && event.taskId === 'slow-retry') {
        retryStarted.resolve();
      }
    });

    scheduler.addTask({
      id: 'slow-retry',
      retry: { maxRetries: 3, delayMs: 5000 },
      run: () => {
        invocations++;
        throw new Error('retry me');
      },
    });

    const startedAt = Date.now();
    const runPromise = scheduler.run(controller.signal);

    await retryStarted.promise;
    controller.abort();

    const summary = await runPromise;
    const elapsed = Date.now() - startedAt;

    assert.ok(elapsed < 1000, `Expected quick cancellation, took ${elapsed}ms`);
    assert.equal(invocations, 1);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.results.get('slow-retry'), {
      id: 'slow-retry',
      status: 'cancelled',
      attempts: 1,
    });
    assert.deepEqual(summary.order, []);
  });

  it('holds concurrency slot during retry delay', async () => {
    let secondStartedBeforeFirstDone = false;
    let firstDone = false;

    const scheduler = new DagScheduler({ concurrency: 1 });
    scheduler
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs: 30 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            throw new Error('retry');
          }

          firstDone = true;
          return 'a-ok';
        },
      })
      .addTask({
        id: 'b',
        run: () => {
          if (!firstDone) {
            secondStartedBeforeFirstDone = true;
          }

          return 'b-ok';
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(secondStartedBeforeFirstDone, false);
  });
});

describe('DagScheduler failure modes', () => {
  it('aborts in-flight tasks, cancels pending tasks, and waits for cleanup in fail-fast mode', async () => {
    const failNow = createDeferred();
    const inFlightAborted = createDeferred();
    const inFlightCleanup = createDeferred();
    let cleanupFinished = false;
    let pendingRan = false;

    const scheduler = new DagScheduler({ failureMode: 'fail-fast' });

    scheduler
      .addTask({
        id: 'a-fails',
        run: async () => {
          await failNow.promise;
          throw new Error('boom');
        },
      })
      .addTask({
        id: 'b-cancels-on-abort',
        run: async (ctx) => {
          failNow.resolve();
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => {
                inFlightAborted.resolve();
                inFlightCleanup.promise.then(() => {
                  cleanupFinished = true;
                  reject(new Error('aborted'));
                });
              },
              { once: true },
            );
          });
        },
      })
      .addTask({
        id: 'c-resolves-despite-abort',
        run: async (ctx) => {
          await inFlightAborted.promise;
          assert.equal(ctx.signal.aborted, true);
          inFlightCleanup.resolve();
          return 'finished-anyway';
        },
      })
      .addTask({
        id: 'd-pending',
        deps: ['c-resolves-despite-abort'],
        run: () => {
          pendingRan = true;
          return 'never';
        },
      });

    const summary = await scheduler.run();

    assert.equal(cleanupFinished, true);
    assert.equal(pendingRan, false);
    assert.equal(summary.succeeded, false);

    assert.equal(summary.results.get('a-fails')?.status, 'failed');
    assert.equal(summary.results.get('b-cancels-on-abort')?.status, 'cancelled');
    assert.equal(summary.results.get('b-cancels-on-abort')?.attempts, 1);
    assert.deepEqual(summary.results.get('c-resolves-despite-abort'), {
      id: 'c-resolves-despite-abort',
      status: 'succeeded',
      attempts: 1,
      value: 'finished-anyway',
    });
    assert.deepEqual(summary.results.get('d-pending'), {
      id: 'd-pending',
      status: 'cancelled',
      attempts: 0,
    });
    assert.deepEqual(summary.order, ['a-fails', 'c-resolves-despite-abort']);
  });

  it('skips direct and transitive dependents while independent branches succeed in continue-on-error mode', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' });

    scheduler
      .addTask({
        id: 'fail-root',
        run: () => {
          throw new Error('root failed');
        },
      })
      .addTask({
        id: 'child',
        deps: ['fail-root'],
        run: () => 'never',
      })
      .addTask({
        id: 'grandchild',
        deps: ['child'],
        run: () => 'never',
      })
      .addTask({
        id: 'independent-a',
        run: async () => {
          await sleep(10);
          return 'ok-a';
        },
      })
      .addTask({
        id: 'independent-b',
        deps: ['independent-a'],
        run: (ctx) => `${ctx.results.get('independent-a') as string}-b`,
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('fail-root')?.status, 'failed');
    assert.deepEqual(summary.results.get('child'), {
      id: 'child',
      status: 'skipped',
      attempts: 0,
    });
    assert.deepEqual(summary.results.get('grandchild'), {
      id: 'grandchild',
      status: 'skipped',
      attempts: 0,
    });
    assert.equal(summary.results.get('independent-a')?.status, 'succeeded');
    assert.equal(summary.results.get('independent-b')?.value, 'ok-a-b');
    assert.deepEqual(new Set(summary.order), new Set(['fail-root', 'independent-a', 'independent-b']));
  });
});

describe('DagScheduler external cancellation', () => {
  it('cancels all tasks without executing when pre-aborted via constructor or run signal', async () => {
    for (const source of ['constructor', 'run'] as const) {
      const controller = new AbortController();
      controller.abort();

      const scheduler = new DagScheduler(source === 'constructor' ? { signal: controller.signal } : undefined);
      const events: RunEvent[] = [];
      scheduler.onEvent((event) => events.push(event));

      let invoked = false;
      scheduler
        .addTask({
          id: 'a',
          run: () => {
            invoked = true;
            return 1;
          },
        })
        .addTask({
          id: 'b',
          deps: ['a'],
          run: () => {
            invoked = true;
            return 2;
          },
        });

      const summary = await scheduler.run(source === 'run' ? controller.signal : undefined);

      assert.equal(invoked, false);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
      assert.deepEqual(events, [
        { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
        { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
      ]);
    }
  });

  it('aborts in-flight tasks and cancels pending tasks when aborted mid-run', async () => {
    for (const source of ['constructor', 'run'] as const) {
      const controller = new AbortController();
      const started = createDeferred();

      const scheduler = new DagScheduler(source === 'constructor' ? { signal: controller.signal } : undefined);

      scheduler
        .addTask({
          id: 'in-flight',
          run: (ctx) =>
            new Promise<string>((resolve, reject) => {
              started.resolve();
              const fallbackTimer = setTimeout(() => resolve('too-late'), 5000);
              ctx.signal.addEventListener(
                'abort',
                () => {
                  clearTimeout(fallbackTimer);
                  setTimeout(() => reject(new Error('aborted mid-run')), 10);
                },
                { once: true },
              );
            }),
        })
        .addTask({
          id: 'waiting',
          deps: ['in-flight'],
          run: () => 'never',
        });

      const runPromise = scheduler.run(source === 'run' ? controller.signal : undefined);
      await started.promise;
      controller.abort();

      const summary = await runPromise;

      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assert.deepEqual(summary.results.get('in-flight'), {
        id: 'in-flight',
        status: 'cancelled',
        attempts: 1,
      });
      assert.deepEqual(summary.results.get('waiting'), {
        id: 'waiting',
        status: 'cancelled',
        attempts: 0,
      });
    }
  });
});

describe('DagScheduler events and reusability', () => {
  it('emits task:start, task:retry, and task:complete in order and supports idempotent unsubscribe', async () => {
    const allEvents: RunEvent[] = [];
    const partialEvents: RunEvent[] = [];

    const scheduler = new DagScheduler();
    scheduler.onEvent((event) => allEvents.push(event));
    const unsubscribe = scheduler.onEvent((event) => {
      partialEvents.push(event);

      if (event.type === 'task:retry') {
        unsubscribe();
        unsubscribe();
      }
    });

    scheduler.addTask({
      id: 'job',
      retry: { maxRetries: 1 },
      run: (ctx) => {
        if (ctx.attempt === 1) {
          throw new Error('first-try');
        }

        return 'done';
      },
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(allEvents.length, 4);
    assert.deepEqual(allEvents[0], { type: 'task:start', taskId: 'job', attempt: 1 });
    assert.equal(allEvents[1]?.type, 'task:retry');
    assert.equal(allEvents[1]?.taskId, 'job');
    assert.deepEqual(allEvents[2], { type: 'task:start', taskId: 'job', attempt: 2 });
    assert.deepEqual(allEvents[3], {
      type: 'task:complete',
      taskId: 'job',
      status: 'succeeded',
      attempts: 2,
    });

    assert.equal(partialEvents.length, 2);
  });

  it('produces independent summaries when run() is called multiple times', async () => {
    let counter = 0;
    const scheduler = new DagScheduler();

    scheduler
      .addTask({
        id: 'first',
        run: () => {
          counter++;
          return counter;
        },
      })
      .addTask({
        id: 'second',
        deps: ['first'],
        run: (ctx) => (ctx.results.get('first') as number) * 10,
      });

    const run1 = await scheduler.run();
    const run2 = await scheduler.run();

    assert.equal(run1.succeeded, true);
    assert.equal(run2.succeeded, true);
    assert.equal(run1.results.get('first')?.value, 1);
    assert.equal(run1.results.get('second')?.value, 10);
    assert.equal(run2.results.get('first')?.value, 2);
    assert.equal(run2.results.get('second')?.value, 20);
    assert.notEqual(run1.results, run2.results);
  });
});
