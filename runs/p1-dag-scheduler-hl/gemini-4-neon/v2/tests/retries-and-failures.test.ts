import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Retry behavior', () => {
  it('succeeds on retry with 1-based attempt numbers and handles synchronous throws', async () => {
    const attemptsSeen: number[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'flaky',
        retry: { maxRetries: 2 },
        run: (ctx) => {
          attemptsSeen.push(ctx.attempt);

          if (ctx.attempt < 3) {
            throw new Error(`fail-${ctx.attempt}`);
          }

          return 'recovered';
        },
      },
    ];

    const summary = await new DagScheduler(tasks).run();

    assert.equal(summary.success, true);
    assert.deepEqual(attemptsSeen, [1, 2, 3]);
    assert.deepEqual(summary.results.get('flaky'), {
      taskId: 'flaky',
      status: 'succeeded',
      attempts: 3,
      output: 'recovered',
    });
  });

  it('exhausts retries and fails with the final error', async () => {
    const tasks: TaskDefinition[] = [
      {
        id: 'broken',
        retry: { maxRetries: 2, delayMs: 0 },
        run: async (ctx) => {
          throw new Error(`attempt-${ctx.attempt}`);
        },
      },
    ];

    const summary = await new DagScheduler(tasks).run();
    const result = summary.results.get('broken');

    assert.equal(summary.success, false);
    assert.equal(result?.status, 'failed');
    assert.equal(result?.attempts, 3);
    assert.ok(result?.error instanceof Error);
    assert.equal(result.error.message, 'attempt-3');
    assert.deepEqual(summary.completionOrder, ['broken']);
  });

  it('waits the configured retry delay between attempts', async () => {
    const timestamps: number[] = [];

    const tasks: TaskDefinition[] = [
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
    ];

    const summary = await new DagScheduler(tasks).run();

    assert.equal(summary.success, true);
    assert.equal(timestamps.length, 2);
    assert.ok(timestamps[1]! - timestamps[0]! >= 30);
  });

  it('aborts retry delay immediately when cancelled during the wait', async () => {
    const controller = new AbortController();
    let startedSecondAttempt = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'long-delay',
        retry: { maxRetries: 2, delayMs: 5000 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            setTimeout(() => controller.abort(), 20);
            throw new Error('first failure');
          }

          startedSecondAttempt = true;

          return 'should not run';
        },
      },
    ];

    const startedAt = Date.now();
    const summary = await new DagScheduler(tasks).run({ signal: controller.signal });
    const elapsed = Date.now() - startedAt;

    assert.equal(summary.success, false);
    assert.equal(startedSecondAttempt, false);
    assert.ok(elapsed < 1000);
    assert.deepEqual(summary.results.get('long-delay'), {
      taskId: 'long-delay',
      status: 'cancelled',
      attempts: 1,
    });
    assert.deepEqual(summary.completionOrder, []);
  });
});

describe('Fail-fast failure mode', () => {
  it('cancels unstarted tasks, signals in-flight tasks, and waits for them to settle', async () => {
    let resolverFinished = false;
    let rejecterObservedAbort = false;
    let unstartedInvoked = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'a-failer',
        run: async () => {
          await sleep(15);
          throw new Error('boom');
        },
      },
      {
        id: 'b-resolver',
        run: async (ctx) => {
          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => {
              setTimeout(() => {
                resolverFinished = true;
                resolve();
              }, 20);
            });
          });

          return 'still-succeeded';
        },
      },
      {
        id: 'c-rejecter',
        run: async (ctx) => {
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener('abort', () => {
              rejecterObservedAbort = true;
              setTimeout(() => reject(new Error('aborted')), 10);
            });
          });
        },
      },
      {
        id: 'd-dependent',
        dependencies: ['b-resolver'],
        run: () => {
          unstartedInvoked = true;

          return 'never';
        },
      },
    ];

    const summary = await new DagScheduler(tasks).run();

    assert.equal(summary.success, false);
    assert.equal(resolverFinished, true);
    assert.equal(rejecterObservedAbort, true);
    assert.equal(unstartedInvoked, false);

    assert.equal(summary.results.get('a-failer')?.status, 'failed');
    assert.equal(summary.results.get('b-resolver')?.status, 'succeeded');
    assert.equal(summary.results.get('b-resolver')?.output, 'still-succeeded');
    assert.equal(summary.results.get('c-rejecter')?.status, 'cancelled');
    assert.equal(summary.results.get('c-rejecter')?.attempts, 1);
    assert.equal(summary.results.get('d-dependent')?.status, 'cancelled');
    assert.equal(summary.results.get('d-dependent')?.attempts, 0);
    assert.deepEqual(summary.completionOrder, ['a-failer', 'b-resolver']);
  });
});

describe('Continue-on-error failure mode', () => {
  it('skips direct and transitive dependents while independent branches succeed', async () => {
    const invoked: string[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'bad-root',
        run: async () => {
          invoked.push('bad-root');
          throw new Error('root failed');
        },
      },
      {
        id: 'direct-dep',
        dependencies: ['bad-root'],
        run: () => {
          invoked.push('direct-dep');

          return 'never';
        },
      },
      {
        id: 'transitive-dep',
        dependencies: ['direct-dep'],
        run: () => {
          invoked.push('transitive-dep');

          return 'never';
        },
      },
      {
        id: 'good-root',
        run: async () => {
          invoked.push('good-root');
          await sleep(15);

          return 'ok-1';
        },
      },
      {
        id: 'good-child',
        dependencies: ['good-root'],
        run: (ctx) => {
          invoked.push('good-child');

          return `${ctx.dependencies['good-root'] as string}-2`;
        },
      },
    ];

    const summary = await new DagScheduler(tasks, { failureMode: 'continue-on-error' }).run();

    assert.equal(summary.success, false);
    assert.deepEqual(invoked.sort(), ['bad-root', 'good-child', 'good-root']);
    assert.equal(summary.results.get('bad-root')?.status, 'failed');
    assert.deepEqual(summary.results.get('direct-dep'), {
      taskId: 'direct-dep',
      status: 'skipped',
      attempts: 0,
    });
    assert.deepEqual(summary.results.get('transitive-dep'), {
      taskId: 'transitive-dep',
      status: 'skipped',
      attempts: 0,
    });
    assert.equal(summary.results.get('good-root')?.status, 'succeeded');
    assert.equal(summary.results.get('good-child')?.status, 'succeeded');
    assert.equal(summary.results.get('good-child')?.output, 'ok-1-2');
    assert.deepEqual(summary.completionOrder, ['bad-root', 'good-root', 'good-child']);
  });
});
