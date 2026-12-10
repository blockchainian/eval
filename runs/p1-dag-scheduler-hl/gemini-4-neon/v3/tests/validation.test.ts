import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CyclicDependencyError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigurationError,
  SchedulerValidationError,
  UnknownDependencyError,
  sortTasksTopologically,
  validateGraph,
  validateSchedulerOptions
} from '../src/index.ts';
import type {
  FailureMode,
  RetryPolicy,
  TaskDefinition
} from '../src/index.ts';

function createTask(
  id: string,
  dependencies?: readonly string[],
  retry?: RetryPolicy
): TaskDefinition<string> {
  const task: {
    id: string;
    dependencies?: readonly string[];
    retry?: RetryPolicy;
    run: () => string;
  } = {
    id,
    run: () => id
  };

  if (dependencies !== undefined) {
    task.dependencies = dependencies;
  }

  if (retry !== undefined) {
    task.retry = retry;
  }

  return task;
}

function assertValidCycle(
  cycle: readonly string[],
  tasks: readonly TaskDefinition[]
): void {
  const dependencyMap = new Map<string, ReadonlySet<string>>();

  for (const task of tasks) {
    dependencyMap.set(task.id, new Set(task.dependencies ?? []));
  }

  assert.ok(cycle.length >= 3, `Expected cycle length >= 3, got ${cycle.length}`);
  assert.equal(cycle[0], cycle[cycle.length - 1]);

  for (let index = 0; index < cycle.length - 1; index += 1) {
    const from = cycle[index];
    const to = cycle[index + 1];

    assert.ok(from !== undefined && to !== undefined);

    const dependencies = dependencyMap.get(from);

    assert.ok(
      dependencies?.has(to),
      `Expected "${from}" to depend on "${to}" in cycle ${cycle.join(' -> ')}`
    );
  }
}

function assertDependencyOrder(
  order: readonly string[],
  tasks: readonly TaskDefinition[]
): void {
  const positionById = new Map<string, number>();

  for (let index = 0; index < order.length; index += 1) {
    const taskId = order[index];

    assert.ok(taskId !== undefined);
    positionById.set(taskId, index);
  }

  assert.equal(positionById.size, tasks.length);

  for (const task of tasks) {
    const taskPosition = positionById.get(task.id);

    assert.ok(taskPosition !== undefined);

    for (const dependencyId of task.dependencies ?? []) {
      const dependencyPosition = positionById.get(dependencyId);

      assert.ok(dependencyPosition !== undefined);
      assert.ok(
        dependencyPosition < taskPosition,
        `Expected dependency "${dependencyId}" before "${task.id}"`
      );
    }
  }
}

