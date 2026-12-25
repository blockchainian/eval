import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskContext } from '../src/index.ts';
import { createChain, createDeferred, flushPromises } from './support.ts';

describe('execution', () => {
  describe('summary', () => {
    it('is successful and empty for an empty graph', async () => {
      const summary = await new DagScheduler([]).run();

      assert.deepEqual(summary, { success: true, outcomes: new Map(), completionOrder: [] });
    });

    it('reports the outputs of synchronous and asynchronous tasks', async () => {
      const scheduler = new DagScheduler([
        { id: 'async', run: async () => 'later' },
        { id: 'sync', run: () => 'now' },
      ]);

      const { success, outcomes } = await scheduler.run();

      assert.equal(success, true);
      assert.deepEqual([...outcomes.values()], [
        { taskId: 'async', status: 'succeeded', attempts: 1, output: 'later' },
        { taskId: 'sync', status: 'succeeded', attempts: 1, output: 'now' },
      ]);
    });

    it('lists completions chronologically', async () => {
      const slowTask = createDeferred();
      const scheduler = new DagScheduler([
        { id: 'a', run: () => slowTask.promise },
        { id: 'b', run: () => {} },
        { id: 'c', dependencies: ['a'], run: () => {} },
      ]);

      const running = scheduler.run();
      await flushPromises();
      slowTask.resolve();
      const { completionOrder } = await running;

      assert.deepEqual(completionOrder, ['b', 'a', 'c']);
    });
  });

  describe('task context', () => {
    it('provides the task ID, attempt number and an active signal', async () => {
      const contexts: TaskContext[] = [];
      const scheduler = new DagScheduler([
        { id: 'a', run: (context) => contexts.push(context) },
      ]);

      await scheduler.run();

      const [context] = contexts;
      assert.equal(context?.taskId, 'a');
      assert.equal(context?.attempt, 1);
      assert.equal(context?.signal.aborted, false);
    });

    it('exposes dependency outputs as read-only', async () => {
      const scheduler = new DagScheduler([
        { id: 'a', run: () => 1 },
        {
          id: 'b',
          dependencies: ['a'],
          run: ({ dependencyOutputs }) => Object.isFrozen(dependencyOutputs),
        },
      ]);

      const { outcomes } = await scheduler.run();

      const outcome = outcomes.get('b');
      assert.ok(outcome?.status === 'succeeded');
      assert.equal(outcome.output, true);
    });
  });

  describe('dependencies', () => {
    it('starts a task only after all of its dependencies have succeeded', async () => {
      const firstDependency = createDeferred();
      const secondDependency = createDeferred();
      let started = false;
      const scheduler = new DagScheduler([
        { id: 'a', run: () => firstDependency.promise },
        { id: 'b', run: () => secondDependency.promise },
        {
          id: 'c',
          dependencies: ['a', 'b'],
          run: () => {
            started = true;
          },
        },
      ]);

      const running = scheduler.run();
      firstDependency.resolve();
      await flushPromises();
      const startedEarly = started;
      secondDependency.resolve();
      await running;

      assert.equal(startedEarly, false);
      assert.equal(started, true);
    });

    it('passes only direct outputs along a linear graph', async () => {
      const received: Record<string, unknown>[] = [];
      const scheduler = new DagScheduler([
        { id: 'a', run: () => 1 },
        { id: 'b', dependencies: ['a'], run: () => 2 },
        {
          id: 'c',
          dependencies: ['b'],
          run: ({ dependencyOutputs }) => received.push({ ...dependencyOutputs }),
        },
      ]);

      await scheduler.run();

      assert.deepEqual(received, [{ b: 2 }]);
    });

    it('passes only direct outputs through a diamond', async () => {
      const received: Record<string, unknown>[] = [];
      const scheduler = new DagScheduler([
        { id: 'top', run: () => 'top' },
        { id: 'left', dependencies: ['top'], run: () => 'left' },
        { id: 'right', dependencies: ['top'], run: () => 'right' },
        {
          id: 'bottom',
          dependencies: ['left', 'right'],
          run: ({ dependencyOutputs }) => received.push({ ...dependencyOutputs }),
        },
      ]);

      await scheduler.run();

      assert.deepEqual(received, [{ left: 'left', right: 'right' }]);
    });

    it('fans out one output and fans in the results', async () => {
      const labelSource = ({ dependencyOutputs, taskId }: TaskContext): string =>
        `${taskId}:${dependencyOutputs['source']}`;
      const received: Record<string, unknown>[] = [];
      const scheduler = new DagScheduler([
        { id: 'source', run: () => 7 },
        { id: 'unrelated', run: () => 'unrelated' },
        { id: 'worker1', dependencies: ['source'], run: labelSource },
        { id: 'worker2', dependencies: ['source'], run: labelSource },
        { id: 'worker3', dependencies: ['source'], run: labelSource },
        {
          id: 'sink',
          dependencies: ['worker1', 'worker2', 'worker3'],
          run: ({ dependencyOutputs }) => received.push({ ...dependencyOutputs }),
        },
      ]);

      await scheduler.run();

      assert.deepEqual(received, [
        { worker1: 'worker1:7', worker2: 'worker2:7', worker3: 'worker3:7' },
      ]);
    });

    it('treats repeated dependency IDs as one dependency', async () => {
      const received: Record<string, unknown>[] = [];
      const scheduler = new DagScheduler([
        { id: 'a', run: () => 1 },
        {
          id: 'b',
          dependencies: ['a', 'a', 'a'],
          run: ({ dependencyOutputs }) => received.push({ ...dependencyOutputs }),
        },
      ]);

      const { success } = await scheduler.run();

      assert.equal(success, true);
      assert.deepEqual(received, [{ a: 1 }]);
    });

    it('supports "__proto__" as a dependency ID', async () => {
      const received: [string, unknown][] = [];
      const scheduler = new DagScheduler([
        { id: '__proto__', run: () => 1 },
        {
          id: 'b',
          dependencies: ['__proto__'],
          run: ({ dependencyOutputs }) => received.push(...Object.entries(dependencyOutputs)),
        },
      ]);

      await scheduler.run();

      assert.deepEqual(received, [['__proto__', 1]]);
    });
  });

  it('runs a 20,000-task chain', async () => {
    const chain = createChain(20_000);

    const { success, completionOrder } = await new DagScheduler(chain).run();

    assert.equal(success, true);
    assert.deepEqual(completionOrder, chain.map(({ id }) => id));
  });
});
