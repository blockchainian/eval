import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CycleError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
  ValidationError,
} from '../src/index.ts';
import type { FailureMode, SchedulerOptions, TaskDefinition } from '../src/index.ts';

interface InvalidCase {
  readonly name: string;
  readonly tasks: readonly TaskDefinition[];
  readonly options?: SchedulerOptions;
  readonly check: (error: unknown) => void;
}

const noop = (): undefined => undefined;

function task(id: string, dependsOn: readonly string[] = [], extra: Partial<TaskDefinition> = {}): TaskDefinition {
  return { id, dependsOn, run: noop, ...extra };
}

function captureThrown(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }

  return assert.fail('expected a validation error to be thrown');
}

async function captureRejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }

  return assert.fail('expected the promise to reject');
}

/** Replaces every task function with one that records its invocation. */
function recordInvocations(tasks: readonly TaskDefinition[]): { tasks: TaskDefinition[]; invoked: string[] } {
  const invoked: string[] = [];
  const recorded = tasks.map((definition) => ({
    ...definition,
    run: () => {
      invoked.push(definition.id);
    },
  }));

  return { tasks: recorded, invoked };
}

function expectConfigError(setting: string, value: unknown, taskId?: string): (error: unknown) => void {
  return (error) => {
    assert.ok(error instanceof InvalidConfigError, `expected InvalidConfigError, got ${String(error)}`);
    assert.equal(error.setting, setting);
    assert.equal(error.value, value);
    assert.equal(error.taskId, taskId);
  };
}

function expectDuplicate(taskId: string): (error: unknown) => void {
  return (error) => {
    assert.ok(error instanceof DuplicateTaskError, `expected DuplicateTaskError, got ${String(error)}`);
    assert.equal(error.taskId, taskId);
  };
}

function expectUnknownDependency(taskId: string, dependencyId: string): (error: unknown) => void {
  return (error) => {
    assert.ok(error instanceof UnknownDependencyError, `expected UnknownDependencyError, got ${String(error)}`);
    assert.equal(error.taskId, taskId);
    assert.equal(error.dependencyId, dependencyId);
  };
}

function expectCycle(cycle: readonly string[]): (error: unknown) => void {
  return (error) => {
    assert.ok(error instanceof CycleError, `expected CycleError, got ${String(error)}`);
    assert.deepEqual([...error.cycle], cycle);
  };
}

function withRetry(id: string, maxRetries: number, delayMs?: number): TaskDefinition {
  const retry = delayMs === undefined ? { maxRetries } : { maxRetries, delayMs };

  return task(id, [], { retry });
}

const INVALID_ID_CASES: readonly InvalidCase[] = [
  {
    name: 'empty ID',
    tasks: [task('a'), task('')],
    check: expectConfigError('id', ''),
  },
  {
    name: 'space-only ID',
    tasks: [task('   ')],
    check: expectConfigError('id', '   '),
  },
  {
    name: 'mixed-whitespace ID',
    tasks: [task(' \t\n ')],
    check: expectConfigError('id', ' \t\n '),
  },
  {
    name: 'non-string ID',
    tasks: [task(42 as unknown as string)],
    check: expectConfigError('id', 42),
  },
];

const INVALID_OPTION_CASES: readonly InvalidCase[] = [
  { name: 'concurrency 0', tasks: [task('a')], options: { concurrency: 0 }, check: expectConfigError('concurrency', 0) },
  { name: 'negative concurrency', tasks: [task('a')], options: { concurrency: -2 }, check: expectConfigError('concurrency', -2) },
  { name: 'fractional concurrency', tasks: [task('a')], options: { concurrency: 1.5 }, check: expectConfigError('concurrency', 1.5) },
  { name: 'NaN concurrency', tasks: [task('a')], options: { concurrency: NaN }, check: expectConfigError('concurrency', NaN) },
  {
    name: '-Infinity concurrency',
    tasks: [task('a')],
    options: { concurrency: -Infinity },
    check: expectConfigError('concurrency', -Infinity),
  },
  {
    name: 'unknown failure mode',
    tasks: [task('a')],
    options: { failureMode: 'fail-slow' as FailureMode },
    check: expectConfigError('failureMode', 'fail-slow'),
  },
  {
    name: 'empty failure mode',
    tasks: [task('a')],
    options: { failureMode: '' as FailureMode },
    check: expectConfigError('failureMode', ''),
  },
];

