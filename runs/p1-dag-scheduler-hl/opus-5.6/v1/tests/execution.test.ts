import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler } from '../src/index.ts';
import type { TaskContext, TaskDefinition } from '../src/index.ts';
import { createDeferred, describeOutcomes, recordEvents, sleep } from './helpers.ts';

describe('execution summary', () => {
  it('succeeds with nothing to report for an empty graph', async () => {
    const summary = await new TaskScheduler([]).run();

    assert.equal(summary.success, true);
    assert.deepEqual(Object.keys(summary.outcomes), []);
    assert.deepEqual(summary.completionOrder, []);
  });

  it('reports the output of synchronous and asynchronous tasks', async () => {
    const summary = await new TaskScheduler([
      { id: 'sync', run: () => 1 },
      { id: 'async', run: async () => 2 },
    ]).run();

    assert.equal(summary.success, true);
    assert.deepEqual(
      { ...summary.outcomes },
      {
        sync: { taskId: 'sync', status: 'succeeded', attempts: 1, output: 1 },
        async: { taskId: 'async', status: 'succeeded', attempts: 1, output: 2 },
      },
    );
  });

  it('lists tasks in the order they finished', async () => {
    const summary = await new TaskScheduler([
      { id: 'a', run: () => sleep(5) },
      { id: 'b', run: async () => undefined },
    ]).run();

    assert.deepEqual(summary.completionOrder, ['b', 'a']);
  });

  it('treats IDs matching Object.prototype members as ordinary IDs', async () => {
    const summary = await new TaskScheduler([
      { id: '__proto__', run: () => 'output' },
      {
        id: 'constructor',
        dependencies: ['__proto__'],
        run: ({ dependencyOutputs }) => dependencyOutputs['__proto__'],
      },
    ]).run();

    assert.equal(describeOutcomes(summary)['constructor'], 'succeeded:1');
    const outcome = summary.outcomes['constructor'];
    assert.ok(outcome?.status === 'succeeded');
    assert.equal(outcome.output, 'output');
  });
});

describe('dependency outputs', () => {
  function sumDependencies({ dependencyOutputs }: TaskContext): number {
    return Object.values(dependencyOutputs).reduce<number>(
      (total, output) => total + (output as number),
      1,
    );
  }

  it('passes only direct dependencies along a linear graph', async () => {
    const outputKeys: string[] = [];
    const summary = await new TaskScheduler([
      { id: 'a', run: () => 1 },
      { id: 'b', dependencies: ['a'], run: () => 2 },
      {
        id: 'c',
        dependencies: ['b'],
        run: ({ dependencyOutputs }) => outputKeys.push(...Object.keys(dependencyOutputs)),
      },
      { id: 'unrelated', run: () => 3 },
    ]).run();

    assert.equal(summary.success, true);
    assert.deepEqual(outputKeys, ['b']);
  });

  it('joins both branches of a diamond', async () => {
    const summary = await new TaskScheduler([
      { id: 'top', run: async () => 10 },
      { id: 'left', dependencies: ['top'], run: async (context) => sumDependencies(context) },
      { id: 'right', dependencies: ['top'], run: async (context) => sumDependencies(context) },
      { id: 'bottom', dependencies: ['left', 'right'], run: sumDependencies },
    ]).run();

    const bottomOutcome = summary.outcomes['bottom'];
    assert.ok(bottomOutcome?.status === 'succeeded');
    assert.equal(bottomOutcome.output, 23);
  });

  it('waits for every branch of a fan-out before fanning in', async () => {
    const branchIds = ['b1', 'b2', 'b3', 'b4'];
    const branches = branchIds.map(
      (id, index): TaskDefinition => ({
        id,
        dependencies: ['source'],
        run: () => sleep((4 - index) * 2).then(() => id),
      }),
    );
    let sinkInputs: Record<string, unknown> = {};

    await new TaskScheduler([
      { id: 'source', run: () => 'source' },
      ...branches,
      {
        id: 'sink',
        dependencies: branchIds,
        run: ({ dependencyOutputs }) => {
          sinkInputs = { ...dependencyOutputs };
        },
      },
    ]).run();

    assert.deepEqual(sinkInputs, { b1: 'b1', b2: 'b2', b3: 'b3', b4: 'b4' });
  });

  it('treats repeated dependencies as one', async () => {
    const summary = await new TaskScheduler([
      { id: 'a', run: async () => 1 },
      { id: 'b', dependencies: ['a', 'a'], run: sumDependencies },
    ]).run();

    assert.deepEqual(describeOutcomes(summary), { a: 'succeeded:1', b: 'succeeded:1' });
    const outcome = summary.outcomes['b'];
    assert.ok(outcome?.status === 'succeeded');
    assert.equal(outcome.output, 2);
  });

  it('cannot be modified by a task', async () => {
    const summary = await new TaskScheduler([
      { id: 'a', run: () => 1 },
      {
        id: 'b',
        dependencies: ['a'],
        run: ({ dependencyOutputs }) => {
          (dependencyOutputs as Record<string, unknown>)['a'] = 2;
        },
      },
    ]).run();

    const outcome = summary.outcomes['b'];
    assert.ok(outcome?.status === 'failed');
    assert.ok(outcome.error instanceof TypeError);
  });
});

