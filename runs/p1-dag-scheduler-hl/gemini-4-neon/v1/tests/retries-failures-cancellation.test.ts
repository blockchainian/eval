import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler } from '../src/index.ts';
import type { SchedulerEvent, TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Retries', () => {
  it('retries synchronous throws and async rejections with 1-based attempt numbers until success', async () => {
    const attemptsSeen: number[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'flaky',
        retry: { maxRetries: 2 },
        run: (ctx) => {
          attemptsSeen.push(ctx.attempt);
          if (ctx.attempt === 1) {
            throw new Error('sync fail');
          }
          if (ctx.attempt === 2) {
            return Promise.reject(new Error('async fail'));
          }
          return 'recovered';
        },
      },
    ];
    const scheduler = new DagScheduler(tasks);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(attemptsSeen, [1, 2, 3]);

    const outcome = summary.outcomes['flaky'];
    assert.ok(outcome);
    assert.equal(outcome.status, 'succeeded');
    assert.equal(outcome.attempts, 3);
    assert.equal(outcome.output, 'recovered');
  });

  it('fails after exhausting retries and records total attempts and final error', async () => {
    const finalError = new Error('permanent failure');

    const tasks: TaskDefinition[] = [
      {
        id: 'always-fails',
        retry: { maxRetries: 2, delayMs: 0 },
        run: (ctx) => {
          if (ctx.attempt === 3) {
            throw finalError;
          }
          throw new Error(`attempt-${ctx.attempt}`);
        },
      },
    ];
    const scheduler = new DagScheduler(tasks);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.completionOrder, ['always-fails']);

    const outcome = summary.outcomes['always-fails'];
    assert.ok(outcome);
    assert.equal(outcome.status, 'failed');
    assert.equal(outcome.attempts, 3);
    assert.equal(outcome.error, finalError);
  });

  it('waits at least the configured delayMs between retry attempts', async () => {
    const attemptTimes: number[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'delayed-retry',
        retry: { maxRetries: 1, delayMs: 25 },
        run: (ctx) => {
          attemptTimes.push(performance.now());
          if (ctx.attempt === 1) {
            throw new Error('retry me');
          }
          return 'done';
        },
      },
    ];
    const scheduler = new DagScheduler(tasks);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(attemptTimes.length, 2);

    const firstTime = attemptTimes[0];
    const secondTime = attemptTimes[1];
    assert.ok(firstTime !== undefined && secondTime !== undefined);
    assert.ok(secondTime - firstTime >= 18);
  });

  it('cancels immediately during a retry delay without starting another attempt', async () => {
    const controller = new AbortController();
    let attempts = 0;

    const tasks: TaskDefinition[] = [
      {
        id: 'slow-retry',
        retry: { maxRetries: 2, delayMs: 5000 },
        run: () => {
          attempts += 1;
          setTimeout(() => {
            controller.abort();
          }, 15);
          throw new Error('trigger retry delay');
        },
      },
    ];
    const scheduler = new DagScheduler(tasks);

    const startedAt = performance.now();
    const summary = await scheduler.run({ signal: controller.signal });
    const elapsedMs = performance.now() - startedAt;

    assert.equal(summary.succeeded, false);
    assert.equal(attempts, 1);
    assert.ok(elapsedMs < 1000);

    const outcome = summary.outcomes['slow-retry'];
    assert.ok(outcome);
    assert.equal(outcome.status, 'cancelled');
    assert.equal(outcome.attempts, 1);
  });
});