const INVALID_RETRY_CASES: readonly InvalidCase[] = [
  { name: 'negative maxRetries', tasks: [withRetry('a', -1)], check: expectConfigError('retry.maxRetries', -1, 'a') },
  { name: 'fractional maxRetries', tasks: [withRetry('a', 0.5)], check: expectConfigError('retry.maxRetries', 0.5, 'a') },
  { name: 'Infinity maxRetries', tasks: [withRetry('a', Infinity)], check: expectConfigError('retry.maxRetries', Infinity, 'a') },
  { name: 'NaN maxRetries', tasks: [withRetry('a', NaN)], check: expectConfigError('retry.maxRetries', NaN, 'a') },
  { name: 'negative delayMs', tasks: [withRetry('a', 1, -1)], check: expectConfigError('retry.delayMs', -1, 'a') },
  { name: 'NaN delayMs', tasks: [withRetry('a', 1, NaN)], check: expectConfigError('retry.delayMs', NaN, 'a') },
  { name: 'Infinity delayMs', tasks: [withRetry('a', 1, Infinity)], check: expectConfigError('retry.delayMs', Infinity, 'a') },
  {
    name: 'invalid retry on a later task names that task',
    tasks: [withRetry('a', 1, 10), withRetry('b', 2.5)],
    check: expectConfigError('retry.maxRetries', 2.5, 'b'),
  },
];

const DUPLICATE_CASES: readonly InvalidCase[] = [
  {
    name: 'repeated ID',
    tasks: [task('a'), task('b'), task('a')],
    check: expectDuplicate('a'),
  },
  {
    name: 'first ID whose second occurrence comes earliest',
    tasks: [task('a'), task('b'), task('b'), task('a')],
    check: expectDuplicate('b'),
  },
];

const UNKNOWN_DEPENDENCY_CASES: readonly InvalidCase[] = [
  {
    name: 'missing dependency',
    tasks: [task('a', ['missing'])],
    check: expectUnknownDependency('a', 'missing'),
  },
  {
    name: 'first missing dependency in task definition order',
    tasks: [task('b', ['a', 'y']), task('a', ['x'])],
    check: expectUnknownDependency('b', 'y'),
  },
  {
    name: 'first missing dependency in declaration order',
    tasks: [task('a'), task('b', ['a', 'z', 'y'])],
    check: expectUnknownDependency('b', 'z'),
  },
  {
    name: 'dependency IDs are case-sensitive',
    tasks: [task('a'), task('b', ['A'])],
    check: expectUnknownDependency('b', 'A'),
  },
];

