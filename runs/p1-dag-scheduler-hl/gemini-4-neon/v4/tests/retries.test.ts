import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';

describe('Task retries', () => {
  it('retries failed attempts (sync and async) and succeeds within maxRetries', async () => {
    const attemptsSeen: number[] = [];

    const scheduler = new DagScheduler([
      {
        id: 'flaky',
        retry: { maxRetries: 2 },
        run: (ctx) => {
          attemptsSeen.push(ctx.attempt);
          if (ctx.attempt === 1) {
            throw new Error('sync failure');
          }
          if (ctx.attempt === 2) {
            return Promise.reject(new Error('async failure'));
          }
          return 'recovered';
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(attemptsSeen, [1, 2, 3]);
    assert.deepEqual(summary.results.get('flaky'), {
      taskId: 'flaky',
      status: 'succeeded',
      attempts: 3,
      output: 'recovered',
    });
    assert.deepEqual(summary.completionOrder, ['flaky']);
  });

  it('fails after exhausting maxRetries and reports the final error', async () => {
    const finalError = new Error('attempt 3 error');

    const scheduler = new DagScheduler([
      {
        id: 'always-fails',
        retry: { maxRetries: 2, delayMs: 0 },
        run: (ctx) => {
          if (ctx.attempt === 3) {
            throw finalError;
          }
          throw new Error(`attempt ${ctx.attempt} error`);
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.results.get('always-fails'), {
      taskId: 'always-fails',
      status: 'failed',
      attempts: 3,
      error: finalError,
    });
    assert.deepEqual(summary.completionOrder, ['always-fails']);
  });

  it('waits at least the configured retry delay between attempts', async () => {
    const timestamps: number[] = [];

    const scheduler = new DagScheduler([
      {
        id: 'delayed',
        retry: { maxRetries: 2, delayMs: 30 },
        run: (ctx) => {
          timestamps.push(Date.now());
          if (ctx.attempt < 3) {
            throw new Error('retry me');
          }
          return 'done';
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(timestamps.length, 3);
    assert.ok(timestamps[1]! - timestamps[0]! >= 20);
    assert.ok(timestamps[2]! - timestamps[1]! >= 20);
  });

  it('aborts the retry delay immediately and cancels the task when cancelled during delay', async () => {
    const controller = new AbortController();
    let invocations = 0;

    const scheduler = new DagScheduler([
      {
        id: 'slow-retry',
        retry: { maxRetries: 3, delayMs: 5000 },
        run: () => {
          invocations += 1;
          throw new Error('will retry');
        },
      },
    ]);

    scheduler.subscribe((event) => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 20);
      }
    });

    const start = Date.now();
    const summary = await scheduler.run({ signal: controller.signal });
    const elapsed = Date.now() - start;

    assert.equal(summary.succeeded, false);
    assert.equal(invocations, 1);
    assert.ok(elapsed < 1000, `Expected immediate abort, took ${elapsed}ms`);
    assert.deepEqual(summary.results.get('slow-retry'), {
      taskId: 'slow-retry',
      status: 'cancelled',
      attempts: 1,
    });
    assert.deepEqual(summary.completionOrder, []);
  });
});
