import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import { describeOutcomes, flushPromises } from './support.ts';

describe('retries', () => {
  describe('attempts', () => {
    const failureKinds = [
      {
        kind: 'throws synchronously',
        fail: (): void => {
          throw new Error('failed');
        },
      },
      { kind: 'rejects', fail: (): Promise<void> => Promise.reject(new Error('failed')) },
    ];

    for (const { kind, fail } of failureKinds) {
      it(`succeeds on a later attempt after a task ${kind}`, async () => {
        const attempts: number[] = [];
        const scheduler = new DagScheduler([
          {
            id: 'a',
            retry: { maxRetries: 5 },
            run: ({ attempt }) => {
              attempts.push(attempt);
              return attempt < 3 ? fail() : 'done';
            },
          },
        ]);

        const { outcomes } = await scheduler.run();

        assert.deepEqual(attempts, [1, 2, 3]);
        assert.deepEqual(outcomes.get('a'), {
          taskId: 'a',
          status: 'succeeded',
          attempts: 3,
          output: 'done',
        });
      });
    }

    it('fails with the last error once retries are exhausted', async () => {
      const errors = [new Error('first'), new Error('second'), new Error('third')];
      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 2 },
          run: ({ attempt }) => Promise.reject(errors[attempt - 1]),
        },
      ]);

      const { success, outcomes, completionOrder } = await scheduler.run();

      const outcome = outcomes.get('a');
      assert.equal(success, false);
      assert.ok(outcome?.status === 'failed');
      assert.equal(outcome.attempts, 3);
      assert.equal(outcome.error, errors[2]);
      assert.deepEqual(completionOrder, ['a']);
    });

    it('does not retry by default', async () => {
      const scheduler = new DagScheduler([
        { id: 'a', run: () => Promise.reject(new Error('failed')) },
      ]);

      const summary = await scheduler.run();

      assert.deepEqual(describeOutcomes(summary), { a: ['failed', 1] });
    });
  });

  describe('delay', () => {
    it('waits before every retry', async () => {
      const delayMs = 25;
      const timerToleranceMs = 2;
      const attemptTimes: number[] = [];
      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 2, delayMs },
          run: () => {
            attemptTimes.push(performance.now());
            throw new Error('failed');
          },
        },
      ]);

      await scheduler.run();

      const [first, second, third] = attemptTimes as [number, number, number];
      assert.equal(attemptTimes.length, 3);
      assert.ok(second - first >= delayMs - timerToleranceMs);
      assert.ok(third - second >= delayMs - timerToleranceMs);
    });

    it('ends immediately when the run is cancelled', async () => {
      const cancellation = new AbortController();
      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 1, delayMs: 60_000 },
          run: () => Promise.reject(new Error('failed')),
        },
      ]);

      const startTime = performance.now();
      const running = scheduler.run({ signal: cancellation.signal });
      await flushPromises();
      cancellation.abort();
      const summary = await running;

      assert.ok(performance.now() - startTime < 10_000);
      assert.deepEqual(describeOutcomes(summary), { a: ['cancelled', 1] });
      assert.deepEqual(summary.completionOrder, []);
    });

    it('does not fire early when it exceeds the longest timer', async () => {
      const cancellation = new AbortController();
      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 1, delayMs: 2 ** 31 },
          run: () => Promise.reject(new Error('failed')),
        },
      ]);

      const running = scheduler.run({ signal: cancellation.signal });
      await new Promise((resolve) => {
        setTimeout(resolve, 20);
      });
      cancellation.abort();
      const summary = await running;

      assert.deepEqual(describeOutcomes(summary), { a: ['cancelled', 1] });
    });
  });
});
