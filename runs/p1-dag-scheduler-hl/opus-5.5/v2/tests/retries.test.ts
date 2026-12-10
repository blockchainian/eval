import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler } from '../src/index.ts';
import type { SchedulerEvent } from '../src/index.ts';
import { createDeferred } from './helpers.ts';

describe('retries', () => {
  describe('succeeding after failed attempts', () => {
    it('retries until the task succeeds and passes the 1-based attempt number', async () => {
      const seenAttempts: number[] = [];

      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 3 },
          run: ({ attempt }) => {
            seenAttempts.push(attempt);

            if (attempt < 3) {
              throw new Error(`attempt ${attempt}`);
            }

            return 'done';
          },
        },
      ]);

      const result = await scheduler.run();

      assert.deepEqual(seenAttempts, [1, 2, 3]);
      assert.equal(result.success, true);
      assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 3, output: 'done' });
      assert.deepEqual(result.completionOrder, ['a']);
    });

    it('retries both synchronous throws and asynchronous rejections', async () => {
      const scheduler = new DagScheduler([
        {
          id: 'async',
          retry: { maxRetries: 1 },
          run: async ({ attempt }) => {
            if (attempt === 1) {
              throw new Error('async failure');
            }

            return 'async ok';
          },
        },
        {
          id: 'sync',
          retry: { maxRetries: 1 },
          run: ({ attempt }) => {
            if (attempt === 1) {
              throw new Error('sync failure');
            }

            return 'sync ok';
          },
        },
      ]);

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(result.results.get('async'), {
        taskId: 'async',
        status: 'succeeded',
        attempts: 2,
        output: 'async ok',
      });
      assert.deepEqual(result.results.get('sync'), {
        taskId: 'sync',
        status: 'succeeded',
        attempts: 2,
        output: 'sync ok',
      });
    });
  });

  describe('exhausting retries', () => {
    const failures = {
      'synchronous throw': (error: Error) => {
        throw error;
      },
      'asynchronous rejection': async (error: Error) => {
        throw error;
      },
    };

    for (const [kind, fail] of Object.entries(failures)) {
      it(`fails after maxRetries + 1 attempts with the last error on ${kind}`, async () => {
        const errors: Error[] = [];

        const scheduler = new DagScheduler([
          {
            id: 'a',
            retry: { maxRetries: 2 },
            run: ({ attempt }) => {
              const error = new Error(`attempt ${attempt}`);
              errors.push(error);

              return fail(error);
            },
          },
        ]);

        const result = await scheduler.run();

        assert.equal(errors.length, 3);
        assert.equal(result.success, false);
        assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'failed', attempts: 3, error: errors[2] });
        assert.equal(result.results.get('a')?.error, errors[2]);
        assert.deepEqual(result.completionOrder, ['a']);
      });
    }
  });

  describe('default policy', () => {
    it('does not retry when no retry policy is given', async () => {
      let calls = 0;
      const error = new Error('boom');

      const scheduler = new DagScheduler([
        {
          id: 'a',
          run: () => {
            calls += 1;
            throw error;
          },
        },
      ]);

      const result = await scheduler.run();

      assert.equal(calls, 1);
      assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error });
    });
  });

  describe('retry delay', () => {
    it('waits at least delayMs between a failed attempt and the next one', async () => {
      const delayMs = 30;
      const failedAt: number[] = [];
      const startedAt: number[] = [];

      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 2, delayMs },
          run: ({ attempt }) => {
            startedAt.push(performance.now());

            if (attempt < 3) {
              failedAt.push(performance.now());
              throw new Error(`attempt ${attempt}`);
            }

            return 'done';
          },
        },
      ]);

      const result = await scheduler.run();

      assert.equal(result.results.get('a')?.status, 'succeeded');
      assert.equal(startedAt.length, 3);

      // Node timers round to whole milliseconds, so allow 1 ms of clock skew.
      for (let i = 0; i < failedAt.length; i += 1) {
        const gap = startedAt[i + 1]! - failedAt[i]!;
        assert.ok(gap >= delayMs - 1, `gap after attempt ${i + 1} was ${gap} ms`);
      }
    });
  });

  describe('cancellation during the retry delay', () => {
    it('ends the wait immediately and records the task as cancelled', async () => {
      const delayMs = 2000;
      const controller = new AbortController();
      const retried = createDeferred();
      const events: SchedulerEvent[] = [];
      let calls = 0;

      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 3, delayMs },
          run: () => {
            calls += 1;
            throw new Error(`attempt ${calls}`);
          },
        },
      ]);
      scheduler.subscribe((event) => {
        events.push(event);

        if (event.type === 'taskRetry') {
          retried.resolve();
        }
      });

      const startedAt = performance.now();
      const running = scheduler.run({ signal: controller.signal });

      await retried.promise;
      setTimeout(() => {
        controller.abort();
      }, 10);

      const result = await running;
      const elapsed = performance.now() - startedAt;

      assert.ok(elapsed < delayMs / 4, `run took ${elapsed} ms`);
      assert.equal(calls, 1);
      assert.equal(result.success, false);
      assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
      assert.deepEqual(result.completionOrder, []);
      assert.deepEqual(
        events.filter((event) => event.type === 'taskComplete'),
        [{ type: 'taskComplete', taskId: 'a', status: 'cancelled', attempts: 1 }],
      );
    });
  });
});