const CYCLE_CASES: readonly InvalidCase[] = [
  {
    name: 'self-dependency',
    tasks: [task('a', ['a'])],
    check: expectCycle(['a', 'a']),
  },
  {
    name: 'self-dependency among valid tasks',
    tasks: [task('a'), task('b', ['a', 'b'])],
    check: expectCycle(['b', 'b']),
  },
  {
    name: 'two-node cycle',
    tasks: [task('b', ['a']), task('a', ['b'])],
    check: expectCycle(['a', 'b', 'a']),
  },
  {
    name: 'three-node cycle defined in reverse order',
    tasks: [task('c', ['a']), task('b', ['c']), task('a', ['b'])],
    check: expectCycle(['a', 'b', 'c', 'a']),
  },
  {
    name: 'cycle follows dependency direction, not ID order',
    tasks: [task('a', ['c']), task('c', ['b']), task('b', ['a'])],
    check: expectCycle(['a', 'c', 'b', 'a']),
  },
  {
    name: 'cycle rotated to its smallest ID even when found from a larger one',
    tasks: [task('z', ['y']), task('y', ['x']), task('x', ['z'])],
    check: expectCycle(['x', 'z', 'y', 'x']),
  },
  {
    name: 'cycle excludes the acyclic path leading into it',
    tasks: [task('a', ['m']), task('m', ['z']), task('z', ['m'])],
    check: expectCycle(['m', 'z', 'm']),
  },
  {
    name: 'cycle rotation uses JavaScript string order',
    tasks: [task('b', ['B']), task('B', ['b'])],
    check: expectCycle(['B', 'b', 'B']),
  },
];

const PRECEDENCE_CASES: readonly InvalidCase[] = [
  {
    name: 'concurrency before failure mode',
    tasks: [task('a')],
    options: { concurrency: 0, failureMode: 'nope' as FailureMode },
    check: expectConfigError('concurrency', 0),
  },
  {
    name: 'scheduler options before task settings',
    tasks: [task(''), withRetry('b', -1)],
    options: { failureMode: 'nope' as FailureMode },
    check: expectConfigError('failureMode', 'nope'),
  },
  {
    name: 'tasks are checked in definition order',
    tasks: [withRetry('a', -1), task('')],
    check: expectConfigError('retry.maxRetries', -1, 'a'),
  },
  {
    name: 'ID before retry on the same task',
    tasks: [task('', [], { retry: { maxRetries: -1 } })],
    check: expectConfigError('id', ''),
  },
  {
    name: 'maxRetries before delayMs on the same task',
    tasks: [withRetry('a', -1, -1)],
    check: expectConfigError('retry.maxRetries', -1, 'a'),
  },
  {
    name: 'every task setting before duplicate IDs',
    tasks: [task('a'), task('a'), task(' ')],
    check: expectConfigError('id', ' '),
  },
  {
    name: 'invalid retry on a duplicated task before the duplicate',
    tasks: [task('a'), withRetry('a', 1, NaN)],
    check: expectConfigError('retry.delayMs', NaN, 'a'),
  },
  {
    name: 'duplicate IDs before unknown dependencies',
    tasks: [task('a', ['missing']), task('b'), task('b')],
    check: expectDuplicate('b'),
  },
  {
    name: 'unknown dependencies before cycles',
    tasks: [task('a', ['b']), task('b', ['a']), task('c', ['missing'])],
    check: expectUnknownDependency('c', 'missing'),
  },
  {
    name: 'duplicate IDs before cycles',
    tasks: [task('a', ['a']), task('b'), task('b')],
    check: expectDuplicate('b'),
  },
];

const ALL_INVALID_CASES: readonly InvalidCase[] = [
  ...INVALID_ID_CASES,
  ...INVALID_OPTION_CASES,
  ...INVALID_RETRY_CASES,
  ...DUPLICATE_CASES,
  ...UNKNOWN_DEPENDENCY_CASES,
  ...CYCLE_CASES,
  ...PRECEDENCE_CASES,
];

/** One representative per error class, for the run()-level checks. */
const REPRESENTATIVE_CASES: readonly InvalidCase[] = [
  INVALID_ID_CASES[1]!,
  INVALID_OPTION_CASES[0]!,
  INVALID_RETRY_CASES[0]!,
  DUPLICATE_CASES[0]!,
  UNKNOWN_DEPENDENCY_CASES[0]!,
  CYCLE_CASES[3]!,
];

function describeInvalidCases(title: string, cases: readonly InvalidCase[]): void {
  describe(title, () => {
    for (const testCase of cases) {
      it(`rejects ${testCase.name}`, () => {
        const scheduler = new DagScheduler(testCase.tasks, testCase.options);

        const error = captureThrown(() => scheduler.topologicalOrder());

        assert.ok(error instanceof ValidationError, `expected a ValidationError, got ${String(error)}`);
        testCase.check(error);
      });
    }
  });
}

