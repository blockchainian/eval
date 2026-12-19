import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CyclicDependencyError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  SchedulerValidationError,
  UnknownDependencyError,
  sortTasksTopologically,
  validateTaskGraph,
} from '../src/index.ts';
import type { FailureMode, TaskDefinition } from '../src/index.ts';

const noop = () => undefined;

describe('Task graph validation', () => {
  describe('invalid configuration', () => {
    it('rejects empty and whitespace-only task IDs', () => {
      for (const id of ['', ' ', '   ', '\t\n']) {
        assert.throws(
          () => validateTaskGraph([{ id, run: noop }]),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.ok(err instanceof SchedulerValidationError);
            assert.equal(err.code, 'INVALID_CONFIG');
            assert.equal(err.setting, 'taskId');
            return true;
          }
        );
      }
    });

    it('rejects invalid concurrency limits', () => {
      for (const concurrency of [0, -1, 1.5, Number.NaN, -Infinity]) {
        assert.throws(
          () => validateTaskGraph([], { concurrency }),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.equal(err.code, 'INVALID_CONFIG');
            assert.equal(err.setting, 'concurrency');
            return true;
          }
        );
      }
    });

    it('accepts Infinity and positive integer concurrency limits', () => {
      validateTaskGraph([], { concurrency: Infinity });
      validateTaskGraph([], { concurrency: 1 });
      validateTaskGraph([], { concurrency: 8 });
    });

    it('rejects invalid failureMode values', () => {
      assert.throws(
        () =>
          validateTaskGraph([], {
            failureMode: 'invalid-mode' as FailureMode,
          }),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.code, 'INVALID_CONFIG');
          assert.equal(err.setting, 'failureMode');
          return true;
        }
      );
    });

    it('rejects invalid retry.maxRetries values', () => {
      for (const maxRetries of [-1, 0.5, Number.NaN, Infinity, -Infinity]) {
        assert.throws(
          () =>
            validateTaskGraph([
              { id: 'a', retry: { maxRetries }, run: noop },
            ]),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.equal(err.code, 'INVALID_CONFIG');
            assert.equal(err.setting, 'retry.maxRetries');
            assert.equal(err.taskId, 'a');
            return true;
          }
        );
      }
    });

    it('rejects invalid retry.delayMs values', () => {
      for (const delayMs of [-1, -0.1, Number.NaN, Infinity, -Infinity]) {
        assert.throws(
          () =>
            validateTaskGraph([
              { id: 'a', retry: { maxRetries: 1, delayMs }, run: noop },
            ]),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.equal(err.code, 'INVALID_CONFIG');
            assert.equal(err.setting, 'retry.delayMs');
            assert.equal(err.taskId, 'a');
            return true;
          }
        );
      }
    });
  });

  describe('graph structure errors', () => {
    it('rejects duplicate task IDs and identifies the duplicate', () => {
      const tasks: TaskDefinition[] = [
        { id: 'a', run: noop },
        { id: 'b', run: noop },
        { id: 'a', run: noop },
      ];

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

    it('rejects unknown dependencies and identifies task and missing dependency', () => {
      const tasks: TaskDefinition[] = [
        { id: 'build', dependencies: ['missing-dep'], run: noop },
      ];

      assert.throws(
        () => validateTaskGraph(tasks),
        (err: unknown) => {
          assert.ok(err instanceof UnknownDependencyError);
          assert.equal(err.code, 'UNKNOWN_DEPENDENCY');
          assert.equal(err.taskId, 'build');
          assert.equal(err.dependencyId, 'missing-dep');
          return true;
        }
      );
    });

    it('rejects self-dependencies and reports the self cycle', () => {
      const tasks: TaskDefinition[] = [
        { id: 'self', dependencies: ['self'], run: noop },
      ];

      assert.throws(
        () => validateTaskGraph(tasks),
        (err: unknown) => {
          assert.ok(err instanceof CyclicDependencyError);
          assert.equal(err.code, 'CYCLIC_DEPENDENCY');
          assert.deepEqual(err.cycle, ['self', 'self']);
          return true;
        }
      );
    });

    it('rejects multi-node cycles and reports an ordered closed cycle', () => {
      const tasks: TaskDefinition[] = [
        { id: 'root', run: noop },
        { id: 'a', dependencies: ['root', 'b'], run: noop },
        { id: 'b', dependencies: ['c'], run: noop },
        { id: 'c', dependencies: ['a'], run: noop },
      ];

      assert.throws(
        () => validateTaskGraph(tasks),
        (err: unknown) => {
          assert.ok(err instanceof CyclicDependencyError);
          assert.equal(err.code, 'CYCLIC_DEPENDENCY');
          assert.equal(err.cycle[0], err.cycle[err.cycle.length - 1]);
          assert.deepEqual(err.cycle, ['a', 'b', 'c', 'a']);
          return true;
        }
      );
    });
  });

  describe('validation precedence over cancellation', () => {
    it('fails with validation error before running any task even when pre-aborted', async () => {
      let ran = false;
      const controller = new AbortController();
      controller.abort();

      const scheduler = new DagScheduler(
        [
          {
            id: 'a',
            dependencies: ['b'],
            run: () => {
              ran = true;
            },
          },
          {
            id: 'b',
            dependencies: ['a'],
            run: () => {
              ran = true;
            },
          },
        ],
        { signal: controller.signal }
      );

      await assert.rejects(
        () => scheduler.run({ signal: controller.signal }),
        (err: unknown) => {
          assert.ok(err instanceof CyclicDependencyError);
          assert.deepEqual(err.cycle, ['a', 'b', 'a']);
          return true;
        }
      );
      assert.equal(ran, false);
    });
  });
});

describe('Deterministic topological ordering', () => {
  it('returns an empty list for an empty graph', () => {
    assert.deepEqual(sortTasksTopologically([]), []);
  });

  it('breaks ties by standard JavaScript lexicographical order', () => {
    const tasks: TaskDefinition[] = [
      { id: 'task-10', run: noop },
      { id: 'task-2', run: noop },
      { id: 'Alpha', run: noop },
      { id: 'alpha', run: noop },
      { id: 'z', dependencies: ['task-2'], run: noop },
      { id: 'a', dependencies: ['Alpha'], run: noop },
    ];

    const order = sortTasksTopologically(tasks);
    assert.deepEqual(order, [
      'Alpha',
      'a',
      'alpha',
      'task-10',
      'task-2',
      'z',
    ]);

    const scheduler = new DagScheduler(tasks);
    assert.deepEqual(scheduler.getTopologicalOrder(), order);
  });

  it('deduplicates repeated dependencies when computing topological order', () => {
    const tasks: TaskDefinition[] = [
      { id: 'b', dependencies: ['a', 'a', 'a'], run: noop },
      { id: 'a', run: noop },
    ];

    assert.deepEqual(sortTasksTopologically(tasks), ['a', 'b']);
  });
});
