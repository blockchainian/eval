import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import { describeOutcomes, recordEvents } from './support.ts';

describe('lifecycle notifications', () => {
  describe('events', () => {
    it('reports starts, retries and completion in order', async () => {
      const error = new Error('first attempt');
      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 1 },
          run: ({ attempt }) => {
            if (attempt === 1) {
              throw error;
            }
          },
        },
      ]);
      const events = recordEvents(scheduler);

      await scheduler.run();

      assert.deepEqual(events, [
        { type: 'start', taskId: 'a', attempt: 1 },
        { type: 'retry', taskId: 'a', attempt: 1, error },
        { type: 'start', taskId: 'a', attempt: 2 },
        { type: 'complete', taskId: 'a', status: 'succeeded', attempts: 2 },
      ]);
    });

    it('delivers the start event synchronously before the invocation', async () => {
      const steps: string[] = [];
      const scheduler = new DagScheduler([{ id: 'a', run: () => steps.push('invoked') }]);
      scheduler.subscribe(({ type }) => {
        steps.push(type);
      });

      await scheduler.run();

      assert.deepEqual(steps, ['start', 'invoked', 'complete']);
    });

    it('completes failed, skipped and succeeded tasks exactly once', async () => {
      const fail = (): never => {
        throw new Error('failed');
      };
      const scheduler = new DagScheduler(
        [
          { id: 'broken1', run: fail },
          { id: 'broken2', run: fail },
          { id: 'healthy', run: () => {} },
          { id: 'shared', dependencies: ['broken1', 'broken2'], run: () => {} },
        ],
        { failureMode: 'continue-on-error' },
      );
      const events = recordEvents(scheduler);

      await scheduler.run();

      const completions = events
        .filter((event) => event.type === 'complete')
        .sort((left, right) => (left.taskId < right.taskId ? -1 : 1));
      assert.deepEqual(completions, [
        { type: 'complete', taskId: 'broken1', status: 'failed', attempts: 1 },
        { type: 'complete', taskId: 'broken2', status: 'failed', attempts: 1 },
        { type: 'complete', taskId: 'healthy', status: 'succeeded', attempts: 1 },
        { type: 'complete', taskId: 'shared', status: 'skipped', attempts: 0 },
      ]);
    });

    it('reports only a completion for a task cancelled before it started', async () => {
      const scheduler = new DagScheduler([{ id: 'a', run: () => {} }]);
      const events = recordEvents(scheduler);

      await scheduler.run({ signal: AbortSignal.abort() });

      assert.deepEqual(events, [
        { type: 'complete', taskId: 'a', status: 'cancelled', attempts: 0 },
      ]);
    });
  });

  describe('subscriptions', () => {
    it('can be removed repeatedly without affecting other listeners', async () => {
      const removedListenerEvents: string[] = [];
      const scheduler = new DagScheduler([{ id: 'a', run: () => {} }]);
      const unsubscribe = scheduler.subscribe(({ type }) => {
        removedListenerEvents.push(type);
      });
      const remainingListenerEvents = recordEvents(scheduler);

      unsubscribe();
      unsubscribe();
      await scheduler.run();

      assert.deepEqual(removedListenerEvents, []);
      assert.equal(remainingListenerEvents.length, 2);
    });
  });

  describe('listener behaviour', () => {
    it('ignores a listener that throws', async () => {
      const scheduler = new DagScheduler([
        { id: 'a', run: () => {} },
        { id: 'b', dependencies: ['a'], run: () => {} },
      ]);
      scheduler.subscribe(() => {
        throw new Error('broken listener');
      });
      const events = recordEvents(scheduler);

      const { success } = await scheduler.run();

      assert.equal(success, true);
      assert.equal(events.length, 4);
    });

    it('does not invoke a task whose start listener cancels the run', async () => {
      const cancellation = new AbortController();
      let invoked = false;
      const scheduler = new DagScheduler([
        {
          id: 'a',
          run: () => {
            invoked = true;
          },
        },
      ]);
      scheduler.subscribe(({ type }) => {
        if (type === 'start') {
          cancellation.abort();
        }
      });

      const summary = await scheduler.run({ signal: cancellation.signal });

      assert.equal(invoked, false);
      assert.deepEqual(describeOutcomes(summary), { a: ['cancelled', 0] });
    });
  });
});
