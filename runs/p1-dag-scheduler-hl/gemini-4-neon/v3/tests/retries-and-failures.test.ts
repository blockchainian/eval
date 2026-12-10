import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

interface Deferred<T = void> {
  readonly promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function waitForAbort(signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    signal.addEventListener(
      'abort',
      () => {
        resolve();
      },
      { once: true }
    );
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Retries', () => {
  it('uses the default retry policy (0 retries, 0ms delay) and fails after 1 attempt', async () => {
    const failure = new Error('boom');
    const observedAttempts: number[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'single',
        run: (context) => {
          observedAttempts.push(context.attempt);
          throw failure;
        }
      }
    ];

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.deepEqual(observedAttempts, [1]);
    assert.deepEqual(summary.completionOrder, ['single']);
    assert.deepEqual(summary.results['single'], {
      id: 'single',
      status: 'failed',
      attempts: 1,
      error: failure
    });
  });

  it('succeeds on retry after synchronous throws with 1-based attempt numbers', async () => {
    const observedAttempts: number[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'sync-flaky',
        retry: { maxRetries: 2 },
        run: (context) => {
          observedAttempts.push(context.attempt);

          if (context.attempt < 3) {
            throw new Error(`sync failure ${context.attempt}`);
          }

          return 'recovered-sync';
        }
      }
    ];

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(observedAttempts, [1, 2, 3]);
    assert.deepEqual(summary.completionOrder, ['sync-flaky']);
    assert.deepEqual(summary.results['sync-flaky'], {
      id: 'sync-flaky',
      status: 'succeeded',
      attempts: 3,
      value: 'recovered-sync'
    });
  });

  it('succeeds on retry after asynchronous rejections with 1-based attempt numbers', async () => {
    const observedAttempts: number[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'async-flaky',
        retry: { maxRetries: 2 },
        run: async (context) => {
          observedAttempts.push(context.attempt);
          await Promise.resolve();

          if (context.attempt < 3) {
            throw new Error(`async failure ${context.attempt}`);
          }

          return 'recovered-async';
        }
      }
    ];

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(observedAttempts, [1, 2, 3]);
    assert.deepEqual(summary.completionOrder, ['async-flaky']);
    assert.deepEqual(summary.results['async-flaky'], {
      id: 'async-flaky',
      status: 'succeeded',
      attempts: 3,
      value: 'recovered-async'
    });
  });

  it('exhausts retries and fails with the error from the last attempt', async () => {
    const maxRetries = 3;
    const errors = [
      new Error('attempt-1'),
      new Error('attempt-2'),
      new Error('attempt-3'),
      new Error('attempt-4')
    ];

    const tasks: TaskDefinition[] = [
      {
        id: 'always-fails',
        retry: { maxRetries },
        run: async (context) => {
          throw errors[context.attempt - 1];
        }
      }
    ];

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['always-fails']);
    assert.deepEqual(summary.results['always-fails'], {
      id: 'always-fails',
      status: 'failed',
      attempts: 1 + maxRetries,
      error: errors[3]
    });
  });

  it('defaults delayMs to 0 when omitted in retry policy', async () => {
    const start = performance.now();

    const tasks: TaskDefinition[] = [
      {
        id: 'no-delay',
        retry: { maxRetries: 2 },
        run: (context) => {
          if (context.attempt < 3) {
            throw new Error('retry me');
          }

          return 'fast';
        }
      }
    ];

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run();
    const elapsedMs = performance.now() - start;

    assert.equal(summary.success, true);
    assert.equal(summary.results['no-delay']?.attempts, 3);
    assert.equal(summary.results['no-delay']?.value, 'fast');
    assert.ok(elapsedMs < 200, `expected < 200ms, got ${elapsedMs}ms`);
  });

  it('respects configured delayMs between retries', async () => {
    const delayMs = 30;
    const attemptTimestamps: number[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'delayed-retry',
        retry: { maxRetries: 2, delayMs },
        run: (context) => {
          attemptTimestamps.push(performance.now());

          if (context.attempt < 3) {
            throw new Error(`fail ${context.attempt}`);
          }

          return 'done';
        }
      }
    ];

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(attemptTimestamps.length, 3);

    const firstGap = (attemptTimestamps[1] ?? 0) - (attemptTimestamps[0] ?? 0);
    const secondGap = (attemptTimestamps[2] ?? 0) - (attemptTimestamps[1] ?? 0);
    const totalGap = (attemptTimestamps[2] ?? 0) - (attemptTimestamps[0] ?? 0);

    assert.ok(firstGap >= 20, `expected first gap >= 20ms, got ${firstGap}ms`);
    assert.ok(secondGap >= 20, `expected second gap >= 20ms, got ${secondGap}ms`);
    assert.ok(totalGap >= 50, `expected total gap >= 50ms, got ${totalGap}ms`);
  });

  it('cancels immediately during a retry delay without running the next attempt', async () => {
    const controller = new AbortController();
    const observedAttempts: number[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'slow-retry',
        retry: { maxRetries: 3, delayMs: 5000 },
        run: (context) => {
          observedAttempts.push(context.attempt);
          throw new Error('transient failure');
        }
      }
    ];

    const scheduler = new DagScheduler(tasks);

    scheduler.subscribe((event) => {
      if (event.type === 'retry' && event.taskId === 'slow-retry') {
        setTimeout(() => {
          controller.abort();
        }, 15);
      }
    });

    const start = performance.now();
    const summary = await scheduler.run({ signal: controller.signal });
    const elapsedMs = performance.now() - start;

    assert.ok(elapsedMs < 500, `expected cancellation < 500ms, got ${elapsedMs}ms`);
    assert.deepEqual(observedAttempts, [1]);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, []);
    assert.deepEqual(summary.results['slow-retry'], {
      id: 'slow-retry',
      status: 'cancelled',
      attempts: 1
    });
  });
});

