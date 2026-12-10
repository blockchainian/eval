import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { LifecycleEvent, TaskDefinition } from '../src/index.ts';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('External cancellation', () => {
  it('invokes no tasks when scheduler-level signal is pre-aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    let invoked = false;
    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        run: () => {
          invoked = true;
        },
      },
      {
        id: 'b',
        dependencies: ['a'],
        run: () => {
          invoked = true;
        },
      },
    ];

    const summary = await new DagScheduler(tasks, { signal: controller.signal }).run();

    assert.equal(summary.success, false);
    assert.equal(invoked, false);
    assert.deepEqual(summary.completionOrder, []);
    assert.deepEqual(summary.results.get('a'), {
      taskId: 'a',
      status: 'cancelled',
      attempts: 0,
    });
    assert.deepEqual(summary.results.get('b'), {
      taskId: 'b',
      status: 'cancelled',
      attempts: 0,
    });
  });

  it('invokes no tasks when per-run signal is pre-aborted without affecting later runs', async () => {
    const controller = new AbortController();
    controller.abort();

    const scheduler = new DagScheduler([
      {
        id: 'only',
        run: () => 'ok',
      },
    ]);

    const cancelledSummary = await scheduler.run({ signal: controller.signal });
    const okSummary = await scheduler.run();

    assert.equal(cancelledSummary.success, false);
    assert.equal(cancelledSummary.results.get('only')?.status, 'cancelled');
    assert.equal(cancelledSummary.results.get('only')?.attempts, 0);

    assert.equal(okSummary.success, true);
    assert.equal(okSummary.results.get('only')?.status, 'succeeded');
    assert.equal(okSummary.results.get('only')?.output, 'ok');
  });

  it('handles mid-run scheduler-level cancellation and waits for in-flight tasks', async () => {
    const controller = new AbortController();
    let inFlightFinished = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'a-resolves',
        run: async (ctx) => {
          setTimeout(() => controller.abort(), 10);

          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => {
              setTimeout(() => {
                inFlightFinished = true;
                resolve();
              }, 20);
            });
          });

          return 'completed';
        },
      },
      {
        id: 'b-rejects',
        run: async (ctx) => {
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener('abort', () => {
              reject(new Error('cancelled'));
            });
          });
        },
      },
      {
        id: 'c-unstarted',
        dependencies: ['a-resolves'],
        run: () => 'never',
      },
    ];

    const summary = await new DagScheduler(tasks, { signal: controller.signal }).run();

    assert.equal(summary.success, false);
    assert.equal(inFlightFinished, true);
    assert.equal(summary.results.get('a-resolves')?.status, 'succeeded');
    assert.equal(summary.results.get('b-rejects')?.status, 'cancelled');
    assert.equal(summary.results.get('b-rejects')?.attempts, 1);
    assert.equal(summary.results.get('c-unstarted')?.status, 'cancelled');
    assert.equal(summary.results.get('c-unstarted')?.attempts, 0);
    assert.deepEqual(summary.completionOrder, ['a-resolves']);
  });

  it('handles mid-run per-run cancellation independently from scheduler options', async () => {
    const runController = new AbortController();

    const tasks: TaskDefinition[] = [
      {
        id: 'step-1',
        run: async () => {
          await sleep(10);
          runController.abort();

          return 1;
        },
      },
      {
        id: 'step-2',
        dependencies: ['step-1'],
        run: () => 2,
      },
    ];

    const summary = await new DagScheduler(tasks).run({ signal: runController.signal });

    assert.equal(summary.success, false);
    assert.equal(summary.results.get('step-1')?.status, 'succeeded');
    assert.equal(summary.results.get('step-2')?.status, 'cancelled');
    assert.equal(summary.results.get('step-2')?.attempts, 0);
  });
});

describe('Lifecycle notifications', () => {
  it('delivers start, retry, and single completion events synchronously', async () => {
    const events: LifecycleEvent[] = [];
    let sawStartBeforeBody = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'flaky',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            sawStartBeforeBody =
              events.length === 1 &&
              events[0]?.type === 'task:start' &&
              events[0].taskId === 'flaky' &&
              events[0].attempt === 1;

            throw new Error('try again');
          }

          return 'ok';
        },
      },
      {
        id: 'failer',
        dependencies: ['flaky'],
        run: () => {
          throw new Error('hard fail');
        },
      },
      {
        id: 'skipped-child',
        dependencies: ['failer'],
        run: () => 'never',
      },
    ];

    const scheduler = new DagScheduler(tasks, { failureMode: 'continue-on-error' });
    scheduler.subscribe((event) => {
      events.push(event);
    });

    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.equal(sawStartBeforeBody, true);

    assert.equal(events[0]?.type, 'task:start');
    assert.equal(events[1]?.type, 'task:retry');
    assert.equal(events[1]?.taskId, 'flaky');
    assert.equal(events[1]?.attempt, 1);
    assert.ok(events[1]?.error instanceof Error);

    const completions = events.filter((event) => event.type === 'task:complete');

    assert.equal(completions.length, 3);
    assert.deepEqual(completions, [
      { type: 'task:complete', taskId: 'flaky', status: 'succeeded', attempts: 2 },
      { type: 'task:complete', taskId: 'failer', status: 'failed', attempts: 1 },
      { type: 'task:complete', taskId: 'skipped-child', status: 'skipped', attempts: 0 },
    ]);
  });

  it('supports idempotent unsubscribing without affecting other listeners', async () => {
    const firstEvents: LifecycleEvent[] = [];
    const secondEvents: LifecycleEvent[] = [];

    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: () => 'ok',
      },
    ]);

    const unsubscribeFirst = scheduler.subscribe((event) => {
      firstEvents.push(event);
    });

    scheduler.subscribe((event) => {
      secondEvents.push(event);
    });

    await scheduler.run();
    assert.equal(firstEvents.length, 2);
    assert.equal(secondEvents.length, 2);

    unsubscribeFirst();
    unsubscribeFirst();

    await scheduler.run();
    assert.equal(firstEvents.length, 2);
    assert.equal(secondEvents.length, 4);
  });
});
