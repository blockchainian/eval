import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CycleDetectedError,
  DagScheduler,
  DagValidationError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
  getTopologicalOrder,
  validateTaskGraph,
} from '../src/index.ts';
import type { FailureMode, TaskDefinition } from '../src/index.ts';

function noop(): string {
  return 'ok';
}

describe('Graph validation', () => {
  describe('invalid configuration', () => {
    it('rejects empty and whitespace-only task IDs', () => {
      for (const badId of ['', '   ', '\t\n']) {
        assert.throws(
          () => validateTaskGraph([{ id: badId, run: noop }]),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.ok(err instanceof DagValidationError);
            assert.equal(err.code, 'INVALID_CONFIG');
            assert.equal(err.setting, 'task.id');
            return true;
          },
        );
      }
    });

    it('rejects invalid concurrency limits', () => {
      const invalidValues = [0, -1, 1.5, Number.NaN, -Infinity];
      for (const concurrency of invalidValues) {
        assert.throws(
          () => validateTaskGraph([], { concurrency }),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.equal(err.code, 'INVALID_CONFIG');
            assert.equal(err.setting, 'concurrency');
            return true;
          },
        );
      }
    });

    it('accepts Infinity and positive integers for concurrency', () => {
      assert.equal(validateTaskGraph([], { concurrency: Infinity }), undefined);
      assert.equal(validateTaskGraph([], { concurrency: 1 }), undefined);
      assert.equal(validateTaskGraph([], { concurrency: 4 }), undefined);
    });

    it('rejects invalid failure modes', () => {
      assert.throws(
        () =>
          validateTaskGraph([], {
            failureMode: 'ignore-errors' as unknown as FailureMode,
          }),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.code, 'INVALID_CONFIG');
          assert.equal(err.setting, 'failureMode');
          return true;
        },
      );
    });

    it('rejects invalid retry maxRetries values', () => {
      const badMaxRetries = [-1, 0.5, Number.NaN, Infinity, -Infinity];
      for (const maxRetries of badMaxRetries) {
        assert.throws(
          () =>
            validateTaskGraph([
              { id: 'a', retry: { maxRetries }, run: noop },
            ]),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.equal(err.code, 'INVALID_CONFIG');
            assert.equal(err.setting, 'retry.maxRetries');
            return true;
          },
        );
      }
    });

    it('rejects invalid retry delayMs values', () => {
      const badDelays = [-1, -0.1, Number.NaN, Infinity, -Infinity];
      for (const delayMs of badDelays) {
        assert.throws(
          () =>
            validateTaskGraph([
              { id: 'a', retry: { maxRetries: 1, delayMs }, run: noop },
            ]),
          (err: unknown) => {
            assert.ok(err instanceof InvalidConfigError);
            assert.equal(err.code, 'INVALID_CONFIG');
            assert.equal(err.setting, 'retry.delayMs');
            return true;
          },
        );
      }
    });
  });

  describe('duplicate task IDs', () => {
    it('identifies the duplicated task ID', () => {
      assert.throws(
        () =>
          validateTaskGraph([
            { id: 'alpha', run: noop },
            { id: 'beta', run: noop },
            { id: 'alpha', run: noop },
          ]),
        (err: unknown) => {
          assert.ok(err instanceof DuplicateTaskError);
          assert.equal(err.code, 'DUPLICATE_TASK');
          assert.equal(err.taskId, 'alpha');
          return true;
        },
      );
    });
  });

  describe('unknown dependencies', () => {
    it('identifies both the task ID and the missing dependency ID', () => {
      assert.throws(
        () =>
          validateTaskGraph([
            { id: 'a', run: noop },
            { id: 'b', dependencies: ['a', 'missing-dep'], run: noop },
          ]),
        (err: unknown) => {
          assert.ok(err instanceof UnknownDependencyError);
          assert.equal(err.code, 'UNKNOWN_DEPENDENCY');
          assert.equal(err.taskId, 'b');
          assert.equal(err.dependencyId, 'missing-dep');
          return true;
        },
      );
    });
  });

  describe('dependency cycles', () => {
    it('detects self-dependency and reports [id, id]', () => {
      assert.throws(
        () => validateTaskGraph([{ id: 'self', dependencies: ['self'], run: noop }]),
        (err: unknown) => {
          assert.ok(err instanceof CycleDetectedError);
          assert.equal(err.code, 'CYCLE_DETECTED');
          assert.deepEqual(err.cycle, ['self', 'self']);
          return true;
        },
      );
    });

    it('detects a multi-node cycle and reports an ordered cycle sequence', () => {
      const tasks: TaskDefinition[] = [
        { id: 'entry', run: noop },
        { id: 'a', dependencies: ['b'], run: noop },
        { id: 'b', dependencies: ['c'], run: noop },
        { id: 'c', dependencies: ['a', 'entry'], run: noop },
      ];

      assert.throws(
        () => validateTaskGraph(tasks),
        (err: unknown) => {
          assert.ok(err instanceof CycleDetectedError);
          assert.equal(err.code, 'CYCLE_DETECTED');
          assert.ok(err.cycle.length >= 4);
          assert.equal(err.cycle[0], err.cycle[err.cycle.length - 1]);
          assert.deepEqual(err.cycle, ['a', 'b', 'c', 'a']);
          return true;
        },
      );
    });
  });

  describe('validation precedence over cancellation', () => {
    it('rejects with validation error before running any task even when pre-aborted', async () => {
      let executed = false;
      const schedulerController = new AbortController();
      schedulerController.abort();

      const runController = new AbortController();
      runController.abort();

      const scheduler = new DagScheduler(
        [
          {
            id: 'a',
            dependencies: ['b'],
            run: () => {
              executed = true;
            },
          },
          {
            id: 'b',
            dependencies: ['a'],
            run: () => {
              executed = true;
            },
          },
        ],
        { signal: schedulerController.signal },
      );

      await assert.rejects(
        () => scheduler.run({ signal: runController.signal }),
        (err: unknown) => err instanceof CycleDetectedError,
      );
      assert.equal(executed, false);
    });
  });
});

