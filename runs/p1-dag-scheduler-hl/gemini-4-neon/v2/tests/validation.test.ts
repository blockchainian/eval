import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CycleError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  SchedulerValidationError,
  UnknownDependencyError,
  getTopologicalOrder,
  validateGraph,
} from '../src/index.ts';
import type {
  FailureMode,
  RetryPolicy,
  SchedulerOptions,
  TaskDefinition,
} from '../src/index.ts';

function createTask(
  id: string,
  dependencies?: readonly string[],
  retry?: RetryPolicy,
): TaskDefinition<string> {
  return {
    id,
    dependencies,
    retry,
    run: () => id,
  };
}

async function assertValidationErrorAcrossEntryPoints(
  tasks: readonly TaskDefinition<unknown>[],
  options: SchedulerOptions | undefined,
  includeStandaloneOrder: boolean,
  checkError: (error: unknown) => boolean,
): Promise<void> {
  assert.throws(() => validateGraph(tasks, options), checkError);

  if (includeStandaloneOrder) {
    assert.throws(() => getTopologicalOrder(tasks), checkError);
  }

  const scheduler = new DagScheduler(tasks, options);
  assert.throws(() => scheduler.validate(), checkError);
  assert.throws(() => scheduler.getTopologicalOrder(), checkError);
  await assert.rejects(() => scheduler.run(), checkError);
}

