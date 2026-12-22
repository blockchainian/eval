import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  SchedulerValidationError,
  TaskScheduler,
  UnknownDependencyError,
} from '../src/index.ts';
import type {
  ConfigurationSetting,
  FailureMode,
  RetryPolicy,
  TaskDefinition,
} from '../src/index.ts';

function defineTask(id: string, dependencies: string[] = []): TaskDefinition {
  return { id, dependencies, run: () => id };
}

function assertInvalidSetting(scheduler: TaskScheduler, setting: ConfigurationSetting): void {
  assert.throws(
    () => scheduler.validate(),
    (error: unknown) => error instanceof InvalidConfigurationError && error.setting === setting,
  );
}

describe('configuration validation', () => {
  for (const taskId of ['', ' ', '\t\n']) {
    it(`rejects the task ID ${JSON.stringify(taskId)}`, () => {
      assertInvalidSetting(new TaskScheduler([defineTask(taskId)]), 'task.id');
    });
  }

  for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
    it(`rejects a concurrency of ${concurrency}`, () => {
      assertInvalidSetting(new TaskScheduler([], { concurrency }), 'concurrency');
    });
  }

  for (const concurrency of [1, 8, Infinity]) {
    it(`accepts a concurrency of ${concurrency}`, () => {
      new TaskScheduler([], { concurrency }).validate();
    });
  }

  it('rejects an unknown failure mode', () => {
    const failureMode = 'ignore' as FailureMode;

    assertInvalidSetting(new TaskScheduler([], { failureMode }), 'failureMode');
  });

  const invalidRetryPolicies: [RetryPolicy, ConfigurationSetting][] = [
    [{ maxRetries: -1 }, 'retry.maxRetries'],
    [{ maxRetries: 0.5 }, 'retry.maxRetries'],
    [{ maxRetries: Infinity }, 'retry.maxRetries'],
    [{ maxRetries: NaN }, 'retry.maxRetries'],
    [{ maxRetries: 1, delayMs: -1 }, 'retry.delayMs'],
    [{ maxRetries: 1, delayMs: Infinity }, 'retry.delayMs'],
    [{ maxRetries: 1, delayMs: NaN }, 'retry.delayMs'],
  ];

  for (const [retry, setting] of invalidRetryPolicies) {
    it(`rejects maxRetries ${retry.maxRetries} with delayMs ${retry.delayMs}`, () => {
      assertInvalidSetting(new TaskScheduler([{ ...defineTask('a'), retry }]), setting);
    });
  }

  it('identifies the task that owns an invalid retry policy', () => {
    const scheduler = new TaskScheduler([{ ...defineTask('a'), retry: { maxRetries: -1 } }]);

    assert.throws(
      () => scheduler.validate(),
      (error: unknown) => error instanceof InvalidConfigurationError && error.taskId === 'a',
    );
  });
});

describe('graph validation', () => {
  it('identifies a duplicate task ID', () => {
    const scheduler = new TaskScheduler([defineTask('a'), defineTask('b'), defineTask('a')]);

    assert.throws(
      () => scheduler.validate(),
      (error: unknown) => error instanceof DuplicateTaskError && error.taskId === 'a',
    );
  });

  it('identifies an unknown dependency and the task declaring it', () => {
    const scheduler = new TaskScheduler([defineTask('a', ['missing'])]);

    assert.throws(
      () => scheduler.validate(),
      (error: unknown) =>
        error instanceof UnknownDependencyError &&
        error.taskId === 'a' &&
        error.dependencyId === 'missing',
    );
  });

  const cyclicGraphs: [string, TaskDefinition[], string[]][] = [
    ['a self-dependency', [defineTask('a', ['a'])], ['a', 'a']],
    ['a two-task cycle', [defineTask('a', ['b']), defineTask('b', ['a'])], ['a', 'b', 'a']],
    [
      'only the cycle, without the tasks around it',
      [
        defineTask('a-dependent', ['b']),
        defineTask('b', ['root', 'c']),
        defineTask('c', ['d']),
        defineTask('d', ['b']),
        defineTask('root'),
      ],
      ['b', 'c', 'd', 'b'],
    ],
  ];

  for (const [name, definitions, expectedCycle] of cyclicGraphs) {
    it(`reports ${name}`, () => {
      const scheduler = new TaskScheduler(definitions);

      assert.throws(
        () => scheduler.validate(),
        (error: unknown) => {
          assert.ok(error instanceof DependencyCycleError);
          assert.deepEqual(error.cycle, expectedCycle);
          return true;
        },
      );
    });
  }

  it('fails a run before any task starts, even when already cancelled', async () => {
    let invocationCount = 0;
    const scheduler = new TaskScheduler(
      [
        { id: 'valid', run: () => (invocationCount += 1) },
        { id: 'invalid', dependencies: ['missing'], run: () => (invocationCount += 1) },
      ],
      { signal: AbortSignal.abort() },
    );

    await assert.rejects(scheduler.run(), SchedulerValidationError);
    assert.equal(invocationCount, 0);
  });
});

describe('topological order', () => {
  it('breaks ties by standard string comparison, whatever the declaration order', () => {
    const scheduler = new TaskScheduler([
      defineTask('b'),
      defineTask('a', ['z']),
      defineTask('z'),
      defineTask('B'),
      defineTask('10'),
      defineTask('9'),
    ]);

    assert.deepEqual(scheduler.getTopologicalOrder(), ['10', '9', 'B', 'b', 'z', 'a']);
  });

  it('considers a task released by the previous one before larger ready tasks', () => {
    const scheduler = new TaskScheduler([
      defineTask('c'),
      defineTask('b', ['a']),
      defineTask('a'),
    ]);

    assert.deepEqual(scheduler.getTopologicalOrder(), ['a', 'b', 'c']);
  });

  it('throws for an invalid graph', () => {
    const scheduler = new TaskScheduler([defineTask('a', ['a'])]);

    assert.throws(() => scheduler.getTopologicalOrder(), DependencyCycleError);
  });
});
