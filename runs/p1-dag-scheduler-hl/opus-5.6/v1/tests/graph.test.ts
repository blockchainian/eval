import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { RetryPolicy, SchedulerOptions, TaskDefinition } from '../src/index.ts';

function defineTask(id: string, dependencies: readonly string[] = []): TaskDefinition {
  return { id, dependencies, run: () => id };
}

describe('task graph', () => {
  describe('validation', () => {
    describe('configuration', () => {
      it('rejects a blank task ID', () => {
        const scheduler = new DagScheduler([defineTask(' \t')]);

        assert.throws(() => scheduler.getTopologicalOrder(), {
          name: 'InvalidConfigurationError',
          setting: 'task.id',
        });
      });

      const invalidOptions = [
        { setting: 'concurrency', description: 'zero', options: { concurrency: 0 } },
        { setting: 'concurrency', description: 'fractional', options: { concurrency: 1.5 } },
        { setting: 'concurrency', description: 'NaN', options: { concurrency: NaN } },
        {
          setting: 'failureMode',
          description: 'unrecognized',
          options: { failureMode: 'ignore' } as unknown as SchedulerOptions,
        },
      ];

      for (const { setting, description, options } of invalidOptions) {
        it(`rejects ${description} ${setting}`, () => {
          const scheduler = new DagScheduler([], options);

          assert.throws(() => scheduler.getTopologicalOrder(), { name: 'InvalidConfigurationError', setting });
        });
      }

      const invalidRetryPolicies = [
        { setting: 'task.retry.maxRetries', description: 'null policy', retry: null as unknown as RetryPolicy },
        { setting: 'task.retry.maxRetries', description: 'missing', retry: { delayMs: 1 } as RetryPolicy },
        { setting: 'task.retry.maxRetries', description: 'negative', retry: { maxRetries: -1 } },
        { setting: 'task.retry.maxRetries', description: 'infinite', retry: { maxRetries: Infinity } },
        { setting: 'task.retry.delayMs', description: 'negative', retry: { maxRetries: 1, delayMs: -1 } },
        { setting: 'task.retry.delayMs', description: 'infinite', retry: { maxRetries: 1, delayMs: Infinity } },
      ];

      for (const { setting, description, retry } of invalidRetryPolicies) {
        it(`rejects ${setting}: ${description}`, () => {
          const scheduler = new DagScheduler([{ ...defineTask('a'), retry }]);

          assert.throws(() => scheduler.getTopologicalOrder(), { name: 'InvalidConfigurationError', setting });
        });
      }
    });

    describe('dependencies', () => {
      it('identifies a duplicate task ID', () => {
        const scheduler = new DagScheduler([defineTask('a'), defineTask('b'), defineTask('a')]);

        assert.throws(() => scheduler.getTopologicalOrder(), { name: 'DuplicateTaskError', taskId: 'a' });
      });

      it('identifies an unknown dependency and the task that declares it', () => {
        const scheduler = new DagScheduler([defineTask('a', ['missing'])]);

        assert.throws(() => scheduler.getTopologicalOrder(), {
          name: 'UnknownDependencyError',
          taskId: 'a',
          dependencyId: 'missing',
        });
      });

      it('reports a self-dependency as a cycle', () => {
        const scheduler = new DagScheduler([defineTask('a', ['a'])]);

        assert.throws(() => scheduler.getTopologicalOrder(), { name: 'DependencyCycleError', cycle: ['a', 'a'] });
      });

      it('reports only the tasks that form a cycle, in dependency order', () => {
        const scheduler = new DagScheduler([
          defineTask('downstream', ['a']),
          defineTask('a', ['upstream', 'b']),
          defineTask('b', ['c']),
          defineTask('c', ['a']),
          defineTask('upstream'),
        ]);

        assert.throws(() => scheduler.getTopologicalOrder(), {
          name: 'DependencyCycleError',
          cycle: ['a', 'b', 'c', 'a'],
        });
      });
    });

    it('rejects a run of an invalid graph before any task starts, even when already cancelled', async () => {
      const invokedIds: string[] = [];
      const scheduler = new DagScheduler([
        { id: 'valid', run: () => invokedIds.push('valid') },
        defineTask('invalid', ['missing']),
      ]);

      const execution = scheduler.run({ signal: AbortSignal.abort() });

      await assert.rejects(execution, { name: 'UnknownDependencyError' });
      assert.deepEqual(invokedIds, []);
    });
  });

  describe('topological order', () => {
    it('places dependencies first and breaks ties by standard string comparison', () => {
      const scheduler = new DagScheduler([
        defineTask('a', ['z']),
        defineTask('task-2'),
        defineTask('z'),
        defineTask('task-10'),
        defineTask('B'),
      ]);

      const order = scheduler.getTopologicalOrder();

      assert.deepEqual(order, ['B', 'task-10', 'task-2', 'z', 'a']);
    });

    it('treats repeated dependency IDs as one dependency', () => {
      const scheduler = new DagScheduler([defineTask('a', ['b', 'b']), defineTask('b')]);

      const order = scheduler.getTopologicalOrder();

      assert.deepEqual(order, ['b', 'a']);
    });

    it('does not mutate the task definitions', () => {
      const run = () => undefined;
      const tasks = [{ id: 'b', dependencies: ['c', 'a', 'a'], run }, { id: 'c', run }, { id: 'a', run }];

      new DagScheduler(tasks).getTopologicalOrder();

      assert.deepEqual(tasks, [{ id: 'b', dependencies: ['c', 'a', 'a'], run }, { id: 'c', run }, { id: 'a', run }]);
    });
  });
});