describe('validation', () => {
  describe('constructor', () => {
    it('never throws, even for an invalid graph and options', () => {
      for (const testCase of ALL_INVALID_CASES) {
        new DagScheduler(testCase.tasks, testCase.options);
      }
    });
  });

  describeInvalidCases('task IDs', INVALID_ID_CASES);
  describeInvalidCases('scheduler options', INVALID_OPTION_CASES);
  describeInvalidCases('retry policy', INVALID_RETRY_CASES);
  describeInvalidCases('duplicate IDs', DUPLICATE_CASES);
  describeInvalidCases('unknown dependencies', UNKNOWN_DEPENDENCY_CASES);
  describeInvalidCases('cycles', CYCLE_CASES);
  describeInvalidCases('precedence', PRECEDENCE_CASES);

  describe('valid boundaries', () => {
    const boundaries: readonly { name: string; tasks: readonly TaskDefinition[]; options?: SchedulerOptions }[] = [
      { name: 'concurrency Infinity', tasks: [task('a')], options: { concurrency: Infinity } },
      { name: 'concurrency 1', tasks: [task('a')], options: { concurrency: 1 } },
      { name: 'continue-on-error failure mode', tasks: [task('a')], options: { failureMode: 'continue-on-error' } },
      { name: 'explicit fail-fast', tasks: [task('a')], options: { failureMode: 'fail-fast' } },
      { name: 'maxRetries 0', tasks: [withRetry('a', 0)] },
      { name: 'omitted delayMs', tasks: [withRetry('a', 3)] },
      { name: 'delayMs 0', tasks: [withRetry('a', 1, 0)] },
      { name: 'ID with surrounding whitespace', tasks: [task(' a ')] },
      { name: 'repeated identical dependency', tasks: [task('a'), task('b', ['a', 'a'])] },
    ];

    for (const boundary of boundaries) {
      it(`accepts ${boundary.name}`, async () => {
        const { tasks, invoked } = recordInvocations(boundary.tasks);
        const scheduler = new DagScheduler(tasks, boundary.options);

        const order = scheduler.topologicalOrder();
        const result = await scheduler.run();

        assert.deepEqual(order, boundary.tasks.map((definition) => definition.id));
        assert.equal(result.success, true);
        assert.deepEqual(invoked, order);
      });
    }
  });

  describe('run() with an invalid graph', () => {
    for (const testCase of ALL_INVALID_CASES) {
      it(`rejects with the same error and invokes no task: ${testCase.name}`, async () => {
        const { tasks, invoked } = recordInvocations(testCase.tasks);
        const scheduler = new DagScheduler(tasks, testCase.options);

        const expected = captureThrown(() => scheduler.topologicalOrder());
        const error = await captureRejection(scheduler.run());

        assert.ok(error instanceof ValidationError);
        assert.equal(error.constructor, (expected as Error).constructor);
        assert.equal(error.message, (expected as Error).message);
        testCase.check(error);
        assert.deepEqual(invoked, []);
      });
    }

    for (const testCase of REPRESENTATIVE_CASES) {
      it(`still rejects when the scheduler signal is already aborted: ${testCase.name}`, async () => {
        const { tasks, invoked } = recordInvocations(testCase.tasks);
        const scheduler = new DagScheduler(tasks, { ...testCase.options, signal: AbortSignal.abort() });

        const error = await captureRejection(scheduler.run());

        assert.ok(error instanceof ValidationError);
        testCase.check(error);
        assert.deepEqual(invoked, []);
      });

      it(`still rejects when the run signal is already aborted: ${testCase.name}`, async () => {
        const { tasks, invoked } = recordInvocations(testCase.tasks);
        const scheduler = new DagScheduler(tasks, testCase.options);
        const controller = new AbortController();
        controller.abort();

        const error = await captureRejection(scheduler.run({ signal: controller.signal }));

        assert.ok(error instanceof ValidationError);
        testCase.check(error);
        assert.deepEqual(invoked, []);
      });
    }

    it('emits no lifecycle events', async () => {
      const events: unknown[] = [];
      const scheduler = new DagScheduler([task('a', ['a'])], { signal: AbortSignal.abort() });
      scheduler.subscribe((event) => {
        events.push(event);
      });

      await captureRejection(scheduler.run());

      assert.deepEqual(events, []);
    });
  });
});

