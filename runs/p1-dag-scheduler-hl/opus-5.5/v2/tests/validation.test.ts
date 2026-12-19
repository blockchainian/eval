import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ConfigurationError,
  CycleError,
  DuplicateTaskError,
  Scheduler,
  UnknownDependencyError,
  ValidationError,
  topologicalOrder,
} from '../src/index.ts';
import type { RetryPolicy, SchedulerOptions, TaskDefinition } from '../src/index.ts';
import { deepFreeze, matchError, noop } from './helpers.ts';

type Graph = Record<string, readonly string[]>;

function buildTasks(graph: Graph, run: TaskDefinition['run'] = noop): TaskDefinition[] {
  return Object.entries(graph).map(([id, dependsOn]) => ({ id, dependsOn, run }));
}

function withRetry(retry: RetryPolicy): TaskDefinition[] {
  return [{ id: 'a', retry, run: noop }];
}

interface ErrorCase {
  readonly name: string;
  readonly tasks: TaskDefinition[];
  readonly errorClass: abstract new (...args: never[]) => Error;
  readonly fields: Record<string, unknown>;
}

const graphErrorCases: readonly ErrorCase[] = [
  { name: 'empty ID', tasks: [{ id: '', run: noop }], errorClass: ConfigurationError, fields: { setting: 'id' } },
  {
    name: 'whitespace-only ID',
    tasks: [{ id: ' \t\n', run: noop }],
    errorClass: ConfigurationError,
    fields: { setting: 'id' },
  },
  {
    name: 'duplicate ID',
    tasks: buildTasks({ a: [], b: [] }).concat({ id: 'a', run: noop }),
    errorClass: DuplicateTaskError,
    fields: { taskId: 'a' },
  },
  {
    name: 'unknown dependency',
    tasks: buildTasks({ a: [], b: ['a', 'missing'] }),
    errorClass: UnknownDependencyError,
    fields: { taskId: 'b', dependencyId: 'missing' },
  },
  {
    name: 'self-dependency',
    tasks: buildTasks({ a: ['a'] }),
    errorClass: CycleError,
    fields: { cycle: ['a', 'a'] },
  },
  {
    name: 'two-node cycle',
    tasks: buildTasks({ b: ['a'], a: ['b'] }),
    errorClass: CycleError,
    fields: { cycle: ['a', 'b', 'a'] },
  },
  {
    name: 'three-node cycle a -> b -> c -> a',
    tasks: buildTasks({ c: ['a'], b: ['c'], a: ['b'] }),
    errorClass: CycleError,
    fields: { cycle: ['a', 'b', 'c', 'a'] },
  },
  {
    name: 'three-node cycle a -> c -> b -> a',
    tasks: buildTasks({ b: ['a'], c: ['b'], a: ['c'] }),
    errorClass: CycleError,
    fields: { cycle: ['a', 'c', 'b', 'a'] },
  },
  {
    name: 'cycle reached through acyclic tasks',
    tasks: buildTasks({ root: [], x: ['root', 'n'], n: ['m'], m: ['p'], p: ['n'] }),
    errorClass: CycleError,
    fields: { cycle: ['m', 'p', 'n', 'm'] },
  },
  ...(
    [
      ['negative maxRetries', { maxRetries: -1 }],
      ['fractional maxRetries', { maxRetries: 1.5 }],
      ['NaN maxRetries', { maxRetries: Number.NaN }],
      ['infinite maxRetries', { maxRetries: Number.POSITIVE_INFINITY }],
      ['negative delayMs', { maxRetries: 1, delayMs: -1 }],
      ['NaN delayMs', { maxRetries: 1, delayMs: Number.NaN }],
      ['infinite delayMs', { maxRetries: 1, delayMs: Number.POSITIVE_INFINITY }],
    ] as const
  ).map(
    ([name, retry]): ErrorCase => ({
      name: `retry policy with ${name}`,
      tasks: withRetry(retry),
      errorClass: ConfigurationError,
      fields: { setting: 'retry', taskId: 'a' },
    }),
  ),
];

const optionErrorCases: ReadonlyArray<{ readonly name: string; readonly options: SchedulerOptions; readonly setting: string }> = [
  ...[0, -1, 1.5, Number.NaN, Number.NEGATIVE_INFINITY].map((concurrency) => ({
    name: `concurrency ${concurrency}`,
    options: { concurrency },
    setting: 'concurrency',
  })),
  {
    name: 'unknown failure mode',
    options: { failureMode: 'stop-sometimes' as unknown as SchedulerOptions['failureMode'] },
    setting: 'failureMode',
  },
];

