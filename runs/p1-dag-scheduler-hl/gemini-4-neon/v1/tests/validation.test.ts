import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  getTopologicalOrder,
  InvalidConfigurationError,
  runTaskGraph,
  SchedulerValidationError,
  UnknownDependencyError,
  validateTaskGraph,
  type FailureMode,
  type TaskDefinition,
} from '../src/index.ts';

function noopTask(id: string, dependencies?: readonly string[]): TaskDefinition<string> {
  return {
    id,
    dependencies,
    run: () => id,
  };
}

describe('Graph validation and topological ordering', () => {
  describe('configuration validation', () => {
    it('rejects empty and whitespace-only task identifiers', () => {
      for (const invalidId of ['', '   ', '\t\n']) {
        assert.throws(
          () => validateTaskGraph([noopTask(invalidId)]),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigurationError);
            assert.ok(error instanceof SchedulerValidationError);
            assert.equal(error.code, 'INVALID_CONFIGURATION');
            assert.equal(error.setting, 'task.id');
            return true;
          }
        );
      }
    });

    it('rejects invalid concurrency limits and accepts Infinity or positive integers', () => {
      for (const invalidConcurrency of [0, -1, 1.5, Number.NaN, -Infinity]) {
        assert.throws(
          () => validateTaskGraph([noopTask('a')], { concurrency: invalidConcurrency }),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigurationError);
            assert.equal(error.setting, 'concurrency');
            return true;
          }
        );
      }

      const summaryInfinity = validateTaskGraph([noopTask('a')], { concurrency: Infinity });
      assert.deepEqual(summaryInfinity.topologicalOrder, ['a']);

      const summaryFinite = validateTaskGraph([noopTask('a')], { concurrency: 2 });
      assert.deepEqual(summaryFinite.topologicalOrder, ['a']);
    });

    it('rejects invalid failure modes', () => {
      assert.throws(
        () =>
          validateTaskGraph([noopTask('a')], {
            failureMode: 'ignore-all' as FailureMode,
          }),
        (error: unknown) => {
          assert.ok(error instanceof InvalidConfigurationError);
          assert.equal(error.setting, 'failureMode');
          return true;
        }
      );
    });

    it('rejects invalid retry maxRetries values', () => {
      for (const maxRetries of [-1, 1.5, Infinity, Number.NaN]) {
        const task: TaskDefinition = {
          id: 'a',
          retry: { maxRetries },
          run: () => 'ok',
        };

        assert.throws(
          () => validateTaskGraph([task]),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigurationError);
            assert.equal(error.setting, 'retry.maxRetries');
            return true;
          }
        );
      }
    });

    it('rejects invalid retry delayMs values', () => {
      for (const delayMs of [-1, Infinity, -Infinity, Number.NaN]) {
        const task: TaskDefinition = {
          id: 'a',
          retry: { maxRetries: 1, delayMs },
          run: () => 'ok',
        };

        assert.throws(
          () => validateTaskGraph([task]),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigurationError);
            assert.equal(error.setting, 'retry.delayMs');
            return true;
          }
        );
      }
    });
  });

  describe('structural graph validation', () => {
    it('rejects duplicate task identifiers with the duplicated task ID', () => {
      assert.throws(
        () => validateTaskGraph([noopTask('build'), noopTask('test'), noopTask('build')]),
        (error: unknown) => {
          assert.ok(error instanceof DuplicateTaskError);
          assert.equal(error.code, 'DUPLICATE_TASK');
          assert.equal(error.taskId, 'build');
          return true;
        }
      );
    });

    it('rejects unknown dependencies with both task ID and missing dependency ID', () => {
      assert.throws(
        () => validateTaskGraph([noopTask('deploy', ['missing-build'])]),
        (error: unknown) => {
          assert.ok(error instanceof UnknownDependencyError);
          assert.equal(error.code, 'UNKNOWN_DEPENDENCY');
          assert.equal(error.taskId, 'deploy');
          assert.equal(error.dependencyId, 'missing-build');
          return true;
        }
      );
    });

    it('detects a self-dependency cycle and reports [id, id]', () => {
      assert.throws(
        () => validateTaskGraph([noopTask('self', ['self'])]),
        (error: unknown) => {
          assert.ok(error instanceof CycleDetectedError);
          assert.equal(error.code, 'CYCLE_DETECTED');
          assert.deepEqual(error.cycle, ['self', 'self']);
          return true;
        }
      );
    });

    it('detects a multi-node cycle and reports an ordered closed loop without lead-in nodes', () => {
      const tasks: TaskDefinition[] = [
        noopTask('entry', ['a']),
        noopTask('a', ['b']),
        noopTask('b', ['c']),
        noopTask('c', ['a']),
      ];

      assert.throws(
        () => validateTaskGraph(tasks),
        (error: unknown) => {
          assert.ok(error instanceof CycleDetectedError);
          assert.equal(error.cycle[0], error.cycle[error.cycle.length - 1]);
          assert.equal(error.cycle.length, 4);
          assert.deepEqual(error.cycle, ['a', 'b', 'c', 'a']);
          return true;
        }
      );
    });

    it('fails with validation error before running any task even when pre-cancelled', async () => {
      const controller = new AbortController();
      controller.abort();

      let invoked = false;
      const invalidTasks: TaskDefinition[] = [
        {
          id: 'a',
          dependencies: ['missing'],
          run: () => {
            invoked = true;
            return 'a';
          },
        },
      ];

      await assert.rejects(
        () => runTaskGraph(invalidTasks, { signal: controller.signal }),
        (error: unknown) => {
          assert.ok(error instanceof UnknownDependencyError);
          assert.equal(error.taskId, 'a');
          assert.equal(error.dependencyId, 'missing');
          return true;
        }
      );

      assert.equal(invoked, false);
    });
  });

  describe('deterministic topological ordering', () => {
    it('breaks ties lexicographically whenever multiple tasks are ready', () => {
      const tasks: TaskDefinition[] = [
        noopTask('d', ['b', 'c']),
        noopTask('c', ['a']),
        noopTask('b', ['a']),
        noopTask('e'),
        noopTask('a'),
      ];

      const order = getTopologicalOrder(tasks);
      assert.deepEqual(order, ['a', 'b', 'c', 'd', 'e']);

      const scheduler = new DagScheduler(tasks);
      assert.deepEqual(scheduler.getTopologicalOrder(), ['a', 'b', 'c', 'd', 'e']);
    });

    it('handles deep dependency chains without exhausting the call stack', () => {
      const chainLength = 2500;
      const tasks: TaskDefinition[] = [];

      for (let index = 0; index < chainLength; index += 1) {
        const id = `task-${String(index).padStart(4, '0')}`;
        const dependencies =
          index > 0 ? [`task-${String(index - 1).padStart(4, '0')}`] : undefined;
        tasks.push(noopTask(id, dependencies));
      }

      const order = getTopologicalOrder(tasks);
      assert.equal(order.length, chainLength);
      assert.equal(order[0], 'task-0000');
      assert.equal(order[chainLength - 1], `task-${String(chainLength - 1).padStart(4, '0')}`);
    });
  });
});
