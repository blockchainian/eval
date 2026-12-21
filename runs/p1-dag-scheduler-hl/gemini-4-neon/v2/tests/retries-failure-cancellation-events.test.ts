import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DagScheduler,
  type SchedulerEvent,
  type TaskDefinition,
} from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('Retries, Failure Modes, Cancellation & Lifecycle Events', () => {
  describe('retries', () => {
    it('retries synchronous throws and async rejections until succeeding, respecting delayMs', async () => {
      const attemptTimestamps: number[] = [];
      const seenAttempts: number[] = [];

      const tasks: TaskDefinition[] = [
        {
          id: 'flaky',
          retry: { maxRetries: 2, delayMs: 25 },
          run: (ctx) => {
            attemptTimestamps.push(Date.now());
            seenAttempts.push(ctx.attempt);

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

      assert.equal(summary.success, true);
      assert.deepEqual(seenAttempts, [1, 2, 3]);
      assert.equal(summary.outcomes.get('flaky')?.status, 'succeeded');
      assert.equal(summary.outcomes.get('flaky')?.attempts, 3);
      assert.equal(summary.outcomes.get('flaky')?.output, 'recovered');

      const gap1 = (attemptTimestamps[1] ?? 0) - (attemptTimestamps[0] ?? 0);
      const gap2 = (attemptTimestamps[2] ?? 0) - (attemptTimestamps[1] ?? 0);
      assert.ok(gap1 >= 15, `expected first retry delay >= 15ms, got ${gap1}ms`);
      assert.ok(gap2 >= 15, `expected second retry delay >= 15ms, got ${gap2}ms`);
    });

    it('exhausts retries and records final failure error and attempts', async () => {
      const finalError = new Error('permanent failure');

      const tasks: TaskDefinition[] = [
        {
          id: 'always-fails',
          retry: { maxRetries: 2 },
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

      assert.equal(summary.success, false);
      const outcome = summary.outcomes.get('always-fails');
      assert.equal(outcome?.status, 'failed');
      assert.equal(outcome?.attempts, 3);
      assert.equal(outcome?.error, finalError);
      assert.deepEqual(summary.completionOrder, ['always-fails']);
    });

    it('aborts retry delay immediately and cancels task without invoking next attempt', async () => {
      const controller = new AbortController();
      let attempts = 0;

      const tasks: TaskDefinition[] = [
        {
          id: 'slow-retry',
          retry: { maxRetries: 2, delayMs: 5_000 },
          run: () => {
            attempts += 1;
            throw new Error('retry me');
          },
        },
      ];

      const scheduler = new DagScheduler(tasks);
      scheduler.subscribe((event) => {
        if (event.type === 'task:retry') {
          setTimeout(() => controller.abort(), 15);
        }
      });

      const start = Date.now();
      const summary = await scheduler.run({ signal: controller.signal });
      const elapsed = Date.now() - start;

      assert.ok(elapsed < 1_000, `expected immediate cancel during delay, took ${elapsed}ms`);
      assert.equal(attempts, 1);
      assert.equal(summary.success, false);
      assert.equal(summary.outcomes.get('slow-retry')?.status, 'cancelled');
      assert.equal(summary.outcomes.get('slow-retry')?.attempts, 1);
      assert.deepEqual(summary.completionOrder, []);
    });
  });

  describe('fail-fast mode', () => {
    it('cancels unstarted tasks, signals in-flight tasks, waits for settlement, and distinguishes resolved vs post-cancel rejected', async () => {
      let resolveInFlightDone = false;
      let rejectInFlightObservedAbort = false;
      let unstartedInvoked = false;

      const tasks: TaskDefinition[] = [
        {
          id: 'a-fails',
          run: async () => {
            await delay(10);
            throw new Error('boom');
          },
        },
        {
          id: 'b-resolves',
          run: async (ctx) => {
            await delay(40);
            assert.equal(ctx.signal.aborted, true);
            resolveInFlightDone = true;
            return 'finished-anyway';
          },
        },
        {
          id: 'c-rejects-on-abort',
          run: (ctx) =>
            new Promise((_resolve, reject) => {
              ctx.signal.addEventListener(
                'abort',
                () => {
                  rejectInFlightObservedAbort = true;
                  setTimeout(() => reject(new Error('aborted')), 20);
                },
                { once: true }
              );
            }),
        },
        {
          id: 'd-unstarted',
          dependencies: ['b-resolves'],
          run: () => {
            unstartedInvoked = true;
            return 'never';
          },
        },
      ];

      const scheduler = new DagScheduler(tasks);
      const summary = await scheduler.run();

      assert.equal(resolveInFlightDone, true);
      assert.equal(rejectInFlightObservedAbort, true);
      assert.equal(unstartedInvoked, false);
      assert.equal(summary.success, false);

      assert.equal(summary.outcomes.get('a-fails')?.status, 'failed');
      assert.equal(summary.outcomes.get('a-fails')?.attempts, 1);

      assert.equal(summary.outcomes.get('b-resolves')?.status, 'succeeded');
      assert.equal(summary.outcomes.get('b-resolves')?.output, 'finished-anyway');

      assert.equal(summary.outcomes.get('c-rejects-on-abort')?.status, 'cancelled');
      assert.equal(summary.outcomes.get('c-rejects-on-abort')?.attempts, 1);

      assert.equal(summary.outcomes.get('d-unstarted')?.status, 'cancelled');
      assert.equal(summary.outcomes.get('d-unstarted')?.attempts, 0);

      // Only succeeded and failed tasks appear in completionOrder
      assert.deepEqual(summary.completionOrder, ['a-fails', 'b-resolves']);
    });
  });

  describe('continue-on-error mode', () => {
    it('skips direct and transitive dependents while independent branches succeed', async () => {
      const completeEvents: string[] = [];

      const tasks: TaskDefinition[] = [
        {
          id: 'bad1',
          run: async () => {
            await delay(5);
            throw new Error('fail-1');
          },
        },
        {
          id: 'bad2',
          run: async () => {
            await delay(10);
            throw new Error('fail-2');
          },
        },
        {
          id: 'direct-child',
          dependencies: ['bad1', 'bad2'],
          run: () => 'never',
        },
        {
          id: 'grandchild',
          dependencies: ['direct-child'],
          run: () => 'never',
        },
        {
          id: 'good-root',
          run: async () => {
            await delay(15);
            return 'ok-root';
          },
        },
        {
          id: 'good-leaf',
          dependencies: ['good-root'],
          run: (ctx) => `${String(ctx.dependencyOutputs['good-root'])}->leaf`,
        },
      ];

      const scheduler = new DagScheduler(tasks, {
        failureMode: 'continue-on-error',
      });
      scheduler.subscribe((event) => {
        if (event.type === 'task:complete') {
          completeEvents.push(event.taskId);
        }
      });

      const summary = await scheduler.run();

      assert.equal(summary.success, false);
      assert.equal(summary.outcomes.get('bad1')?.status, 'failed');
      assert.equal(summary.outcomes.get('bad2')?.status, 'failed');
      assert.equal(summary.outcomes.get('direct-child')?.status, 'skipped');
      assert.equal(summary.outcomes.get('direct-child')?.attempts, 0);
      assert.equal(summary.outcomes.get('grandchild')?.status, 'skipped');
      assert.equal(summary.outcomes.get('grandchild')?.attempts, 0);
      assert.equal(summary.outcomes.get('good-root')?.status, 'succeeded');
      assert.equal(summary.outcomes.get('good-leaf')?.status, 'succeeded');
      assert.equal(summary.outcomes.get('good-leaf')?.output, 'ok-root->leaf');

      // Skipped tasks are excluded from completionOrder
      assert.equal(summary.completionOrder.includes('direct-child'), false);
      assert.equal(summary.completionOrder.includes('grandchild'), false);
      assert.equal(summary.completionOrder.length, 4);

      // Every task emits task:complete exactly once
      assert.equal(completeEvents.length, tasks.length);
      assert.equal(new Set(completeEvents).size, tasks.length);
    });
  });

  describe('external cancellation', () => {
    it('handles pre-aborted scheduler-level and per-run signals without invoking any task', async () => {
      let invoked = false;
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

      // Scheduler-level pre-aborted
      const schedController = new AbortController();
      schedController.abort();
      const sched1 = new DagScheduler(tasks, { signal: schedController.signal });
      const res1 = await sched1.run();

      assert.equal(invoked, false);
      assert.equal(res1.success, false);
      assert.equal(res1.outcomes.get('a')?.status, 'cancelled');
      assert.equal(res1.outcomes.get('a')?.attempts, 0);
      assert.equal(res1.outcomes.get('b')?.status, 'cancelled');
      assert.equal(res1.outcomes.get('b')?.attempts, 0);
      assert.deepEqual(res1.completionOrder, []);

      // Per-run pre-aborted
      const runController = new AbortController();
      runController.abort();
      const sched2 = new DagScheduler(tasks);
      const res2 = await sched2.run({ signal: runController.signal });

      assert.equal(invoked, false);
      assert.equal(res2.success, false);
      assert.equal(res2.outcomes.get('a')?.status, 'cancelled');
      assert.equal(res2.outcomes.get('b')?.status, 'cancelled');
    });

    it('handles mid-run cancellation from both scheduler-level and per-run signals', async () => {
      for (const source of ['scheduler', 'run'] as const) {
        const controller = new AbortController();
        let unstartedRan = false;

        const tasks: TaskDefinition[] = [
          {
            id: 'a-resolves',
            run: async () => {
              await delay(30);
              return 'done';
            },
          },
          {
            id: 'b-rejects',
            run: (ctx) =>
              new Promise((_resolve, reject) => {
                ctx.signal.addEventListener(
                  'abort',
                  () => setTimeout(() => reject(new Error('cancelled')), 15),
                  { once: true }
                );
              }),
          },
          {
            id: 'c-unstarted',
            dependencies: ['a-resolves'],
            run: () => {
              unstartedRan = true;
              return 'never';
            },
          },
        ];

        const scheduler = new DagScheduler(
          tasks,
          source === 'scheduler' ? { signal: controller.signal } : {}
        );

        setTimeout(() => controller.abort(), 10);

        const summary = await scheduler.run(
          source === 'run' ? { signal: controller.signal } : {}
        );

        assert.equal(unstartedRan, false);
        assert.equal(summary.success, false);
        assert.equal(summary.outcomes.get('a-resolves')?.status, 'succeeded');
        assert.equal(summary.outcomes.get('b-rejects')?.status, 'cancelled');
        assert.equal(summary.outcomes.get('b-rejects')?.attempts, 1);
        assert.equal(summary.outcomes.get('c-unstarted')?.status, 'cancelled');
        assert.equal(summary.outcomes.get('c-unstarted')?.attempts, 0);
        assert.deepEqual(summary.completionOrder, ['a-resolves']);
      }
    });
  });

  describe('lifecycle notifications', () => {
    it('emits start, retry, and single completion events synchronously and supports idempotent unsubscribe', async () => {
      const events: SchedulerEvent[] = [];
      const trace: string[] = [];
      const retryErr = new Error('transient');

      const tasks: TaskDefinition[] = [
        {
          id: 'a',
          retry: { maxRetries: 1 },
          run: (ctx) => {
            trace.push(`run:a:${ctx.attempt}`);

            if (ctx.attempt === 1) {
              throw retryErr;
            }

            return 'ok';
          },
        },
        {
          id: 'b',
          dependencies: ['a'],
          run: (ctx) => {
            trace.push(`run:b:${ctx.attempt}`);
            return 'done';
          },
        },
      ];

      const scheduler = new DagScheduler(tasks);
      const unsub1 = scheduler.subscribe((event) => {
        events.push(event);

        if (event.type === 'task:start') {
          trace.push(`event:start:${event.taskId}:${event.attempt}`);
        }
      });

      const unsubEvents: SchedulerEvent[] = [];
      const unsub2 = scheduler.subscribe((event) => {
        unsubEvents.push(event);
        if (event.type === 'task:start' && event.taskId === 'a') {
          unsub2();
          // Calling unsubscribe again must be idempotent
          unsub2();
        }
      });

      const summary = await scheduler.run();
      assert.equal(summary.success, true);

      // Verify synchronous delivery: start event appears immediately before task body
      assert.deepEqual(trace, [
        'event:start:a:1',
        'run:a:1',
        'event:start:a:2',
        'run:a:2',
        'event:start:b:1',
        'run:b:1',
      ]);

      // Verify full event sequence
      assert.deepEqual(events, [
        { type: 'task:start', taskId: 'a', attempt: 1 },
        { type: 'task:retry', taskId: 'a', attempt: 1, error: retryErr },
        { type: 'task:start', taskId: 'a', attempt: 2 },
        { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
        { type: 'task:start', taskId: 'b', attempt: 1 },
        { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 1 },
      ]);

      // Verify unsubscribed listener received only the first event
      assert.equal(unsubEvents.length, 1);

      // Unsubscribe first listener idempotently and run again
      unsub1();
      unsub1();
      const countBefore = events.length;
      await scheduler.run();
      assert.equal(events.length, countBefore);
    });
  });
});