describe('graph validation', () => {
  describe('validation errors', () => {
    it('rejects empty and whitespace-only task IDs', async () => {
      const invalidIds = ['', '   ', '\t\n'];

      for (const id of invalidIds) {
        const tasks = [createTask(id)];

        await assertValidationErrorAcrossEntryPoints(
          tasks,
          undefined,
          true,
          (error) => {
            assert.ok(error instanceof InvalidConfigError);
            assert.ok(error instanceof SchedulerValidationError);
            assert.equal(error.code, 'INVALID_CONFIG');
            assert.equal(error.setting, 'task.id');
            return true;
          },
        );
      }
    });

    it('rejects duplicate task IDs', async () => {
      const tasks = [createTask('alpha'), createTask('beta'), createTask('alpha')];

      await assertValidationErrorAcrossEntryPoints(
        tasks,
        undefined,
        true,
        (error) => {
          assert.ok(error instanceof DuplicateTaskError);
          assert.ok(error instanceof SchedulerValidationError);
          assert.equal(error.code, 'DUPLICATE_TASK');
          assert.equal(error.taskId, 'alpha');
          return true;
        },
      );
    });

    it('rejects unknown dependencies with taskId and dependencyId', async () => {
      const tasks = [
        createTask('setup'),
        createTask('build', ['setup', 'missing-dep']),
      ];

      await assertValidationErrorAcrossEntryPoints(
        tasks,
        undefined,
        true,
        (error) => {
          assert.ok(error instanceof UnknownDependencyError);
          assert.ok(error instanceof SchedulerValidationError);
          assert.equal(error.code, 'UNKNOWN_DEPENDENCY');
          assert.equal(error.taskId, 'build');
          assert.equal(error.dependencyId, 'missing-dep');
          return true;
        },
      );
    });

    it('rejects self-loops with a closed two-element cycle', async () => {
      const tasks = [createTask('a', ['a'])];

      await assertValidationErrorAcrossEntryPoints(
        tasks,
        undefined,
        true,
        (error) => {
          assert.ok(error instanceof CycleError);
          assert.ok(error instanceof SchedulerValidationError);
          assert.equal(error.code, 'CYCLE_DETECTED');
          assert.deepEqual(error.cycle, ['a', 'a']);
          return true;
        },
      );
    });

    it('rejects multi-node cycles and reports a valid closed cycle sequence', async () => {
      const cases: readonly {
        name: string;
        tasks: readonly TaskDefinition<string>[];
      }[] = [
        {
          name: 'two-node cycle',
          tasks: [createTask('a', ['b']), createTask('b', ['a'])],
        },
        {
          name: 'three-node cycle with attached acyclic nodes',
          tasks: [
            createTask('root'),
            createTask('x', ['y', 'root']),
            createTask('y', ['z']),
            createTask('z', ['x']),
            createTask('leaf', ['x']),
          ],
        },
      ];

      for (const testCase of cases) {
        const dependencyMap = new Map<string, ReadonlySet<string>>();

        for (const task of testCase.tasks) {
          dependencyMap.set(task.id, new Set(task.dependencies ?? []));
        }

        await assertValidationErrorAcrossEntryPoints(
          testCase.tasks,
          undefined,
          true,
          (error) => {
            assert.ok(error instanceof CycleError, testCase.name);
            assert.equal(error.code, 'CYCLE_DETECTED');
            assert.ok(error.cycle.length >= 3, testCase.name);
            assert.equal(
              error.cycle[0],
              error.cycle[error.cycle.length - 1],
              testCase.name,
            );

            for (let index = 0; index < error.cycle.length - 1; index += 1) {
              const from = error.cycle[index];
              const to = error.cycle[index + 1];

              assert.ok(from !== undefined && to !== undefined);
              const deps = dependencyMap.get(from);
              assert.ok(
                deps !== undefined && deps.has(to),
                `${testCase.name}: expected ${from} -> ${to} edge`,
              );
            }

            return true;
          },
        );
      }
    });

    it('rejects invalid concurrency limits', async () => {
      const invalidConcurrencies = [0, -1, 1.5, Number.NaN, -Infinity];
      const tasks = [createTask('a')];

      for (const concurrency of invalidConcurrencies) {
        await assertValidationErrorAcrossEntryPoints(
          tasks,
          { concurrency },
          false,
          (error) => {
            assert.ok(error instanceof InvalidConfigError);
            assert.equal(error.code, 'INVALID_CONFIG');
            assert.equal(error.setting, 'concurrency');
            return true;
          },
        );
      }
    });

    it('rejects invalid failure modes', async () => {
      const invalidModes = ['ignore', ''];
      const tasks = [createTask('a')];

      for (const mode of invalidModes) {
        const options: SchedulerOptions = {
          failureMode: mode as FailureMode,
        };

        await assertValidationErrorAcrossEntryPoints(
          tasks,
          options,
          false,
          (error) => {
            assert.ok(error instanceof InvalidConfigError);
            assert.equal(error.code, 'INVALID_CONFIG');
            assert.equal(error.setting, 'failureMode');
            return true;
          },
        );
      }
    });

    it('rejects invalid retry policies and identifies the invalid setting', async () => {
      const cases: readonly {
        retry: RetryPolicy;
        expectedSetting: string;
      }[] = [
        { retry: { maxRetries: -1 }, expectedSetting: 'retry.maxRetries' },
        { retry: { maxRetries: 1.5 }, expectedSetting: 'retry.maxRetries' },
        { retry: { maxRetries: Infinity }, expectedSetting: 'retry.maxRetries' },
        { retry: { maxRetries: Number.NaN }, expectedSetting: 'retry.maxRetries' },
        { retry: { maxRetries: 1, delayMs: -1 }, expectedSetting: 'retry.delayMs' },
        { retry: { maxRetries: 1, delayMs: Infinity }, expectedSetting: 'retry.delayMs' },
        { retry: { maxRetries: 1, delayMs: Number.NaN }, expectedSetting: 'retry.delayMs' },
      ];

      for (const testCase of cases) {
        const tasks = [createTask('a', undefined, testCase.retry)];

        await assertValidationErrorAcrossEntryPoints(
          tasks,
          undefined,
          true,
          (error) => {
            assert.ok(error instanceof InvalidConfigError);
            assert.equal(error.code, 'INVALID_CONFIG');
            assert.equal(error.setting, testCase.expectedSetting);
            return true;
          },
        );
      }
    });

    it('fails with validation error before running any task even when pre-aborted', async () => {
      const abortCases: readonly {
        name: string;
        schedulerAborted: boolean;
        runAborted: boolean;
      }[] = [
        { name: 'scheduler-level abort', schedulerAborted: true, runAborted: false },
        { name: 'per-run abort', schedulerAborted: false, runAborted: true },
        { name: 'both aborted', schedulerAborted: true, runAborted: true },
      ];

      for (const testCase of abortCases) {
        let invoked = 0;
        const tasks: TaskDefinition<void>[] = [
          {
            id: 'valid',
            run: () => {
              invoked += 1;
            },
          },
          {
            id: 'broken',
            dependencies: ['does-not-exist'],
            run: () => {
              invoked += 1;
            },
          },
        ];

        const schedulerController = new AbortController();
        const runController = new AbortController();

        if (testCase.schedulerAborted) {
          schedulerController.abort();
        }

        if (testCase.runAborted) {
          runController.abort();
        }

        const scheduler = new DagScheduler(tasks, {
          signal: testCase.schedulerAborted ? schedulerController.signal : undefined,
        });

        await assert.rejects(
          () =>
            scheduler.run(
              testCase.runAborted ? { signal: runController.signal } : undefined,
            ),
          (error) => {
            assert.ok(error instanceof UnknownDependencyError, testCase.name);
            assert.equal(error.taskId, 'broken');
            assert.equal(error.dependencyId, 'does-not-exist');
            return true;
          },
        );

        assert.equal(invoked, 0, testCase.name);
      }
    });
  });

  describe('deterministic topological ordering', () => {
    it('breaks ties using standard JS lexicographical string comparison', () => {
      const tasks = [
        createTask('task-2', ['B']),
        createTask('task-10', ['B']),
        createTask('a'),
        createTask('B'),
        createTask('final', ['task-2', 'task-10', 'a']),
        createTask('mid', ['a']),
      ];

      const expected = ['B', 'a', 'mid', 'task-10', 'task-2', 'final'];
      const scheduler = new DagScheduler(tasks);

      assert.deepEqual(getTopologicalOrder(tasks), expected);
      assert.deepEqual(scheduler.getTopologicalOrder(), expected);
    });

    it('deduplicates repeated dependencies without affecting topological order', () => {
      const tasks = [
        createTask('leaf', ['mid', 'mid', 'root', 'mid']),
        createTask('mid', ['root', 'root']),
        createTask('root'),
      ];

      const expected = ['root', 'mid', 'leaf'];
      const scheduler = new DagScheduler(tasks);

      assert.deepEqual(getTopologicalOrder(tasks), expected);
      assert.deepEqual(scheduler.getTopologicalOrder(), expected);
    });
  });

  describe('empty task graph', () => {
    it('validates, returns empty order, and runs immediately including when pre-aborted', async () => {
      const emptyTasks: TaskDefinition<unknown>[] = [];

      validateGraph(emptyTasks);
      assert.deepEqual(getTopologicalOrder(emptyTasks), []);

      const controller = new AbortController();
      controller.abort();

      const cases: readonly {
        name: string;
        schedulerOptions?: SchedulerOptions;
        runSignal?: AbortSignal;
      }[] = [
        { name: 'normal run' },
        { name: 'scheduler-level pre-aborted', schedulerOptions: { signal: controller.signal } },
        { name: 'per-run pre-aborted', runSignal: controller.signal },
      ];

      for (const testCase of cases) {
        const scheduler = new DagScheduler(emptyTasks, testCase.schedulerOptions);
        scheduler.validate();
        assert.deepEqual(scheduler.getTopologicalOrder(), []);

        const result = await scheduler.run(
          testCase.runSignal !== undefined ? { signal: testCase.runSignal } : undefined,
        );

        assert.equal(result.success, true, testCase.name);
        assert.deepEqual(result.outcomes, {}, testCase.name);
        assert.deepEqual(result.completionOrder, [], testCase.name);
      }
    });
  });

  describe('input immutability', () => {
    it('ignores caller mutations to tasks, dependencies, retry policies, and options after construction', async () => {
      const deps = ['a'];
      const retry: RetryPolicy = { maxRetries: 1, delayMs: 0 };
      let bAttempts = 0;

      const tasks: TaskDefinition<string>[] = [
        {
          id: 'a',
          run: () => 'from-a',
        },
        {
          id: 'b',
          dependencies: deps,
          retry,
          run: ({ dependencies }) => {
            bAttempts += 1;

            if (bAttempts === 1) {
              throw new Error('transient');
            }

            return `${String(dependencies['a'])}->b`;
          },
        },
      ];

      const options: SchedulerOptions = {
        concurrency: 2,
        failureMode: 'fail-fast',
      };

      const scheduler = new DagScheduler(tasks, options);

      deps.push('nonexistent');
      retry.maxRetries = -5;
      retry.delayMs = -10;
      options.concurrency = 0;
      options.failureMode = 'invalid' as FailureMode;
      tasks.push(createTask(''));

      scheduler.validate();
      assert.deepEqual(scheduler.getTopologicalOrder(), ['a', 'b']);

      const result = await scheduler.run();
      assert.equal(result.success, true);
      assert.deepEqual(result.completionOrder, ['a', 'b']);
      assert.deepEqual(result.outcomes['b'], {
        taskId: 'b',
        status: 'succeeded',
        attempts: 2,
        value: 'from-a->b',
      });
    });
  });
});
