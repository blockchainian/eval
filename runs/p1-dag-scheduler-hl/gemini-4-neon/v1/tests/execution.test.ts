import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DagScheduler, runTaskGraph, type TaskDefinition } from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Task graph execution', () => {
  describe('empty graph', () => {
    it('succeeds immediately with empty outcomes and completion order', async () => {
      const result = await runTaskGraph([]);

      assert.equal(result.succeeded, true);
      assert.equal(result.outcomes.size, 0);
      assert.deepEqual(result.completionOrder, []);
    });
  });

  describe('graph topologies and direct dependency outputs', () => {
    it('runs a linear chain and exposes only direct dependency outputs', async () => {
      const seenKeysByTask = new Map<string, string[]>();

      const tasks: TaskDefinition[] = [
        {
          id: 'step-1',
          run: ({ dependencyOutputs }) => {
            seenKeysByTask.set('step-1', [...dependencyOutputs.keys()]);
            return 10;
          },
        },
        {
          id: 'step-2',
          dependencies: ['step-1'],
          run: async ({ dependencyOutputs }) => {
            seenKeysByTask.set('step-2', [...dependencyOutputs.keys()]);
            const previous = dependencyOutputs.get('step-1') as number;
            return previous + 5;
          },
        },
        {
          id: 'step-3',
          dependencies: ['step-2'],
          run: ({ dependencyOutputs }) => {
            seenKeysByTask.set('step-3', [...dependencyOutputs.keys()]);
            assert.equal(dependencyOutputs.has('step-1'), false);
            const previous = dependencyOutputs.get('step-2') as number;
            return previous * 2;
          },
        },
      ];

      const result = await runTaskGraph(tasks);

      assert.equal(result.succeeded, true);
      assert.deepEqual(result.completionOrder, ['step-1', 'step-2', 'step-3']);
      assert.deepEqual(seenKeysByTask.get('step-1'), []);
      assert.deepEqual(seenKeysByTask.get('step-2'), ['step-1']);
      assert.deepEqual(seenKeysByTask.get('step-3'), ['step-2']);

      const finalOutcome = result.outcomes.get('step-3');
      assert.ok(finalOutcome && finalOutcome.status === 'succeeded');
      assert.equal(finalOutcome.output, 30);
      assert.equal(finalOutcome.attempts, 1);
    });

    it('runs diamond and fan-out/fan-in graphs while deduplicating repeated dependencies', async () => {
      let rootRuns = 0;

      const tasks: TaskDefinition[] = [
        {
          id: 'root',
          run: () => {
            rootRuns += 1;
            return 2;
          },
        },
        {
          id: 'unrelated',
          run: () => 999,
        },
        {
          id: 'branch-a',
          dependencies: ['root', 'root'],
          run: ({ dependencyOutputs }) => (dependencyOutputs.get('root') as number) * 3,
        },
        {
          id: 'branch-b',
          dependencies: ['root'],
          run: ({ dependencyOutputs }) => (dependencyOutputs.get('root') as number) * 5,
        },
        {
          id: 'join',
          dependencies: ['branch-a', 'branch-b', 'branch-a'],
          run: ({ dependencyOutputs }) => {
            assert.equal(dependencyOutputs.has('root'), false);
            assert.equal(dependencyOutputs.has('unrelated'), false);
            assert.equal(dependencyOutputs.size, 2);
            return (
              (dependencyOutputs.get('branch-a') as number) +
              (dependencyOutputs.get('branch-b') as number)
            );
          },
        },
      ];

      const result = await runTaskGraph(tasks);

      assert.equal(result.succeeded, true);
      assert.equal(rootRuns, 1);

      const joinOutcome = result.outcomes.get('join');
      assert.ok(joinOutcome && joinOutcome.status === 'succeeded');
      assert.equal(joinOutcome.output, 16);
    });

    it('provides a read-only dependencyOutputs view that cannot mutate internal state', async () => {
      const tasks: TaskDefinition[] = [
        { id: 'a', run: () => 'original' },
        {
          id: 'b',
          dependencies: ['a'],
          run: ({ dependencyOutputs }) => {
            assert.equal('set' in dependencyOutputs, false);
            assert.equal('delete' in dependencyOutputs, false);
            assert.equal('clear' in dependencyOutputs, false);
            assert.equal(Object.isFrozen(dependencyOutputs), true);
            return dependencyOutputs.get('a');
          },
        },
      ];

      const result = await runTaskGraph(tasks);
      assert.equal(result.succeeded, true);
    });
  });

  describe('concurrency limits and deterministic dispatch', () => {
    it('never exceeds the configured concurrency limit, including during retry delays', async () => {
      let activeCount = 0;
      let peakActiveCount = 0;
      let retryTaskAttempts = 0;

      const trackTask = async (work: () => Promise<string>): Promise<string> => {
        activeCount += 1;
        peakActiveCount = Math.max(peakActiveCount, activeCount);

        try {
          return await work();
        } finally {
          activeCount -= 1;
        }
      };

      const tasks: TaskDefinition[] = [
        {
          id: 'a-retrying',
          retry: { maxRetries: 1, delayMs: 25 },
          run: () =>
            trackTask(async () => {
              retryTaskAttempts += 1;
              await new Promise((resolve) => setTimeout(resolve, 10));

              if (retryTaskAttempts === 1) {
                throw new Error('transient failure');
              }

              return 'recovered';
            }),
        },
        {
          id: 'b',
          run: () =>
            trackTask(async () => {
              await new Promise((resolve) => setTimeout(resolve, 15));
              return 'b';
            }),
        },
        {
          id: 'c',
          run: () =>
            trackTask(async () => {
              await new Promise((resolve) => setTimeout(resolve, 15));
              return 'c';
            }),
        },
        {
          id: 'd',
          run: () =>
            trackTask(async () => {
              await new Promise((resolve) => setTimeout(resolve, 10));
              return 'd';
            }),
        },
      ];

      // Also track concurrency via lifecycle events so retry delay occupancy is verified
      let lifecycleActive = 0;
      let peakLifecycleActive = 0;
      const inFlightIds = new Set<string>();

      const scheduler = new DagScheduler(tasks, { concurrency: 2 });
      scheduler.subscribe((event) => {
        if (event.type === 'task-start' && !inFlightIds.has(event.taskId)) {
          inFlightIds.add(event.taskId);
          lifecycleActive += 1;
          peakLifecycleActive = Math.max(peakLifecycleActive, lifecycleActive);
        } else if (event.type === 'task-complete' && inFlightIds.has(event.taskId)) {
          inFlightIds.delete(event.taskId);
          lifecycleActive -= 1;
        }
      });

      const result = await scheduler.run();

      assert.equal(result.succeeded, true);
      assert.ok(peakActiveCount <= 2);
      assert.equal(peakLifecycleActive, 2);
      assert.equal(lifecycleActive, 0);
    });

    it('dispatches ready tasks in lexicographical ID order when capacity opens', async () => {
      const startedOrder: string[] = [];
      const gateA = createDeferred<void>();

      const tasks: TaskDefinition[] = [
        {
          id: 'z-task',
          run: () => {
            startedOrder.push('z-task');
            return 'z';
          },
        },
        {
          id: 'a-task',
          run: async () => {
            startedOrder.push('a-task');
            await gateA.promise;
            return 'a';
          },
        },
        {
          id: 'm-task',
          run: () => {
            startedOrder.push('m-task');
            return 'm';
          },
        },
      ];

      const scheduler = new DagScheduler(tasks, { concurrency: 1 });
      const runPromise = scheduler.run();

      assert.deepEqual(startedOrder, ['a-task']);
      gateA.resolve();

      const result = await runPromise;

      assert.equal(result.succeeded, true);
      assert.deepEqual(startedOrder, ['a-task', 'm-task', 'z-task']);
    });
  });

  describe('reusability across independent runs', () => {
    it('runs the same scheduler multiple times independently without mutating task definitions', async () => {
      let runCounter = 0;
      const originalDeps = ['first', 'first'];
      const tasks: TaskDefinition[] = [
        {
          id: 'first',
          run: () => {
            runCounter += 1;
            return runCounter * 10;
          },
        },
        {
          id: 'second',
          dependencies: originalDeps,
          run: ({ dependencyOutputs }) => (dependencyOutputs.get('first') as number) + 1,
        },
      ];

      const scheduler = new DagScheduler(tasks);

      // Mutating caller input after construction must not affect subsequent runs
      originalDeps.push('non-existent');

      const firstRun = await scheduler.run();
      const secondRun = await scheduler.run();

      assert.equal(firstRun.succeeded, true);
      assert.equal(secondRun.succeeded, true);

      const firstOutcome = firstRun.outcomes.get('second');
      const secondOutcome = secondRun.outcomes.get('second');
      assert.ok(firstOutcome && firstOutcome.status === 'succeeded');
      assert.ok(secondOutcome && secondOutcome.status === 'succeeded');
      assert.equal(firstOutcome.output, 11);
      assert.equal(secondOutcome.output, 21);
    });
  });
});
