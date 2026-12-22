import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DagScheduler } from '../src/index.ts';
import type { LifecycleEvent, TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('External cancellation', () => {
  it('invokes no tasks when pre-aborted via scheduler-level signal', async () => {
    const controller = new AbortController();
    controller.abort();

    let invoked = false;
    const events: LifecycleEvent[] = [];

    const scheduler = new DagScheduler(
      [
        { id: 'a', run: () => { invoked = true; } },
        { id: 'b', dependencies: ['a'], run: () => { invoked = true; } },
      ],
      { signal: controller.signal },
    );
    scheduler.subscribe((event) => events.push(event));

    const summary = await scheduler.run();

    assert.equal(invoked, false);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, []);
    assert.deepEqual(summary.outcomes.get('a'), {
      taskId: 'a',
      status: 'cancelled',
      attempts: 0,
    });
    assert.deepEqual(summary.outcomes.get('b'), {
      taskId: 'b',
      status: 'cancelled',
      attempts: 0,
    });
    assert.deepEqual(events, [
      { type: 'taskComplete', taskId: 'a', status: 'cancelled', attempts: 0 },
      { type: 'taskComplete', taskId: 'b', status: 'cancelled', attempts: 0 },
    ]);
  });

  it('invokes no tasks when pre-aborted via per-run signal', async () => {
    const controller = new AbortController();
    controller.abort();

    let invoked = false;
    const scheduler = new DagScheduler([
      { id: 'a', run: () => { invoked = true; } },
    ]);

    const summary = await scheduler.run({ signal: controller.signal });

    assert.equal(invoked, false);
    assert.equal(summary.success, false);
    assert.equal(summary.outcomes.get('a')?.status, 'cancelled');
    assert.equal(summary.outcomes.get('a')?.attempts, 0);
  });

  it('cancels mid-run via scheduler-level signal and waits for in-flight tasks', async () => {
    const controller = new AbortController();
    let unstartedInvoked = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'a-resolve',
        run: async () => {
          await delay(35);
          return 'completed';
        },
      },
      {
        id: 'b-reject',
        run: (ctx) =>
          new Promise<void>((_resolve, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => {
                setTimeout(() => reject(new Error('cancelled')), 20);
              },
              { once: true },
            );
          }),
      },
      {
        id: 'c-unstarted',
        dependencies: ['a-resolve'],
        run: () => {
          unstartedInvoked = true;
        },
      },
    ];

    const scheduler = new DagScheduler(tasks, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);

    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.equal(unstartedInvoked, false);
    assert.equal(summary.outcomes.get('a-resolve')?.status, 'succeeded');
    assert.equal(summary.outcomes.get('a-resolve')?.output, 'completed');
    assert.equal(summary.outcomes.get('b-reject')?.status, 'cancelled');
    assert.equal(summary.outcomes.get('b-reject')?.attempts, 1);
    assert.equal(summary.outcomes.get('c-unstarted')?.status, 'cancelled');
    assert.equal(summary.outcomes.get('c-unstarted')?.attempts, 0);
    assert.deepEqual(summary.completionOrder, ['a-resolve']);
  });

  it('cancels mid-run via per-run signal without affecting subsequent runs', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler([
      {
        id: 'work',
        run: (ctx) =>
          new Promise<string>((resolve, reject) => {
            const timer = setTimeout(() => resolve('done'), 40);
            ctx.signal.addEventListener(
              'abort',
              () => {
                clearTimeout(timer);
                reject(new Error('aborted'));
              },
              { once: true },
            );
          }),
      },
    ]);

    setTimeout(() => controller.abort(), 10);
    const first = await scheduler.run({ signal: controller.signal });
    const second = await scheduler.run();

    assert.equal(first.success, false);
    assert.equal(first.outcomes.get('work')?.status, 'cancelled');

    assert.equal(second.success, true);
    assert.equal(second.outcomes.get('work')?.status, 'succeeded');
    assert.equal(second.outcomes.get('work')?.output, 'done');
  });
});

describe('Lifecycle notifications', () => {
  it('delivers start, retry, and exactly-once completion events synchronously', async () => {
    const events: LifecycleEvent[] = [];
    const retryError = new Error('transient');
    let sawStartBeforeBody = false;

    const scheduler = new DagScheduler([
      {
        id: 'task-1',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            sawStartBeforeBody =
              events.length === 1 &&
              events[0]?.type === 'taskStart' &&
              events[0].taskId === 'task-1' &&
              events[0].attempt === 1;
            throw retryError;
          }
          return 'ok';
        },
      },
    ]);

    scheduler.subscribe((event) => events.push(event));
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(sawStartBeforeBody, true);
    assert.deepEqual(events, [
      { type: 'taskStart', taskId: 'task-1', attempt: 1 },
      { type: 'taskRetry', taskId: 'task-1', attempt: 1, error: retryError },
      { type: 'taskStart', taskId: 'task-1', attempt: 2 },
      { type: 'taskComplete', taskId: 'task-1', status: 'succeeded', attempts: 2 },
    ]);
  });

  it('supports idempotent unsubscribing and isolates throwing listeners', async () => {
    const received: LifecycleEvent[] = [];
    const scheduler = new DagScheduler([{ id: 'a', run: () => 1 }]);

    const unsubThrowing = scheduler.subscribe(() => {
      throw new Error('listener bug');
    });
    const unsubRecorder = scheduler.subscribe((event) => {
      received.push(event);
    });

    await scheduler.run();
    assert.equal(received.length, 2);

    unsubRecorder();
    unsubRecorder(); // idempotent second call
    unsubThrowing();

    await scheduler.run();
    assert.equal(received.length, 2);
  });

  it('handles re-entrant cancellation triggered inside a taskRetry listener', async () => {
    const controller = new AbortController();
    const completionEvents: LifecycleEvent[] = [];

    const scheduler = new DagScheduler([
      {
        id: 'flaky',
        retry: { maxRetries: 3, delayMs: 100 },
        run: () => {
          throw new Error('fail');
        },
      },
      {
        id: 'downstream',
        dependencies: ['flaky'],
        run: () => 'never',
      },
    ]);

    scheduler.subscribe((event) => {
      if (event.type === 'taskRetry') {
        controller.abort();
      }
      if (event.type === 'taskComplete') {
        completionEvents.push(event);
      }
    });

    const summary = await scheduler.run({ signal: controller.signal });

    assert.equal(summary.success, false);
    assert.equal(summary.outcomes.get('flaky')?.status, 'cancelled');
    assert.equal(summary.outcomes.get('flaky')?.attempts, 1);
    assert.equal(summary.outcomes.get('downstream')?.status, 'cancelled');
    assert.equal(summary.outcomes.get('downstream')?.attempts, 0);

    // Every task emits taskComplete exactly once
    assert.equal(completionEvents.length, 2);
    const completedIds = completionEvents.map((e) => e.taskId).sort();
    assert.deepEqual(completedIds, ['downstream', 'flaky']);
  });
});
