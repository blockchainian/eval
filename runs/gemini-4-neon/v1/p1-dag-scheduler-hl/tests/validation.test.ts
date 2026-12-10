import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  topologicalSort,
  UnknownDependencyError,
} from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

describe('Task graph validation', () => {
  it('rejects empty and whitespace-only task IDs', () => {
    for (const badId of ['', ' ', '\t\n  ']) {
      const scheduler = new DagScheduler([{ id: badId, run: () => 1 }]);
      assert.throws(
        () => scheduler.validate(),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.setting, 'task.id');
          return true;
        },
      );
    }
  });

  it('rejects duplicate task IDs and identifies the duplicate', () => {
    const scheduler = new DagScheduler([
      { id: 'dup', run: () => 1 },
      { id: 'other', run: () => 2 },
      { id: 'dup', run: () => 3 },
    ]);
    assert.throws(
      () => scheduler.validate(),
      (err: unknown) => {
        assert.ok(err instanceof DuplicateTaskError);
        assert.equal(err.taskId, 'dup');
        return true;
      },
    );
  });

  it('rejects unknown dependencies and identifies task and missing dependency', () => {
    const scheduler = new DagScheduler([
      { id: 'a', run: () => 1 },
      { id: 'b', dependencies: ['a', 'missing'], run: () => 2 },
    ]);
    assert.throws(
      () => scheduler.validate(),
      (err: unknown) => {
        assert.ok(err instanceof UnknownDependencyError);
        assert.equal(err.taskId, 'b');
        assert.equal(err.dependencyId, 'missing');
        return true;
      },
    );
  });

  it('detects self-dependency cycles and reports [id, id]', () => {
    const scheduler = new DagScheduler([
      { id: 'a', dependencies: ['a'], run: () => 1 },
    ]);
    assert.throws(
      () => scheduler.validate(),
      (err: unknown) => {
        assert.ok(err instanceof CycleDetectedError);
        assert.deepEqual(err.cycle, ['a', 'a']);
        return true;
      },
    );
  });

  it('detects multi-node cycles and reports an ordered cycle starting and ending with the same ID', () => {
    const scheduler = new DagScheduler([
      { id: 'root', run: () => 0 },
      { id: 'a', dependencies: ['b', 'root'], run: () => 1 },
      { id: 'b', dependencies: ['c'], run: () => 2 },
      { id: 'c', dependencies: ['a'], run: () => 3 },
    ]);
    assert.throws(
      () => scheduler.validate(),
      (err: unknown) => {
        assert.ok(err instanceof CycleDetectedError);
        assert.ok(err.cycle.length >= 4);
        assert.equal(err.cycle[0], err.cycle[err.cycle.length - 1]);
        assert.deepEqual(err.cycle, ['a', 'b', 'c', 'a']);
        return true;
      },
    );
  });

  it('rejects invalid concurrency limits', () => {
    for (const badConcurrency of [0, -1, -Infinity, 1.5, Number.NaN]) {
      const scheduler = new DagScheduler(
        [{ id: 'a', run: () => 1 }],
        { concurrency: badConcurrency },
      );
      assert.throws(
        () => scheduler.validate(),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.setting, 'concurrency');
          return true;
        },
      );
    }

    // Valid concurrency values
    new DagScheduler([{ id: 'a', run: () => 1 }], { concurrency: 1 }).validate();
    new DagScheduler([{ id: 'a', run: () => 1 }], { concurrency: Infinity }).validate();
  });

  it('rejects invalid failure mode', () => {
    const scheduler = new DagScheduler(
      [{ id: 'a', run: () => 1 }],
      { failureMode: 'ignore' as never },
    );
    assert.throws(
      () => scheduler.validate(),
      (err: unknown) => {
        assert.ok(err instanceof InvalidConfigError);
        assert.equal(err.setting, 'failureMode');
        return true;
      },
    );
  });

  it('rejects invalid retry policies', () => {
    const badMaxRetries = [-1, 0.5, Number.NaN, Infinity, -Infinity];
    for (const maxRetries of badMaxRetries) {
      const scheduler = new DagScheduler([
        { id: 'a', retry: { maxRetries }, run: () => 1 },
      ]);
      assert.throws(
        () => scheduler.validate(),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.setting, 'retry.maxRetries');
          return true;
        },
      );
    }

    const badDelays = [-1, -0.01, Number.NaN, Infinity, -Infinity];
    for (const delayMs of badDelays) {
      const scheduler = new DagScheduler([
        { id: 'a', retry: { maxRetries: 1, delayMs }, run: () => 1 },
      ]);
      assert.throws(
        () => scheduler.validate(),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.setting, 'retry.delayMs');
          return true;
        },
      );
    }
  });

  it('fails with validation error before running any task even when pre-cancelled', async () => {
    let executed = false;
    const configController = new AbortController();
    configController.abort('already-aborted');

    const runController = new AbortController();
    runController.abort('run-aborted');

    const scheduler = new DagScheduler(
      [
        {
          id: 'a',
          dependencies: ['nonexistent'],
          run: () => {
            executed = true;
            return 1;
          },
        },
      ],
      { signal: configController.signal },
    );

    await assert.rejects(
      () => scheduler.run({ signal: runController.signal }),
      (err: unknown) => {
        assert.ok(err instanceof UnknownDependencyError);
        assert.equal(err.taskId, 'a');
        assert.equal(err.dependencyId, 'nonexistent');
        return true;
      },
    );
    assert.equal(executed, false);
  });
});

describe('Deterministic topological ordering', () => {
  it('breaks ties using standard JS lexicographical string comparison', () => {
    const tasks: TaskDefinition[] = [
      { id: 'a2', run: () => 1 },
      { id: 'a10', run: () => 2 },
      { id: 'B', run: () => 3 },
      { id: 'a', run: () => 4 },
    ];
    // Standard UTF-16 code unit order: 'B' < 'a' < 'a10' < 'a2'
    assert.deepEqual(topologicalSort(tasks), ['B', 'a', 'a10', 'a2']);
  });

  it('computes deterministic topological order across dependencies and ties', () => {
    const scheduler = new DagScheduler([
      { id: 'd', dependencies: ['b', 'c'], run: () => 'd' },
      { id: 'c', dependencies: ['a'], run: () => 'c' },
      { id: 'b', dependencies: ['a'], run: () => 'b' },
      { id: 'e', run: () => 'e' },
      { id: 'a', run: () => 'a' },
    ]);
    // Ready initially: 'a', 'e' -> pick 'a'
    // After 'a': ready are 'b', 'c', 'e' -> pick 'b', then 'c'
    // After 'c': ready are 'd', 'e' -> pick 'd', then 'e'
    assert.deepEqual(scheduler.getTopologicalOrder(), ['a', 'b', 'c', 'd', 'e']);
  });

  it('handles duplicate dependency declarations in topological sort', () => {
    const order = topologicalSort([
      { id: 'b', dependencies: ['a', 'a', 'a'], run: () => 2 },
      { id: 'a', run: () => 1 },
    ]);
    assert.deepEqual(order, ['a', 'b']);
  });
});

describe('Empty task graph', () => {
  it('succeeds immediately with empty results and completion order', async () => {
    const scheduler = new DagScheduler([]);
    assert.deepEqual(scheduler.getTopologicalOrder(), []);

    const result = await scheduler.run();
    assert.equal(result.success, true);
    assert.equal(result.results.size, 0);
    assert.deepEqual(result.completionOrder, []);
  });
});
