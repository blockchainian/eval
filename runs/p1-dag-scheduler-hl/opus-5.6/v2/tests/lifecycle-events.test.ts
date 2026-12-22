import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { LifecycleEvent } from '../src/index.ts';
import { describeOutcomes, recordEvents } from './helpers.ts';

describe('lifecycle notifications', () => {
  it('reports starts, retries and completions in order', async () => {
    const failure = new Error('failed');
    const scheduler = new DagScheduler(
      [
        { id: 'a', retry: { maxRetries: 1 }, run: () => Promise.reject(failure) },
        { id: 'b', dependencies: ['a'], run: () => undefined },
      ],
      { failureMode: 'continue-on-error' },
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'retry', taskId: 'a', attempt: 1, error: failure },
      { type: 'start', taskId: 'a', attempt: 2 },
      { type: 'complete', taskId: 'a', status: 'failed', attempts: 2 },
      { type: 'complete', taskId: 'b', status: 'skipped', attempts: 0 },
    ]);
  });

  it('delivers the start notification before invoking the task', async () => {
    const steps: string[] = [];
    const scheduler = new DagScheduler([{ id: 'a', run: () => steps.push('invoked') }]);
    scheduler.subscribe((event) => {
      steps.push(event.type);
    });

    await scheduler.run();

    assert.deepEqual(steps, ['start', 'invoked', 'complete']);
  });

  it('reports exactly one completion per task when the run is cancelled', async () => {
    const scheduler = new DagScheduler([
      { id: 'b', dependencies: ['a'], run: () => undefined },
      { id: 'a', run: () => undefined },
    ]);
    const events = recordEvents(scheduler);

    await scheduler.run({ signal: AbortSignal.abort() });

    assert.deepEqual(events, [
      { type: 'complete', taskId: 'a', status: 'cancelled', attempts: 0 },
      { type: 'complete', taskId: 'b', status: 'cancelled', attempts: 0 },
    ]);
  });

  describe('unsubscribing', () => {
    it('is idempotent and removes only its own subscription', async () => {
      const events: LifecycleEvent[] = [];
      const recordEvent = (event: LifecycleEvent): void => {
        events.push(event);
      };
      const scheduler = new DagScheduler([{ id: 'a', run: () => undefined }]);
      const unsubscribeFirst = scheduler.subscribe(recordEvent);
      const unsubscribeSecond = scheduler.subscribe(recordEvent);

      unsubscribeFirst();
      unsubscribeFirst();
      await scheduler.run();
      assert.equal(events.length, 2);

      unsubscribeSecond();
      await scheduler.run();
      assert.equal(events.length, 2);
    });

    it('takes effect during delivery', async () => {
      let removedListenerCallCount = 0;
      const scheduler = new DagScheduler([{ id: 'a', run: () => undefined }]);
      scheduler.subscribe(() => unsubscribeRemovedListener());
      const unsubscribeRemovedListener = scheduler.subscribe(() => {
        removedListenerCallCount += 1;
      });

      await scheduler.run();

      assert.equal(removedListenerCallCount, 0);
    });
  });

  describe('misbehaving listeners', () => {
    it('reports listener errors without affecting tasks or other listeners', async () => {
      const listenerError = new Error('listener failed');
      const scheduler = new DagScheduler([{ id: 'a', run: () => undefined }]);
      scheduler.subscribe(() => {
        throw listenerError;
      });
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      assert.equal(summary.success, true);
      assert.equal(events.length, 2);
      assert.deepEqual(summary.listenerErrors, [listenerError, listenerError]);
    });

    it('does not invoke a task whose start listener cancels the run', async () => {
      const controller = new AbortController();
      let invocationCount = 0;
      const scheduler = new DagScheduler([
        {
          id: 'a',
          run: () => {
            invocationCount += 1;
          },
        },
        { id: 'b', run: () => undefined },
      ]);
      scheduler.subscribe((event) => {
        if (event.type === 'start') {
          controller.abort();
        }
      });

      const summary = await scheduler.run({ signal: controller.signal });

      assert.equal(invocationCount, 0);
      assert.deepEqual(describeOutcomes(summary), { a: ['cancelled', 0], b: ['cancelled', 0] });
    });

    it('does not retry a task whose retry listener cancels the run', async () => {
      const controller = new AbortController();
      const scheduler = new DagScheduler([
        { id: 'a', retry: { maxRetries: 3 }, run: () => Promise.reject(new Error('failed')) },
      ]);
      scheduler.subscribe((event) => {
        if (event.type === 'retry') {
          controller.abort();
        }
      });

      const summary = await scheduler.run({ signal: controller.signal });

      assert.deepEqual(describeOutcomes(summary), { a: ['cancelled', 1] });
    });
  });
});
