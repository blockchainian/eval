import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  CycleError,
  DagScheduler,
  DuplicateTaskError,
  GraphValidationError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from '../src/index.ts';
import type { FailureMode, RetryPolicy, SchedulerOptions, TaskDefinition } from '../src/index.ts';

const ERROR_CLASSES = [InvalidConfigurationError, DuplicateTaskError, UnknownDependencyError, CycleError] as const;

function task(id: string, dependsOn: readonly string[] = [], retry?: RetryPolicy): TaskDefinition {
  return { id, dependsOn, retry, run: () => id };
}

/** Builds tasks whose invocations are recorded in `calls`. */
function trackedTasks(calls: string[], specs: ReadonlyArray<readonly [string, readonly string[]]>): TaskDefinition[] {
  return specs.map(([id, dependsOn]) => ({
    id,
    dependsOn,
    run: () => {
      calls.push(id);
      return id;
    },
  }));
}

function catchValidationError(tasks: readonly TaskDefinition[], options?: SchedulerOptions): unknown {
  const scheduler = new DagScheduler(tasks, options);

  try {
    scheduler.validate();
  } catch (error) {
    return error;
  }

  return assert.fail('expected validate() to throw');
}

function expectInvalidConfiguration(
  tasks: readonly TaskDefinition[],
  options: SchedulerOptions | undefined,
  setting: string,
  taskId?: string,
): InvalidConfigurationError {
  const error = catchValidationError(tasks, options);

  assert.ok(error instanceof InvalidConfigurationError, `expected InvalidConfigurationError, got ${String(error)}`);
  assert.equal(error.setting, setting);
  assert.equal(error.taskId, taskId);
  return error;
}

function expectCycle(tasks: readonly TaskDefinition[]): readonly string[] {
  const error = catchValidationError(tasks);

  assert.ok(error instanceof CycleError, `expected CycleError, got ${String(error)}`);
  return error.cycle;
}

/**
 * Asserts that `cycle` starts and ends with the same task, visits no task twice
 * in between, and follows real dependency edges in one consistent direction.
 */
function assertIsCycle(cycle: readonly string[], tasks: readonly TaskDefinition[]): void {
  const dependsOn = new Map(tasks.map((definition) => [definition.id, new Set(definition.dependsOn ?? [])]));

  assert.ok(cycle.length >= 2, `cycle too short: ${cycle.join(' -> ')}`);
  assert.equal(cycle[0], cycle[cycle.length - 1]);

  const interior = cycle.slice(0, -1);
  assert.equal(new Set(interior).size, interior.length, `cycle repeats a task: ${cycle.join(' -> ')}`);

  const pairs = interior.map((from, index) => [from, cycle[index + 1]!] as const);
  const forward = pairs.every(([from, to]) => dependsOn.get(from)?.has(to) === true);
  const backward = pairs.every(([from, to]) => dependsOn.get(to)?.has(from) === true);
  assert.ok(forward || backward, `not a dependency cycle: ${cycle.join(' -> ')}`);
}

