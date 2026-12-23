import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskContext } from '../src/index.ts';
import { createDeferred, describeOutcomes } from './support.ts';

describe('reusability', () => {
  describe('runs', () => {
    it('start afresh each time', async () => {
      let invocationCount = 0;
      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 1 },
          run: ({ attempt }) => {
            invocationCount += 1;
            if (attempt === 1) {
              throw new Error('first attempt');
            }
            return invocationCount;
          },
        },
        { id: 'b', dependencies: ['a'], run: ({ dependencyOutputs }) => dependencyOutputs['a'] },
      ]);

      const firstSummary = await scheduler.run();
      const secondSummary = await scheduler.run();

      const createExpectedSummary = (output: number) => ({
        success: true,
        outcomes: new Map([
          ['a', { taskId: 'a', status: 'succeeded', attempts: 2, output }],
          ['b', { taskId: 'b', status: 'succeeded', attempts: 1, output }],
        ]),
        completionOrder: ['a', 'b'],
      });
      assert.deepEqual(firstSummary, createExpectedSummary(2));
      assert.deepEqual(secondSummary, createExpectedSummary(4));
    });

    it('do not affect each other when they overlap', async () => {
      const cancellation = new AbortController();
      const gate = createDeferred();
      const scheduler = new DagScheduler([
        { id: 'a', run: () => gate.promise },
        { id: 'b', dependencies: ['a'], run: () => {} },
      ]);

      const cancelledRun = scheduler.run({ signal: cancellation.signal });
      const unaffectedRun = scheduler.run();
      cancellation.abort();
      gate.resolve();
      const cancelledSummary = await cancelledRun;
      const unaffectedSummary = await unaffectedRun;

      assert.deepEqual(describeOutcomes(cancelledSummary), {
        a: ['succeeded', 1],
        b: ['cancelled', 0],
      });
      assert.deepEqual(describeOutcomes(unaffectedSummary), {
        a: ['succeeded', 1],
        b: ['succeeded', 1],
      });
    });
  });

  describe('task definitions', () => {
    it('are not mutated', async () => {
      const run = ({ taskId }: TaskContext): string => taskId;
      const createTasks = () => [
        { id: 'b', dependencies: ['a', 'a'], retry: { maxRetries: 1 }, run },
        { id: 'a', dependencies: [], run },
      ];
      const tasks = createTasks();

      await new DagScheduler(tasks).run();

      assert.deepEqual(tasks, createTasks());
    });

    it('can change after construction without affecting the scheduler', async () => {
      const dependent = {
        id: 'b',
        dependencies: ['a'],
        retry: { maxRetries: 0 },
        run: (): string => 'original',
      };
      const tasks = [{ id: 'a', run: () => {} }, dependent];
      const scheduler = new DagScheduler(tasks);

      dependent.id = 'renamed';
      dependent.dependencies.push('missing');
      dependent.retry.maxRetries = -1;
      dependent.run = () => 'replaced';
      tasks.pop();
      const { outcomes } = await scheduler.run();

      assert.deepEqual([...outcomes.keys()], ['a', 'b']);
      assert.deepEqual(outcomes.get('b'), {
        taskId: 'b',
        status: 'succeeded',
        attempts: 1,
        output: 'original',
      });
    });
  });
});
