import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import { createDeferred, flushPromises, recordEvents } from './support.ts';

describe('concurrency', () => {
  describe('limit', () => {
    it('is unbounded by default', async () => {
      const gate = createDeferred();
      const startedIds: string[] = [];
      const ids = Array.from({ length: 50 }, (_, index) => `task${index}`);
      const scheduler = new DagScheduler(
        ids.map((id) => ({
          id,
          run: () => {
            startedIds.push(id);
            return gate.promise;
          },
        })),
      );

      const running = scheduler.run();
      const startedBeforeAnyFinished = startedIds.length;
      gate.resolve();
      await running;

      assert.equal(startedBeforeAnyFinished, ids.length);
    });

    it('is reached but never exceeded', async () => {
      let activeCount = 0;
      let peakActiveCount = 0;
      const scheduler = new DagScheduler(
        ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => ({
          id,
          run: async () => {
            activeCount += 1;
            peakActiveCount = Math.max(peakActiveCount, activeCount);
            await flushPromises();
            activeCount -= 1;
          },
        })),
        { concurrency: 3 },
      );

      await scheduler.run();

      assert.equal(peakActiveCount, 3);
    });

    it('counts a task that is waiting to retry', async () => {
      const scheduler = new DagScheduler(
        [
          {
            id: 'a',
            retry: { maxRetries: 1, delayMs: 10 },
            run: ({ attempt }) => {
              if (attempt === 1) {
                throw new Error('first attempt');
              }
            },
          },
          { id: 'b', run: () => {} },
        ],
        { concurrency: 1 },
      );
      const events = recordEvents(scheduler);

      await scheduler.run();

      const sequence = events.map(({ type, taskId }) => `${type} ${taskId}`);
      assert.deepEqual(sequence, [
        'start a',
        'retry a',
        'start a',
        'complete a',
        'start b',
        'complete b',
      ]);
    });
  });

  describe('dispatch order', () => {
    it('starts simultaneously ready tasks in lexicographical order', async () => {
      const startedIds: string[] = [];
      const scheduler = new DagScheduler(
        ['b', '2', 'a', '10', 'B'].map((id) => ({ id, run: () => startedIds.push(id) })),
      );

      await scheduler.run();

      assert.deepEqual(startedIds, ['10', '2', 'B', 'a', 'b']);
    });

    it('prefers a newly ready smaller ID over tasks already waiting for capacity', async () => {
      const startedIds: string[] = [];
      const recordStart = ({ taskId }: { taskId: string }): void => {
        startedIds.push(taskId);
      };
      const scheduler = new DagScheduler(
        [
          { id: 'z', run: recordStart },
          { id: 'a', run: recordStart },
          { id: 'b', dependencies: ['a'], run: recordStart },
        ],
        { concurrency: 1 },
      );

      await scheduler.run();

      assert.deepEqual(startedIds, ['a', 'b', 'z']);
    });
  });
});