describe('graph validation errors', () => {
  describe('task IDs', () => {
    it('rejects an empty ID as invalid configuration of the id setting', () => {
      const error = expectInvalidConfiguration([task('a'), task('')], undefined, 'id');

      assert.equal(error.taskId, undefined);
    });

    it('rejects whitespace-only IDs', () => {
      for (const id of [' ', '   ', '\t', '\n', ' \t\n ']) {
        expectInvalidConfiguration([task(id)], undefined, 'id');
      }
    });

    it('accepts IDs that contain surrounding whitespace around other characters', () => {
      const scheduler = new DagScheduler([task(' a '), task('b', [' a '])]);

      assert.deepEqual(scheduler.validate(), [' a ', 'b']);
    });

    it('rejects a duplicate ID and reports it', () => {
      const error = catchValidationError([task('a'), task('b'), task('a')]);

      assert.ok(error instanceof DuplicateTaskError);
      assert.equal(error.taskId, 'a');
    });
  });

  describe('dependencies', () => {
    it('rejects an unknown dependency and reports the task and the missing dependency', () => {
      const error = catchValidationError([task('a'), task('b', ['a', 'missing'])]);

      assert.ok(error instanceof UnknownDependencyError);
      assert.equal(error.taskId, 'b');
      assert.equal(error.dependencyId, 'missing');
    });

    it('treats dependency IDs as case-sensitive', () => {
      const error = catchValidationError([task('a'), task('b', ['A'])]);

      assert.ok(error instanceof UnknownDependencyError);
      assert.equal(error.taskId, 'b');
      assert.equal(error.dependencyId, 'A');
    });
  });

  describe('cycles', () => {
    it('reports a self-dependency as a cycle of one task', () => {
      assert.deepEqual(expectCycle([task('a', ['a'])]), ['a', 'a']);
    });

    it('reports a self-dependency among otherwise valid tasks', () => {
      assert.deepEqual(expectCycle([task('x'), task('a', ['x', 'a']), task('y', ['a'])]), ['a', 'a']);
    });

    it('reports a two-task cycle', () => {
      const tasks = [task('a', ['b']), task('b', ['a'])];
      const cycle = expectCycle(tasks);

      assert.equal(cycle.length, 3);
      assert.deepEqual(new Set(cycle), new Set(['a', 'b']));
      assertIsCycle(cycle, tasks);
    });

    it('reports a multi-task cycle as a closed walk along dependency edges', () => {
      const tasks = [task('a', ['c']), task('b', ['a']), task('c', ['b'])];
      const cycle = expectCycle(tasks);

      assert.equal(cycle.length, 4);
      assert.deepEqual(new Set(cycle), new Set(['a', 'b', 'c']));
      assertIsCycle(cycle, tasks);
    });

    it('reports only the tasks on the cycle, not tasks that merely lead into it', () => {
      const tasks = [
        task('root'),
        task('a', ['root', 'd']),
        task('b', ['a']),
        task('c', ['b']),
        task('d', ['c']),
        task('tail', ['b']),
      ];
      const cycle = expectCycle(tasks);

      assert.equal(cycle.length, 5);
      assert.deepEqual(new Set(cycle), new Set(['a', 'b', 'c', 'd']));
      assertIsCycle(cycle, tasks);
    });
  });

  describe('scheduler options', () => {
    it('rejects concurrency values that are not Infinity or a positive integer', () => {
      for (const concurrency of [0, -1, -Infinity, 1.5, 0.5, NaN]) {
        const error = expectInvalidConfiguration([task('a')], { concurrency }, 'concurrency');

        assert.equal(error.taskId, undefined);
      }
    });

    it('rejects an unknown failure mode', () => {
      for (const failureMode of ['fast', 'FAIL-FAST', ''] as unknown as FailureMode[]) {
        expectInvalidConfiguration([task('a')], { failureMode }, 'failureMode');
      }
    });
  });

  describe('retry policies', () => {
    it('rejects maxRetries that is negative, fractional or not finite', () => {
      for (const maxRetries of [-1, 1.5, Infinity, NaN]) {
        expectInvalidConfiguration([task('a'), task('b', [], { maxRetries })], undefined, 'retry.maxRetries', 'b');
      }
    });

    it('rejects delayMs that is negative or not finite', () => {
      for (const delayMs of [-1, NaN, Infinity]) {
        expectInvalidConfiguration([task('a', [], { maxRetries: 1, delayMs })], undefined, 'retry.delayMs', 'a');
      }
    });
  });

  describe('error types', () => {
    const cases: ReadonlyArray<readonly [string, () => unknown, (typeof ERROR_CLASSES)[number]]> = [
      ['invalid configuration', () => catchValidationError([task(' ')]), InvalidConfigurationError],
      ['duplicate task', () => catchValidationError([task('a'), task('a')]), DuplicateTaskError],
      ['unknown dependency', () => catchValidationError([task('a', ['b'])]), UnknownDependencyError],
      ['cycle', () => catchValidationError([task('a', ['a'])]), CycleError],
    ];

    for (const [label, produce, expected] of cases) {
      it(`raises a ${label} error that is a GraphValidationError and no other subclass`, () => {
        const error = produce();

        assert.ok(error instanceof Error);
        assert.ok(error instanceof GraphValidationError);
        assert.ok(error instanceof expected);
        assert.equal(error.name, expected.name);
        assert.ok(error.message.length > 0);

        for (const other of ERROR_CLASSES) {
          if (other !== expected) {
            assert.ok(!(error instanceof other), `${expected.name} must not be an instance of ${other.name}`);
          }
        }
      });
    }
  });
});

describe('valid configuration boundaries', () => {
  it('accepts unbounded and minimal concurrency', () => {
    for (const concurrency of [Infinity, 1, 2]) {
      assert.deepEqual(new DagScheduler([task('a')], { concurrency }).validate(), ['a']);
    }
  });

  it('accepts both failure modes and omitted options', () => {
    for (const failureMode of ['fail-fast', 'continue-on-error'] as const) {
      assert.deepEqual(new DagScheduler([task('a')], { failureMode }).validate(), ['a']);
    }

    assert.deepEqual(new DagScheduler([task('a')]).validate(), ['a']);
  });

  it('accepts zero retries, an omitted delay and a zero delay', () => {
    const scheduler = new DagScheduler([
      task('a', [], { maxRetries: 0 }),
      task('b', [], { maxRetries: 2 }),
      task('c', [], { maxRetries: 1, delayMs: 0 }),
      task('d', [], { maxRetries: 1, delayMs: 2.5 }),
    ]);

    assert.deepEqual(scheduler.validate(), ['a', 'b', 'c', 'd']);
  });

  it('accepts an empty graph', () => {
    assert.deepEqual(new DagScheduler([]).validate(), []);
  });
});

