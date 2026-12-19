import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskContext, TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('graph execution', () => {
  describe('topologies and dependency outputs', () => {
    it('passes only direct dependencies as a read-only object in a linear chain', async () => {
      const seenKeys: Record<string, string[]> = {};

      const tasks: TaskDefinition<unknown>[] = [
        {
          id: 'a',
          run: ({ taskId, attempt, dependencies }) => {
            assert.equal(taskId, 'a');
            assert.equal(attempt, 1);
            seenKeys['a'] = Object.keys(dependencies);
            return 10;
          },
        },
        {
          id: 'b',
          dependencies: ['a'],
          run: async ({ dependencies }) => {
            seenKeys['b'] = Object.keys(dependencies);
            await delay(5);
            return (dependencies['a'] as number) * 2;
          },
        },
        {
          id: 'c',
          dependencies: ['b'],
          run: ({ dependencies }) => {
            seenKeys['c'] = Object.keys(dependencies);

            assert.equal('a' in dependencies, false);
            assert.equal(dependencies['b'], 20);

            const mutable = dependencies as Record<string, unknown>;
            assert.throws(() => {
              mutable['b'] = 999;
            }, TypeError);
            assert.throws(() => {
              mutable['extra'] = 'nope';
            }, TypeError);

            return (dependencies['b'] as number) + 5;
          },
        },
      ];

      const scheduler = new DagScheduler(tasks);
      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(result.completionOrder, ['a', 'b', 'c']);
      assert.deepEqual(seenKeys, { a: [], b: ['a'], c: ['b'] });
      assert.deepEqual(result.outcomes['c'], {
        taskId: 'c',
        status: 'succeeded',
        attempts: 1,
        value: 25,
      });
    });

    it('handles diamond graphs and deduplicates repeated dependencies', async () => {
      let leafDepKeys: string[] = [];

      const tasks: TaskDefinition<unknown>[] = [
        {
          id: 'root',
          run: () => 'root-val',
        },
        {
          id: 'left',
          dependencies: ['root'],
          run: async ({ dependencies }) => {
            await delay(10);
            return `${String(dependencies['root'])}:left`;
          },
        },
        {
          id: 'right',
          dependencies: ['root'],
          run: ({ dependencies }) => `${String(dependencies['root'])}:right`,
        },
        {
          id: 'leaf',
          dependencies: ['left', 'left', 'right'],
          run: ({ dependencies }) => {
            leafDepKeys = Object.keys(dependencies).sort();
            assert.equal('root' in dependencies, false);
            return `${String(dependencies['left'])}|${String(dependencies['right'])}`;
          },
        },
      ];

      const scheduler = new DagScheduler(tasks);
      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(leafDepKeys, ['left', 'right']);
      assert.deepEqual(result.outcomes['leaf'], {
        taskId: 'leaf',
        status: 'succeeded',
        attempts: 1,
        value: 'root-val:left|root-val:right',
      });
    });

    it('isolates unrelated branches and preserves falsy sync and async outputs', async () => {
      const falsyOutputs: readonly {
        id: string;
        asyncTask: boolean;
        value: unknown;
      }[] = [
        { id: 'zero', asyncTask: false, value: 0 },
        { id: 'bool', asyncTask: true, value: false },
        { id: 'empty', asyncTask: false, value: '' },
        { id: 'nil', asyncTask: true, value: null },
        { id: 'undef', asyncTask: false, value: undefined },
      ];

      let fanInSnapshot: Record<string, unknown> = {};
      let unrelatedKeys: string[] = [];

      const tasks: TaskDefinition<unknown>[] = [
        {
          id: 'seed',
          run: () => 'start',
        },
        ...falsyOutputs.map((entry): TaskDefinition<unknown> => ({
          id: entry.id,
          dependencies: ['seed'],
          run: entry.asyncTask
            ? async () => {
                await delay(5);
                return entry.value;
              }
            : () => entry.value,
        })),
        {
          id: 'fan-in',
          dependencies: falsyOutputs.map((entry) => entry.id),
          run: ({ dependencies }) => {
            fanInSnapshot = { ...dependencies };

            assert.equal('seed' in dependencies, false);
            assert.equal('unrelated' in dependencies, false);

            for (const entry of falsyOutputs) {
              assert.equal(Object.hasOwn(dependencies, entry.id), true);
              assert.equal(dependencies[entry.id], entry.value);
            }

            return 'joined';
          },
        },
        {
          id: 'unrelated',
          run: async ({ dependencies }) => {
            unrelatedKeys = Object.keys(dependencies);
            await delay(5);
            return 'independent';
          },
        },
      ];

      const scheduler = new DagScheduler(tasks);
      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(unrelatedKeys, []);
      assert.deepEqual(fanInSnapshot, {
        zero: 0,
        bool: false,
        empty: '',
        nil: null,
        undef: undefined,
      });

      for (const entry of falsyOutputs) {
        assert.deepEqual(result.outcomes[entry.id], {
          taskId: entry.id,
          status: 'succeeded',
          attempts: 1,
          value: entry.value,
        });
      }
    });
  });

  describe('concurrency limit enforcement', () => {
    it('caps active tasks at the configured finite concurrency limit', async () => {
      let active = 0;
      let peakActive = 0;

      const tasks: TaskDefinition<number>[] = Array.from({ length: 6 }, (_, index) => ({
        id: `t${index}`,
        run: async () => {
          active += 1;

          if (active > peakActive) {
            peakActive = active;
          }

          await delay(20);
          active -= 1;
          return index;
        },
      }));

      const scheduler = new DagScheduler(tasks, { concurrency: 2 });
      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.equal(active, 0);
      assert.equal(peakActive, 2);
      assert.equal(result.completionOrder.length, 6);
    });

    it('holds a concurrency slot across retry delays until the task reaches a terminal status', async () => {
      const timeline: string[] = [];
      let activeLogical = 0;
      let peakActiveLogical = 0;

      const tasks: TaskDefinition<string>[] = [
        {
          id: 'A',
          retry: { maxRetries: 1, delayMs: 40 },
          run: async ({ attempt }) => {
            if (attempt === 1) {
              activeLogical += 1;
              if (activeLogical > peakActiveLogical) {
                peakActiveLogical = activeLogical;
              }
            }

            timeline.push(`A:attempt-${attempt}`);

            if (attempt === 1) {
              throw new Error('retry me');
            }

            await delay(5);
            timeline.push('A:done');
            activeLogical -= 1;
            return 'A-ok';
          },
        },
        {
          id: 'B',
          run: async () => {
            activeLogical += 1;
            if (activeLogical > peakActiveLogical) {
              peakActiveLogical = activeLogical;
            }

            timeline.push('B:start');
            await delay(5);
            timeline.push('B:done');
            activeLogical -= 1;
            return 'B-ok';
          },
        },
      ];

      const scheduler = new DagScheduler(tasks, { concurrency: 1 });
      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.equal(peakActiveLogical, 1);
      assert.deepEqual(timeline, [
        'A:attempt-1',
        'A:attempt-2',
        'A:done',
        'B:start',
        'B:done',
      ]);
      assert.deepEqual(result.completionOrder, ['A', 'B']);
    });
  });

  describe('deterministic dispatch order', () => {
    it('starts initially ready tasks in lexicographical order for finite and infinite concurrency', async () => {
      const concurrencies = [2, Infinity];

      for (const concurrency of concurrencies) {
        const started: string[] = [];
        const ids = ['z', 'a', 'm', 'B'];

        const tasks: TaskDefinition<string>[] = ids.map((id) => ({
          id,
          run: async () => {
            started.push(id);
            await delay(10);
            return id;
          },
        }));

        const scheduler = new DagScheduler(tasks, { concurrency });
        const result = await scheduler.run();

        assert.equal(result.success, true);
        assert.deepEqual(started, ['B', 'a', 'm', 'z']);
      }
    });

    it('starts newly unblocked tasks in lexicographical order when a shared dependency completes', async () => {
      const started: string[] = [];

      const tasks: TaskDefinition<string>[] = [
        {
          id: 'root',
          run: async () => {
            started.push('root');
            await delay(10);
            return 'done';
          },
        },
        ...['task-2', 'z', 'B', 'task-10', 'a'].map((id): TaskDefinition<string> => ({
          id,
          dependencies: ['root'],
          run: async () => {
            started.push(id);
            await delay(5);
            return id;
          },
        })),
      ];

      const scheduler = new DagScheduler(tasks, { concurrency: 2 });
      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(started, ['root', 'B', 'a', 'task-10', 'task-2', 'z']);
    });
  });

  describe('reusability', () => {
    it('produces independent results across sequential and concurrent runs', async () => {
      let runCounter = 0;

      const tasks: TaskDefinition<number>[] = [
        {
          id: 'first',
          run: async () => {
            const token = ++runCounter;
            await delay(10);
            return token;
          },
        },
        {
          id: 'second',
          dependencies: ['first'],
          run: ({ dependencies }: TaskContext) => (dependencies['first'] as number) * 100,
        },
      ];

      const scheduler = new DagScheduler(tasks, { concurrency: 2 });

      const seq1 = await scheduler.run();
      const seq2 = await scheduler.run();

      assert.equal(seq1.success, true);
      assert.equal(seq2.success, true);
      assert.notEqual(seq1, seq2);
      assert.notEqual(seq1.outcomes, seq2.outcomes);

      const seq1First = seq1.outcomes['first'];
      const seq1Second = seq1.outcomes['second'];
      const seq2First = seq2.outcomes['first'];
      const seq2Second = seq2.outcomes['second'];

      assert.ok(seq1First?.status === 'succeeded' && seq1Second?.status === 'succeeded');
      assert.ok(seq2First?.status === 'succeeded' && seq2Second?.status === 'succeeded');
      assert.equal(seq1Second.value, (seq1First.value as number) * 100);
      assert.equal(seq2Second.value, (seq2First.value as number) * 100);
      assert.notEqual(seq1First.value, seq2First.value);

      const [conc1, conc2, conc3] = await Promise.all([
        scheduler.run(),
        scheduler.run(),
        scheduler.run(),
      ]);

      const seenFirstValues = new Set<unknown>();

      for (const result of [conc1, conc2, conc3]) {
        assert.equal(result.success, true);
        assert.deepEqual(result.completionOrder, ['first', 'second']);

        const first = result.outcomes['first'];
        const second = result.outcomes['second'];

        assert.ok(first?.status === 'succeeded' && second?.status === 'succeeded');
        assert.equal(second.value, (first.value as number) * 100);
        seenFirstValues.add(first.value);
      }

      assert.equal(seenFirstValues.size, 3);
    });
  });
});