describe('Validation Errors', () => {
  describe('Task ID validation', () => {
    it('rejects empty and whitespace-only task IDs', () => {
      const invalidIds = ['', ' ', '   ', '\t\n'];

      for (const invalidId of invalidIds) {
        assert.throws(
          () => validateGraph([createTask(invalidId)]),
          (error: unknown) => {
            assert.ok(error instanceof SchedulerValidationError);
            assert.ok(error instanceof InvalidConfigurationError);
            assert.equal(error.code, 'INVALID_CONFIGURATION');
            assert.equal(error.setting, 'taskId');

            return true;
          }
        );

        const scheduler = new DagScheduler([createTask(invalidId)]);

        assert.throws(
          () => scheduler.validate(),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigurationError);
            assert.equal(error.setting, 'taskId');

            return true;
          }
        );
      }
    });

    it('rejects duplicate task IDs with DuplicateTaskError', () => {
      const tasks = [createTask('alpha'), createTask('beta'), createTask('alpha')];

      assert.throws(
        () => validateGraph(tasks),
        (error: unknown) => {
          assert.ok(error instanceof SchedulerValidationError);
          assert.ok(error instanceof DuplicateTaskError);
          assert.equal(error.code, 'DUPLICATE_TASK');
          assert.equal(error.taskId, 'alpha');

          return true;
        }
      );
    });
  });

  describe('Dependency validation', () => {
    it('rejects unknown dependencies with taskId and dependencyId', () => {
      const tasks = [createTask('a'), createTask('b', ['a', 'missing-dep'])];

      assert.throws(
        () => validateGraph(tasks),
        (error: unknown) => {
          assert.ok(error instanceof SchedulerValidationError);
          assert.ok(error instanceof UnknownDependencyError);
          assert.equal(error.code, 'UNKNOWN_DEPENDENCY');
          assert.equal(error.taskId, 'b');
          assert.equal(error.dependencyId, 'missing-dep');

          return true;
        }
      );
    });

    it('rejects a self-loop with exact cycle sequence', () => {
      const tasks = [createTask('a', ['a'])];

      assert.throws(
        () => validateGraph(tasks),
        (error: unknown) => {
          assert.ok(error instanceof SchedulerValidationError);
          assert.ok(error instanceof CyclicDependencyError);
          assert.equal(error.code, 'CYCLIC_DEPENDENCY');
          assert.deepEqual(error.cycle, ['a', 'a']);

          return true;
        }
      );
    });

    it('rejects a multi-node cycle with a valid closed cycle path', () => {
      const tasks = [
        createTask('a', ['b']),
        createTask('b', ['c']),
        createTask('c', ['a'])
      ];

      assert.throws(
        () => validateGraph(tasks),
        (error: unknown) => {
          assert.ok(error instanceof CyclicDependencyError);
          assert.equal(error.code, 'CYCLIC_DEPENDENCY');
          assertValidCycle(error.cycle, tasks);

          return true;
        }
      );
    });

    it('rejects a cycle reachable from a non-cycle prefix without including the prefix', () => {
      const tasks = [
        createTask('root'),
        createTask('entry', ['x']),
        createTask('x', ['root', 'y']),
        createTask('y', ['z']),
        createTask('z', ['x'])
      ];

      assert.throws(
        () => validateGraph(tasks),
        (error: unknown) => {
          assert.ok(error instanceof CyclicDependencyError);
          assert.equal(error.code, 'CYCLIC_DEPENDENCY');
          assertValidCycle(error.cycle, tasks);
          assert.ok(!error.cycle.includes('root'));
          assert.ok(!error.cycle.includes('entry'));

          return true;
        }
      );
    });
  });

  describe('Scheduler options validation', () => {
    it('rejects invalid concurrency values', () => {
      const invalidValues: unknown[] = [0, -1, 1.5, Number.NaN, -Infinity, '2'];

      for (const concurrency of invalidValues) {
        assert.throws(
          () =>
            validateSchedulerOptions({
              concurrency: concurrency as number
            }),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigurationError);
            assert.equal(error.code, 'INVALID_CONFIGURATION');
            assert.equal(error.setting, 'concurrency');

            return true;
          }
        );
      }
    });

    it('accepts Infinity and positive integer concurrency values', () => {
      const unbounded = validateSchedulerOptions({ concurrency: Infinity });
      const single = validateSchedulerOptions({ concurrency: 1 });
      const bounded = validateSchedulerOptions({ concurrency: 4 });

      assert.equal(unbounded.concurrency, Infinity);
      assert.equal(single.concurrency, 1);
      assert.equal(bounded.concurrency, 4);
    });

    it('rejects invalid failure modes', () => {
      assert.throws(
        () =>
          validateSchedulerOptions({
            failureMode: 'unknown' as unknown as FailureMode
          }),
        (error: unknown) => {
          assert.ok(error instanceof InvalidConfigurationError);
          assert.equal(error.code, 'INVALID_CONFIGURATION');
          assert.equal(error.setting, 'failureMode');

          return true;
        }
      );
    });
  });

  describe('Retry policy validation', () => {
    it('rejects invalid maxRetries values', () => {
      const invalidMaxRetries = [-1, 1.5, Infinity, Number.NaN];

      for (const maxRetries of invalidMaxRetries) {
        assert.throws(
          () => validateGraph([createTask('job', undefined, { maxRetries })]),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigurationError);
            assert.equal(error.code, 'INVALID_CONFIGURATION');
            assert.equal(error.setting, 'retry.maxRetries');
            assert.equal(error.taskId, 'job');

            return true;
          }
        );
      }
    });

    it('rejects invalid delayMs values', () => {
      const invalidDelays = [-1, Infinity, Number.NaN];

      for (const delayMs of invalidDelays) {
        assert.throws(
          () =>
            validateGraph([
              createTask('job', undefined, { maxRetries: 1, delayMs })
            ]),
          (error: unknown) => {
            assert.ok(error instanceof InvalidConfigurationError);
            assert.equal(error.code, 'INVALID_CONFIGURATION');
            assert.equal(error.setting, 'retry.delayMs');
            assert.equal(error.taskId, 'job');

            return true;
          }
        );
      }
    });

    it('rejects non-object retry policies', () => {
      assert.throws(
        () =>
          validateGraph([
            createTask('job', undefined, null as unknown as RetryPolicy)
          ]),
        (error: unknown) => {
          assert.ok(error instanceof InvalidConfigurationError);
          assert.equal(error.code, 'INVALID_CONFIGURATION');
          assert.equal(error.setting, 'retry');
          assert.equal(error.taskId, 'job');

          return true;
        }
      );
    });
  });

  describe('Pre-execution validation under cancellation', () => {
    it('fails with validation error before running any task when scheduler signal is pre-aborted', async () => {
      const executed: string[] = [];
      const controller = new AbortController();

      controller.abort();

      const scheduler = new DagScheduler(
        [
          {
            id: 'a',
            run: () => {
              executed.push('a');

              return 'a';
            }
          },
          {
            id: 'b',
            dependencies: ['non-existent'],
            run: () => {
              executed.push('b');

              return 'b';
            }
          }
        ],
        { signal: controller.signal }
      );

      await assert.rejects(
        () => scheduler.run(),
        (error: unknown) => {
          assert.ok(error instanceof UnknownDependencyError);
          assert.equal(error.taskId, 'b');
          assert.equal(error.dependencyId, 'non-existent');

          return true;
        }
      );

      assert.deepEqual(executed, []);
    });

    it('fails with validation error before running any task when per-run signal is pre-aborted', async () => {
      const executed: string[] = [];
      const controller = new AbortController();

      controller.abort();

      const scheduler = new DagScheduler([
        {
          id: 'a',
          dependencies: ['b'],
          run: () => {
            executed.push('a');

            return 'a';
          }
        },
        {
          id: 'b',
          dependencies: ['a'],
          run: () => {
            executed.push('b');

            return 'b';
          }
        }
      ]);

      await assert.rejects(
        () => scheduler.run({ signal: controller.signal }),
        (error: unknown) => {
          assert.ok(error instanceof CyclicDependencyError);
          assert.equal(error.cycle[0], error.cycle[error.cycle.length - 1]);

          return true;
        }
      );

      assert.deepEqual(executed, []);
    });
  });
});