describe('Failure Modes', () => {
  describe('fail-fast (default)', () => {
    it('signals in-flight tasks via context.signal once a task fails after exhausting retries', async () => {
      const workerStarted = createDeferred();
      const firstRetryDone = createDeferred();
      let abortedAfterFirstAttempt: boolean | undefined;
      let workerObservedAbort = false;

      const tasks: TaskDefinition[] = [
        {
          id: 'flaky-fail',
          retry: { maxRetries: 1, delayMs: 10 },
          run: async (context) => {
            await workerStarted.promise;

            if (context.attempt === 1) {
              throw new Error('first failure');
            }

            await firstRetryDone.promise;
            throw new Error('final failure');
          }
        },
        {
          id: 'in-flight-worker',
          run: async (context) => {
            workerStarted.resolve();

            await waitForAbort(context.signal);
            workerObservedAbort = true;

            throw new Error('aborted');
          }
        }
      ];

      const scheduler = new DagScheduler(tasks);

      scheduler.subscribe((event) => {
        if (event.type === 'retry' && event.taskId === 'flaky-fail') {
          abortedAfterFirstAttempt = workerObservedAbort;
          firstRetryDone.resolve();
        }
      });

      const summary = await scheduler.run();

      assert.equal(abortedAfterFirstAttempt, false);
      assert.equal(workerObservedAbort, true);
      assert.equal(summary.success, false);
      assert.equal(summary.results['flaky-fail']?.status, 'failed');
      assert.equal(summary.results['flaky-fail']?.attempts, 2);
      assert.equal(summary.results['in-flight-worker']?.status, 'cancelled');
    });

    it('never invokes unstarted tasks and settles them as cancelled with 0 attempts', async () => {
      let dependentInvoked = false;
      let queuedInvoked = false;

      const tasks: TaskDefinition[] = [
        {
          id: 'a-fail',
          run: () => {
            throw new Error('boom');
          }
        },
        {
          id: 'b-dependent',
          dependencies: ['a-fail'],
          run: () => {
            dependentInvoked = true;
            return 'never';
          }
        },
        {
          id: 'c-queued',
          run: () => {
            queuedInvoked = true;
            return 'never';
          }
        }
      ];

      const scheduler = new DagScheduler(tasks, { concurrency: 1 });
      const summary = await scheduler.run();

      assert.equal(dependentInvoked, false);
      assert.equal(queuedInvoked, false);
      assert.equal(summary.success, false);
      assert.deepEqual(summary.completionOrder, ['a-fail']);
      assert.deepEqual(summary.results['b-dependent'], {
        id: 'b-dependent',
        status: 'cancelled',
        attempts: 0
      });
      assert.deepEqual(summary.results['c-queued'], {
        id: 'c-queued',
        status: 'cancelled',
        attempts: 0
      });
    });

    it('waits for all in-flight tasks to finish before run() resolves', async () => {
      const slowStarted = createDeferred();
      let slowFinished = false;

      const tasks: TaskDefinition[] = [
        {
          id: 'fast-fail',
          run: async () => {
            await slowStarted.promise;
            throw new Error('fast error');
          }
        },
        {
          id: 'slow-in-flight',
          run: async (context) => {
            slowStarted.resolve();
            await waitForAbort(context.signal);
            await sleep(40);
            slowFinished = true;
            return 'completed-after-abort';
          }
        }
      ];

      const scheduler = new DagScheduler(tasks);
      const summary = await scheduler.run();

      assert.equal(slowFinished, true);
      assert.equal(summary.success, false);
      assert.equal(summary.results['slow-in-flight']?.status, 'succeeded');
    });

    it('settles an in-flight task that resolves normally after cancellation as succeeded', async () => {
      const workerStarted = createDeferred();

      const tasks: TaskDefinition[] = [
        {
          id: 'failing',
          run: async () => {
            await workerStarted.promise;
            throw new Error('trigger fail-fast');
          }
        },
        {
          id: 'graceful',
          run: async (context) => {
            workerStarted.resolve();
            await waitForAbort(context.signal);
            return 'graceful-result';
          }
        },
        {
          id: 'unstarted',
          dependencies: ['graceful'],
          run: () => 'never-runs'
        }
      ];

      const scheduler = new DagScheduler(tasks);
      const summary = await scheduler.run();

      assert.equal(summary.success, false);
      assert.deepEqual(summary.completionOrder, ['failing', 'graceful']);
      assert.deepEqual(summary.results['graceful'], {
        id: 'graceful',
        status: 'succeeded',
        attempts: 1,
        value: 'graceful-result'
      });
      assert.deepEqual(summary.results['unstarted'], {
        id: 'unstarted',
        status: 'cancelled',
        attempts: 0
      });
    });

    it('settles an in-flight task that rejects after cancellation as cancelled rather than failed', async () => {
      const workerStarted = createDeferred();
      const failure = new Error('root failure');

      const tasks: TaskDefinition[] = [
        {
          id: 'failing',
          run: async () => {
            await workerStarted.promise;
            throw failure;
          }
        },
        {
          id: 'abort-rejecting',
          run: async (context) => {
            workerStarted.resolve();
            await waitForAbort(context.signal);
            throw new Error('aborted by signal');
          }
        },
        {
          id: 'unstarted',
          dependencies: ['abort-rejecting'],
          run: () => 'never-runs'
        }
      ];

      const scheduler = new DagScheduler(tasks);
      const summary = await scheduler.run();

      assert.equal(summary.success, false);
      assert.deepEqual(summary.completionOrder, ['failing']);
      assert.deepEqual(summary.results['failing'], {
        id: 'failing',
        status: 'failed',
        attempts: 1,
        error: failure
      });
      assert.deepEqual(summary.results['abort-rejecting'], {
        id: 'abort-rejecting',
        status: 'cancelled',
        attempts: 1
      });
      assert.deepEqual(summary.results['unstarted'], {
        id: 'unstarted',
        status: 'cancelled',
        attempts: 0
      });
    });
  });

  describe('continue-on-error', () => {
    it('does not cancel unrelated tasks when a task fails', async () => {
      const otherStarted = createDeferred();
      let signalAborted = false;

      const tasks: TaskDefinition[] = [
        {
          id: 'failing',
          run: async () => {
            await otherStarted.promise;
            throw new Error('branch failure');
          }
        },
        {
          id: 'unrelated',
          run: async (context) => {
            otherStarted.resolve();

            context.signal.addEventListener('abort', () => {
              signalAborted = true;
            });

            await sleep(30);

            if (context.signal.aborted) {
              signalAborted = true;
            }

            return 'still-running';
          }
        }
      ];

      const scheduler = new DagScheduler(tasks, {
        failureMode: 'continue-on-error'
      });
      const summary = await scheduler.run();

      assert.equal(signalAborted, false);
      assert.equal(summary.success, false);
      assert.deepEqual(summary.results['unrelated'], {
        id: 'unrelated',
        status: 'succeeded',
        attempts: 1,
        value: 'still-running'
      });
    });

    it('marks all direct and transitive dependents of a failed task as skipped with 0 attempts', async () => {
      const invokedDependents: string[] = [];
      const rootError = new Error('root failed');

      const tasks: TaskDefinition[] = [
        {
          id: 'root',
          run: () => {
            throw rootError;
          }
        },
        {
          id: 'direct',
          dependencies: ['root'],
          run: () => {
            invokedDependents.push('direct');
            return 'never';
          }
        },
        {
          id: 'transitive',
          dependencies: ['direct'],
          run: () => {
            invokedDependents.push('transitive');
            return 'never';
          }
        },
        {
          id: 'healthy',
          run: () => 'ok'
        },
        {
          id: 'join-affected',
          dependencies: ['direct', 'healthy'],
          run: () => {
            invokedDependents.push('join-affected');
            return 'never';
          }
        }
      ];

      const scheduler = new DagScheduler(tasks, {
        failureMode: 'continue-on-error'
      });
      const summary = await scheduler.run();

      assert.deepEqual(invokedDependents, []);
      assert.equal(summary.success, false);
      assert.deepEqual(summary.results['root'], {
        id: 'root',
        status: 'failed',
        attempts: 1,
        error: rootError
      });
      assert.deepEqual(summary.results['direct'], {
        id: 'direct',
        status: 'skipped',
        attempts: 0
      });
      assert.deepEqual(summary.results['transitive'], {
        id: 'transitive',
        status: 'skipped',
        attempts: 0
      });
      assert.deepEqual(summary.results['join-affected'], {
        id: 'join-affected',
        status: 'skipped',
        attempts: 0
      });
      assert.deepEqual(summary.results['healthy'], {
        id: 'healthy',
        status: 'succeeded',
        attempts: 1,
        value: 'ok'
      });
    });

    it('continues independent branches to completion and excludes skipped tasks from completionOrder', async () => {
      const tasks: TaskDefinition[] = [
        {
          id: 'a1-fail',
          run: () => {
            throw new Error('branch-a failed');
          }
        },
        {
          id: 'a2-skip',
          dependencies: ['a1-fail'],
          run: () => 'never'
        },
        {
          id: 'a3-skip',
          dependencies: ['a2-skip'],
          run: () => 'never'
        },
        {
          id: 'b1-ok',
          run: async () => {
            await sleep(15);
            return 10;
          }
        },
        {
          id: 'b2-ok',
          dependencies: ['b1-ok'],
          run: (context) => {
            const upstream = context.dependencies['b1-ok'] as number;
            return upstream * 2;
          }
        },
        {
          id: 'c1-ok',
          run: () => 'independent'
        }
      ];

      const scheduler = new DagScheduler(tasks, {
        failureMode: 'continue-on-error'
      });
      const summary = await scheduler.run();

      assert.equal(summary.success, false);
      assert.equal(summary.results['a1-fail']?.status, 'failed');
      assert.equal(summary.results['a2-skip']?.status, 'skipped');
      assert.equal(summary.results['a2-skip']?.attempts, 0);
      assert.equal(summary.results['a3-skip']?.status, 'skipped');
      assert.equal(summary.results['a3-skip']?.attempts, 0);
      assert.deepEqual(summary.results['b1-ok'], {
        id: 'b1-ok',
        status: 'succeeded',
        attempts: 1,
        value: 10
      });
      assert.deepEqual(summary.results['b2-ok'], {
        id: 'b2-ok',
        status: 'succeeded',
        attempts: 1,
        value: 20
      });
      assert.deepEqual(summary.results['c1-ok'], {
        id: 'c1-ok',
        status: 'succeeded',
        attempts: 1,
        value: 'independent'
      });

      assert.equal(summary.completionOrder.length, 4);
      assert.ok(summary.completionOrder.includes('a1-fail'));
      assert.ok(summary.completionOrder.includes('b1-ok'));
      assert.ok(summary.completionOrder.includes('b2-ok'));
      assert.ok(summary.completionOrder.includes('c1-ok'));
      assert.ok(!summary.completionOrder.includes('a2-skip'));
      assert.ok(!summary.completionOrder.includes('a3-skip'));
      assert.ok(
        summary.completionOrder.indexOf('b1-ok') <
          summary.completionOrder.indexOf('b2-ok')
      );
    });
  });
});
