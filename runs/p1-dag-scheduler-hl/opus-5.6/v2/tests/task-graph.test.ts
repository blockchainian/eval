import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { computeTopologicalOrder } from '../src/index.ts';
import type { RetryPolicy, TaskDefinition } from '../src/index.ts';

describe('computeTopologicalOrder', () => {
  describe('configuration validation', () => {
    const invalidTaskIdCases = [
      { description: 'an empty task ID', taskId: '' },
      { description: 'a whitespace-only task ID', taskId: ' \t\n' },
    ];

    for (const { description, taskId } of invalidTaskIdCases) {
      it(`rejects ${description}`, () => {
        assert.throws(() => computeTopologicalOrder([createTask(taskId)]), {
          name: 'InvalidConfigurationError',
          settingName: 'id',
        });
      });
    }

    const invalidRetryPolicyCases: {
      description: string;
      retryPolicy: RetryPolicy;
      settingName: string;
    }[] = [
      {
        description: 'a negative retry count',
        retryPolicy: { maxRetryCount: -1 },
        settingName: 'retryPolicy.maxRetryCount',
      },
      {
        description: 'a fractional retry count',
        retryPolicy: { maxRetryCount: 1.5 },
        settingName: 'retryPolicy.maxRetryCount',
      },
      {
        description: 'an infinite retry count',
        retryPolicy: { maxRetryCount: Infinity },
        settingName: 'retryPolicy.maxRetryCount',
      },
      {
        description: 'a negative retry delay',
        retryPolicy: { maxRetryCount: 1, delayMs: -1 },
        settingName: 'retryPolicy.delayMs',
      },
      {
        description: 'a non-finite retry delay',
        retryPolicy: { maxRetryCount: 1, delayMs: Infinity },
        settingName: 'retryPolicy.delayMs',
      },
    ];

    for (const { description, retryPolicy, settingName } of invalidRetryPolicyCases) {
      it(`rejects ${description}`, () => {
        const taskDefinition: TaskDefinition = { ...createTask('build'), retryPolicy };

        assert.throws(() => computeTopologicalOrder([taskDefinition]), {
          name: 'InvalidConfigurationError',
          settingName,
          taskId: 'build',
        });
      });
    }
  });

  describe('graph validation', () => {
    it('identifies a duplicated task ID', () => {
      const taskDefinitions = [createTask('build'), createTask('lint'), createTask('build')];

      assert.throws(() => computeTopologicalOrder(taskDefinitions), {
        name: 'DuplicateTaskError',
        taskId: 'build',
      });
    });

    it('identifies an unknown dependency and the task declaring it', () => {
      const taskDefinitions = [createTask('build', ['install'])];

      assert.throws(() => computeTopologicalOrder(taskDefinitions), {
        name: 'UnknownDependencyError',
        taskId: 'build',
        dependencyId: 'install',
      });
    });

    it('reports a self-dependency as a cycle', () => {
      assert.throws(() => computeTopologicalOrder([createTask('a', ['a'])]), {
        name: 'DependencyCycleError',
        cycleTaskIds: ['a', 'a'],
      });
    });

    it('reports only the members of a multi-node cycle in dependency order', () => {
      const taskDefinitions = [
        createTask('c', ['a']),
        createTask('b', ['c', 'root']),
        createTask('a', ['b']),
        createTask('root'),
        createTask('0-dependent', ['b']),
      ];

      assert.throws(() => computeTopologicalOrder(taskDefinitions), {
        name: 'DependencyCycleError',
        cycleTaskIds: ['a', 'b', 'c', 'a'],
      });
    });
  });

  describe('ordering', () => {
    it('picks the smallest available ID, including tasks that just became available', () => {
      const taskDefinitions = [
        createTask('z'),
        createTask('a', ['m']),
        createTask('m'),
        createTask('Z'),
      ];

      const orderedTaskIds = computeTopologicalOrder(taskDefinitions);

      assert.deepEqual(orderedTaskIds, ['Z', 'm', 'a', 'z']);
    });

    it('orders a 20,000-task chain', () => {
      const taskIds = Array.from({ length: 20_000 }, (_, idx) => `task-${idx}`);
      const taskDefinitions = taskIds.map((taskId, idx) =>
        createTask(taskId, taskIds.slice(Math.max(idx - 1, 0), idx)),
      );

      const orderedTaskIds = computeTopologicalOrder(taskDefinitions.reverse());

      assert.deepEqual(orderedTaskIds, taskIds);
    });
  });
});

function createTask(id: string, dependencyIds: readonly string[] = []): TaskDefinition {
  return { id, dependencyIds, run: () => undefined };
}