describe('Deterministic Topological Ordering', () => {
  it('returns an empty array for an empty graph', () => {
    const scheduler = new DagScheduler([]);

    assert.deepEqual(sortTasksTopologically([]), []);
    assert.deepEqual(scheduler.getTopologicalOrder(), []);
  });

  it('breaks ties among independent roots using standard JS string comparison', () => {
    const tasks = [
      createTask('beta'),
      createTask('2'),
      createTask('a'),
      createTask('10'),
      createTask('alpha'),
      createTask('B')
    ];
    const expected = ['10', '2', 'B', 'a', 'alpha', 'beta'];
    const scheduler = new DagScheduler(tasks);

    assert.deepEqual(sortTasksTopologically(tasks), expected);
    assert.deepEqual(scheduler.getTopologicalOrder(), expected);
  });

  it('breaks ties dynamically among mid-graph ready nodes', () => {
    const tasks = [
      createTask('root'),
      createTask('a', ['root']),
      createTask('B', ['root']),
      createTask('2', ['root']),
      createTask('10', ['root']),
      createTask('01', ['10']),
      createTask('A', ['B'])
    ];
    const expected = ['root', '10', '01', '2', 'B', 'A', 'a'];
    const scheduler = new DagScheduler(tasks);

    assert.deepEqual(sortTasksTopologically(tasks), expected);
    assert.deepEqual(scheduler.getTopologicalOrder(), expected);
    assertDependencyOrder(expected, tasks);
  });

  it('orders linear, diamond, and multi-branch graphs deterministically', () => {
    const linear = [
      createTask('step-3', ['step-2']),
      createTask('step-1'),
      createTask('step-2', ['step-1'])
    ];
    const linearOrder = sortTasksTopologically(linear);

    assert.deepEqual(linearOrder, ['step-1', 'step-2', 'step-3']);
    assert.deepEqual(new DagScheduler(linear).getTopologicalOrder(), linearOrder);
    assertDependencyOrder(linearOrder, linear);

    const diamond = [
      createTask('join', ['right', 'left']),
      createTask('right', ['start']),
      createTask('left', ['start']),
      createTask('start')
    ];
    const diamondOrder = sortTasksTopologically(diamond);

    assert.deepEqual(diamondOrder, ['start', 'left', 'right', 'join']);
    assert.deepEqual(
      new DagScheduler(diamond).getTopologicalOrder(),
      diamondOrder
    );
    assertDependencyOrder(diamondOrder, diamond);

    const multiBranch = [
      createTask('final', ['branch-a-2', 'branch-b-2']),
      createTask('branch-b-2', ['branch-b-1', 'shared']),
      createTask('branch-a-2', ['branch-a-1', 'shared']),
      createTask('shared', ['root-2']),
      createTask('branch-b-1', ['root-2']),
      createTask('branch-a-1', ['root-1']),
      createTask('root-2'),
      createTask('root-1')
    ];
    const multiBranchOrder = sortTasksTopologically(multiBranch);

    assert.deepEqual(multiBranchOrder, [
      'root-1',
      'branch-a-1',
      'root-2',
      'branch-b-1',
      'shared',
      'branch-a-2',
      'branch-b-2',
      'final'
    ]);
    assert.deepEqual(
      new DagScheduler(multiBranch).getTopologicalOrder(),
      multiBranchOrder
    );
    assertDependencyOrder(multiBranchOrder, multiBranch);
  });

  it('deduplicates repeated dependencies without distorting ordering', () => {
    const tasks = [
      createTask('c', ['b', 'a', 'b', 'a']),
      createTask('b', ['a', 'a', 'a']),
      createTask('a')
    ];
    const expected = ['a', 'b', 'c'];
    const scheduler = new DagScheduler(tasks);

    assert.deepEqual(sortTasksTopologically(tasks), expected);
    assert.deepEqual(scheduler.getTopologicalOrder(), expected);
    assertDependencyOrder(expected, tasks);
  });
});
