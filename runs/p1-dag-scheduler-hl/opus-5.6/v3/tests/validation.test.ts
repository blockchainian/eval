import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler, DependencyCycleError } from '../src/index.ts';
import type { FailureMode, RetryPolicy } from '../src/index.ts';
import { createChain } from './support.ts';

const run = (): void => {};

describe('validation', () => {
  describe('task IDs', () => {
    for (const id of ['', '   ', '\t\n']) {
      it(`rejects the blank ID ${JSON.stringify(id)}`, () => {
        assert.throws(() => new DagScheduler([{ id, run }]), {
          name: 'InvalidConfigurationError',
          setting: 'id',
        });
      });
    }

    it('rejects a duplicate ID and identifies it', () => {
      const tasks = [{ id: 'a', run }, { id: 'b', run }, { id: 'a', run }];

      assert.throws(() => new DagScheduler(tasks), { name: 'DuplicateTaskError', taskId: 'a' });
    });
  });

  describe('dependencies', () => {
    it('rejects an unknown dependency and identifies both tasks', () => {
      const tasks = [{ id: 'a', run }, { id: 'b', dependencies: ['a', 'missing'], run }];

      assert.throws(() => new DagScheduler(tasks), {
        name: 'UnknownDependencyError',
        taskId: 'b',
        dependencyId: 'missing',
      });
    });

    it('rejects a self-dependency', () => {
      const tasks = [{ id: 'a', dependencies: ['a'], run }];

      assert.throws(() => new DagScheduler(tasks), {
        name: 'DependencyCycleError',
        cycle: ['a', 'a'],
      });
    });

    it('reports only the tasks that form a multi-node cycle', () => {
      const tasks = [
        { id: 'downstream', dependencies: ['a'], run },
        { id: 'a', dependencies: ['upstream', 'b'], run },
        { id: 'b', dependencies: ['c'], run },
        { id: 'c', dependencies: ['a'], run },
        { id: 'upstream', run },
      ];

      assert.throws(() => new DagScheduler(tasks), {
        name: 'DependencyCycleError',
        cycle: ['a', 'b', 'c', 'a'],
      });
    });

    it('reports a 20,000-task cycle', () => {
      const length = 20_000;
      const [firstTask, ...otherTasks] = createChain(length);
      const tasks = [{ ...firstTask!, dependencies: [String(length - 1)] }, ...otherTasks];

      assert.throws(
        () => new DagScheduler(tasks),
        (error) => {
          assert.ok(error instanceof DependencyCycleError);
          assert.equal(error.cycle.length, length + 1);
          assert.equal(error.cycle[0], error.cycle[length]);
          assert.equal(new Set(error.cycle).size, length);
          return true;
        },
      );
    });
  });

  describe('scheduler options', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      it(`rejects concurrency ${concurrency}`, () => {
        assert.throws(() => new DagScheduler([], { concurrency }), {
          name: 'InvalidConfigurationError',
          setting: 'concurrency',
        });
      });
    }

    it('rejects an unknown failure mode', () => {
      const failureMode = 'ignore' as FailureMode;

      assert.throws(() => new DagScheduler([], { failureMode }), {
        name: 'InvalidConfigurationError',
        setting: 'failureMode',
      });
    });
  });

  describe('retry policies', () => {
    const invalidPolicies: { setting: string; retry: RetryPolicy }[] = [
      { setting: 'retry.maxRetries', retry: { maxRetries: -1 } },
      { setting: 'retry.maxRetries', retry: { maxRetries: 1.5 } },
      { setting: 'retry.maxRetries', retry: { maxRetries: NaN } },
      { setting: 'retry.maxRetries', retry: { maxRetries: Infinity } },
      { setting: 'retry.delayMs', retry: { maxRetries: 1, delayMs: -1 } },
      { setting: 'retry.delayMs', retry: { maxRetries: 1, delayMs: NaN } },
      { setting: 'retry.delayMs', retry: { maxRetries: 1, delayMs: Infinity } },
    ];

    for (const { setting, retry } of invalidPolicies) {
      const invalidNumber = setting === 'retry.delayMs' ? retry.delayMs : retry.maxRetries;

      it(`rejects ${setting} ${invalidNumber}`, () => {
        assert.throws(() => new DagScheduler([{ id: 'a', retry, run }]), {
          name: 'InvalidConfigurationError',
          setting,
          taskId: 'a',
        });
      });
    }
  });

  it('takes precedence over a cancellation that was already requested', () => {
    const tasks = [{ id: 'a', dependencies: ['missing'], run }];

    assert.throws(() => new DagScheduler(tasks, { signal: AbortSignal.abort() }), {
      name: 'UnknownDependencyError',
    });
  });
});