describe('Deterministic topological ordering', () => {
  it('returns an empty array for an empty graph', () => {
    assert.deepEqual(getTopologicalOrder([]), []);
    const scheduler = new DagScheduler([]);
    assert.deepEqual(scheduler.getTopologicalOrder(), []);
  });

  it('breaks ties using standard JavaScript lexicographical string comparison', () => {
    const tasks: TaskDefinition[] = [
      { id: 'a', run: noop },
      { id: 'B', run: noop },
      { id: 'c', dependencies: ['B'], run: noop },
      { id: 'A', dependencies: ['B'], run: noop },
      { id: 'd', dependencies: ['a', 'A'], run: noop },
    ];

    // Standard UTF-16 order: 'A' < 'B' < 'a' < 'c' < 'd'
    // Ready initially: ['B', 'a'] -> pick 'B'
    // Ready next: ['A', 'a', 'c'] -> pick 'A'
    // Ready next: ['a', 'c'] -> pick 'a'
    // Ready next: ['c', 'd'] -> pick 'c'
    // Ready next: ['d'] -> pick 'd'
    assert.deepEqual(getTopologicalOrder(tasks), ['B', 'A', 'a', 'c', 'd']);
  });

  it('deduplicates repeated dependencies when computing order', () => {
    const tasks: TaskDefinition[] = [
      { id: 'second', dependencies: ['first', 'first', 'first'], run: noop },
      { id: 'first', run: noop },
    ];

    assert.deepEqual(getTopologicalOrder(tasks), ['first', 'second']);
  });

  it('handles deep linear chains without exceeding call stack limits', () => {
    const count = 5000;
    const tasks: TaskDefinition[] = [];
    for (let i = 0; i < count; i += 1) {
      tasks.push({
        id: `t-${String(i).padStart(5, '0')}`,
        dependencies: i > 0 ? [`t-${String(i - 1).padStart(5, '0')}`] : undefined,
        run: noop,
      });
    }

    const order = getTopologicalOrder(tasks);
    assert.equal(order.length, count);
    assert.equal(order[0], 't-00000');
    assert.equal(order[count - 1], `t-${String(count - 1).padStart(5, '0')}`);
  });
});
