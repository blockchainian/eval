import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeTopologicalOrder,
  CyclicDependencyError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
  ValidationError,
  validateTaskGraph,
  type FailureMode,
  type RetryPolicy,
  type TaskDefinition,
} from '../src/index.ts';

function noopTask(id: string, dependencies?: string[]): TaskDefinition {
  return {
    id,
    dependencies,
    run: () => id,
  };
}

describe('Validation & Graph Topology', () => {
  describe('configuration and graph validation errors', () => {
    it('rejects empty and whitespace-only task IDs with InvalidConfigError', async () => {
      for (const badId of ['', ' ', '\t\n  ']) {
        const tasks: TaskDefinition[] = [{ id: badId, run: () => 'x' }];
        const scheduler = new DagScheduler(tasks);

        assert.throws(
          () => scheduler.validate(),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.ok(err instanceof ValidationError);
            assert.equal(err.code, 'INVALID_CONFIG');
            assert.equal(err.setting, 'taskId');
            return true;
          }
        );

        await assert.rejects(
          () => scheduler.run(),
          (err: unknown) => err instanceof InvalidConfigError && err.setting === 'taskId'
        );
      }
    });

    it('rejects invalid concurrency limits', () => {
      const invalidValues = [0, -1, -100, 1.5, Number.NaN, -Infinity];

      for (const concurrency of invalidValues) {
        assert.throws(
          () => validateTaskGraph([noopTask('a')], { concurrency }),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.equal(err.setting, 'concurrency');
            return true;
          }
        );
      }

      // Valid concurrency values should not throw
      validateTaskGraph([noopTask('a')], { concurrency: 1 });
      validateTaskGraph([noopTask('a')], { concurrency: 4 });
      validateTaskGraph([noopTask('a')], { concurrency: Infinity });
    });

    it('rejects invalid failure modes', () => {
      const badModes = ['stop', 'ignore', '', 123] as unknown as FailureMode[];

      for (const failureMode of badModes) {
        assert.throws(
          () => validateTaskGraph([noopTask('a')], { failureMode }),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.equal(err.setting, 'failureMode');
            return true;
          }
        );
      }
    });

    it('rejects invalid retry policies and identifies the invalid setting', () => {
      const cases: Array<{ retry: RetryPolicy; expectedSetting: string }> = [
        { retry: { maxRetries: -1 }, expectedSetting: 'retry.maxRetries' },
        { retry: { maxRetries: 1.5 }, expectedSetting: 'retry.maxRetries' },
        { retry: { maxRetries: Number.NaN }, expectedSetting: 'retry.maxRetries' },
        { retry: { maxRetries: Infinity }, expectedSetting: 'retry.maxRetries' },
        { retry: { maxRetries: 1, delayMs: -1 }, expectedSetting: 'retry.delayMs' },
        { retry: { maxRetries: 1, delayMs: Number.NaN }, expectedSetting: 'retry.delayMs' },
        { retry: { maxRetries: 1, delayMs: Infinity }, expectedSetting: 'retry.delayMs' },
        { retry: null as unknown as RetryPolicy, expectedSetting: 'retry' },
      ];

      for (const { retry, expectedSetting } of cases) {
        const tasks: TaskDefinition[] = [{ id: 'a', retry, run: () => 'ok' }];

        assert.throws(
          () => validateTaskGraph(tasks),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.equal(err.setting, expectedSetting);
            return true;
          }
        );
      }
    });

    it('rejects duplicate task IDs and identifies the duplicated ID', () => {
      const tasks = [noopTask('a'), noopTask('b'), noopTask('a')];

      assert.throws(
        () => validateTaskGraph(tasks),
        (err: unknown) => {
          assert.ok(err instanceof DuplicateTaskError);
          assert.equal(err.code, 'DUPLICATE_TASK');
          assert.equal(err.taskId, 'a');
          return true;
        }
      );
    });

    it('rejects unknown dependencies and identifies both task ID and missing dependency ID', () => {
      const tasks = [noopTask('a'), noopTask('b', ['a', 'missing'])];

      assert.throws(
        () => validateTaskGraph(tasks),
        (err: unknown) => {
          assert.ok(err instanceof UnknownDependencyError);
          assert.equal(err.code, 'UNKNOWN_DEPENDENCY');
          assert.equal(err.taskId, 'b');
          assert.equal(err.dependencyId, 'missing');
          return true;
        }
      );
    });

    it('rejects self-dependencies with exact cycle sequence', () => {
      const tasks = [noopTask('a', ['a'])];

      assert.throws(
        () => validateTaskGraph(tasks),
        (err: unknown) => {
          assert.ok(err instanceof CyclicDependencyError);
          assert.equal(err.code, 'CYCLIC_DEPENDENCY');
          assert.deepEqual(err.cycle, ['a', 'a']);
          return true;
        }
      );
    });

    it('rejects multi-node cycles and reports an ordered cycle starting and ending at the same node', () => {
      const twoNodeTasks = [noopTask('a', ['b']), noopTask('b', ['a'])];

      assert.throws(
        () => validateTaskGraph(twoNodeTasks),
        (err: unknown) => {
          assert.ok(err instanceof CyclicDependencyError);
          assert.deepEqual(err.cycle, ['a', 'b', 'a']);
          return true;
        }
      );

      const threeNodeWithTail = [
        noopTask('entry', ['x']),
        noopTask('x', ['y']),
        noopTask('y', ['z']),
        noopTask('z', ['x']),
      ];

      assert.throws(
        () => validateTaskGraph(threeNodeWithTail),
        (err: unknown) => {
          assert.ok(err instanceof CyclicDependencyError);
          assert.equal(err.cycle[0], err.cycle[err.cycle.length - 1]);
          assert.deepEqual(err.cycle, ['x', 'y', 'z', 'x']);
          return true;
        }
      );
    });

    it('fails with validation error before running any task even when already cancelled', async () => {
      let ran = false;
      const tasks: TaskDefinition[] = [
        {
          id: 'ok',
          run: () => {
            ran = true;
            return 'done';
          },
        },
        {
          id: 'broken',
          dependencies: ['does-not-exist'],
          run: () => {
            ran = true;
            return 'done';
          },
        },
      ];

      const schedulerController = new AbortController();
      schedulerController.abort();

      const runController = new AbortController();
      runController.abort();

      const scheduler = new DagScheduler(tasks, {
        signal: schedulerController.signal,
      });

      await assert.rejects(
        () => scheduler.run({ signal: runController.signal }),
        (err: unknown) => {
          assert.ok(err instanceof UnknownDependencyError);
          assert.equal(err.taskId, 'broken');
          assert.equal(err.dependencyId, 'does-not-exist');
          return true;
        }
      );

      assert.equal(ran, false);
    });
  });

  describe('deterministic topological ordering', () => {
    it('breaks ties lexicographically using standard JS string comparison', () => {
      const tasks = [
        noopTask('task2'),
        noopTask('task10'),
        noopTask('a'),
        noopTask('B'),
        noopTask('final', ['task2', 'a']),
        noopTask('mid', ['B']),
      ];

      // Standard JS comparison: 'B' < 'a' < 'task10' < 'task2'
      // Once 'B' finishes, 'mid' becomes ready and 'a' < 'mid' < 'task10' < 'task2'
      const order = computeTopologicalOrder(tasks);
      assert.deepEqual(order, ['B', 'a', 'mid', 'task10', 'task2', 'final']);

      const scheduler = new DagScheduler(tasks);
      assert.deepEqual(scheduler.getTopologicalOrder(), order);
    });

    it('deduplicates repeated dependency IDs when computing order', () => {
      const tasks = [
        noopTask('b', ['a', 'a', 'a']),
        noopTask('a'),
      ];

      assert.deepEqual(computeTopologicalOrder(tasks), ['a', 'b']);
    });
  });

  describe('empty task graph', () => {
    it('succeeds immediately with empty outcomes and empty completion order', async () => {
      const scheduler = new DagScheduler([]);
      assert.deepEqual(scheduler.getTopologicalOrder(), []);

      const summary = await scheduler.run();
      assert.equal(summary.success, true);
      assert.equal(summary.outcomes.size, 0);
      assert.deepEqual(summary.completionOrder, []);
    });
  });
});