describe('run() on an invalid graph', () => {
  const invalidGraphs: ReadonlyArray<
    readonly [string, ReadonlyArray<readonly [string, readonly string[]]>, SchedulerOptions, Function]
  > = [
    ['a cycle', [['ok', []], ['a', ['b']], ['b', ['a']]], {}, CycleError],
    ['an unknown dependency', [['ok', []], ['a', ['ghost']]], {}, UnknownDependencyError],
    ['a duplicate ID', [['ok', []], ['ok', []]], {}, DuplicateTaskError],
    ['an invalid option', [['ok', []]], { concurrency: 0 }, InvalidConfigurationError],
  ];

  for (const [label, specs, options, expected] of invalidGraphs) {
    it(`returns a rejected promise for ${label} without invoking any task`, async () => {
      const calls: string[] = [];
      const scheduler = new DagScheduler(trackedTasks(calls, specs), options);

      const result = scheduler.run();

      assert.ok(result instanceof Promise);
      await assert.rejects(result, expected);
      assert.deepEqual(calls, []);
    });
  }

  it('rejects with the validation error even if the scheduler signal is already aborted', async () => {
    const calls: string[] = [];
    const scheduler = new DagScheduler(trackedTasks(calls, [['ok', []], ['a', ['a']]]), {
      signal: AbortSignal.abort(),
    });

    await assert.rejects(scheduler.run(), CycleError);
    assert.deepEqual(calls, []);
  });

  it('rejects with the validation error even if the run signal is already aborted', async () => {
    const calls: string[] = [];
    const scheduler = new DagScheduler(trackedTasks(calls, [['ok', []], ['a', ['missing']]]));

    await assert.rejects(scheduler.run({ signal: AbortSignal.abort() }), UnknownDependencyError);
    assert.deepEqual(calls, []);
  });

  it('emits no lifecycle events', async () => {
    const events: unknown[] = [];
    const scheduler = new DagScheduler(trackedTasks([], [['ok', []], ['a', ['b']], ['b', ['a']]]));
    scheduler.subscribe((event) => {
      events.push(event);
    });

    await assert.rejects(scheduler.run(), CycleError);
    assert.deepEqual(events, []);
  });
});

describe('validate() topological order', () => {
  it('places every dependency before its dependents regardless of declaration order', () => {
    const scheduler = new DagScheduler([task('d', ['c']), task('c', ['b']), task('b', ['a']), task('a')]);

    assert.deepEqual(scheduler.validate(), ['a', 'b', 'c', 'd']);
  });

  it('orders independent tasks by ascending ID', () => {
    const scheduler = new DagScheduler([task('c'), task('a'), task('b')]);

    assert.deepEqual(scheduler.validate(), ['a', 'b', 'c']);
  });

  it('picks the smallest ready ID at every step, including newly released tasks', () => {
    const scheduler = new DagScheduler([task('c'), task('b', ['a']), task('a'), task('d', ['c'])]);

    assert.deepEqual(scheduler.validate(), ['a', 'b', 'c', 'd']);
  });

  it('orders a diamond deterministically', () => {
    const scheduler = new DagScheduler([
      task('sink', ['right', 'left']),
      task('right', ['source']),
      task('left', ['source']),
      task('source'),
    ]);

    assert.deepEqual(scheduler.validate(), ['source', 'left', 'right', 'sink']);
  });

  it('breaks ties with JavaScript string comparison, not locale or numeric order', () => {
    const scheduler = new DagScheduler([task('b'), task('a'), task('B'), task('A'), task('9'), task('10'), task('_')]);

    assert.deepEqual(scheduler.validate(), ['10', '9', 'A', 'B', '_', 'a', 'b']);
  });

  it('applies case-sensitive tie-breaking after dependencies are satisfied', () => {
    const scheduler = new DagScheduler([task('a', ['root']), task('B', ['root']), task('root')]);

    assert.deepEqual(scheduler.validate(), ['root', 'B', 'a']);
  });

  it('returns the same order for every permutation of the declarations', () => {
    const definitions = [task('a'), task('b', ['a']), task('c', ['a']), task('d', ['b', 'c'])];
    const expected = ['a', 'b', 'c', 'd'];
    const permutations = [
      definitions,
      [...definitions].reverse(),
      [definitions[2]!, definitions[0]!, definitions[3]!, definitions[1]!],
    ];

    for (const permutation of permutations) {
      assert.deepEqual(new DagScheduler(permutation).validate(), expected);
    }
  });

  it('ignores repeated dependency IDs', () => {
    const withDuplicates = new DagScheduler([task('c', ['a', 'b', 'a', 'a']), task('b', ['a', 'a']), task('a')]);
    const withoutDuplicates = new DagScheduler([task('c', ['a', 'b']), task('b', ['a']), task('a')]);

    assert.deepEqual(withDuplicates.validate(), ['a', 'b', 'c']);
    assert.deepEqual(withDuplicates.validate(), withoutDuplicates.validate());
  });

  it('returns the same order on repeated calls', () => {
    const scheduler = new DagScheduler([task('z'), task('y', ['z']), task('x')]);

    const first = scheduler.validate();
    const second = scheduler.validate();

    assert.deepEqual(first, ['x', 'z', 'y']);
    assert.deepEqual(second, first);
  });
});
