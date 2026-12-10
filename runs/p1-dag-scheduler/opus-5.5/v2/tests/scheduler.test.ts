import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  SchedulerError,
  UnknownDependencyError,
  topologicalSort,
  validateGraph,
} from '../src/index.ts';
import type { RunEvent, RunSummary, TaskContext, TaskDefinition } from '../src/index.ts';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// Resolves after `ms`, or rejects as soon as `signal` aborts.
function waitOrAbort(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('aborted'));
      return;
    }

    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error('aborted'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

// Projects a summary onto `{ id: { status, attempts } }` so whole runs can be compared at once.
function statusTable(summary: RunSummary): Record<string, { status: string; attempts: number }> {
  const table: Record<string, { status: string; attempts: number }> = {};

  for (const [id, result] of summary.results) {
    assert.equal(result.id, id);
    table[id] = { status: result.status, attempts: result.attempts };
  }

  return table;
}

// Every task emits exactly one task:complete whose status/attempts match its result.
function assertCompletionsMatch(events: readonly RunEvent[], summary: RunSummary): void {
  const completions = new Map<string, Array<{ status: string; attempts: number }>>();

  for (const event of events) {
    if (event.type === 'task:complete') {
      const list = completions.get(event.taskId) ?? [];
      list.push({ status: event.status, attempts: event.attempts });
      completions.set(event.taskId, list);
    }
  }

  assert.deepEqual([...completions.keys()].sort(), [...summary.results.keys()].sort());

  for (const [id, result] of summary.results) {
    assert.deepEqual(completions.get(id), [{ status: result.status, attempts: result.attempts }], `completions of ${id}`);
  }
}

// A cycle must start and end with the same id, cover exactly `nodes`, and follow the
// dependency edges consistently in one direction.
function assertValidCycle(cycle: readonly string[], nodes: readonly string[], tasks: readonly TaskDefinition[]): void {
  const deps = new Map(tasks.map((task) => [task.id, task.deps ?? []]));

  assert.equal(cycle.length, nodes.length + 1);
  assert.equal(cycle[0], cycle[cycle.length - 1]);
  assert.deepEqual([...new Set(cycle)].sort(), [...nodes].sort());

  const pairs = cycle.slice(1).map((to, index) => [cycle[index] ?? '', to] as const);
  const followsDeps = pairs.every(([from, to]) => (deps.get(from) ?? []).includes(to));
  const followsDependents = pairs.every(([from, to]) => (deps.get(to) ?? []).includes(from));

  assert.ok(followsDeps || followsDependents, `cycle ${JSON.stringify(cycle)} does not follow graph edges`);
}

const noop = (): void => {};

describe('errors', () => {
  it('SchedulerError extends Error with its own name and message', () => {
    const error = new SchedulerError('boom');

    assert.ok(error instanceof Error);
    assert.equal(error.name, 'SchedulerError');
    assert.equal(error.message, 'boom');
  });

  it('DuplicateTaskError carries taskId', () => {
    const error = new DuplicateTaskError('a');

    assert.ok(error instanceof SchedulerError);
    assert.ok(error instanceof Error);
    assert.equal(error.name, 'DuplicateTaskError');
    assert.equal(error.taskId, 'a');
  });

  it('UnknownDependencyError carries taskId and dependencyId', () => {
    const error = new UnknownDependencyError('a', 'missing');

    assert.ok(error instanceof SchedulerError);
    assert.equal(error.name, 'UnknownDependencyError');
    assert.equal(error.taskId, 'a');
    assert.equal(error.dependencyId, 'missing');
  });

  it('CycleDetectedError carries cycle', () => {
    const error = new CycleDetectedError(['a', 'b', 'a']);

    assert.ok(error instanceof SchedulerError);
    assert.equal(error.name, 'CycleDetectedError');
    assert.deepEqual(error.cycle, ['a', 'b', 'a']);
  });

  it('InvalidConfigError carries field', () => {
    const error = new InvalidConfigError('concurrency', 'bad');

    assert.ok(error instanceof SchedulerError);
    assert.equal(error.name, 'InvalidConfigError');
    assert.equal(error.field, 'concurrency');
  });
});

describe('validateGraph', () => {
  it('accepts an empty graph and a valid DAG', () => {
    validateGraph([]);
    validateGraph([
      { id: 'a', run: noop },
      { id: 'b', deps: ['a'], run: noop },
      { id: 'c', deps: ['a', 'b'], retry: { maxRetries: 0, delayMs: 0 }, run: noop },
    ]);
  });

  it('rejects empty and whitespace-only ids with InvalidConfigError("id")', () => {
    for (const id of ['', '   ', '\t\n']) {
      assert.throws(
        () => validateGraph([{ id, run: noop }]),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'id',
        `id ${JSON.stringify(id)}`,
      );
    }
  });

  it('rejects duplicate ids with DuplicateTaskError', () => {
    assert.throws(
      () =>
        validateGraph([
          { id: 'a', run: noop },
          { id: 'b', run: noop },
          { id: 'a', run: noop },
        ]),
      (error: unknown) => error instanceof DuplicateTaskError && error.name === 'DuplicateTaskError' && error.taskId === 'a',
    );
  });

  it('rejects invalid maxRetries with InvalidConfigError("retry")', () => {
    for (const maxRetries of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(
        () => validateGraph([{ id: 'a', retry: { maxRetries }, run: noop }]),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'retry',
        `maxRetries ${maxRetries}`,
      );
    }
  });

  it('rejects invalid delayMs with InvalidConfigError("retry")', () => {
    for (const delayMs of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(
        () => validateGraph([{ id: 'a', retry: { maxRetries: 1, delayMs }, run: noop }]),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'retry',
        `delayMs ${delayMs}`,
      );
    }
  });

  it('accepts a fractional non-negative delayMs', () => {
    validateGraph([{ id: 'a', retry: { maxRetries: 2, delayMs: 0.5 }, run: noop }]);
  });

  it('rejects unknown dependencies with UnknownDependencyError', () => {
    assert.throws(
      () =>
        validateGraph([
          { id: 'a', run: noop },
          { id: 'b', deps: ['a', 'ghost'], run: noop },
        ]),
      (error: unknown) =>
        error instanceof UnknownDependencyError &&
        error.name === 'UnknownDependencyError' &&
        error.taskId === 'b' &&
        error.dependencyId === 'ghost',
    );
  });

  it('accepts a dependency declared later in the list', () => {
    validateGraph([
      { id: 'b', deps: ['a'], run: noop },
      { id: 'a', run: noop },
    ]);
  });

  it('rejects a self-loop with cycle [id, id]', () => {
    assert.throws(
      () => validateGraph([{ id: 'a', deps: ['a'], run: noop }]),
      (error: unknown) => {
        assert.ok(error instanceof CycleDetectedError);
        assert.equal(error.name, 'CycleDetectedError');
        assert.deepEqual(error.cycle, ['a', 'a']);
        return true;
      },
    );
  });

  it('reports a two-node cycle', () => {
    const tasks: TaskDefinition[] = [
      { id: 'a', deps: ['b'], run: noop },
      { id: 'b', deps: ['a'], run: noop },
    ];

    assert.throws(
      () => validateGraph(tasks),
      (error: unknown) => {
        assert.ok(error instanceof CycleDetectedError);
        assertValidCycle(error.cycle, ['a', 'b'], tasks);
        return true;
      },
    );
  });

  it('reports only the nodes of a multi-node cycle, not its tail or unrelated tasks', () => {
    const tasks: TaskDefinition[] = [
      { id: 'root', run: noop },
      { id: 'tail', deps: ['a'], run: noop },
      { id: 'a', deps: ['c', 'root'], run: noop },
      { id: 'b', deps: ['a'], run: noop },
      { id: 'c', deps: ['b'], run: noop },
      { id: 'z', run: noop },
    ];

    assert.throws(
      () => validateGraph(tasks),
      (error: unknown) => {
        assert.ok(error instanceof CycleDetectedError);
        assertValidCycle(error.cycle, ['a', 'b', 'c'], tasks);
        return true;
      },
    );
  });
});

describe('topologicalSort', () => {
  it('returns an empty order for an empty graph', () => {
    assert.deepEqual(topologicalSort([]), []);
  });

  it('orders independent tasks lexicographically regardless of insertion order', () => {
    const order = topologicalSort([
      { id: 'c', run: noop },
      { id: 'a', run: noop },
      { id: 'B', run: noop },
      { id: 'b', run: noop },
    ]);

    assert.deepEqual(order, ['B', 'a', 'b', 'c']);
  });

  it('always picks the smallest ready id, including newly unlocked ones', () => {
    const order = topologicalSort([
      { id: 'b', deps: ['z'], run: noop },
      { id: 'z', run: noop },
      { id: 'a', run: noop },
      { id: 'y', deps: ['a'], run: noop },
    ]);

    assert.deepEqual(order, ['a', 'y', 'z', 'b']);
  });

  it('places every dependency before its dependents in a diamond', () => {
    const order = topologicalSort([
      { id: 'd', deps: ['c', 'b'], run: noop },
      { id: 'c', deps: ['a'], run: noop },
      { id: 'b', deps: ['a'], run: noop },
      { id: 'a', run: noop },
    ]);

    assert.deepEqual(order, ['a', 'b', 'c', 'd']);
  });

  it('validates the graph first', () => {
    assert.throws(
      () => topologicalSort([{ id: 'a', deps: ['a'], run: noop }]),
      (error: unknown) => error instanceof CycleDetectedError,
    );
    assert.throws(
      () => topologicalSort([{ id: 'a', deps: ['nope'], run: noop }]),
      (error: unknown) => error instanceof UnknownDependencyError,
    );
  });
});

describe('DagScheduler', () => {
  describe('constructor', () => {
    it('accepts no options, Infinity and positive integer concurrency', () => {
      new DagScheduler();
      new DagScheduler({});
      new DagScheduler({ concurrency: Number.POSITIVE_INFINITY });
      new DagScheduler({ concurrency: 1 });
      new DagScheduler({ concurrency: 8, failureMode: 'continue-on-error' });
      new DagScheduler({ failureMode: 'fail-fast' });
    });

    it('rejects invalid concurrency with InvalidConfigError("concurrency")', () => {
      for (const concurrency of [0, -1, 1.5, Number.NaN, Number.NEGATIVE_INFINITY]) {
        assert.throws(
          () => new DagScheduler({ concurrency }),
          (error: unknown) =>
            error instanceof InvalidConfigError && error.name === 'InvalidConfigError' && error.field === 'concurrency',
          `concurrency ${concurrency}`,
        );
      }
    });

    it('rejects an unknown failureMode with InvalidConfigError("failureMode")', () => {
      const options = { failureMode: 'stop-everything' } as unknown as { failureMode: 'fail-fast' };

      assert.throws(
        () => new DagScheduler(options),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'failureMode',
      );
    });
  });

  describe('addTask', () => {
    it('returns this for chaining', () => {
      const scheduler = new DagScheduler();

      assert.equal(scheduler.addTask({ id: 'a', run: noop }), scheduler);
      assert.equal(scheduler.addTask({ id: 'b', run: noop }).addTask({ id: 'c', run: noop }), scheduler);
    });

    it('rejects empty ids immediately', () => {
      const scheduler = new DagScheduler();

      assert.throws(
        () => scheduler.addTask({ id: '  ', run: noop }),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'id',
      );
    });

    it('rejects duplicate ids immediately', () => {
      const scheduler = new DagScheduler().addTask({ id: 'a', run: noop });

      assert.throws(
        () => scheduler.addTask({ id: 'a', run: noop }),
        (error: unknown) => error instanceof DuplicateTaskError && error.taskId === 'a',
      );
    });

    it('rejects invalid retry policies immediately', () => {
      const scheduler = new DagScheduler();

      assert.throws(
        () => scheduler.addTask({ id: 'a', retry: { maxRetries: -1 }, run: noop }),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'retry',
      );
      assert.throws(
        () => scheduler.addTask({ id: 'b', retry: { maxRetries: 1, delayMs: -5 }, run: noop }),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'retry',
      );
    });

    it('deduplicates repeated dependency ids', async () => {
      const seen: Array<Array<[string, unknown]>> = [];
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: () => 'A' })
        .addTask({
          id: 'b',
          deps: ['a', 'a', 'a'],
          run: (ctx) => {
            seen.push([...ctx.results.entries()]);
            return 'B';
          },
        });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(seen, [[['a', 'A']]]);
      assert.deepEqual(statusTable(summary), {
        a: { status: 'succeeded', attempts: 1 },
        b: { status: 'succeeded', attempts: 1 },
      });
    });
  });

  describe('validate', () => {
    it('passes for a valid graph and throws for unknown dependencies or cycles', () => {
      const valid = new DagScheduler().addTask({ id: 'a', run: noop }).addTask({ id: 'b', deps: ['a'], run: noop });
      const unknown = new DagScheduler().addTask({ id: 'a', deps: ['x'], run: noop });
      const cyclic = new DagScheduler()
        .addTask({ id: 'a', deps: ['b'], run: noop })
        .addTask({ id: 'b', deps: ['a'], run: noop });

      valid.validate();
      assert.throws(
        () => unknown.validate(),
        (error: unknown) => error instanceof UnknownDependencyError && error.taskId === 'a' && error.dependencyId === 'x',
      );
      assert.throws(
        () => cyclic.validate(),
        (error: unknown) => error instanceof CycleDetectedError,
      );
    });

    it('makes run() reject without executing any task', async () => {
      let invoked = 0;
      const cyclic = new DagScheduler()
        .addTask({ id: 'free', run: () => { invoked += 1; } })
        .addTask({ id: 'a', deps: ['b'], run: () => { invoked += 1; } })
        .addTask({ id: 'b', deps: ['a'], run: () => { invoked += 1; } });
      const unknown = new DagScheduler()
        .addTask({ id: 'free', run: () => { invoked += 1; } })
        .addTask({ id: 'a', deps: ['ghost'], run: () => { invoked += 1; } });

      await assert.rejects(cyclic.run(), (error: unknown) => error instanceof CycleDetectedError);
      await assert.rejects(unknown.run(), (error: unknown) => error instanceof UnknownDependencyError);
      assert.equal(invoked, 0);
    });
  });

  describe('dispatch', () => {
    it('resolves an empty scheduler to a succeeded empty summary', async () => {
      const summary = await new DagScheduler().run();

      assert.equal(summary.succeeded, true);
      assert.equal(summary.results.size, 0);
      assert.deepEqual(summary.order, []);
    });

    it('runs a linear chain passing only the direct dependency in ctx.results', async () => {
      const contexts: Array<{ taskId: string; attempt: number; aborted: boolean; results: Array<[string, unknown]> }> = [];
      const record = (ctx: TaskContext): void => {
        assert.ok(ctx.signal instanceof AbortSignal);
        contexts.push({
          taskId: ctx.taskId,
          attempt: ctx.attempt,
          aborted: ctx.signal.aborted,
          results: [...ctx.results.entries()].sort(),
        });
      };
      const scheduler = new DagScheduler()
        .addTask({ id: 'c', deps: ['b'], run: (ctx) => { record(ctx); return 'C'; } })
        .addTask({ id: 'b', deps: ['a'], run: async (ctx) => { record(ctx); await sleep(5); return 'B'; } })
        .addTask({ id: 'a', run: (ctx) => { record(ctx); return 'A'; } });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['a', 'b', 'c']);
      assert.deepEqual(contexts, [
        { taskId: 'a', attempt: 1, aborted: false, results: [] },
        { taskId: 'b', attempt: 1, aborted: false, results: [['a', 'A']] },
        { taskId: 'c', attempt: 1, aborted: false, results: [['b', 'B']] },
      ]);
      assert.equal(summary.results.get('a')?.value, 'A');
      assert.equal(summary.results.get('b')?.value, 'B');
      assert.equal(summary.results.get('c')?.value, 'C');
      assert.deepEqual(statusTable(summary), {
        a: { status: 'succeeded', attempts: 1 },
        b: { status: 'succeeded', attempts: 1 },
        c: { status: 'succeeded', attempts: 1 },
      });
    });

    it('runs a diamond with the join task seeing both parents but not the root', async () => {
      const joinResults: Array<Array<[string, unknown]>> = [];
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: () => 1 })
        .addTask({ id: 'b', deps: ['a'], run: async (ctx) => { await sleep(20); return Number(ctx.results.get('a')) + 10; } })
        .addTask({ id: 'c', deps: ['a'], run: async (ctx) => { await sleep(5); return Number(ctx.results.get('a')) + 100; } })
        .addTask({
          id: 'd',
          deps: ['b', 'c'],
          run: (ctx) => {
            joinResults.push([...ctx.results.entries()].sort());
            return Number(ctx.results.get('b')) + Number(ctx.results.get('c'));
          },
        });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['a', 'c', 'b', 'd']);
      assert.deepEqual(joinResults, [[['b', 11], ['c', 101]]]);
      assert.equal(summary.results.get('d')?.value, 112);
    });

    it('runs a fan-out/fan-in graph; branches see only the root and the sink only the branches', async () => {
      const seen = new Map<string, Array<[string, unknown]>>();
      const branches = ['w', 'x', 'y', 'z'];
      const scheduler = new DagScheduler().addTask({ id: 'root', run: () => 'R' });

      for (const id of branches) {
        scheduler.addTask({
          id,
          deps: ['root'],
          run: async (ctx) => {
            seen.set(ctx.taskId, [...ctx.results.entries()].sort());
            await sleep(5);
            return id.toUpperCase();
          },
        });
      }
      scheduler.addTask({
        id: 'sink',
        deps: branches,
        run: (ctx) => {
          seen.set(ctx.taskId, [...ctx.results.entries()].sort());
          return 'S';
        },
      });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(summary.results.size, 6);
      assert.equal(summary.order[0], 'root');
      assert.equal(summary.order[5], 'sink');
      for (const id of branches) {
        assert.deepEqual(seen.get(id), [['root', 'R']]);
      }
      assert.deepEqual(seen.get('sink'), [['w', 'W'], ['x', 'X'], ['y', 'Y'], ['z', 'Z']]);
    });

    it('starts a task only after all its dependencies succeeded', async () => {
      const finished = new Set<string>();
      const finishedAtStart: Array<string[]> = [];
      const scheduler = new DagScheduler()
        .addTask({ id: 'slow', run: async () => { await sleep(25); finished.add('slow'); } })
        .addTask({ id: 'fast', run: async () => { await sleep(5); finished.add('fast'); } })
        .addTask({
          id: 'join',
          deps: ['slow', 'fast'],
          run: () => {
            finishedAtStart.push([...finished].sort());
          },
        });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(finishedAtStart, [['fast', 'slow']]);
      assert.deepEqual(summary.order, ['fast', 'slow', 'join']);
    });

    it('supports synchronous task functions', async () => {
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: () => 2 })
        .addTask({ id: 'b', deps: ['a'], run: (ctx) => Number(ctx.results.get('a')) * 3 });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(summary.results.get('b')?.value, 6);
    });

    it('never exceeds the concurrency limit and fills every slot', async () => {
      for (const concurrency of [1, 2, 3]) {
        let active = 0;
        let peak = 0;
        const scheduler = new DagScheduler({ concurrency });

        for (const id of ['t1', 't2', 't3', 't4', 't5', 't6', 't7']) {
          scheduler.addTask({
            id,
            run: async () => {
              active += 1;
              peak = Math.max(peak, active);
              await sleep(id === 't1' ? 15 : 5);
              active -= 1;
            },
          });
        }

        const summary = await scheduler.run();

        assert.equal(summary.succeeded, true);
        assert.equal(peak, concurrency, `peak for concurrency ${concurrency}`);
        assert.equal(active, 0);
      }
    });

    it('runs every ready task at once when concurrency is unlimited', async () => {
      let active = 0;
      let peak = 0;
      const scheduler = new DagScheduler();

      for (const id of ['a', 'b', 'c', 'd', 'e']) {
        scheduler.addTask({
          id,
          run: async () => {
            active += 1;
            peak = Math.max(peak, active);
            await sleep(10);
            active -= 1;
          },
        });
      }

      await scheduler.run();

      assert.equal(peak, 5);
    });

    it('holds the concurrency slot during retry delays', async () => {
      let active = 0;
      let peak = 0;
      let failedOnce = false;
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({
          id: 'a',
          retry: { maxRetries: 1, delayMs: 20 },
          run: () => {
            if (!failedOnce) {
              failedOnce = true;
              throw new Error('first');
            }
          },
        })
        .addTask({
          id: 'b',
          run: () => {
            active += 1;
            peak = Math.max(peak, active);
            active -= 1;
          },
        });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(peak, 1);
      assert.deepEqual(
        events.map((event) => `${event.type}:${event.taskId}`),
        ['task:start:a', 'task:retry:a', 'task:start:a', 'task:complete:a', 'task:start:b', 'task:complete:b'],
      );
    });

    it('starts ready tasks in lexicographic id order regardless of insertion order', async () => {
      const started: string[] = [];
      const scheduler = new DagScheduler({ concurrency: 1 });

      for (const id of ['d', 'b', 'e', 'a', 'c']) {
        scheduler.addTask({ id, run: () => { started.push(id); } });
      }

      const summary = await scheduler.run();

      assert.deepEqual(started, ['a', 'b', 'c', 'd', 'e']);
      assert.deepEqual(summary.order, ['a', 'b', 'c', 'd', 'e']);
    });

    it('starts simultaneously unlocked dependents in lexicographic order', async () => {
      const started: string[] = [];
      const scheduler = new DagScheduler();

      for (const id of ['z', 'm', 'b']) {
        scheduler.addTask({ id, deps: ['root'], run: () => { started.push(id); } });
      }
      scheduler.addTask({ id: 'root', run: () => { started.push('root'); } });

      await scheduler.run();

      assert.deepEqual(started, ['root', 'b', 'm', 'z']);
    });

    it('gives a freed slot to the smallest ready id, including newly unlocked tasks', async () => {
      const started: string[] = [];
      const scheduler = new DagScheduler({ concurrency: 2 })
        .addTask({ id: 'y', run: async () => { started.push('y'); await sleep(2); } })
        .addTask({ id: 'x', run: async () => { started.push('x'); await sleep(2); } })
        .addTask({ id: 'c', deps: ['a'], run: async () => { started.push('c'); await sleep(5); } })
        .addTask({ id: 'b', run: async () => { started.push('b'); await sleep(40); } })
        .addTask({ id: 'a', run: async () => { started.push('a'); await sleep(10); } });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(started, ['a', 'b', 'c', 'x', 'y']);
    });

    it('serializes a mixed graph in lexicographic ready order with concurrency 1', async () => {
      const started: string[] = [];
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({ id: 'b', run: () => { started.push('b'); } })
        .addTask({ id: 'a', deps: ['c'], run: () => { started.push('a'); } })
        .addTask({ id: 'c', run: () => { started.push('c'); } });

      const summary = await scheduler.run();

      assert.deepEqual(started, ['b', 'c', 'a']);
      assert.deepEqual(summary.order, ['b', 'c', 'a']);
    });
  });

  describe('retries', () => {
    it('succeeds on a later attempt with incrementing ctx.attempt', async () => {
      const attempts: number[] = [];
      const errors = [new Error('e1'), new Error('e2')];
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'flaky',
        retry: { maxRetries: 3 },
        run: (ctx) => {
          attempts.push(ctx.attempt);
          const error = errors[ctx.attempt - 1];
          if (error) {
            throw error;
          }
          return 'ok';
        },
      });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(attempts, [1, 2, 3]);
      assert.deepEqual(statusTable(summary), { flaky: { status: 'succeeded', attempts: 3 } });
      assert.equal(summary.results.get('flaky')?.value, 'ok');
      assert.deepEqual(summary.order, ['flaky']);
      assert.deepEqual(events, [
        { type: 'task:start', taskId: 'flaky', attempt: 1 },
        { type: 'task:retry', taskId: 'flaky', attempt: 1, error: errors[0] },
        { type: 'task:start', taskId: 'flaky', attempt: 2 },
        { type: 'task:retry', taskId: 'flaky', attempt: 2, error: errors[1] },
        { type: 'task:start', taskId: 'flaky', attempt: 3 },
        { type: 'task:complete', taskId: 'flaky', status: 'succeeded', attempts: 3 },
      ]);
    });

    it('fails after exhausting retries, keeping the last error', async () => {
      const thrown: Error[] = [];
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'bad',
        retry: { maxRetries: 2 },
        run: async (ctx) => {
          const error = new Error(`attempt ${ctx.attempt}`);
          thrown.push(error);
          throw error;
        },
      });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual(statusTable(summary), { bad: { status: 'failed', attempts: 3 } });
      assert.equal(summary.results.get('bad')?.error, thrown[2]);
      assert.deepEqual(summary.order, ['bad']);
      assert.deepEqual(events, [
        { type: 'task:start', taskId: 'bad', attempt: 1 },
        { type: 'task:retry', taskId: 'bad', attempt: 1, error: thrown[0] },
        { type: 'task:start', taskId: 'bad', attempt: 2 },
        { type: 'task:retry', taskId: 'bad', attempt: 2, error: thrown[1] },
        { type: 'task:start', taskId: 'bad', attempt: 3 },
        { type: 'task:complete', taskId: 'bad', status: 'failed', attempts: 3 },
      ]);
    });

    it('does not retry without a policy or with maxRetries 0', async () => {
      const error = new Error('once');
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask({ id: 'none', run: () => { throw error; } })
        .addTask({ id: 'zero', retry: { maxRetries: 0, delayMs: 5 }, run: () => { throw error; } });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.deepEqual(statusTable(summary), {
        none: { status: 'failed', attempts: 1 },
        zero: { status: 'failed', attempts: 1 },
      });
      assert.equal(summary.results.get('none')?.error, error);
      assert.equal(events.filter((event) => event.type === 'task:retry').length, 0);
    });

    it('waits at least delayMs between attempts', async () => {
      const delayMs = 25;
      const failedAt: number[] = [];
      const startedAt: number[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'slowRetry',
        retry: { maxRetries: 2, delayMs },
        run: (ctx) => {
          startedAt.push(performance.now());
          if (ctx.attempt < 3) {
            failedAt.push(performance.now());
            throw new Error(`attempt ${ctx.attempt}`);
          }
        },
      });

      const summary = await scheduler.run();

      assert.deepEqual(statusTable(summary), { slowRetry: { status: 'succeeded', attempts: 3 } });
      assert.equal(startedAt.length, 3);
      for (let index = 0; index < failedAt.length; index += 1) {
        const gap = (startedAt[index + 1] ?? 0) - (failedAt[index] ?? 0);
        // 1ms tolerance: Node timers are scheduled against the event loop's cached clock,
        // which can lag performance.now() by a fraction of a millisecond.
        assert.ok(gap >= delayMs - 1, `gap ${gap.toFixed(2)}ms after attempt ${index + 1} is shorter than ${delayMs}ms`);
      }
    });

    it('cancels cleanly when the signal aborts during the retry delay', async () => {
      const controller = new AbortController();
      const events: RunEvent[] = [];
      let invocations = 0;
      const scheduler = new DagScheduler().addTask({
        id: 'waiting',
        retry: { maxRetries: 3, delayMs: 1000 },
        run: () => {
          invocations += 1;
          throw new Error('fail');
        },
      });
      scheduler.onEvent((event) => {
        events.push(event);
        if (event.type === 'task:retry') {
          setTimeout(() => controller.abort(), 10);
        }
      });

      const startedAt = performance.now();
      const summary = await scheduler.run(controller.signal);
      const elapsed = performance.now() - startedAt;

      assert.ok(elapsed < 500, `run took ${elapsed.toFixed(0)}ms; the retry wait was not cancelled`);
      assert.equal(invocations, 1);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(statusTable(summary), { waiting: { status: 'cancelled', attempts: 1 } });
      assert.deepEqual(summary.order, []);
      assert.deepEqual(
        events.map((event) => event.type),
        ['task:start', 'task:retry', 'task:complete'],
      );
      assert.deepEqual(events[2], { type: 'task:complete', taskId: 'waiting', status: 'cancelled', attempts: 1 });
    });
  });

  describe('fail-fast', () => {
    it('aborts in-flight tasks and cancels pending ones without starting them', async () => {
      const invoked: string[] = [];
      const failure = new Error('a failed');
      let bSawAbort = false;
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ concurrency: 2, failureMode: 'fail-fast' })
        .addTask({
          id: 'a',
          run: async () => {
            invoked.push('a');
            await sleep(10);
            throw failure;
          },
        })
        .addTask({
          id: 'b',
          run: async (ctx) => {
            invoked.push('b');
            try {
              await waitOrAbort(300, ctx.signal);
            } finally {
              bSawAbort = ctx.signal.aborted;
            }
          },
        })
        .addTask({ id: 'c', run: () => { invoked.push('c'); } })
        .addTask({ id: 'd', run: () => { invoked.push('d'); } })
        .addTask({ id: 'e', deps: ['a'], run: () => { invoked.push('e'); } });
      scheduler.onEvent((event) => events.push(event));

      const startedAt = performance.now();
      const summary = await scheduler.run();
      const elapsed = performance.now() - startedAt;

      assert.ok(elapsed < 200, `run took ${elapsed.toFixed(0)}ms; in-flight task was not aborted`);
      assert.deepEqual(invoked, ['a', 'b']);
      assert.equal(bSawAbort, true);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, ['a']);
      assert.equal(summary.results.get('a')?.error, failure);
      assert.deepEqual(statusTable(summary), {
        a: { status: 'failed', attempts: 1 },
        b: { status: 'cancelled', attempts: 1 },
        c: { status: 'cancelled', attempts: 0 },
        d: { status: 'cancelled', attempts: 0 },
        e: { status: 'cancelled', attempts: 0 },
      });
      assertCompletionsMatch(events, summary);
    });

    it('is the default failure mode', async () => {
      const invoked: string[] = [];
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({ id: 'a', run: () => { invoked.push('a'); throw new Error('x'); } })
        .addTask({ id: 'b', run: () => { invoked.push('b'); } });

      const summary = await scheduler.run();

      assert.deepEqual(invoked, ['a']);
      assert.deepEqual(statusTable(summary), {
        a: { status: 'failed', attempts: 1 },
        b: { status: 'cancelled', attempts: 0 },
      });
    });

    it('waits for in-flight tasks; one that resolves after the abort is succeeded', async () => {
      let bFinished = false;
      let bSawAbort = false;
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: async () => { await sleep(5); throw new Error('a failed'); } })
        .addTask({
          id: 'b',
          run: async (ctx) => {
            await sleep(30);
            bSawAbort = ctx.signal.aborted;
            bFinished = true;
            return 'b-value';
          },
        });

      const summary = await scheduler.run();

      assert.equal(bFinished, true);
      assert.equal(bSawAbort, true);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, ['a', 'b']);
      assert.equal(summary.results.get('b')?.value, 'b-value');
      assert.deepEqual(statusTable(summary), {
        a: { status: 'failed', attempts: 1 },
        b: { status: 'succeeded', attempts: 1 },
      });
    });

    it('marks an in-flight task that rejects after the abort as cancelled and does not retry it', async () => {
      let bSettled = false;
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: async () => { await sleep(5); throw new Error('a failed'); } })
        .addTask({
          id: 'b',
          retry: { maxRetries: 3 },
          run: async () => {
            await sleep(25);
            bSettled = true;
            throw new Error('cleanup error');
          },
        });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.equal(bSettled, true);
      assert.deepEqual(summary.order, ['a']);
      assert.deepEqual(statusTable(summary), {
        a: { status: 'failed', attempts: 1 },
        b: { status: 'cancelled', attempts: 1 },
      });
      assert.equal(events.filter((event) => event.type === 'task:retry').length, 0);
      assertCompletionsMatch(events, summary);
    });

    it('cancels a task waiting in its retry delay when another task fails', async () => {
      let bInvocations = 0;
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: async () => { await sleep(15); throw new Error('a failed'); } })
        .addTask({
          id: 'b',
          retry: { maxRetries: 2, delayMs: 1000 },
          run: () => {
            bInvocations += 1;
            throw new Error('b failed');
          },
        });

      const startedAt = performance.now();
      const summary = await scheduler.run();
      const elapsed = performance.now() - startedAt;

      assert.ok(elapsed < 500, `run took ${elapsed.toFixed(0)}ms; the retry wait was not cancelled`);
      assert.equal(bInvocations, 1);
      assert.deepEqual(statusTable(summary), {
        a: { status: 'failed', attempts: 1 },
        b: { status: 'cancelled', attempts: 1 },
      });
    });
  });

  describe('continue-on-error', () => {
    it('skips direct and transitive dependents while independent branches succeed', async () => {
      const invoked: string[] = [];
      const failure = new Error('a failed');
      let gSawAbort = true;
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask({ id: 'a', run: async () => { invoked.push('a'); await sleep(5); throw failure; } })
        .addTask({ id: 'b', deps: ['a'], run: () => { invoked.push('b'); } })
        .addTask({ id: 'c', deps: ['b'], run: () => { invoked.push('c'); } })
        .addTask({ id: 'd', deps: ['b', 'e'], run: () => { invoked.push('d'); } })
        .addTask({ id: 'e', run: async () => { invoked.push('e'); await sleep(15); return 'E'; } })
        .addTask({ id: 'f', deps: ['e'], run: async (ctx) => { invoked.push('f'); await sleep(5); return `${String(ctx.results.get('e'))}F`; } })
        .addTask({
          id: 'g',
          run: async (ctx) => {
            invoked.push('g');
            await sleep(35);
            gSawAbort = ctx.signal.aborted;
            return 'G';
          },
        });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual(invoked.sort(), ['a', 'e', 'f', 'g']);
      assert.equal(gSawAbort, false);
      assert.deepEqual(summary.order, ['a', 'e', 'f', 'g']);
      assert.equal(summary.results.get('a')?.error, failure);
      assert.equal(summary.results.get('f')?.value, 'EF');
      assert.deepEqual(statusTable(summary), {
        a: { status: 'failed', attempts: 1 },
        b: { status: 'skipped', attempts: 0 },
        c: { status: 'skipped', attempts: 0 },
        d: { status: 'skipped', attempts: 0 },
        e: { status: 'succeeded', attempts: 1 },
        f: { status: 'succeeded', attempts: 1 },
        g: { status: 'succeeded', attempts: 1 },
      });
      assertCompletionsMatch(events, summary);
      assert.deepEqual(
        events.filter((event) => event.type === 'task:start').map((event) => event.taskId).sort(),
        ['a', 'e', 'f', 'g'],
      );
    });

    it('skips dependents only after retries are exhausted', async () => {
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask({ id: 'a', retry: { maxRetries: 1 }, run: () => { throw new Error('always'); } })
        .addTask({ id: 'b', deps: ['a'], run: noop })
        .addTask({ id: 'c', run: () => 'C' });

      const summary = await scheduler.run();

      assert.deepEqual(statusTable(summary), {
        a: { status: 'failed', attempts: 2 },
        b: { status: 'skipped', attempts: 0 },
        c: { status: 'succeeded', attempts: 1 },
      });
    });
  });

  describe('cancellation', () => {
    const preAbortCases: Array<{ name: string; build: (signal: AbortSignal) => { scheduler: DagScheduler; runSignal?: AbortSignal } }> = [
      { name: 'constructor signal', build: (signal) => ({ scheduler: new DagScheduler({ signal }) }) },
      { name: 'run(signal)', build: (signal) => ({ scheduler: new DagScheduler(), runSignal: signal }) },
    ];

    for (const { name, build } of preAbortCases) {
      it(`cancels every task without invoking any when the ${name} is already aborted`, async () => {
        const controller = new AbortController();
        const events: RunEvent[] = [];
        let invoked = 0;
        controller.abort();
        const { scheduler, runSignal } = build(controller.signal);
        scheduler
          .addTask({ id: 'a', run: () => { invoked += 1; } })
          .addTask({ id: 'b', deps: ['a'], run: () => { invoked += 1; } })
          .addTask({ id: 'c', run: () => { invoked += 1; } });
        scheduler.onEvent((event) => events.push(event));

        const summary = await scheduler.run(runSignal);

        assert.equal(invoked, 0);
        assert.equal(summary.succeeded, false);
        assert.deepEqual(summary.order, []);
        assert.deepEqual(statusTable(summary), {
          a: { status: 'cancelled', attempts: 0 },
          b: { status: 'cancelled', attempts: 0 },
          c: { status: 'cancelled', attempts: 0 },
        });
        assert.ok(events.every((event) => event.type === 'task:complete'));
        assertCompletionsMatch(events, summary);
      });
    }

    const midRunCases: Array<{ name: string; build: (signal: AbortSignal) => { scheduler: DagScheduler; runSignal?: AbortSignal } }> = [
      { name: 'constructor signal', build: (signal) => ({ scheduler: new DagScheduler({ signal }) }) },
      {
        name: 'run(signal)',
        build: (signal) => ({ scheduler: new DagScheduler({ signal: new AbortController().signal }), runSignal: signal }),
      },
    ];

    for (const { name, build } of midRunCases) {
      it(`aborts in-flight tasks and cancels unstarted ones when the ${name} aborts mid-run`, async () => {
        const controller = new AbortController();
        const invoked: string[] = [];
        const events: RunEvent[] = [];
        let bSawAbort = false;
        let dSawAbort = false;
        const { scheduler, runSignal } = build(controller.signal);
        scheduler
          .addTask({ id: 'a', run: async () => { invoked.push('a'); await sleep(5); return 'A'; } })
          .addTask({
            id: 'b',
            run: async (ctx) => {
              invoked.push('b');
              try {
                await waitOrAbort(300, ctx.signal);
              } finally {
                bSawAbort = ctx.signal.aborted;
              }
            },
          })
          .addTask({ id: 'c', deps: ['b'], run: () => { invoked.push('c'); } })
          .addTask({
            id: 'd',
            run: async (ctx) => {
              invoked.push('d');
              await sleep(30);
              dSawAbort = ctx.signal.aborted;
              return 'D';
            },
          });
        scheduler.onEvent((event) => events.push(event));
        setTimeout(() => controller.abort(), 15);

        const startedAt = performance.now();
        const summary = await scheduler.run(runSignal);
        const elapsed = performance.now() - startedAt;

        assert.ok(elapsed < 200, `run took ${elapsed.toFixed(0)}ms; in-flight task was not aborted`);
        assert.deepEqual(invoked, ['a', 'b', 'd']);
        assert.equal(bSawAbort, true);
        assert.equal(dSawAbort, true);
        assert.equal(summary.succeeded, false);
        assert.deepEqual(summary.order, ['a', 'd']);
        assert.equal(summary.results.get('d')?.value, 'D');
        assert.deepEqual(statusTable(summary), {
          a: { status: 'succeeded', attempts: 1 },
          b: { status: 'cancelled', attempts: 1 },
          c: { status: 'cancelled', attempts: 0 },
          d: { status: 'succeeded', attempts: 1 },
        });
        assertCompletionsMatch(events, summary);
      });
    }

    it('cancels pending tasks held back by the concurrency limit on external abort', async () => {
      const controller = new AbortController();
      const invoked: string[] = [];
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({ id: 'a', run: async (ctx) => { invoked.push('a'); await waitOrAbort(300, ctx.signal); } })
        .addTask({ id: 'b', run: () => { invoked.push('b'); } });
      setTimeout(() => controller.abort(), 10);

      const summary = await scheduler.run(controller.signal);

      assert.deepEqual(invoked, ['a']);
      assert.deepEqual(statusTable(summary), {
        a: { status: 'cancelled', attempts: 1 },
        b: { status: 'cancelled', attempts: 0 },
      });
    });
  });

  describe('events', () => {
    it('emits the full ordered event stream for a serial run with a retry', async () => {
      const error = new Error('first try');
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler()
        .addTask({
          id: 'a',
          retry: { maxRetries: 1 },
          run: (ctx) => {
            if (ctx.attempt === 1) {
              throw error;
            }
            return 'A';
          },
        })
        .addTask({ id: 'b', deps: ['a'], run: () => 'B' });
      scheduler.onEvent((event) => events.push(event));

      await scheduler.run();

      assert.deepEqual(events, [
        { type: 'task:start', taskId: 'a', attempt: 1 },
        { type: 'task:retry', taskId: 'a', attempt: 1, error },
        { type: 'task:start', taskId: 'a', attempt: 2 },
        { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
        { type: 'task:start', taskId: 'b', attempt: 1 },
        { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 1 },
      ]);
    });

    it('emits task:start synchronously right before each invocation', async () => {
      const events: RunEvent[] = [];
      const lastEventAtInvocation: Array<RunEvent | undefined> = [];
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          lastEventAtInvocation.push(events[events.length - 1]);
          if (ctx.attempt === 1) {
            throw new Error('again');
          }
        },
      });
      scheduler.onEvent((event) => events.push(event));

      await scheduler.run();

      assert.deepEqual(lastEventAtInvocation, [
        { type: 'task:start', taskId: 'a', attempt: 1 },
        { type: 'task:start', taskId: 'a', attempt: 2 },
      ]);
    });

    it('emits skipped completions with attempts 0 and no start', async () => {
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask({ id: 'a', run: () => { throw new Error('x'); } })
        .addTask({ id: 'b', deps: ['a'], run: noop });
      scheduler.onEvent((event) => events.push(event));

      await scheduler.run();

      assert.deepEqual(
        events.filter((event) => event.taskId === 'b'),
        [{ type: 'task:complete', taskId: 'b', status: 'skipped', attempts: 0 }],
      );
      assert.deepEqual(
        events.filter((event) => event.taskId === 'a'),
        [
          { type: 'task:start', taskId: 'a', attempt: 1 },
          { type: 'task:complete', taskId: 'a', status: 'failed', attempts: 1 },
        ],
      );
    });

    it('delivers events to every listener and stops after unsubscribe, idempotently', async () => {
      const first: RunEvent[] = [];
      const second: RunEvent[] = [];
      const scheduler = new DagScheduler().addTask({ id: 'a', run: () => 'A' });
      const unsubscribeFirst = scheduler.onEvent((event) => first.push(event));
      scheduler.onEvent((event) => second.push(event));

      await scheduler.run();

      const expected: RunEvent[] = [
        { type: 'task:start', taskId: 'a', attempt: 1 },
        { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 1 },
      ];
      assert.deepEqual(first, expected);
      assert.deepEqual(second, expected);

      unsubscribeFirst();
      unsubscribeFirst();
      await scheduler.run();

      assert.deepEqual(first, expected);
      assert.deepEqual(second, [...expected, ...expected]);
    });

  });

  describe('reuse', () => {
    it('produces independent runs with fresh state on each call', async () => {
      let calls = 0;
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler()
        .addTask({
          id: 'a',
          run: (ctx) => {
            calls += 1;
            assert.equal(ctx.signal.aborted, false);
            if (calls === 1) {
              throw new Error('only the first run fails');
            }
            return calls;
          },
        })
        .addTask({ id: 'b', deps: ['a'], run: (ctx) => ctx.results.get('a') });
      scheduler.onEvent((event) => events.push(event));

      const first = await scheduler.run();
      const firstEvents = events.splice(0);
      const second = await scheduler.run();

      assert.notEqual(first.results, second.results);
      assert.equal(first.succeeded, false);
      assert.deepEqual(statusTable(first), {
        a: { status: 'failed', attempts: 1 },
        b: { status: 'cancelled', attempts: 0 },
      });
      assert.deepEqual(first.order, ['a']);
      assertCompletionsMatch(firstEvents, first);

      assert.equal(second.succeeded, true);
      assert.deepEqual(statusTable(second), {
        a: { status: 'succeeded', attempts: 1 },
        b: { status: 'succeeded', attempts: 1 },
      });
      assert.deepEqual(second.order, ['a', 'b']);
      assert.equal(second.results.get('b')?.value, 2);
      assertCompletionsMatch(events, second);
    });

    it('resets retry attempts between runs', async () => {
      const attemptsSeen: number[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          attemptsSeen.push(ctx.attempt);
          if (ctx.attempt === 1) {
            throw new Error('retry me');
          }
        },
      });

      const first = await scheduler.run();
      const second = await scheduler.run();

      assert.deepEqual(attemptsSeen, [1, 2, 1, 2]);
      assert.equal(first.results.get('a')?.attempts, 2);
      assert.equal(second.results.get('a')?.attempts, 2);
    });

    it('does not mutate registered task definitions', async () => {
      const deps = Object.freeze(['a', 'a']);
      const retry = Object.freeze({ maxRetries: 1, delayMs: 0 });
      const taskA = Object.freeze({ id: 'a', run: () => 'A' });
      const taskB = Object.freeze({ id: 'b', deps, retry, run: (ctx: TaskContext) => ctx.results.get('a') });
      const scheduler = new DagScheduler().addTask(taskA).addTask(taskB);

      const first = await scheduler.run();
      const second = await scheduler.run();

      assert.equal(first.succeeded, true);
      assert.equal(second.succeeded, true);
      assert.deepEqual(taskB.deps, ['a', 'a']);
      assert.deepEqual(taskB.retry, { maxRetries: 1, delayMs: 0 });
      assert.equal(second.results.get('b')?.value, 'A');
    });

    it('includes tasks added after a previous run', async () => {
      const scheduler = new DagScheduler().addTask({ id: 'a', run: () => 'A' });

      const first = await scheduler.run();
      scheduler.addTask({ id: 'b', deps: ['a'], run: (ctx) => `${String(ctx.results.get('a'))}B` });
      const second = await scheduler.run();

      assert.deepEqual([...first.results.keys()], ['a']);
      assert.deepEqual([...second.results.keys()].sort(), ['a', 'b']);
      assert.equal(second.results.get('b')?.value, 'AB');
    });
  });
});