describe('topological order', () => {
  it('is empty for an empty graph', () => {
    assert.deepEqual(new DagScheduler([]).topologicalOrder(), []);
  });

  it('breaks ties by smallest ID, not definition order', () => {
    const scheduler = new DagScheduler([task('c'), task('b'), task('a')]);

    assert.deepEqual(scheduler.topologicalOrder(), ['a', 'b', 'c']);
  });

  it('places every dependency before its dependents', () => {
    const scheduler = new DagScheduler([task('a', ['c']), task('b'), task('c')]);

    assert.deepEqual(scheduler.topologicalOrder(), ['b', 'c', 'a']);
  });

  it('lets a newly ready task beat a larger task that was ready earlier', () => {
    const scheduler = new DagScheduler([task('c'), task('b'), task('a', ['b'])]);

    assert.deepEqual(scheduler.topologicalOrder(), ['b', 'a', 'c']);
  });

  it('orders a diamond defined in reverse', () => {
    const scheduler = new DagScheduler([task('d', ['c', 'b']), task('c', ['a']), task('b', ['a']), task('a')]);

    assert.deepEqual(scheduler.topologicalOrder(), ['a', 'b', 'c', 'd']);
  });

  it('uses default JavaScript string comparison', () => {
    const scheduler = new DagScheduler([task('b'), task('a'), task('B'), task('A'), task('9'), task('10'), task('_')]);

    assert.deepEqual(scheduler.topologicalOrder(), ['10', '9', 'A', 'B', '_', 'a', 'b']);
  });

  it('treats repeated dependencies as one edge', () => {
    const scheduler = new DagScheduler([task('b', ['a', 'a', 'a']), task('a')]);

    assert.deepEqual(scheduler.topologicalOrder(), ['a', 'b']);
  });

  it('respects every edge in a larger graph', () => {
    const tasks = [
      task('deploy', ['test', 'build']),
      task('test', ['build', 'lint']),
      task('build', ['fetch']),
      task('lint', ['fetch']),
      task('fetch'),
      task('docs'),
      task('Notify', ['deploy', 'docs']),
    ];
    const scheduler = new DagScheduler(tasks);

    const order = scheduler.topologicalOrder();

    assert.deepEqual(order, ['docs', 'fetch', 'build', 'lint', 'test', 'deploy', 'Notify']);

    for (const definition of tasks) {
      for (const dependency of definition.dependsOn ?? []) {
        assert.ok(order.indexOf(dependency) < order.indexOf(definition.id), `${dependency} before ${definition.id}`);
      }
    }
  });

  it('is identical across calls and does not mutate the task definitions', () => {
    const tasks = [task('c', ['a']), task('b'), task('a')];
    const snapshot = tasks.map((definition) => ({ id: definition.id, dependsOn: [...(definition.dependsOn ?? [])] }));
    const scheduler = new DagScheduler(tasks);

    const first = scheduler.topologicalOrder();
    first.reverse();
    const second = scheduler.topologicalOrder();

    assert.deepEqual(second, ['a', 'b', 'c']);
    assert.deepEqual(
      tasks.map((definition) => ({ id: definition.id, dependsOn: [...(definition.dependsOn ?? [])] })),
      snapshot,
    );
  });
});
