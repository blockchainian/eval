import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DagScheduler,
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from '../src/index.ts';
import type { DagSchedulerOptions, FailureMode, RetryPolicy, TaskDefinition } from '../src/index.ts';

function createTask(id: string, dependencies: string[] = []): TaskDefinition {
  return { id, dependencies, run: () => id };
}

describe('graph validation', () => {
  describe('configuration', () => {
    const invalidSchedulerOptions: [string, DagSchedulerOptions, string][] = [
      ...[0, -1, 1.5, NaN, -Infinity].map((concurrency): [string, DagSchedulerOptions, string] => [
        `concurrency ${concurrency}`,
        { concurrency },
        'concurrency',
      ]),
      ['unknown failure mode', { failureMode: 'explode' as FailureMode }, 'failureMode'],
    ];
    for (const [caseName, options, setting] of invalidSchedulerOptions) {
      it(`rejects ${caseName}`, () => {
        const scheduler = new DagScheduler([], options);

        assert.throws(
          () => scheduler.getTopologicalOrder(),
          (error) => error instanceof InvalidConfigurationError && error.setting === setting,
        );
      });
    }

    for (const id of ['', ' \t\n']) {
      it(`rejects task ID ${JSON.stringify(id)}`, () => {
        const scheduler = new DagScheduler([createTask(id)]);

        assert.throws(
          () => scheduler.getTopologicalOrder(),
          (error) => error instanceof InvalidConfigurationError && error.setting === 'id' && error.taskId === id,
        );
      });
    }

    const invalidRetryPolicies: [RetryPolicy, string][] = [
      [{ maxRetries: -1 }, 'retry.maxRetries'],
      [{ maxRetries: 0.5 }, 'retry.maxRetries'],
      [{ maxRetries: Infinity }, 'retry.maxRetries'],
      [{ maxRetries: NaN }, 'retry.maxRetries'],
      [{ maxRetries: 1, delayMs: -1 }, 'retry.delayMs'],
      [{ maxRetries: 1, delayMs: Infinity }, 'retry.delayMs'],
      [{ maxRetries: 1, delayMs: NaN }, 'retry.delayMs'],
      [null as unknown as RetryPolicy, 'retry'],
    ];
    for (const [retry, setting] of invalidRetryPolicies) {
      const policyText = retry === null ? 'null' : `${retry.maxRetries}/${retry.delayMs}`;

      it(`rejects retry policy ${policyText}`, () => {
        const scheduler = new DagScheduler([{ ...createTask('a'), retry }]);

        assert.throws(
          () => scheduler.getTopologicalOrder(),
          (error) => error instanceof InvalidConfigurationError && error.setting === setting && error.taskId === 'a',
        );
      });
    }
  });

  describe('structure', () => {
    it('identifies a duplicate task ID', () => {
      const scheduler = new DagScheduler([createTask('a'), createTask('b'), createTask('a')]);

      assert.throws(
        () => scheduler.getTopologicalOrder(),
        (error) => error instanceof DuplicateTaskError && error.taskId === 'a',
      );
    });

    it('identifies an unknown dependency and the task declaring it', () => {
      const scheduler = new DagScheduler([createTask('a', ['missing'])]);

      assert.throws(
        () => scheduler.getTopologicalOrder(),
        (error) =>
          error instanceof UnknownDependencyError && error.taskId === 'a' && error.dependencyId === 'missing',
      );
    });

    const cyclicGraphs: [string, TaskDefinition[], string[]][] = [
      ['self-dependency', [createTask('a', ['a'])], ['a', 'a']],
      ['two-task cycle', [createTask('b', ['a']), createTask('a', ['b'])], ['a', 'b', 'a']],
      [
        'cycle surrounded by acyclic tasks',
        [
          createTask('after', ['c']),
          createTask('before'),
          createTask('c', ['a']),
          createTask('a', ['before', 'b']),
          createTask('b', ['c']),
        ],
        ['a', 'b', 'c', 'a'],
      ],
    ];
    for (const [caseName, definitions, expectedCycle] of cyclicGraphs) {
      it(`reports the sequence of a ${caseName}`, () => {
        const scheduler = new DagScheduler(definitions);

        assert.throws(
          () => scheduler.getTopologicalOrder(),
          (error) => {
            assert.ok(error instanceof DependencyCycleError);
            assert.deepEqual(error.cycle, expectedCycle);
            return true;
          },
        );
      });
    }
  });

  it('rejects a run before invoking any task, even when already cancelled', async () => {
    let invocationCount = 0;
    const countInvocation = (): void => {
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

describe('topological order', () => {
  it('is empty for an empty graph', () => {
    assert.deepEqual(new DagScheduler([]).getTopologicalOrder(), []);
  });

  it('breaks ties by standard string comparison', () => {
    const taskIds = ['b', 'a10', 'B', 'a2', 'é', '_', 'a'];
    const scheduler = new DagScheduler(taskIds.map((taskId) => createTask(taskId)));

    assert.deepEqual(scheduler.getTopologicalOrder(), ['B', '_', 'a', 'a10', 'a2', 'b', 'é']);
  });

  it('prefers a newly unblocked smaller ID over larger ready IDs', () => {
    const scheduler = new DagScheduler([
      createTask('z'),
      createTask('a', ['m']),
      createTask('m'),
      createTask('b', ['z', 'z']),
    ]);

    assert.deepEqual(scheduler.getTopologicalOrder(), ['m', 'a', 'z', 'b']);
  });

  it('handles a very deep graph', () => {
    const taskCount = 50_000;
    const definitions = Array.from({ length: taskCount }, (_, index) =>
      createTask(`${index}`, index === 0 ? [] : [`${index - 1}`]),
    );

    const order = new DagScheduler(definitions).getTopologicalOrder();

    assert.equal(order.length, taskCount);
    assert.equal(order.at(-1), `${taskCount - 1}`);
  });
});