describe('topologicalOrder', () => {
  describe('ordering', () => {
    const cases: ReadonlyArray<{ readonly name: string; readonly graph: Graph; readonly expected: readonly string[] }> = [
      { name: 'empty graph', graph: {}, expected: [] },
      { name: 'independent tasks sort by ID', graph: { c: [], a: [], b: [] }, expected: ['a', 'b', 'c'] },
      { name: 'linear chain', graph: { c: ['b'], b: ['a'], a: [] }, expected: ['a', 'b', 'c'] },
      { name: 'diamond', graph: { d: ['b', 'c'], c: ['a'], b: ['a'], a: [] }, expected: ['a', 'b', 'c', 'd'] },
      {
        name: 'newly ready task competes with older ready tasks',
        graph: { x: [], a: ['x'], b: [], m: ['b'] },
        expected: ['b', 'm', 'x', 'a'],
      },
      {
        name: 'plain string comparison rather than locale or numeric order',
        graph: { a: [], B: [], '9': [], '10': [], _: [] },
        expected: ['10', '9', 'B', '_', 'a'],
      },
      { name: 'repeated dependency IDs', graph: { b: ['a', 'a', 'a'], a: [] }, expected: ['a', 'b'] },
    ];

    for (const { name, graph, expected } of cases) {
      it(name, () => {
        assert.deepEqual(topologicalOrder(buildTasks(graph)), expected);
      });
    }

    it('does not mutate the task definitions', () => {
      const tasks = deepFreeze(buildTasks({ c: ['b', 'a'], b: ['a'], a: [] }));

      assert.deepEqual(topologicalOrder(tasks), ['a', 'b', 'c']);
      assert.deepEqual(
        tasks.map((task) => [task.id, task.dependsOn]),
        [
          ['c', ['b', 'a']],
          ['b', ['a']],
          ['a', []],
        ],
      );
    });

    it('accepts boundary retry policies', () => {
      const retries: RetryPolicy[] = [{ maxRetries: 0 }, { maxRetries: 0, delayMs: 0 }, { maxRetries: 3, delayMs: 2.5 }];

      for (const retry of retries) {
        assert.deepEqual(topologicalOrder(withRetry(retry)), ['a']);
      }
    });
  });

  describe('validation errors', () => {
    for (const { name, tasks, errorClass, fields } of graphErrorCases) {
      it(`rejects ${name}`, () => {
        assert.throws(() => topologicalOrder(tasks), matchError(errorClass, fields));
        assert.throws(() => topologicalOrder(tasks), ValidationError);
      });
    }
  });
});

describe('Scheduler validation', () => {
  it('does not validate in the constructor', () => {
    const scheduler = new Scheduler(buildTasks({ a: ['a'] }), { concurrency: 0 });

    assert.ok(scheduler instanceof Scheduler);
  });

  it('accepts valid concurrency limits', async () => {
    for (const concurrency of [1, 3, Number.POSITIVE_INFINITY]) {
      const summary = await new Scheduler(buildTasks({ a: [] }), { concurrency }).run();
      assert.equal(summary.success, true);
    }
  });

  describe('run rejects invalid graphs without invoking any task', () => {
    for (const { name, tasks, errorClass, fields } of graphErrorCases) {
      it(name, async () => {
        let invocations = 0;
        const counted = tasks.map((task) => ({
          ...task,
          run: () => {
            invocations += 1;
          },
        }));
        const extra: TaskDefinition = {
          id: 'zz-valid',
          run: () => {
            invocations += 1;
          },
        };

        await assert.rejects(new Scheduler([extra, ...counted]).run(), matchError(errorClass, fields));
        assert.equal(invocations, 0);
      });
    }
  });

  describe('run rejects invalid options', () => {
    for (const { name, options, setting } of optionErrorCases) {
      it(name, async () => {
        let invocations = 0;
        const tasks = buildTasks({ a: [] }, () => {
          invocations += 1;
        });

        await assert.rejects(new Scheduler(tasks, options).run(), matchError(ConfigurationError, { setting }));
        assert.equal(invocations, 0);
      });
    }

    it('validates options before the task graph', async () => {
      await assert.rejects(
        new Scheduler(buildTasks({ a: ['a'] }), { concurrency: 0 }).run(),
        matchError(ConfigurationError, { setting: 'concurrency' }),
      );
    });
  });

  describe('validation wins over a pre-aborted signal', () => {
    const sources = ['scheduler', 'run'] as const;

    for (const source of sources) {
      it(`${source}-level signal`, async () => {
        const controller = new AbortController();
        controller.abort();
        let invocations = 0;
        const tasks = buildTasks({ a: [], b: ['missing'] }, () => {
          invocations += 1;
        });
        const scheduler = new Scheduler(tasks, source === 'scheduler' ? { signal: controller.signal } : {});
        const run = scheduler.run(source === 'run' ? { signal: controller.signal } : {});

        await assert.rejects(run, matchError(UnknownDependencyError, { taskId: 'b', dependencyId: 'missing' }));
        assert.equal(invocations, 0);
      });
    }

    it('invalid options with a pre-aborted signal', async () => {
      const controller = new AbortController();
      controller.abort();
      let invocations = 0;
      const tasks = buildTasks({ a: [] }, () => {
        invocations += 1;
      });

      await assert.rejects(
        new Scheduler(tasks, { concurrency: -1 }).run({ signal: controller.signal }),
        matchError(ConfigurationError, { setting: 'concurrency' }),
      );
      assert.equal(invocations, 0);
    });
  });
});
