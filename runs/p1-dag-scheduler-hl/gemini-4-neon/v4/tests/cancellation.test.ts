import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

describe('External cancellation', () => {
  it('invokes no tasks and settles all as cancelled when scheduler-level signal is pre-aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    let invoked = false;

    const tasks: TaskDefinition[] = [
      { id: 'a', run: () => { invoked = true; } },
      { id: 'b', dependencies: ['a'], run: () => { invoked = true; } },
    ];

    const summary = await new DagScheduler(tasks, {
      signal: controller.signal,
    }).run();

    assert.equal(invoked, false);
    assert.equal(summary.succeeded, false);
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

  it('invokes no tasks and settles all as cancelled when per-run signal is pre-aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    let invoked = false;

    const scheduler = new DagScheduler([
      { id: 'a', run: () => { invoked = true; return 1; } },
    ]);

    const cancelledRun = await scheduler.run({ signal: controller.signal });
    assert.equal(invoked, false);
    assert.equal(cancelledRun.succeeded, false);
    assert.deepEqual(cancelledRun.results.get('a'), {
      taskId: 'a',
      status: 'cancelled',
      attempts: 0,
    });

    const normalRun = await scheduler.run();
    assert.equal(invoked, true);
    assert.equal(normalRun.succeeded, true);
    assert.equal(normalRun.results.get('a')?.output, 1);
  });

  it('handles mid-run cancellation from scheduler-level signal', async () => {
    const controller = new AbortController();
    let unstartedRan = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'resolves',
        run: async (ctx) => {
          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener(
              'abort',
              () => setTimeout(resolve, 15),
              { once: true }
            );
          });
          return 'ok';
        },
      },
      {
        id: 'rejects',
        run: async (ctx) => {
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => setTimeout(() => reject(new Error('cancelled')), 10),
              { once: true }
            );
          });
        },
      },
      {
        id: 'after',
        dependencies: ['resolves'],
        run: () => {
          unstartedRan = true;
        },
      },
    ];

    const scheduler = new DagScheduler(tasks, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);

    const summary = await scheduler.run();

    assert.equal(unstartedRan, false);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.results.get('resolves'), {
      taskId: 'resolves',
      status: 'succeeded',
      attempts: 1,
      output: 'ok',
    });
    assert.deepEqual(summary.results.get('rejects'), {
      taskId: 'rejects',
      status: 'cancelled',
      attempts: 1,
    });
    assert.deepEqual(summary.results.get('after'), {
      taskId: 'after',
      status: 'cancelled',
      attempts: 0,
    });
    assert.deepEqual(summary.completionOrder, ['resolves']);
  });

  it('handles mid-run cancellation from per-run signal', async () => {
    const controller = new AbortController();
    let unstartedRan = false;

    const scheduler = new DagScheduler([
      {
        id: 'worker',
        run: async (ctx) => {
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => reject(new Error('stop')),
              { once: true }
            );
          });
        },
      },
      {
        id: 'next',
        dependencies: ['worker'],
        run: () => {
          unstartedRan = true;
        },
      },
    ]);

    setTimeout(() => controller.abort(), 15);
    const summary = await scheduler.run({ signal: controller.signal });

    assert.equal(unstartedRan, false);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.results.get('worker'), {
      taskId: 'worker',
      status: 'cancelled',
      attempts: 1,
    });
    assert.deepEqual(summary.results.get('next'), {
      taskId: 'next',
      status: 'cancelled',
      attempts: 0,
    });
    assert.deepEqual(summary.completionOrder, []);
  });
});
