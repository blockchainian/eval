import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  compileGraph,
  CycleError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
  ValidationError,
} from '../src/index.ts';
import type { SchedulerConfig, SchedulerEvent, TaskDefinition } from '../src/index.ts';

function defineTask(id: string, dependencies: readonly string[] = []): TaskDefinition {
  return { id, dependencies, run: () => id };
}

function captureError(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }

  assert.fail('expected the action to throw');
}

function assertDependenciesFirst(tasks: readonly TaskDefinition[], order: readonly string[]): void {
  assert.equal(order.length, tasks.length);
  assert.equal(new Set(order).size, tasks.length);

  for (const task of tasks) {
    for (const dependency of task.dependencies ?? []) {
      assert.ok(
        order.indexOf(dependency) < order.indexOf(task.id),
        `${dependency} must come before ${task.id}`,
      );
    }
  }
}

describe('graph validation', () => {
  describe('task IDs', () => {
    for (const id of ['', ' ', '   ', '\t\n']) {
      it(`rejects the ID ${JSON.stringify(id)} without a taskId`, () => {
        const error = captureError(() => compileGraph({ tasks: [defineTask(id)] }));

        assert.ok(error instanceof InvalidConfigError);
        assert.ok(error instanceof ValidationError);
        assert.equal(error.setting, 'id');
        assert.equal(error.taskId, undefined);
      });
    }

    it('accepts an ID with surrounding whitespace and keeps it verbatim', () => {
      const graph = compileGraph({ tasks: [defineTask(' a ')] });

      assert.deepEqual(graph.order, [' a ']);
    });

    it('rejects a duplicate ID and names it', () => {
      const tasks = [defineTask('a'), defineTask('b'), defineTask('a')];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof DuplicateTaskError);
      assert.ok(error instanceof ValidationError);
      assert.equal(error.taskId, 'a');
    });

    it('treats IDs that differ only in case as distinct', () => {
      const graph = compileGraph({ tasks: [defineTask('a'), defineTask('A')] });

      assert.deepEqual(graph.order, ['A', 'a']);
    });
  });

  describe('unknown dependencies', () => {
    it('names the task and the missing dependency', () => {
      const tasks = [defineTask('a'), defineTask('b', ['a', 'missing'])];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof UnknownDependencyError);
      assert.ok(error instanceof ValidationError);
      assert.equal(error.taskId, 'b');
      assert.equal(error.dependencyId, 'missing');
    });

    it('reports the first missing dependency in task order, then dependency order', () => {
      const tasks = [defineTask('z', ['y', 'ghost-1', 'ghost-2']), defineTask('y'), defineTask('a', ['ghost-0'])];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof UnknownDependencyError);
      assert.equal(error.taskId, 'z');
      assert.equal(error.dependencyId, 'ghost-1');
    });

    it('accepts a dependency declared later in the task list', () => {
      const graph = compileGraph({ tasks: [defineTask('b', ['a']), defineTask('a')] });

      assert.deepEqual(graph.order, ['a', 'b']);
    });
  });

  describe('cycles', () => {
    it('reports a self-dependency as [id, id]', () => {
      const error = captureError(() => compileGraph({ tasks: [defineTask('a', ['a'])] }));

      assert.ok(error instanceof CycleError);
      assert.ok(error instanceof ValidationError);
      assert.deepEqual(error.cycle, ['a', 'a']);
    });

    it('reports a self-dependency next to valid tasks', () => {
      const tasks = [defineTask('a'), defineTask('c', ['a']), defineTask('b', ['a', 'b'])];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof CycleError);
      assert.deepEqual(error.cycle, ['b', 'b']);
    });

    it('reports a two-node cycle starting from the smallest ID', () => {
      const tasks = [defineTask('b', ['a']), defineTask('a', ['b'])];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof CycleError);
      assert.deepEqual(error.cycle, ['a', 'b', 'a']);
    });

    it('reports a three-node cycle along dependency edges', () => {
      const tasks = [defineTask('c', ['a']), defineTask('b', ['c']), defineTask('a', ['b'])];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof CycleError);
      assert.deepEqual(error.cycle, ['a', 'b', 'c', 'a']);
    });

    it('reports only the cycle when the search enters it from outside', () => {
      const tasks = [defineTask('a', ['b']), defineTask('b', ['c']), defineTask('c', ['d']), defineTask('d', ['b'])];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof CycleError);
      assert.deepEqual(error.cycle, ['b', 'c', 'd', 'b']);
    });

    it('visits dependencies in lexicographic order to pick the reported cycle', () => {
      const tasks = [
        defineTask('a', ['z', 'm']),
        defineTask('m', ['a']),
        defineTask('z', ['a']),
      ];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof CycleError);
      assert.deepEqual(error.cycle, ['a', 'm', 'a']);
    });

    it('ignores acyclic tasks that sort before the cycle', () => {
      const tasks = [defineTask('a'), defineTask('b', ['a']), defineTask('x', ['y']), defineTask('y', ['x'])];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof CycleError);
      assert.deepEqual(error.cycle, ['x', 'y', 'x']);
    });

    it('reports a cycle whose edges are declared more than once', () => {
      const tasks = [defineTask('a', ['b', 'b']), defineTask('b', ['a', 'a'])];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof CycleError);
      assert.deepEqual(error.cycle, ['a', 'b', 'a']);
    });
  });

  describe('concurrency', () => {
    const invalidValues: ReadonlyArray<[string, unknown]> = [
      ['0', 0],
      ['a negative integer', -1],
      ['a fraction', 1.5],
      ['NaN', Number.NaN],
      ['-Infinity', Number.NEGATIVE_INFINITY],
      ['a numeric string', '2'],
      ['null', null],
    ];

    for (const [label, concurrency] of invalidValues) {
      it(`rejects ${label}`, () => {
        const config = { tasks: [defineTask('a')], concurrency } as unknown as SchedulerConfig;

        const error = captureError(() => compileGraph(config));

        assert.ok(error instanceof InvalidConfigError);
        assert.equal(error.setting, 'concurrency');
        assert.equal(error.taskId, undefined);
      });
    }

    it('accepts Infinity', () => {
      const graph = compileGraph({ tasks: [defineTask('a')], concurrency: Infinity });

      assert.equal(graph.concurrency, Infinity);
    });

    it('accepts positive integers', () => {
      assert.equal(compileGraph({ tasks: [defineTask('a')], concurrency: 1 }).concurrency, 1);
      assert.equal(compileGraph({ tasks: [defineTask('a')], concurrency: 4 }).concurrency, 4);
    });

    it('defaults to Infinity', () => {
      assert.equal(compileGraph({ tasks: [defineTask('a')] }).concurrency, Infinity);
    });
  });

  describe('failure mode', () => {
    for (const failureMode of ['', 'FAIL-FAST', 'fail_fast', 'continue', null, 1]) {
      it(`rejects ${JSON.stringify(failureMode)}`, () => {
        const config = { tasks: [defineTask('a')], failureMode } as unknown as SchedulerConfig;

        const error = captureError(() => compileGraph(config));

        assert.ok(error instanceof InvalidConfigError);
        assert.equal(error.setting, 'failureMode');
        assert.equal(error.taskId, undefined);
      });
    }

    it('accepts both modes and defaults to fail-fast', () => {
      const tasks = [defineTask('a')];

      assert.equal(compileGraph({ tasks }).failureMode, 'fail-fast');
      assert.equal(compileGraph({ tasks, failureMode: 'fail-fast' }).failureMode, 'fail-fast');
      assert.equal(compileGraph({ tasks, failureMode: 'continue-on-error' }).failureMode, 'continue-on-error');
    });
  });

  describe('retry policy', () => {
    const invalidMaxRetries: ReadonlyArray<[string, unknown]> = [
      ['a negative integer', -1],
      ['a fraction', 0.5],
      ['Infinity', Infinity],
      ['NaN', Number.NaN],
      ['a numeric string', '1'],
    ];

    for (const [label, maxRetries] of invalidMaxRetries) {
      it(`rejects maxRetries as ${label}`, () => {
        const task = { ...defineTask('a'), retry: { maxRetries } } as unknown as TaskDefinition;

        const error = captureError(() => compileGraph({ tasks: [task] }));

        assert.ok(error instanceof InvalidConfigError);
        assert.equal(error.setting, 'retry.maxRetries');
        assert.equal(error.taskId, 'a');
      });
    }

    const invalidDelays: ReadonlyArray<[string, unknown]> = [
      ['a negative number', -1],
      ['Infinity', Infinity],
      ['NaN', Number.NaN],
      ['a numeric string', '5'],
    ];

    for (const [label, delayMs] of invalidDelays) {
      it(`rejects delayMs as ${label}`, () => {
        const task = { ...defineTask('a'), retry: { maxRetries: 1, delayMs } } as unknown as TaskDefinition;

        const error = captureError(() => compileGraph({ tasks: [task] }));

        assert.ok(error instanceof InvalidConfigError);
        assert.equal(error.setting, 'retry.delayMs');
        assert.equal(error.taskId, 'a');
      });
    }

    it('names the offending task among several', () => {
      const tasks = [defineTask('a'), { ...defineTask('b'), retry: { maxRetries: -2 } }];

      const error = captureError(() => compileGraph({ tasks }));

      assert.ok(error instanceof InvalidConfigError);
      assert.equal(error.setting, 'retry.maxRetries');
      assert.equal(error.taskId, 'b');
    });

    it('normalizes valid policies and defaults', () => {
      const tasks = [
        defineTask('none'),
        { ...defineTask('no-delay'), retry: { maxRetries: 2 } },
        { ...defineTask('zero'), retry: { maxRetries: 0, delayMs: 0 } },
        { ...defineTask('fractional-delay'), retry: { maxRetries: 3, delayMs: 2.5 } },
      ];

      const graph = compileGraph({ tasks });

      const policies = [...graph.tasks.values()].map((task) => [task.id, task.maxRetries, task.delayMs]);
      assert.deepEqual(policies, [
        ['fractional-delay', 3, 2.5],
        ['no-delay', 2, 0],
        ['none', 0, 0],
        ['zero', 0, 0],
      ]);
    });
  });

  describe('through DagScheduler', () => {
    const invalidConfigs: ReadonlyArray<[string, SchedulerConfig, new (...args: never[]) => ValidationError]> = [
      ['a whitespace ID', { tasks: [defineTask('ok'), defineTask(' ')] }, InvalidConfigError],
      ['a duplicate ID', { tasks: [defineTask('a'), defineTask('a')] }, DuplicateTaskError],
      ['an unknown dependency', { tasks: [defineTask('a'), defineTask('b', ['missing'])] }, UnknownDependencyError],
      ['a cycle', { tasks: [defineTask('root'), defineTask('a', ['b']), defineTask('b', ['a'])] }, CycleError],
      ['an invalid concurrency', { tasks: [defineTask('a')], concurrency: 0 }, InvalidConfigError],
    ];

    for (const [label, config, errorClass] of invalidConfigs) {
      it(`does not throw from the constructor for ${label}`, () => {
        const scheduler = new DagScheduler(config);

        assert.ok(scheduler instanceof DagScheduler);
      });

      it(`throws synchronously from topologicalOrder() for ${label}`, () => {
        const scheduler = new DagScheduler(config);

        assert.throws(() => scheduler.topologicalOrder(), errorClass);
      });

      it(`rejects run() for ${label} without invoking any task`, async () => {
        const calls: string[] = [];
        const events: SchedulerEvent[] = [];
        const tasks = config.tasks.map((task) => ({
          ...task,
          run: () => {
            calls.push(task.id);
          },
        }));
        const scheduler = new DagScheduler({ ...config, tasks });
        scheduler.subscribe((event) => events.push(event));

        const pending = scheduler.run();

        assert.ok(pending instanceof Promise);
        await assert.rejects(pending, errorClass);
        assert.deepEqual(calls, []);
        assert.deepEqual(events, []);
      });
    }

    it('rejects with the validation error even when the run signal is already aborted', async () => {
      const calls: string[] = [];
      const controller = new AbortController();
      controller.abort();
      const scheduler = new DagScheduler({
        tasks: [
          { id: 'a', run: () => calls.push('a') },
          { id: 'b', dependencies: ['missing'], run: () => calls.push('b') },
        ],
      });

      const error = await scheduler.run({ signal: controller.signal }).then(
        () => assert.fail('expected run() to reject'),
        (reason: unknown) => reason,
      );

      assert.ok(error instanceof UnknownDependencyError);
      assert.equal(error.taskId, 'b');
      assert.equal(error.dependencyId, 'missing');
      assert.deepEqual(calls, []);
    });

    it('rejects with the validation error even when the scheduler signal is already aborted', async () => {
      const calls: string[] = [];
      const controller = new AbortController();
      controller.abort();
      const scheduler = new DagScheduler({
        tasks: [
          { id: 'a', dependencies: ['b'], run: () => calls.push('a') },
          { id: 'b', dependencies: ['a'], run: () => calls.push('b') },
        ],
        signal: controller.signal,
      });

      const error = await scheduler.run().then(
        () => assert.fail('expected run() to reject'),
        (reason: unknown) => reason,
      );

      assert.ok(error instanceof CycleError);
      assert.deepEqual(error.cycle, ['a', 'b', 'a']);
      assert.deepEqual(calls, []);
    });
  });
});