describe('concurrency', () => {
  it('starts every ready task at once by default', async () => {
    const taskIds = ['a', 'b', 'c', 'd', 'e'];
    const allStarted = createDeferred();
    let startedCount = 0;

    const summary = await new TaskScheduler(
      taskIds.map((id) => ({
        id,
        run: () => {
          startedCount += 1;

          if (startedCount === taskIds.length) {
            allStarted.resolve();
          }

          return allStarted.promise;
        },
      })),
    ).run();

    assert.equal(summary.success, true);
  });

  it('reaches but never exceeds the limit', async () => {
    let activeCount = 0;
    let peakActiveCount = 0;

    await new TaskScheduler(
      ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({
        id,
        run: async () => {
          activeCount += 1;
          peakActiveCount = Math.max(peakActiveCount, activeCount);
          await sleep(2);
          activeCount -= 1;
        },
      })),
      { concurrency: 2 },
    ).run();

    assert.equal(peakActiveCount, 2);
  });

  it('keeps the slot of a task waiting to retry', async () => {
    const scheduler = new TaskScheduler(
      [
        {
          id: 'a',
          retry: { maxRetries: 1, delayMs: 10 },
          run: async ({ attempt }) => {
            if (attempt === 1) {
              throw new Error('first attempt');
            }
          },
        },
        { id: 'b', run: () => undefined },
      ],
      { concurrency: 1 },
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(
      events.map((event) => `${event.type} ${event.taskId}`),
      ['start a', 'retry a', 'start a', 'complete a', 'start b', 'complete b'],
    );
  });

  it('starts ready tasks in ID order, including newly released ones', async () => {
    const startedTaskIds: string[] = [];
    const run = async ({ taskId }: TaskContext): Promise<void> => {
      startedTaskIds.push(taskId);
    };

    await new TaskScheduler(
      [
        { id: 'd', run },
        { id: 'c', run },
        { id: 'b', dependencies: ['a'], run },
        { id: 'a', run },
        { id: 'B', run },
      ],
      { concurrency: 1 },
    ).run();

    assert.deepEqual(startedTaskIds, ['B', 'a', 'b', 'c', 'd']);
  });

  it('runs a long chain of synchronous tasks', async () => {
    const chainLength = 20_000;
    const definitions = Array.from(
      { length: chainLength },
      (_, index): TaskDefinition => ({
        id: `task-${index}`,
        dependencies: index === 0 ? [] : [`task-${index - 1}`],
        run: () => index,
      }),
    );

    const summary = await new TaskScheduler(definitions).run();

    assert.equal(summary.success, true);
    assert.equal(summary.completionOrder.length, chainLength);
  });
});

describe('repeated runs', () => {
  it('runs independently, even concurrently, without changing frozen definitions', async () => {
    let invocationCount = 0;
    const definitions: readonly TaskDefinition[] = Object.freeze([
      Object.freeze({
        id: 'b',
        dependencies: Object.freeze(['a', 'a']),
        run: ({ dependencyOutputs }: TaskContext) => dependencyOutputs['a'],
      }),
      Object.freeze({
        id: 'a',
        retry: Object.freeze({ maxRetries: 1 }),
        run: async ({ attempt }: TaskContext) => {
          if (attempt === 1) {
            throw new Error('first attempt');
          }

          invocationCount += 1;
          return invocationCount;
        },
      }),
    ]);
    const scheduler = new TaskScheduler(definitions);

    const concurrentSummaries = await Promise.all([scheduler.run(), scheduler.run()]);
    const laterSummary = await scheduler.run();

    const outputs = [...concurrentSummaries, laterSummary].map((summary) => {
      assert.deepEqual(describeOutcomes(summary), { a: 'succeeded:2', b: 'succeeded:1' });
      const outcome = summary.outcomes['b'];
      assert.ok(outcome?.status === 'succeeded');
      return outcome.output;
    });
    assert.deepEqual(outputs, [1, 2, 3]);
  });

  it('ignores changes made to the definitions after construction', async () => {
    const dependencies: string[] = [];
    const scheduler = new TaskScheduler([{ id: 'a', dependencies, run: () => 1 }]);

    dependencies.push('missing');
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
  });
});
