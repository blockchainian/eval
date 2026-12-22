import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import { createDeferred, describeOutcomes, flushPromises } from './support.ts';

const fail = (): never => {
  throw new Error('failed');
};

describe('failure modes', () => {
  describe('fail-fast', () => {
    it('signals in-flight tasks', async () => {
      const aborted = createDeferred();
      const scheduler = new DagScheduler([
        {
          id: 'inFlight',
          run: ({ signal }) => {
            signal.addEventListener('abort', () => aborted.resolve());
            return aborted.promise;
          },
        },
        { id: 'trigger', run: fail },
      ]);

      const summary = await scheduler.run();

      assert.deepEqual(describeOutcomes(summary), {
        inFlight: ['succeeded', 1],
        trigger: ['failed', 1],
      });
    });

    it('waits for in-flight tasks, which succeed if they resolve', async () => {
      const inFlight = createDeferred<string>();
      let settled = false;
      const scheduler = new DagScheduler([
        { id: 'inFlight', run: () => inFlight.promise },
        { id: 'trigger', run: fail },
      ]);

      const running = scheduler.run().finally(() => {
        settled = true;
      });
      await flushPromises();
      const settledEarly = settled;
      inFlight.resolve('finished');
      const { success, outcomes, completionOrder } = await running;

      assert.equal(settledEarly, false);
      assert.equal(success, false);
      assert.deepEqual(outcomes.get('inFlight'), {
        taskId: 'inFlight',
        status: 'succeeded',
        attempts: 1,
        output: 'finished',
      });
      assert.deepEqual(completionOrder, ['trigger', 'inFlight']);
    });

    it('cancels in-flight tasks that reject, without retrying them', async () => {
      const inFlight = createDeferred();
      const scheduler = new DagScheduler([
        { id: 'inFlight', retry: { maxRetries: 3 }, run: () => inFlight.promise },
        { id: 'trigger', run: fail },
      ]);

      const running = scheduler.run();
      await flushPromises();
      inFlight.reject(new Error('interrupted'));
      const summary = await running;

      assert.deepEqual(describeOutcomes(summary), {
        inFlight: ['cancelled', 1],
        trigger: ['failed', 1],
      });
      assert.deepEqual(summary.completionOrder, ['trigger']);
    });

    it('cancels unstarted tasks without invoking them', async () => {
      const invokedIds: string[] = [];
      const scheduler = new DagScheduler(
        [
          { id: 'a', run: fail },
          { id: 'dependent', dependencies: ['a'], run: () => invokedIds.push('dependent') },
          { id: 'waiting', run: () => invokedIds.push('waiting') },
        ],
        { concurrency: 1 },
      );

      const summary = await scheduler.run();

      assert.deepEqual(invokedIds, []);
      assert.deepEqual(describeOutcomes(summary), {
        a: ['failed', 1],
        dependent: ['cancelled', 0],
        waiting: ['cancelled', 0],
      });
    });

    it('fails only the first of two tasks that reject in the same turn', async () => {
      const gate = createDeferred();
      const scheduler = new DagScheduler([
        { id: 'a', run: () => gate.promise },
        { id: 'b', run: () => gate.promise },
      ]);

      const running = scheduler.run();
      gate.reject(new Error('shared failure'));
      const summary = await running;

      assert.deepEqual(describeOutcomes(summary), { a: ['failed', 1], b: ['cancelled', 1] });
      assert.deepEqual(summary.completionOrder, ['a']);
    });
  });

  describe('continue-on-error', () => {
    it('skips direct and transitive dependents while independent branches succeed', async () => {
      const invokedIds: string[] = [];
      const recordInvocation = ({ taskId }: { taskId: string }): void => {
        invokedIds.push(taskId);
      };
      const scheduler = new DagScheduler(
        [
          { id: 'broken', run: fail },
          { id: 'direct', dependencies: ['broken'], run: recordInvocation },
          { id: 'transitive', dependencies: ['direct', 'root'], run: recordInvocation },
          { id: 'root', run: recordInvocation },
          { id: 'leaf', dependencies: ['root'], run: recordInvocation },
        ],
        { failureMode: 'continue-on-error' },
      );

      const summary = await scheduler.run();

      assert.equal(summary.success, false);
      assert.deepEqual(invokedIds, ['root', 'leaf']);
      assert.deepEqual(describeOutcomes(summary), {
        broken: ['failed', 1],
        direct: ['skipped', 0],
        transitive: ['skipped', 0],
        root: ['succeeded', 1],
        leaf: ['succeeded', 1],
      });
    });

    it('does not signal in-flight tasks', async () => {
      const inFlight = createDeferred();
      const scheduler = new DagScheduler(
        [
          { id: 'broken', run: fail },
          { id: 'inFlight', run: ({ signal }) => inFlight.promise.then(() => signal.aborted) },
        ],
        { failureMode: 'continue-on-error' },
      );

      const running = scheduler.run();
      await flushPromises();
      inFlight.resolve();
      const { outcomes } = await running;

      const outcome = outcomes.get('inFlight');
      assert.ok(outcome?.status === 'succeeded');
      assert.equal(outcome.output, false);
    });
  });
});