describe('topological order', () => {
  describe('dependency ordering', () => {
    it('returns an empty order for an empty graph', () => {
      assert.deepEqual(compileGraph({ tasks: [] }).order, []);
      assert.deepEqual(new DagScheduler({ tasks: [] }).topologicalOrder(), []);
    });

    it('places a linear chain declared in reverse in dependency order', () => {
      const tasks = [defineTask('c', ['b']), defineTask('b', ['a']), defineTask('a')];

      assert.deepEqual(compileGraph({ tasks }).order, ['a', 'b', 'c']);
    });

    it('places every dependency before its dependents in a larger graph', () => {
      const tasks = [
        defineTask('deploy', ['test', 'package']),
        defineTask('test', ['build']),
        defineTask('package', ['build', 'docs']),
        defineTask('build', ['fetch']),
        defineTask('docs'),
        defineTask('fetch'),
        defineTask('lint', ['fetch']),
        defineTask('report', ['lint', 'test', 'deploy']),
      ];

      const order = compileGraph({ tasks }).order;

      assertDependenciesFirst(tasks, order);
      assert.deepEqual(order, ['docs', 'fetch', 'build', 'lint', 'package', 'test', 'deploy', 'report']);
    });
  });

  describe('lexicographic tie-breaking', () => {
    it('orders independent tasks declared out of order', () => {
      const tasks = [defineTask('d'), defineTask('b'), defineTask('c'), defineTask('a')];

      assert.deepEqual(compileGraph({ tasks }).order, ['a', 'b', 'c', 'd']);
    });

    it('uses JS string comparison for mixed-case IDs', () => {
      const tasks = [defineTask('b'), defineTask('a'), defineTask('B'), defineTask('A'), defineTask('_')];

      assert.deepEqual(compileGraph({ tasks }).order, ['A', 'B', '_', 'a', 'b']);
    });

    it('compares numeric-looking IDs as strings', () => {
      const tasks = [defineTask('9'), defineTask('10'), defineTask('2')];

      assert.deepEqual(compileGraph({ tasks }).order, ['10', '2', '9']);
    });

    it('lets a newly ready task beat a task that was ready earlier', () => {
      const tasks = [defineTask('d'), defineTask('b'), defineTask('a', ['b'])];

      assert.deepEqual(compileGraph({ tasks }).order, ['b', 'a', 'd']);
    });

    it('picks the smallest ready ID at every step', () => {
      const tasks = [
        defineTask('z'),
        defineTask('y', ['z']),
        defineTask('a', ['y']),
        defineTask('m'),
        defineTask('n', ['m']),
      ];

      assert.deepEqual(compileGraph({ tasks }).order, ['m', 'n', 'z', 'y', 'a']);
    });

    it('handles IDs that collide with Object.prototype members', () => {
      const tasks = [
        defineTask('toString', ['constructor']),
        defineTask('constructor', ['__proto__']),
        defineTask('__proto__'),
        defineTask('hasOwnProperty'),
      ];

      assert.deepEqual(compileGraph({ tasks }).order, ['__proto__', 'constructor', 'hasOwnProperty', 'toString']);
    });
  });

  describe('duplicate dependencies', () => {
    it('counts a repeated dependency once when ordering', () => {
      const tasks = [defineTask('c', ['a', 'b', 'a']), defineTask('b', ['a', 'a']), defineTask('a')];

      assert.deepEqual(compileGraph({ tasks }).order, ['a', 'b', 'c']);
    });

    it('stores deduplicated dependencies in first-occurrence order and sorted dependents', () => {
      const tasks = [defineTask('c', ['b', 'a', 'b', 'a']), defineTask('b', ['a', 'a']), defineTask('a')];

      const graph = compileGraph({ tasks });

      assert.deepEqual(graph.tasks.get('c')?.dependencies, ['b', 'a']);
      assert.deepEqual(graph.tasks.get('b')?.dependencies, ['a']);
      assert.deepEqual(graph.tasks.get('a')?.dependents, ['b', 'c']);
      assert.deepEqual(graph.tasks.get('b')?.dependents, ['c']);
      assert.deepEqual(graph.tasks.get('c')?.dependents, []);
    });
  });

  describe('compiled graph', () => {
    it('keys tasks by ID in topological order', () => {
      const tasks = [defineTask('c', ['a']), defineTask('b'), defineTask('a')];

      const graph = compileGraph({ tasks });

      assert.deepEqual([...graph.tasks.keys()], graph.order);
      assert.deepEqual([...graph.tasks.values()].map((task) => task.id), ['a', 'b', 'c']);
      assert.equal(graph.tasks.get('c')?.run, tasks[0]?.run);
    });
  });

  describe('DagScheduler.topologicalOrder()', () => {
    const graphs: ReadonlyArray<[string, readonly TaskDefinition[]]> = [
      ['an empty graph', []],
      ['independent tasks', [defineTask('b'), defineTask('a'), defineTask('C')]],
      ['a diamond', [defineTask('d', ['b', 'c']), defineTask('c', ['a']), defineTask('b', ['a']), defineTask('a')]],
      ['duplicate dependencies', [defineTask('b', ['a', 'a']), defineTask('a'), defineTask('0')]],
    ];

    for (const [label, tasks] of graphs) {
      it(`matches compileGraph().order for ${label}`, () => {
        const scheduler = new DagScheduler({ tasks });

        assert.deepEqual(scheduler.topologicalOrder(), [...compileGraph({ tasks }).order]);
      });
    }

    it('returns a fresh copy on every call', () => {
      const scheduler = new DagScheduler({ tasks: [defineTask('b', ['a']), defineTask('a')] });

      const first = scheduler.topologicalOrder();
      first.reverse();
      first.push('extra');

      assert.deepEqual(scheduler.topologicalOrder(), ['a', 'b']);
      assert.notEqual(scheduler.topologicalOrder(), scheduler.topologicalOrder());
    });
  });

  describe('input immutability', () => {
    it('does not mutate frozen task definitions', () => {
      const dependencies = Object.freeze(['b', 'a', 'b']);
      const retry = Object.freeze({ maxRetries: 2 });
      const run = () => 'c';
      const taskC = Object.freeze({ id: 'c', dependencies, retry, run });
      const taskB = Object.freeze({ id: 'b', dependencies: Object.freeze(['a']), run });
      const taskA = Object.freeze({ id: 'a', run });
      const tasks = Object.freeze([taskC, taskB, taskA]);
      const config = Object.freeze({ tasks, concurrency: 2 });

      assert.deepEqual(compileGraph(config).order, ['a', 'b', 'c']);
      assert.deepEqual(new DagScheduler(config).topologicalOrder(), ['a', 'b', 'c']);
    });

    it('leaves the definitions identical after compiling', () => {
      const run = () => 'x';
      const dependencies = ['b', 'a', 'b'];
      const retry = { maxRetries: 1 };
      const taskC = { id: 'c', dependencies, retry, run };
      const taskB = { id: 'b', dependencies: ['a'], run };
      const taskA = { id: 'a', run };
      const tasks = [taskC, taskB, taskA];

      const graph = compileGraph({ tasks });

      assert.deepEqual(tasks, [taskC, taskB, taskA]);
      assert.deepEqual(taskC, { id: 'c', dependencies: ['b', 'a', 'b'], retry: { maxRetries: 1 }, run });
      assert.deepEqual(taskA, { id: 'a', run });
      assert.equal(taskC.dependencies, dependencies);
      assert.deepEqual(graph.tasks.get('c')?.dependencies, ['b', 'a']);
    });
  });
});
