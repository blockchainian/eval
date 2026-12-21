import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DagScheduler, type TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('Execution, Dependencies, Concurrency & Reusability', () => {
  describe('graph shapes and direct-only read-only dependency outputs', () => {
    it('executes linear, diamond, and fan-out/fan-in graphs with direct-only read-only outputs and deduplicated deps', async () => {
      const seenKeysByTask = new Map<string, string[]>();
      let mutationThrew = false;

      const tasks: TaskDefinition[] = [
        {
          id: 'root',
          run: (ctx) => {
            seenKeysByTask.set(ctx.taskId, Object.keys(ctx.dependencyOutputs));
            return 10;
          },
        },
        {
          id: 'unrelated',
          run: () => 'other',
        },
        {
          id: 'left',
          dependencies: ['root', 'root'],
          run: async (ctx) => {
            seenKeysByTask.set(ctx.taskId, Object.keys(ctx.dependencyOutputs));
            try {
              (ctx.dependencyOutputs as Record<string, unknown>)['root'] = 999;
            } catch {
              mutationThrew = true;
            }

            await delay(10);
            return (ctx.dependencyOutputs['root'] as number) + 5;
          },
        },
        {
          id: 'right',
          dependencies: ['root'],
          run: async (ctx) => {
            seenKeysByTask.set(ctx.taskId, Object.keys(ctx.dependencyOutputs));
            await delay(5);
            return (ctx.dependencyOutputs['root'] as number) * 2;
          },
        },
        {
          id: 'join',
          dependencies: ['left', 'right', 'left'],
          run: (ctx) => {
            seenKeysByTask.set(ctx.taskId, Object.keys(ctx.dependencyOutputs));
            return (
              (ctx.dependencyOutputs['left'] as number) +
              (ctx.dependencyOutputs['right'] as number)
            );
          },
        },
        {
          id: 'leaf',
          dependencies: ['join'],
          run: (ctx) => {
            seenKeysByTask.set(ctx.taskId, Object.keys(ctx.dependencyOutputs));
            return (ctx.dependencyOutputs['join'] as number) + 1;
          },
        },
      ];

      const scheduler = new DagScheduler(tasks);
      const summary = await scheduler.run();

      assert.equal(summary.success, true);
      assert.equal(mutationThrew, true);

      // Verify direct-only dependency outputs (no transitive or unrelated tasks)
      assert.deepEqual(seenKeysByTask.get('root'), []);
      assert.deepEqual(seenKeysByTask.get('left'), ['root']);
      assert.deepEqual(seenKeysByTask.get('right'), ['root']);
      assert.deepEqual(seenKeysByTask.get('join'), ['left', 'right']);
      assert.deepEqual(seenKeysByTask.get('leaf'), ['join']);

      // Verify final outcomes
      assert.equal(summary.outcomes.get('root')?.output, 10);
      assert.equal(summary.outcomes.get('left')?.output, 15);
      assert.equal(summary.outcomes.get('right')?.output, 20);
      assert.equal(summary.outcomes.get('join')?.output, 35);
      assert.equal(summary.outcomes.get('leaf')?.output, 36);
      assert.equal(summary.outcomes.get('left')?.attempts, 1);

      // Verify dependency ordering in completionOrder
      const pos = (id: string): number => summary.completionOrder.indexOf(id);
      assert.ok(pos('root') < pos('left'));
      assert.ok(pos('root') < pos('right'));
      assert.ok(pos('left') < pos('join'));
      assert.ok(pos('right') < pos('join'));
      assert.ok(pos('join') < pos('leaf'));
      assert.equal(summary.completionOrder.length, tasks.length);
    });
  });

  describe('concurrency limits and deterministic dispatch', () => {
    it('enforces concurrency limit including during retry delays', async () => {
      let active = 0;
      let peakActive = 0;

      const makeTask = (id: string, failOnce: boolean): TaskDefinition => ({
        id,
        retry: failOnce ? { maxRetries: 1, delayMs: 30 } : undefined,
        run: async (ctx) => {
          if (ctx.attempt === 1) {
            active += 1;
            peakActive = Math.max(peakActive, active);
          }

          await delay(15);

          if (failOnce && ctx.attempt === 1) {
            // Do NOT decrement active: task is still in retry lifecycle
            throw new Error(`transient-${id}`);
          }

          active -= 1;
          return id;
        },
      });

      const tasks: TaskDefinition[] = [
        makeTask('a', true),
        makeTask('b', false),
        makeTask('c', true),
        makeTask('d', false),
        makeTask('e', false),
      ];

      const scheduler = new DagScheduler(tasks, { concurrency: 2 });
      const summary = await scheduler.run();

      assert.equal(summary.success, true);
      assert.equal(peakActive, 2);
      assert.equal(active, 0);
    });

    it('dispatches ready tasks in deterministic lexicographical ID order', async () => {
      const started: string[] = [];

      const tasks: TaskDefinition[] = [
        {
          id: 'z',
          run: async () => {
            started.push('z');
            await delay(10);
          },
        },
        {
          id: 'm',
          run: async () => {
            started.push('m');
            await delay(10);
          },
        },
        {
          id: 'a',
          run: async () => {
            started.push('a');
            await delay(10);
          },
        },
        {
          id: 'B',
          run: async () => {
            started.push('B');
            await delay(10);
          },
        },
      ];

      const scheduler = new DagScheduler(tasks, { concurrency: 1 });
      const summary = await scheduler.run();

      assert.equal(summary.success, true);
      assert.deepEqual(started, ['B', 'a', 'm', 'z']);
      assert.deepEqual(summary.completionOrder, ['B', 'a', 'm', 'z']);
    });
  });

  describe('reusability and non-mutation', () => {
    it('runs the same scheduler multiple times independently without mutating input definitions', async () => {
      let runCounter = 0;
      const deps = ['a', 'a'];
      const tasks: TaskDefinition[] = [
        {
          id: 'a',
          run: () => {
            runCounter += 1;
            return runCounter;
          },
        },
        {
          id: 'b',
          dependencies: deps,
          run: (ctx) => (ctx.dependencyOutputs['a'] as number) * 10,
        },
      ];

      const scheduler = new DagScheduler(tasks);

      // Mutate original arrays after construction to verify isolation
      deps.push('non-existent');
      tasks.push({ id: 'extra', run: () => 'extra' });

      const first = await scheduler.run();
      const second = await scheduler.run();

      assert.equal(first.success, true);
      assert.equal(second.success, true);
      assert.equal(first.outcomes.size, 2);
      assert.equal(second.outcomes.size, 2);
      assert.equal(first.outcomes.get('a')?.output, 1);
      assert.equal(first.outcomes.get('b')?.output, 10);
      assert.equal(second.outcomes.get('a')?.output, 2);
      assert.equal(second.outcomes.get('b')?.output, 20);
      assert.notEqual(first.outcomes, second.outcomes);
    });
  });
});
