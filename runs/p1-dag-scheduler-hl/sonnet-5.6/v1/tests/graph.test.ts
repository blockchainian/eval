import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ConfigurationError,
  CycleError,
  DagScheduler,
  DuplicateTaskError,
  UnknownDependencyError,
} from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

function defineTask(id: string, dependencies: string[] = []): TaskDefinition {
  return { id, dependencies, run: () => id };
}

function assertInvalidSetting(scheduler: DagScheduler, expectedSetting: string): void {
  assert.throws(
    () => scheduler.validate(),
    (error: unknown) => error instanceof ConfigurationError && error.setting === expectedSetting,
  );
}

describe('graph validation', () => {
  describe('configuration', () => {
    it('rejects empty and whitespace-only task IDs', () => {
      for (const invalidId of ['', ' \t\n']) {
        assertInvalidSetting(new DagScheduler([defineTask(invalidId)]), 'taskId');
      }
    });

    it('rejects concurrency that is neither Infinity nor a positive integer', () => {
      for (const concurrency of [0, -1, 1.5, Number.NaN, Number.NEGATIVE_INFINITY]) {
        assertInvalidSetting(new DagScheduler([], { concurrency }), 'concurrency');
      }
    });

    it('accepts Infinity and positive integer concurrency', () => {
      for (const concurrency of [1, Number.POSITIVE_INFINITY]) {
        new DagScheduler([defineTask('a')], { concurrency }).validate();
      }
    });

    it('rejects an unknown failure mode', () => {
      const failureMode = 'ignore' as unknown as 'fail-fast';

      assertInvalidSetting(new DagScheduler([], { failureMode }), 'failureMode');
    });

    it('rejects a retry count that is not a finite non-negative integer', () => {
      for (const maxRetries of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
        const task = { ...defineTask('a'), retry: { maxRetries } };

        assertInvalidSetting(new DagScheduler([task]), 'retry.maxRetries');
      }
    });

    it('rejects a retry delay that is not a finite non-negative number', () => {
      for (const delayMs of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
        const task = { ...defineTask('a'), retry: { maxRetries: 1, delayMs } };

        assertInvalidSetting(new DagScheduler([task]), 'retry.delayMs');
      }
    });
  });

  describe('structure', () => {
    it('identifies a duplicate task ID', () => {
      const scheduler = new DagScheduler([defineTask('a'), defineTask('b'), defineTask('a')]);

      assert.throws(
        () => scheduler.validate(),
        (error: unknown) => error instanceof DuplicateTaskError && error.taskId === 'a',
      );
    });

    it('identifies the task and its unknown dependency', () => {
      const scheduler = new DagScheduler([defineTask('a', ['missing'])]);

      assert.throws(
        () => scheduler.validate(),
        (error: unknown) =>
          error instanceof UnknownDependencyError &&
          error.taskId === 'a' &&
          error.dependencyId === 'missing',
      );
    });

    it('reports a self-dependency as a cycle', () => {
      const scheduler = new DagScheduler([defineTask('a', ['a'])]);

      assert.throws(
        () => scheduler.validate(),
        (error: unknown) => {
          assert.ok(error instanceof CycleError);
          assert.deepEqual(error.cycle, ['a', 'a']);
          return true;
        },
      );
    });

    it('reports only the tasks on a multi-node cycle, closed and in dependency order', () => {
      const dependenciesById = new Map([
        ['a', ['b']],
        ['b', ['c']],
        ['c', ['a', 'root']],
        ['downstream', ['a']],
        ['root', []],
      ]);
      const tasks = [...dependenciesById].map(([id, dependencies]) => defineTask(id, dependencies));

      assert.throws(
        () => new DagScheduler(tasks).validate(),
        (error: unknown) => {
          assert.ok(error instanceof CycleError);
          assert.equal(error.cycle.length, 4);
          assert.equal(error.cycle[0], error.cycle[3]);
          assert.deepEqual([...new Set(error.cycle)].sort(), ['a', 'b', 'c']);

          for (const [index, dependencyId] of error.cycle.slice(1).entries()) {
            const dependentId = error.cycle[index] ?? '';
            assert.ok(dependenciesById.get(dependentId)?.includes(dependencyId));
          }
          return true;
        },
      );
    });
  });

  it('rejects an invalid graph before running tasks, even when already cancelled', async () => {
    let invocationCount = 0;
    const countInvocation = () => {
      invocationCount += 1;
    };
    const scheduler = new DagScheduler(
      [
        { id: 'a', run: countInvocation },
        { id: 'b', dependencies: ['missing'], run: countInvocation },
      ],
      { signal: AbortSignal.abort() },
    );

    await assert.rejects(scheduler.run(), UnknownDependencyError);
    assert.equal(invocationCount, 0);
  });
});

describe('topological ordering', () => {
  it('breaks ties by the smallest ID under string comparison', () => {
    const scheduler = new DagScheduler([
      defineTask('b'),
      defineTask('a10', ['z']),
      defineTask('a2'),
      defineTask('z'),
      defineTask('B'),
    ]);

    assert.deepEqual(scheduler.getTopologicalOrder(), ['B', 'a2', 'b', 'z', 'a10']);
  });

  it('considers newly unblocked tasks before larger IDs that were already ready', () => {
    const scheduler = new DagScheduler([defineTask('c'), defineTask('b', ['a']), defineTask('a')]);

    assert.deepEqual(scheduler.getTopologicalOrder(), ['a', 'b', 'c']);
  });

  it('counts repeated dependency IDs once', () => {
    const scheduler = new DagScheduler([defineTask('b', ['a', 'a']), defineTask('a')]);

    assert.deepEqual(scheduler.getTopologicalOrder(), ['a', 'b']);
  });

  it('throws the validation error for an invalid graph', () => {
    const scheduler = new DagScheduler([defineTask('a', ['a'])]);

    assert.throws(() => scheduler.getTopologicalOrder(), CycleError);
  });

  it('handles dependency chains deeper than the call stack', () => {
    const taskCount = 20_000;
    const tasks = Array.from({ length: taskCount }, (_, index) =>
      defineTask(String(index), index === 0 ? [] : [String(index - 1)]),
    );

    const order = new DagScheduler(tasks).getTopologicalOrder();

    assert.equal(order.length, taskCount);
    assert.equal(order[taskCount - 1], String(taskCount - 1));
  });
});
