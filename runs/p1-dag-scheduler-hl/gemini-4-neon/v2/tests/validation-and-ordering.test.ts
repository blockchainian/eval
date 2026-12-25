import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  CyclicDependencyError,
  DagScheduler,
  DuplicateTaskIdError,
  InvalidConfigurationError,
  SchedulerValidationError,
  UnknownDependencyError,
  computeTopologicalOrder,
  validateTaskGraph,
} from '../src/index.ts';
import type {
  FailureMode,
  RetryPolicy,
  TaskDefinition,
} from '../src/index.ts';

function createNoopTask(
  id: string,
  dependencies?: readonly string[],
  retry?: RetryPolicy
): TaskDefinition<string> {
  return {
    id,
    dependencies,
    retry,
    run: () => id,
  };
}

describe('Task graph validation', () => {
  it('rejects empty and whitespace-only task IDs as invalid configuration', () => {
    const invalidIds = ['', '   ', '\t\n'];

    for (const invalidId of invalidIds) {
      const tasks: TaskDefinition[] = [createNoopTask(invalidId)];

      assert.throws(
        () => validateTaskGraph(tasks),
        (err: unknown) => {
          assert.ok(err instanceof SchedulerValidationError);
          assert.ok(err instanceof InvalidConfigurationError);
          assert.equal(err.code, 'INVALID_CONFIGURATION');
          assert.ok(err.setting.length > 0);
          return true;
        }
      );
    }
  });

  it('rejects duplicate task IDs and identifies the duplicated ID', () => {
    const tasks: TaskDefinition[] = [
      createNoopTask('build'),
      createNoopTask('build'),
    ];

    assert.throws(
      () => validateTaskGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof SchedulerValidationError);
        assert.ok(err instanceof DuplicateTaskIdError);
        assert.equal(err.code, 'DUPLICATE_TASK_ID');
        assert.equal(err.taskId, 'build');
        return true;
      }
    );
  });

  it('rejects unknown dependencies and identifies task ID and dependency ID', () => {
    const tasks: TaskDefinition[] = [
      createNoopTask('deploy', ['missing-build']),
    ];

    assert.throws(
      () => validateTaskGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof SchedulerValidationError);
        assert.ok(err instanceof UnknownDependencyError);
        assert.equal(err.code, 'UNKNOWN_DEPENDENCY');
        assert.equal(err.taskId, 'deploy');
        assert.equal(err.dependencyId, 'missing-build');
        return true;
      }
    );
  });

  it('rejects self-dependency cycles with the ordered cycle path', () => {
    const tasks: TaskDefinition[] = [createNoopTask('a', ['a'])];

    assert.throws(
      () => validateTaskGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof SchedulerValidationError);
        assert.ok(err instanceof CyclicDependencyError);
        assert.equal(err.code, 'CYCLIC_DEPENDENCY');
        assert.deepEqual(err.cycle, ['a', 'a']);
        return true;
      }
    );
  });

  it('rejects multi-node dependency cycles with an ordered closed cycle sequence', () => {
    const tasks: TaskDefinition[] = [
      createNoopTask('root'),
      createNoopTask('a', ['c']),
      createNoopTask('b', ['a']),
      createNoopTask('c', ['b']),
    ];

    assert.throws(
      () => validateTaskGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof SchedulerValidationError);
        assert.ok(err instanceof CyclicDependencyError);
        assert.equal(err.code, 'CYCLIC_DEPENDENCY');
        assert.equal(err.cycle.length, 4);
        assert.equal(err.cycle[0], err.cycle[err.cycle.length - 1]);

        const uniqueNodes = new Set(err.cycle.slice(0, -1));
        assert.deepEqual(uniqueNodes, new Set(['a', 'b', 'c']));

        const forwardEdges = new Map<string, string>([
          ['a', 'c'],
          ['c', 'b'],
          ['b', 'a'],
        ]);
        const reverseEdges = new Map<string, string>([
          ['c', 'a'],
          ['b', 'c'],
          ['a', 'b'],
        ]);

        let matchesForward = true;
        let matchesReverse = true;
        for (let i = 0; i < err.cycle.length - 1; i += 1) {
          const from = err.cycle[i];
          const to = err.cycle[i + 1];
          assert.ok(from !== undefined && to !== undefined);

          if (forwardEdges.get(from) !== to) {
            matchesForward = false;
          }
          if (reverseEdges.get(from) !== to) {
            matchesReverse = false;
          }
        }

        assert.ok(matchesForward || matchesReverse);
        return true;
      }
    );
  });

  it('rejects invalid concurrency limits as invalid configuration', () => {
    const invalidLimits = [0, -1, 1.5, Number.NaN, Number.NEGATIVE_INFINITY];
    const tasks: TaskDefinition[] = [createNoopTask('a')];

    for (const concurrency of invalidLimits) {
      assert.throws(
        () => validateTaskGraph(tasks, { concurrency }),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigurationError);
          assert.equal(err.code, 'INVALID_CONFIGURATION');
          assert.ok(err.setting.length > 0);
          return true;
        }
      );
    }
  });

  it('rejects invalid failure mode as invalid configuration', () => {
    const tasks: TaskDefinition[] = [createNoopTask('a')];
    const invalidMode = 'stop-later' as unknown as FailureMode;

    assert.throws(
      () => validateTaskGraph(tasks, { failureMode: invalidMode }),
      (err: unknown) => {
        assert.ok(err instanceof InvalidConfigurationError);
        assert.equal(err.code, 'INVALID_CONFIGURATION');
        assert.ok(err.setting.length > 0);
        return true;
      }
    );
  });

  it('rejects invalid retry policies as invalid configuration', () => {
    const invalidPolicies: RetryPolicy[] = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Number.NaN },
      { maxRetries: Number.POSITIVE_INFINITY },
      { maxRetries: 1, delayMs: -5 },
      { maxRetries: 1, delayMs: Number.NaN },
      { maxRetries: 1, delayMs: Number.POSITIVE_INFINITY },
    ];

    for (const policy of invalidPolicies) {
      const tasks: TaskDefinition[] = [createNoopTask('a', undefined, policy)];

      assert.throws(
        () => validateTaskGraph(tasks),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigurationError);
          assert.equal(err.code, 'INVALID_CONFIGURATION');
          assert.ok(err.setting.length > 0);
          return true;
        }
      );
    }
  });

  it('fails with validation error before running tasks even when pre-aborted', async () => {
    let invoked = false;
    const tasks: TaskDefinition[] = [
      {
        id: 'valid',
        run: () => {
          invoked = true;
          return 'ok';
        },
      },
      createNoopTask('broken', ['nonexistent']),
    ];
    const controller = new AbortController();
    controller.abort();

    const scheduler = new DagScheduler(tasks, { signal: controller.signal });

    await assert.rejects(
      () => scheduler.run({ signal: controller.signal }),
      (err: unknown) => {
        assert.ok(err instanceof UnknownDependencyError);
        assert.equal(err.taskId, 'broken');
        assert.equal(err.dependencyId, 'nonexistent');
        return true;
      }
    );
    assert.equal(invoked, false);
  });
});

describe('Deterministic topological ordering', () => {
  it('breaks ties lexicographically when multiple tasks are ready', () => {
    const tasks: TaskDefinition[] = [
      createNoopTask('zebra'),
      createNoopTask('beta', ['alpha']),
      createNoopTask('alpha'),
      createNoopTask('gamma', ['alpha']),
      createNoopTask('delta', ['beta', 'gamma']),
    ];
    const scheduler = new DagScheduler(tasks);

    const orderFromScheduler = scheduler.getTopologicalOrder();
    const orderFromFunction = computeTopologicalOrder(tasks);

    assert.deepEqual(orderFromScheduler, [
      'alpha',
      'beta',
      'gamma',
      'delta',
      'zebra',
    ]);
    assert.deepEqual(orderFromFunction, orderFromScheduler);
  });

  it('deduplicates repeated dependencies when computing topological order', () => {
    const tasks: TaskDefinition[] = [
      createNoopTask('b', ['a', 'a']),
      createNoopTask('a'),
    ];
    const scheduler = new DagScheduler(tasks);

    const order = scheduler.getTopologicalOrder();

    assert.deepEqual(order, ['a', 'b']);
  });
});
