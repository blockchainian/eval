import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CycleDetectedError,
  DagScheduler,
  DagValidationError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
  computeTopologicalOrder,
  validateGraph,
} from '../src/index.ts';
import type { FailureMode, RetryPolicy, TaskDefinition } from '../src/index.ts';

function createNoopTask(
  id: string,
  dependencies?: readonly string[],
  retry?: RetryPolicy,
): TaskDefinition {
  return {
    id,
    dependencies,
    retry,
    run: () => id,
  };
}

describe('Graph and configuration validation', () => {
  describe('Task identifier validation', () => {
    it('rejects empty task IDs with InvalidConfigError', () => {
      assert.throws(
        () => validateGraph([createNoopTask('')]),
        (error: unknown) => {
          assert.ok(error instanceof InvalidConfigError);
          assert.ok(error instanceof DagValidationError);
          assert.equal(error.code, 'INVALID_CONFIG');
          assert.equal(error.setting, 'task.id');

          return true;
        },
      );
    });

    it('rejects whitespace-only task IDs with InvalidConfigError', () => {
      assert.throws(
        () => validateGraph([createNoopTask('   \t\n ')]),
        (error: unknown) => {
          assert.ok(error instanceof InvalidConfigError);
          assert.equal(error.setting, 'task.id');

          return true;
        },
      );
    });
  });

  describe('Duplicate task detection', () => {
    it('rejects duplicate task IDs and identifies the duplicated ID', () => {
      assert.throws(
        () => validateGraph([createNoopTask('alpha'), createNoopTask('beta'), createNoopTask('alpha')]),
        (error: unknown) => {
          assert.ok(error instanceof DuplicateTaskError);
          assert.equal(error.code, 'DUPLICATE_TASK');
          assert.equal(error.taskId, 'alpha');

          return true;
        },
      );
    });
  });

  describe('Unknown dependency detection', () => {
    it('rejects unknown dependencies and identifies both task ID and missing dependency ID', () => {
      assert.throws(
        () => validateGraph([createNoopTask('build', ['compile'])]),
        (error: unknown) => {
          assert.ok(error instanceof UnknownDependencyError);
          assert.equal(error.code, 'UNKNOWN_DEPENDENCY');
          assert.equal(error.taskId, 'build');
          assert.equal(error.dependencyId, 'compile');

          return true;
        },
      );
    });
  });

  describe('Cycle detection', () => {
    it('detects self-dependencies and reports [id, id]', () => {
      assert.throws(
        () => validateGraph([createNoopTask('a', ['a'])]),
        (error: unknown) => {
          assert.ok(error instanceof CycleDetectedError);
          assert.equal(error.code, 'CYCLE_DETECTED');
          assert.deepEqual(error.cycle, ['a', 'a']);

          return true;
        },
      );
    });

    it('detects a two-node cycle and reports an ordered cycle sequence', () => {
      assert.throws(
        () =>
          validateGraph([
            createNoopTask('a', ['b']),
            createNoopTask('b', ['a']),
          ]),
        (error: unknown) => {
          assert.ok(error instanceof CycleDetectedError);
          assert.deepEqual(error.cycle, ['a', 'b', 'a']);

          return true;
        },
      );
    });

    it('detects a multi-node cycle with non-cycle nodes attached', () => {
      assert.throws(
        () =>
          validateGraph([
            createNoopTask('root'),
            createNoopTask('a', ['b', 'root']),
            createNoopTask('b', ['c']),
            createNoopTask('c', ['a']),
            createNoopTask('leaf', ['a']),
          ]),
        (error: unknown) => {
          assert.ok(error instanceof CycleDetectedError);
          assert.equal(error.cycle[0], error.cycle[error.cycle.length - 1]);
          assert.deepEqual(error.cycle, ['a', 'b', 'c', 'a']);

          return true;
        },
      );
    });
  });

  describe('Configuration validation', () => {
    it('rejects invalid concurrency values', () => {
      const invalidLimits = [0, -1, 1.5, Number.NaN, -Infinity];

      for (const concurrency of invalidLimits) {
        assert.throws(
          () => validateGraph([], { concurrency }),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigError);
            assert.equal(error.setting, 'concurrency');

            return true;
          },
        );
      }
    });

    it('accepts Infinity and positive integer concurrency values', () => {
      validateGraph([], { concurrency: Infinity });
      validateGraph([], { concurrency: 1 });
      validateGraph([], { concurrency: 8 });
    });

    it('rejects invalid failure mode values', () => {
      assert.throws(
        () => validateGraph([], { failureMode: 'ignore' as FailureMode }),
        (error: unknown) => {
          assert.ok(error instanceof InvalidConfigError);
          assert.equal(error.setting, 'failureMode');

          return true;
        },
      );
    });

    it('rejects invalid retry policy values', () => {
      const invalidMaxRetries = [-1, 1.5, Infinity, Number.NaN];

      for (const maxRetries of invalidMaxRetries) {
        assert.throws(
          () => validateGraph([createNoopTask('a', [], { maxRetries })]),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigError);
            assert.equal(error.setting, 'retry.maxRetries');

            return true;
          },
        );
      }

      const invalidDelays = [-1, -0.1, Infinity, Number.NaN];

      for (const delayMs of invalidDelays) {
        assert.throws(
          () => validateGraph([createNoopTask('a', [], { maxRetries: 1, delayMs })]),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigError);
            assert.equal(error.setting, 'retry.delayMs');

            return true;
          },
        );
      }
    });
  });

  describe('Validation before execution', () => {
    it('fails with validation error before running any task even when pre-aborted', async () => {
      let invoked = false;
      const controller = new AbortController();
      controller.abort();

      const scheduler = new DagScheduler(
        [
          {
            id: 'a',
            dependencies: ['b'],
            run: () => {
              invoked = true;
            },
          },
          {
            id: 'b',
            dependencies: ['a'],
            run: () => {
              invoked = true;
            },
          },
        ],
        { signal: controller.signal },
      );

      await assert.rejects(() => scheduler.run({ signal: controller.signal }), CycleDetectedError);
      assert.equal(invoked, false);
    });
  });
});

describe('Deterministic topological ordering', () => {
  it('returns an empty array for an empty graph', () => {
    assert.deepEqual(computeTopologicalOrder([]), []);
  });

  it('breaks ties by standard JavaScript lexicographical string comparison', () => {
    const tasks: TaskDefinition[] = [
      createNoopTask('task-2'),
      createNoopTask('task-10'),
      createNoopTask('B'),
      createNoopTask('a'),
    ];

    assert.deepEqual(computeTopologicalOrder(tasks), ['B', 'a', 'task-10', 'task-2']);
  });

  it('computes deterministic order across diamond and multi-branch graphs', () => {
    const tasks: TaskDefinition[] = [
      createNoopTask('deploy', ['test-b', 'test-a', 'test-a']),
      createNoopTask('test-b', ['build']),
      createNoopTask('test-a', ['build']),
      createNoopTask('build', ['lint']),
      createNoopTask('lint'),
      createNoopTask('audit'),
    ];

    const scheduler = new DagScheduler(tasks);

    assert.deepEqual(scheduler.computeTopologicalOrder(), [
      'audit',
      'lint',
      'build',
      'test-a',
      'test-b',
      'deploy',
    ]);
  });
});