describe('Fail-fast mode', () => {
  it('signals in-flight tasks, waits for settlement, and distinguishes resolution vs post-cancel rejection', async () => {
    let unstartedInvoked = false;
    let resolverFinished = false;
    let rejecterObservedAbort = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'failing',
        run: async () => {
          await delay(10);
          throw new Error('boom');
        },
      },
      {
        id: 'in-flight-resolves',
        run: async (ctx) => {
          await delay(30);
          assert.equal(ctx.signal.aborted, true);
          resolverFinished = true;
          return 'completed-anyway';
        },
      },
      {
        id: 'in-flight-rejects',
        run: async (ctx) => {
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => {
                rejecterObservedAbort = true;
                reject(new Error('aborted'));
              },
              { once: true }
            );
          });
        },
      },
      {
        id: 'unstarted',
        dependencies: ['in-flight-resolves'],
        run: () => {
          unstartedInvoked = true;
          return 'never';
        },
      },
    ];
    const scheduler = new DagScheduler(tasks);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(resolverFinished, true);
    assert.equal(rejecterObservedAbort, true);
    assert.equal(unstartedInvoked, false);

    assert.equal(summary.outcomes['failing']?.status, 'failed');
    assert.equal(summary.outcomes['in-flight-resolves']?.status, 'succeeded');
    assert.equal(
      summary.outcomes['in-flight-resolves']?.output,
      'completed-anyway'
    );
    assert.equal(summary.outcomes['in-flight-rejects']?.status, 'cancelled');
    assert.equal(summary.outcomes['in-flight-rejects']?.attempts, 1);
    assert.equal(summary.outcomes['unstarted']?.status, 'cancelled');
    assert.equal(summary.outcomes['unstarted']?.attempts, 0);
    assert.deepEqual(summary.completionOrder, [
      'failing',
      'in-flight-resolves',
    ]);
  });
});

describe('Continue-on-error mode', () => {
  it('skips direct and transitive dependents while independent branches succeed', async () => {
    let directInvoked = false;
    let transitiveInvoked = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'bad-root',
        run: () => {
          throw new Error('root failed');
        },
      },
      {
        id: 'direct-child',
        dependencies: ['bad-root'],
        run: () => {
          directInvoked = true;
          return 'x';
        },
      },
      {
        id: 'grandchild',
        dependencies: ['direct-child'],
        run: () => {
          transitiveInvoked = true;
          return 'y';
        },
      },
      {
        id: 'good-root',
        run: async () => {
          await delay(15);
          return 'ok';
        },
      },
      {
        id: 'good-child',
        dependencies: ['good-root'],
        run: (ctx) => `${String(ctx.dependencyOutputs['good-root'])}-child`,
      },
    ];
    const scheduler = new DagScheduler(tasks, {
      failureMode: 'continue-on-error',
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(directInvoked, false);
    assert.equal(transitiveInvoked, false);

    assert.equal(summary.outcomes['bad-root']?.status, 'failed');
    assert.equal(summary.outcomes['direct-child']?.status, 'skipped');
    assert.equal(summary.outcomes['direct-child']?.attempts, 0);
    assert.equal(summary.outcomes['grandchild']?.status, 'skipped');
    assert.equal(summary.outcomes['grandchild']?.attempts, 0);
    assert.equal(summary.outcomes['good-root']?.status, 'succeeded');
    assert.equal(summary.outcomes['good-child']?.status, 'succeeded');
    assert.equal(summary.outcomes['good-child']?.output, 'ok-child');
    assert.deepEqual(summary.completionOrder, [
      'bad-root',
      'good-root',
      'good-child',
    ]);
  });
});

