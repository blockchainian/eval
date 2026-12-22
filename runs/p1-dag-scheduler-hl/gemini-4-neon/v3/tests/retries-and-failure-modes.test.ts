import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Retry behavior', () => {
  it('succeeds on retry and passes 1-based attempt numbers', async () => {
    const seenAttempts: number[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'flaky',
        retry: { maxRetries: 2 },
        run: (ctx) => {
          seenAttempts.push(ctx.attempt);
          if (ctx.attempt < 3) {
            throw new Error(`fail-${ctx.attempt}`);
          }
          return 'recovered';
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(seenAttempts, [1, 2, 3]);
    assert.deepEqual(summary.outcomes.get('flaky'), {
      taskId: 'flaky',
      status: 'succeeded',
      attempts: 3,
      output: 'recovered',
    });
  });

  it('exhausts retries and fails with the final error', async () => {
    const finalError = new Error('permanent failure');
    const scheduler = new DagScheduler([
      {
        id: 'always-fails',
        retry: { maxRetries: 2, delayMs: 0 },
        run: async (ctx) => {
          if (ctx.attempt === 3) {
            throw finalError;
          }
          throw new Error(`attempt-${ctx.attempt}`);
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    const outcome = summary.outcomes.get('always-fails');
    assert.equal(outcome?.status, 'failed');
    assert.equal(outcome?.attempts, 3);
    assert.equal(outcome?.error, finalError);
    assert.deepEqual(summary.completionOrder, ['always-fails']);
  });

  it('respects retry delay between attempts', async () => {
    const timestamps: number[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'delayed',
        retry: { maxRetries: 1, delayMs: 40 },
        run: (ctx) => {
          timestamps.push(Date.now());
          if (ctx.attempt === 1) {
            throw new Error('retry me');
          }
          return 'done';
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(timestamps.length, 2);
    const elapsed = timestamps[1]! - timestamps[0]!;
    assert.ok(elapsed >= 30, `Expected retry delay >= 30ms, got ${elapsed}ms`);
  });

  it('aborts retry delay immediately and cancels the task when cancelled mid-delay', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler([
      {
        id: 'slow-retry',
        retry: { maxRetries: 2, delayMs: 5000 },
        run: () => {
          throw new Error('fail first');
        },
      },
    ]);

    scheduler.subscribe((event) => {
      if (event.type === 'taskRetry') {
        setTimeout(() => controller.abort(), 15);
      }
    });

    const start = Date.now();
    const summary = await scheduler.run({ signal: controller.signal });
    const elapsed = Date.now() - start;

    assert.equal(summary.success, false);
    assert.ok(elapsed < 1000, `Expected prompt cancellation, took ${elapsed}ms`);
    assert.deepEqual(summary.outcomes.get('slow-retry'), {
      taskId: 'slow-retry',
      status: 'cancelled',
      attempts: 1,
    });
    assert.deepEqual(summary.completionOrder, []);
  });
});

describe('Fail-fast mode', () => {
  it('signals in-flight tasks, settles normal resolution as succeeded, post-cancel rejection as cancelled, and unstarted as cancelled', async () => {
    let inFlightResolveSettled = false;
    let inFlightRejectSawAbort = false;
    let unstartedInvoked = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'a-fails',
        run: async () => {
          await delay(15);
          throw new Error('boom');
        },
      },
      {
        id: 'b-resolves',
        run: async (ctx) => {
          await delay(45);
          assert.equal(ctx.signal.aborted, true);
          inFlightResolveSettled = true;
          return 'finished-anyway';
        },
      },
      {
        id: 'c-rejects-on-abort',
        run: (ctx) =>
          new Promise<void>((_resolve, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => {
                inFlightRejectSawAbort = true;
                setTimeout(() => reject(new Error('aborted')), 25);
              },
              { once: true },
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

    assert.equal(summary.success, false);
    assert.equal(inFlightResolveSettled, true);
    assert.equal(inFlightRejectSawAbort, true);
    assert.equal(unstartedInvoked, false);

    assert.equal(summary.outcomes.get('a-fails')?.status, 'failed');
    assert.equal(summary.outcomes.get('a-fails')?.attempts, 1);

    assert.equal(summary.outcomes.get('b-resolves')?.status, 'succeeded');
    assert.equal(summary.outcomes.get('b-resolves')?.output, 'finished-anyway');
    assert.equal(summary.outcomes.get('b-resolves')?.attempts, 1);

    assert.equal(summary.outcomes.get('c-rejects-on-abort')?.status, 'cancelled');
    assert.equal(summary.outcomes.get('c-rejects-on-abort')?.attempts, 1);

    assert.equal(summary.outcomes.get('d-unstarted')?.status, 'cancelled');
    assert.equal(summary.outcomes.get('d-unstarted')?.attempts, 0);

    assert.deepEqual(summary.completionOrder, ['a-fails', 'b-resolves']);
  });
});

describe('Continue-on-error mode', () => {
  it('skips direct and transitive dependents while independent branches succeed', async () => {
    const invoked: string[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'fail-root',
        run: () => {
          invoked.push('fail-root');
          throw new Error('root failed');
        },
      },
      {
        id: 'direct-dep',
        dependencies: ['fail-root'],
        run: () => {
          invoked.push('direct-dep');
        },
      },
      {
        id: 'transitive-dep',
        dependencies: ['direct-dep'],
        run: () => {
          invoked.push('transitive-dep');
        },
      },
      {
        id: 'ok-root',
        run: async () => {
          invoked.push('ok-root');
          await delay(20);
          return 'healthy';
        },
      },
      {
        id: 'diamond-child',
        dependencies: ['direct-dep', 'ok-root'],
        run: () => {
          invoked.push('diamond-child');
        },
      },
      {
        id: 'independent-leaf',
        dependencies: ['ok-root'],
        run: (ctx) => {
          invoked.push('independent-leaf');
          return `${String(ctx.dependencies['ok-root'])}-leaf`;
        },
      },
    ];

    const scheduler = new DagScheduler(tasks, {
      failureMode: 'continue-on-error',
    });
    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.deepEqual(invoked.sort(), ['fail-root', 'independent-leaf', 'ok-root']);

    assert.equal(summary.outcomes.get('fail-root')?.status, 'failed');
    assert.equal(summary.outcomes.get('direct-dep')?.status, 'skipped');
    assert.equal(summary.outcomes.get('direct-dep')?.attempts, 0);
    assert.equal(summary.outcomes.get('transitive-dep')?.status, 'skipped');
    assert.equal(summary.outcomes.get('transitive-dep')?.attempts, 0);
    assert.equal(summary.outcomes.get('diamond-child')?.status, 'skipped');
    assert.equal(summary.outcomes.get('diamond-child')?.attempts, 0);

    assert.equal(summary.outcomes.get('ok-root')?.status, 'succeeded');
    assert.equal(summary.outcomes.get('independent-leaf')?.status, 'succeeded');
    assert.equal(summary.outcomes.get('independent-leaf')?.output, 'healthy-leaf');

    assert.deepEqual(summary.completionOrder, [
      'fail-root',
      'ok-root',
      'independent-leaf',
    ]);
  });
});
