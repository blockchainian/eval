import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskLifecycleEvent } from '../src/index.ts';

describe('Lifecycle notifications', () => {
  it('emits start, retry, and exact-once completion events synchronously', async () => {
    const timeline: string[] = [];
    const retryErr = new Error('temporary');
    const failErr = new Error('permanent');

    const scheduler = new DagScheduler(
      [
        {
          id: 'a',
          retry: { maxRetries: 1, delayMs: 0 },
          run: (ctx) => {
            timeline.push(`run:a:${ctx.attempt}`);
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
            timeline.push(`run:b:${ctx.attempt}`);
            throw failErr;
          },
        },
        {
          id: 'c',
          dependencies: ['b'],
          run: () => {
            timeline.push('run:c:1');
          },
        },
      ],
      { failureMode: 'continue-on-error' }
    );

    const events: TaskLifecycleEvent[] = [];
    scheduler.subscribe((event) => {
      events.push(event);
      if (event.type === 'task:start') {
        timeline.push(`event:start:${event.taskId}:${event.attempt}`);
      } else if (event.type === 'task:retry') {
        timeline.push(`event:retry:${event.taskId}:${event.attempt}`);
      } else {
        timeline.push(
          `event:complete:${event.taskId}:${event.status}:${event.attempts}`
        );
      }
    });

    await scheduler.run();

    assert.deepEqual(timeline, [
      'event:start:a:1',
      'run:a:1',
      'event:retry:a:1',
      'event:start:a:2',
      'run:a:2',
      'event:complete:a:succeeded:2',
      'event:start:b:1',
      'run:b:1',
      'event:complete:b:failed:1',
      'event:complete:c:skipped:0',
    ]);

    const retryEvents = events.filter((e) => e.type === 'task:retry');
    assert.equal(retryEvents.length, 1);
    assert.equal(retryEvents[0]?.error, retryErr);

    const completionCounts = new Map<string, number>();
    for (const event of events) {
      if (event.type === 'task:complete') {
        completionCounts.set(
          event.taskId,
          (completionCounts.get(event.taskId) ?? 0) + 1
        );
      }
    }
    assert.deepEqual([...completionCounts.entries()], [
      ['a', 1],
      ['b', 1],
      ['c', 1],
    ]);
  });

  it('supports idempotent unsubscribing and unsubscribing during notification', async () => {
    const scheduler = new DagScheduler([
      { id: 'a', run: () => 1 },
      { id: 'b', dependencies: ['a'], run: () => 2 },
    ]);

    const seenA: TaskLifecycleEvent[] = [];
    const seenB: TaskLifecycleEvent[] = [];

    const unsubA = scheduler.subscribe((event) => {
      seenA.push(event);
      if (event.type === 'task:start' && event.taskId === 'a') {
        unsubA();
        unsubA();
      }
    });

    const unsubB = scheduler.subscribe((event) => {
      seenB.push(event);
    });

    await scheduler.run();

    assert.equal(seenA.length, 1);
    assert.equal(seenB.length, 4);

    unsubB();
    unsubB();
    await scheduler.run();
    assert.equal(seenB.length, 4);
  });
});