describe('External cancellation', () => {
  it('settles all tasks as cancelled with 0 attempts when scheduler signal is pre-aborted', async () => {
    let invoked = false;
    const controller = new AbortController();
    controller.abort();

    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        run: () => {
          invoked = true;
          return 'a';
        },
      },
      {
        id: 'b',
        dependencies: ['a'],
        run: () => {
          invoked = true;
          return 'b';
        },
      },
    ];
    const scheduler = new DagScheduler(tasks, { signal: controller.signal });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(invoked, false);
    assert.equal(summary.outcomes['a']?.status, 'cancelled');
    assert.equal(summary.outcomes['a']?.attempts, 0);
    assert.equal(summary.outcomes['b']?.status, 'cancelled');
    assert.equal(summary.outcomes['b']?.attempts, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  it('settles all tasks as cancelled with 0 attempts when per-run signal is pre-aborted', async () => {
    let invoked = false;
    const controller = new AbortController();
    controller.abort();

    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: () => {
          invoked = true;
          return 'a';
        },
      },
    ]);

    const summary = await scheduler.run({ signal: controller.signal });

    assert.equal(summary.succeeded, false);
    assert.equal(invoked, false);
    assert.equal(summary.outcomes['a']?.status, 'cancelled');
    assert.equal(summary.outcomes['a']?.attempts, 0);
  });

  it('handles mid-run cancellation from scheduler-level signal', async () => {
    const controller = new AbortController();
    let unstartedInvoked = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'resolves',
        run: async () => {
          setTimeout(() => {
            controller.abort();
          }, 10);
          await delay(25);
          return 'done';
        },
      },
      {
        id: 'rejects-on-abort',
        run: (ctx) =>
          new Promise<void>((_, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => {
                reject(new Error('cancelled'));
              },
              { once: true }
            );
          }),
      },
      {
        id: 'pending',
        dependencies: ['resolves'],
        run: () => {
          unstartedInvoked = true;
          return 'never';
        },
      },
    ];
    const scheduler = new DagScheduler(tasks, { signal: controller.signal });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(unstartedInvoked, false);
    assert.equal(summary.outcomes['resolves']?.status, 'succeeded');
    assert.equal(summary.outcomes['rejects-on-abort']?.status, 'cancelled');
    assert.equal(summary.outcomes['pending']?.status, 'cancelled');
    assert.equal(summary.outcomes['pending']?.attempts, 0);
  });

  it('handles mid-run per-run cancellation without affecting subsequent runs', async () => {
    const runController = new AbortController();
    const scheduler = new DagScheduler([
      {
        id: 'task',
        run: (ctx) =>
          new Promise<string>((resolve, reject) => {
            const timer = setTimeout(() => {
              resolve('finished');
            }, 25);

            ctx.signal.addEventListener(
              'abort',
              () => {
                clearTimeout(timer);
                reject(new Error('aborted'));
              },
              { once: true }
            );
          }),
      },
    ]);

    setTimeout(() => {
      runController.abort();
    }, 10);

    const cancelledRun = await scheduler.run({ signal: runController.signal });
    const cleanRun = await scheduler.run();

    assert.equal(cancelledRun.succeeded, false);
    assert.equal(cancelledRun.outcomes['task']?.status, 'cancelled');
    assert.equal(cleanRun.succeeded, true);
    assert.equal(cleanRun.outcomes['task']?.status, 'succeeded');
    assert.equal(cleanRun.outcomes['task']?.output, 'finished');
  });
});

describe('Lifecycle notifications', () => {
  it('delivers start, retry, and single complete events synchronously', async () => {
    const events: SchedulerEvent[] = [];
    const retryError = new Error('transient');
    let startSeenBeforeTaskBody = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'flaky',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            startSeenBeforeTaskBody =
              events.length === 1 &&
              events[0]?.type === 'task:start' &&
              events[0]?.taskId === 'flaky' &&
              events[0]?.attempt === 1;
            throw retryError;
          }
          return 'ok';
        },
      },
      {
        id: 'fail-me',
        dependencies: ['flaky'],
        run: () => {
          throw new Error('fail');
        },
      },
      {
        id: 'skipped-child',
        dependencies: ['fail-me'],
        run: () => 'never',
      },
    ];
    const scheduler = new DagScheduler(tasks, {
      failureMode: 'continue-on-error',
    });
    scheduler.subscribe((event) => {
      events.push(event);
    });

    await scheduler.run();

    assert.equal(startSeenBeforeTaskBody, true);
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'flaky', attempt: 1 },
      { type: 'task:retry', taskId: 'flaky', attempt: 1, error: retryError },
      { type: 'task:start', taskId: 'flaky', attempt: 2 },
      { type: 'task:complete', taskId: 'flaky', status: 'succeeded', attempts: 2 },
      { type: 'task:start', taskId: 'fail-me', attempt: 1 },
      { type: 'task:complete', taskId: 'fail-me', status: 'failed', attempts: 1 },
      {
        type: 'task:complete',
        taskId: 'skipped-child',
        status: 'skipped',
        attempts: 0,
      },
    ]);
  });

  it('stops delivering events after unsubscribing and supports idempotent unsubscribe', async () => {
    const events: SchedulerEvent[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: () => 'ok',
      },
    ]);

    const unsubscribe = scheduler.subscribe((event) => {
      events.push(event);
    });
    unsubscribe();
    unsubscribe();

    await scheduler.run();

    assert.deepEqual(events, []);
  });
});
