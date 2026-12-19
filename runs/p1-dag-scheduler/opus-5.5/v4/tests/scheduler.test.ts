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
import type {
  FailureMode,
  RetryPolicy,
  RunEvent,
  RunSummary,
  TaskContext,
  TaskDefinition,
  TaskResult,
} from '../src/index.ts';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason: unknown) => void;
}

function defer<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function waitForAbort(signal: AbortSignal): Promise<never> {
  return new Promise<never>((_resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('aborted'));
      return;
    }
    signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  });
}

function catchError(fn: () => unknown): unknown {
  try {
    fn();
  } catch (err) {
    return err;
  }
  return assert.fail('expected function to throw');
}

async function catchRejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  return assert.fail('expected promise to reject');
}

function recordEvents(scheduler: DagScheduler): RunEvent[] {
  const events: RunEvent[] = [];
  scheduler.onEvent((event) => {
    events.push(event);
  });
  return events;
}

function startedIds(events: readonly RunEvent[]): string[] {
  return events.filter((e) => e.type === 'task:start').map((e) => e.taskId);
}

function completions(events: readonly RunEvent[]): string[] {
  const result: string[] = [];
  for (const event of events) {
    if (event.type === 'task:complete') {
      result.push(`${event.taskId}:${event.status}/${event.attempts}`);
    }
  }
  return result;
}

function resultOf(summary: RunSummary, id: string): TaskResult {
  const result = summary.results.get(id);
  assert.ok(result, `missing result for ${id}`);
  return result;
}

/** Maps every task id to `status/attempts` for compact assertions. */
function snapshot(summary: RunSummary): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, result] of summary.results) {
    out[id] = `${result.status}/${result.attempts}`;
  }
  return out;
}

function keysOf(map: ReadonlyMap<string, unknown>): string[] {
  return [...map.keys()].sort();
}

/** Tracks how many tasks are inside `run` at the same time. */
function trackActive(): { readonly peak: () => number; readonly run: (ms: number) => Promise<void> } {
  let active = 0;
  let peak = 0;

  return {
    peak: () => peak,
    run: async (ms) => {
      active += 1;
      peak = Math.max(peak, active);
      await sleep(ms);
      active -= 1;
    },
  };
}

const INVALID_RETRY_POLICIES: readonly RetryPolicy[] = [
  { maxRetries: -1 },
  { maxRetries: 1.5 },
  { maxRetries: Number.NaN },
  { maxRetries: Number.POSITIVE_INFINITY },
  { maxRetries: 1, delayMs: -1 },
  { maxRetries: 1, delayMs: Number.NaN },
  { maxRetries: 1, delayMs: Number.POSITIVE_INFINITY },
];

const VALID_RETRY_POLICIES: readonly RetryPolicy[] = [
  { maxRetries: 0 },
  { maxRetries: 2, delayMs: 0 },
  { maxRetries: 1, delayMs: 1.5 },
];

const noop = (): void => {};

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

describe('errors', () => {
  it('sets name to the class name and extends SchedulerError', () => {
    const errors: readonly SchedulerError[] = [
      new SchedulerError('x'),
      new DuplicateTaskError('a'),
      new UnknownDependencyError('a', 'b'),
      new CycleDetectedError(['a', 'a']),
      new InvalidConfigError('id', 'bad'),
    ];

    for (const err of errors) {
      assert.ok(err instanceof Error);
      assert.ok(err instanceof SchedulerError);
      assert.equal(err.name, err.constructor.name);
    }
  });

  it('exposes the offending fields', () => {
    assert.equal(new DuplicateTaskError('a').taskId, 'a');

    const unknown = new UnknownDependencyError('a', 'b');
    assert.equal(unknown.taskId, 'a');
    assert.equal(unknown.dependencyId, 'b');

    assert.deepEqual(new CycleDetectedError(['a', 'b', 'a']).cycle, ['a', 'b', 'a']);

    const invalid = new InvalidConfigError('retry', 'bad retry');
    assert.equal(invalid.field, 'retry');
    assert.equal(invalid.message, 'bad retry');
  });
});

// ---------------------------------------------------------------------------
// Graph validation
// ---------------------------------------------------------------------------

describe('validateGraph', () => {
  it('accepts an empty graph and a valid DAG', () => {
    validateGraph([]);
    validateGraph([
      { id: 'b', deps: ['a'], run: noop },
      { id: 'a', run: noop },
    ]);
  });

  describe('task ids', () => {
    for (const id of ['', '   ', '\t\n']) {
      it(`rejects id ${JSON.stringify(id)} with InvalidConfigError('id')`, () => {
        const err = catchError(() => validateGraph([{ id, run: noop }]));

        assert.ok(err instanceof InvalidConfigError);
        assert.equal(err.field, 'id');
      });
    }

    it('rejects duplicate ids with DuplicateTaskError', () => {
      const err = catchError(() =>
        validateGraph([
          { id: 'a', run: noop },
          { id: 'b', run: noop },
          { id: 'a', run: noop },
        ]),
      );

      assert.ok(err instanceof DuplicateTaskError);
      assert.equal(err.taskId, 'a');
    });
  });

  describe('retry policy', () => {
    for (const retry of INVALID_RETRY_POLICIES) {
      it(`rejects ${JSON.stringify(retry)} with InvalidConfigError('retry')`, () => {
        const err = catchError(() => validateGraph([{ id: 'a', retry, run: noop }]));

        assert.ok(err instanceof InvalidConfigError);
        assert.equal(err.field, 'retry');
      });
    }

    it('accepts valid policies', () => {
      for (const retry of VALID_RETRY_POLICIES) {
        validateGraph([{ id: 'a', retry, run: noop }]);
      }
    });
  });

  describe('dependencies', () => {
    it('rejects an unknown dependency with UnknownDependencyError', () => {
      const err = catchError(() =>
        validateGraph([
          { id: 'a', run: noop },
          { id: 'b', deps: ['a', 'ghost'], run: noop },
        ]),
      );

      assert.ok(err instanceof UnknownDependencyError);
      assert.equal(err.taskId, 'b');
      assert.equal(err.dependencyId, 'ghost');
    });

    it('accepts a dependency registered after its dependent', () => {
      validateGraph([
        { id: 'b', deps: ['a'], run: noop },
        { id: 'a', run: noop },
      ]);
    });
  });

  describe('cycles', () => {
    function cycleOf(tasks: readonly TaskDefinition[]): readonly string[] {
      const err = catchError(() => validateGraph(tasks));
      assert.ok(err instanceof CycleDetectedError);
      return err.cycle;
    }

    it('reports a self-loop as [a, a]', () => {
      assert.deepEqual(cycleOf([{ id: 'a', deps: ['a'], run: noop }]), ['a', 'a']);
    });

    it('reports a two-node cycle starting from the first registered task', () => {
      assert.deepEqual(
        cycleOf([
          { id: 'a', deps: ['b'], run: noop },
          { id: 'b', deps: ['a'], run: noop },
        ]),
        ['a', 'b', 'a'],
      );
      assert.deepEqual(
        cycleOf([
          { id: 'b', deps: ['a'], run: noop },
          { id: 'a', deps: ['b'], run: noop },
        ]),
        ['b', 'a', 'b'],
      );
    });

    it('reports a three-node cycle in traversal order', () => {
      assert.deepEqual(
        cycleOf([
          { id: 'a', deps: ['b'], run: noop },
          { id: 'b', deps: ['c'], run: noop },
          { id: 'c', deps: ['a'], run: noop },
        ]),
        ['a', 'b', 'c', 'a'],
      );
    });

    it('reports only the cycle, not the path leading into it', () => {
      assert.deepEqual(
        cycleOf([
          { id: 'x', deps: ['y'], run: noop },
          { id: 'y', deps: ['z'], run: noop },
          { id: 'z', deps: ['y'], run: noop },
        ]),
        ['y', 'z', 'y'],
      );
    });

    it('follows deps in listed order', () => {
      assert.deepEqual(
        cycleOf([
          { id: 'a', deps: ['b', 'c'], run: noop },
          { id: 'b', run: noop },
          { id: 'c', deps: ['a'], run: noop },
        ]),
        ['a', 'c', 'a'],
      );
    });
  });

  describe('check order', () => {
    it('reports per-task problems before unknown dependencies', () => {
      const err = catchError(() =>
        validateGraph([
          { id: 'a', deps: ['ghost'], run: noop },
          { id: 'a', run: noop },
        ]),
      );

      assert.ok(err instanceof DuplicateTaskError);
    });

    it('reports per-task problems before cycles', () => {
      const err = catchError(() =>
        validateGraph([
          { id: 'a', deps: ['a'], run: noop },
          { id: 'b', retry: { maxRetries: -1 }, run: noop },
        ]),
      );

      assert.ok(err instanceof InvalidConfigError);
      assert.equal(err.field, 'retry');
    });

    it('reports unknown dependencies before cycles', () => {
      const err = catchError(() =>
        validateGraph([
          { id: 'a', deps: ['a'], run: noop },
          { id: 'b', deps: ['ghost'], run: noop },
        ]),
      );

      assert.ok(err instanceof UnknownDependencyError);
    });
  });
});

// ---------------------------------------------------------------------------
// Topological sort
// ---------------------------------------------------------------------------

describe('topologicalSort', () => {
  it('returns [] for an empty graph', () => {
    assert.deepEqual(topologicalSort([]), []);
  });

  it('orders independent tasks lexicographically regardless of registration order', () => {
    assert.deepEqual(
      topologicalSort([
        { id: 'c', run: noop },
        { id: 'a', run: noop },
        { id: 'b', run: noop },
      ]),
      ['a', 'b', 'c'],
    );
  });

  it('uses plain JS string comparison for ties', () => {
    assert.deepEqual(
      topologicalSort([
        { id: 'b', run: noop },
        { id: 'a', run: noop },
        { id: 'B', run: noop },
        { id: '9', run: noop },
        { id: '10', run: noop },
      ]),
      ['10', '9', 'B', 'a', 'b'],
    );
  });

  it('picks the smallest ready id at each step, not a global sort', () => {
    assert.deepEqual(
      topologicalSort([
        { id: 'b', run: noop },
        { id: 'a', deps: ['c'], run: noop },
        { id: 'c', run: noop },
      ]),
      ['b', 'c', 'a'],
    );
  });

  it('places every dependency before its dependents', () => {
    const tasks: TaskDefinition[] = [
      { id: 'd', deps: ['b', 'c'], run: noop },
      { id: 'c', deps: ['a'], run: noop },
      { id: 'b', deps: ['a'], run: noop },
      { id: 'a', run: noop },
      { id: 'e', run: noop },
    ];

    const order = topologicalSort(tasks);

    assert.deepEqual(order, ['a', 'b', 'c', 'd', 'e']);
    for (const task of tasks) {
      for (const dep of task.deps ?? []) {
        assert.ok(order.indexOf(dep) < order.indexOf(task.id), `${dep} before ${task.id}`);
      }
    }
  });

  it('validates the graph first', () => {
    const err = catchError(() =>
      topologicalSort([
        { id: 'a', deps: ['b'], run: noop },
        { id: 'b', deps: ['a'], run: noop },
      ]),
    );

    assert.ok(err instanceof CycleDetectedError);
  });
});

// ---------------------------------------------------------------------------
// DagScheduler configuration
// ---------------------------------------------------------------------------

describe('DagScheduler construction', () => {
  it('accepts no options and valid options', () => {
    new DagScheduler();
    new DagScheduler({});
    new DagScheduler({ concurrency: Number.POSITIVE_INFINITY });
    new DagScheduler({ concurrency: 1 });
    new DagScheduler({ concurrency: 8, failureMode: 'continue-on-error' });
    new DagScheduler({ failureMode: 'fail-fast', signal: new AbortController().signal });
  });

  for (const concurrency of [0, -1, 1.5, Number.NaN, Number.NEGATIVE_INFINITY]) {
    it(`rejects concurrency ${concurrency} with InvalidConfigError('concurrency')`, () => {
      const err = catchError(() => new DagScheduler({ concurrency }));

      assert.ok(err instanceof InvalidConfigError);
      assert.equal(err.field, 'concurrency');
    });
  }

  it("rejects an unknown failureMode with InvalidConfigError('failureMode')", () => {
    const failureMode = 'abort-all' as unknown as FailureMode;

    const err = catchError(() => new DagScheduler({ failureMode }));

    assert.ok(err instanceof InvalidConfigError);
    assert.equal(err.field, 'failureMode');
  });
});

describe('DagScheduler.addTask', () => {
  it('returns this for chaining', () => {
    const scheduler = new DagScheduler();

    assert.equal(scheduler.addTask({ id: 'a', run: noop }), scheduler);
  });

  it("rejects a blank id with InvalidConfigError('id')", () => {
    const err = catchError(() => new DagScheduler().addTask({ id: '  ', run: noop }));

    assert.ok(err instanceof InvalidConfigError);
    assert.equal(err.field, 'id');
  });

  it('rejects a duplicate id with DuplicateTaskError', () => {
    const scheduler = new DagScheduler().addTask({ id: 'a', run: noop });

    const err = catchError(() => scheduler.addTask({ id: 'a', run: noop }));

    assert.ok(err instanceof DuplicateTaskError);
    assert.equal(err.taskId, 'a');
  });

  for (const retry of INVALID_RETRY_POLICIES) {
    it(`rejects retry ${JSON.stringify(retry)} with InvalidConfigError('retry')`, () => {
      const err = catchError(() => new DagScheduler().addTask({ id: 'a', retry, run: noop }));

      assert.ok(err instanceof InvalidConfigError);
      assert.equal(err.field, 'retry');
    });
  }

  it('allows deps on tasks added later', async () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'b', deps: ['a'], run: () => 'b' })
      .addTask({ id: 'a', run: () => 'a' });

    const summary = await scheduler.run();

    assert.deepEqual(summary.order, ['a', 'b']);
  });

  it("deduplicates deps without mutating the caller's array", async () => {
    const deps = ['a', 'a'];
    const seen: string[][] = [];
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => 1 })
      .addTask({
        id: 'b',
        deps,
        run: (ctx) => {
          seen.push(keysOf(ctx.results));
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(seen, [['a']]);
    assert.deepEqual(deps, ['a', 'a']);
  });
});

describe('DagScheduler.validate', () => {
  it('passes for a valid graph and throws the graph error otherwise', () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: noop })
      .addTask({ id: 'b', deps: ['a'], run: noop });
    scheduler.validate();

    scheduler.addTask({ id: 'c', deps: ['c'], run: noop });
    const err = catchError(() => scheduler.validate());

    assert.ok(err instanceof CycleDetectedError);
    assert.deepEqual(err.cycle, ['c', 'c']);
  });
});

// ---------------------------------------------------------------------------
// Execution & dependencies
// ---------------------------------------------------------------------------

describe('run: execution and dependencies', () => {
  it('resolves an empty scheduler to an empty successful summary', async () => {
    const summary = await new DagScheduler().run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.order, []);
  });

  it('rejects with the validation error and runs nothing when the graph is invalid', async () => {
    let calls = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => void (calls += 1) })
      .addTask({ id: 'b', deps: ['ghost'], run: () => void (calls += 1) });
    const events = recordEvents(scheduler);

    const err = await catchRejection(scheduler.run());

    assert.ok(err instanceof UnknownDependencyError);
    assert.equal(calls, 0);
    assert.deepEqual(events, []);
  });

  it('runs a linear chain passing only the direct dependency result', async () => {
    const seen: Record<string, string[]> = {};
    const record = (ctx: TaskContext): void => {
      seen[ctx.taskId] = keysOf(ctx.results);
    };
    const scheduler = new DagScheduler()
      .addTask({
        id: 'c',
        deps: ['b'],
        run: (ctx) => {
          record(ctx);
          return (ctx.results.get('b') as number) * 10;
        },
      })
      .addTask({
        id: 'b',
        deps: ['a'],
        run: async (ctx) => {
          record(ctx);
          await sleep(1);
          return (ctx.results.get('a') as number) + 1;
        },
      })
      .addTask({
        id: 'a',
        run: (ctx) => {
          record(ctx);
          return 1;
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['a', 'b', 'c']);
    assert.deepEqual(seen, { a: [], b: ['a'], c: ['b'] });
    assert.deepEqual(resultOf(summary, 'c'), { id: 'c', status: 'succeeded', attempts: 1, value: 20 });
    assert.equal(resultOf(summary, 'a').value, 1);
    assert.equal(resultOf(summary, 'b').value, 2);
  });

  it('runs a diamond, giving the join only its direct deps', async () => {
    const seen: Record<string, string[]> = {};
    let joinInput: unknown[] = [];
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => 'A' })
      .addTask({ id: 'b', deps: ['a'], run: (ctx) => `${String(ctx.results.get('a'))}B` })
      .addTask({ id: 'c', deps: ['a'], run: async (ctx) => `${String(ctx.results.get('a'))}C` })
      .addTask({
        id: 'd',
        deps: ['b', 'c'],
        run: (ctx) => {
          seen[ctx.taskId] = keysOf(ctx.results);
          joinInput = [ctx.results.get('b'), ctx.results.get('c')];
          return 'D';
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(seen, { d: ['b', 'c'] });
    assert.deepEqual(joinInput, ['AB', 'AC']);
    assert.equal(summary.order[0], 'a');
    assert.equal(summary.order[3], 'd');
    assert.deepEqual([...summary.order].sort(), ['a', 'b', 'c', 'd']);
  });

  it('runs a fan-out / fan-in graph', async () => {
    const seen: Record<string, string[]> = {};
    const scheduler = new DagScheduler().addTask({ id: 'root', run: () => 0 });
    for (const id of ['m1', 'm2', 'm3']) {
      scheduler.addTask({
        id,
        deps: ['root'],
        run: async (ctx) => {
          seen[ctx.taskId] = keysOf(ctx.results);
          await sleep(1);
          return id;
        },
      });
    }
    scheduler.addTask({
      id: 'sink',
      deps: ['m1', 'm2', 'm3'],
      run: (ctx) => {
        seen[ctx.taskId] = keysOf(ctx.results);
        return [...ctx.results.values()].join(',');
      },
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(seen, { m1: ['root'], m2: ['root'], m3: ['root'], sink: ['m1', 'm2', 'm3'] });
    assert.deepEqual(
      (resultOf(summary, 'sink').value as string).split(',').sort(),
      ['m1', 'm2', 'm3'],
    );
    assert.equal(summary.results.size, 5);
  });

  it('starts a task only after all its deps have succeeded', async () => {
    const gate = defer();
    let bStarted = false;
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => gate.promise })
      .addTask({ id: 'c', run: () => sleep(5) })
      .addTask({
        id: 'b',
        deps: ['a', 'c'],
        run: () => {
          bStarted = true;
        },
      });

    const running = scheduler.run();
    await sleep(15);
    assert.equal(bStarted, false);

    gate.resolve();
    const summary = await running;

    assert.equal(bStarted, true);
    assert.deepEqual(summary.order, ['c', 'a', 'b']);
  });

  it('records order chronologically by settlement', async () => {
    const a = defer<string>();
    const b = defer<string>();
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => a.promise })
      .addTask({ id: 'b', run: () => b.promise });

    const running = scheduler.run();
    await sleep(0);
    b.resolve('b');
    await sleep(0);
    a.resolve('a');
    const summary = await running;

    assert.deepEqual(summary.order, ['b', 'a']);
  });

  it('passes a context with taskId, attempt 1 and an unaborted signal', async () => {
    const contexts: TaskContext[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'only',
      run: (ctx) => {
        contexts.push(ctx);
      },
    });

    await scheduler.run();

    const ctx = contexts[0];
    assert.ok(ctx);
    assert.equal(ctx.taskId, 'only');
    assert.equal(ctx.attempt, 1);
    assert.equal(ctx.signal.aborted, false);
    assert.equal(ctx.results.size, 0);
  });
});

// ---------------------------------------------------------------------------
// Concurrency & dispatch order
// ---------------------------------------------------------------------------

describe('run: concurrency', () => {
  it('never exceeds the concurrency limit', async () => {
    const tracker = trackActive();
    const scheduler = new DagScheduler({ concurrency: 2 });
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) {
      scheduler.addTask({ id, run: () => tracker.run(3) });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(tracker.peak(), 2);
  });

  it('respects the limit for tasks unblocked by a shared dependency', async () => {
    const tracker = trackActive();
    const scheduler = new DagScheduler({ concurrency: 3 }).addTask({ id: 'root', run: noop });
    for (const id of ['k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7']) {
      scheduler.addTask({ id, deps: ['root'], run: () => tracker.run(3) });
    }

    await scheduler.run();

    assert.equal(tracker.peak(), 3);
  });

  it('runs every ready task at once with the default unlimited concurrency', async () => {
    const tracker = trackActive();
    const scheduler = new DagScheduler();
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      scheduler.addTask({ id, run: () => tracker.run(3) });
    }

    await scheduler.run();

    assert.equal(tracker.peak(), 5);
  });

  it('keeps the slot occupied while a task waits between retries', async () => {
    let attempts = 0;
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs: 15 },
        run: () => {
          attempts += 1;
          if (attempts === 1) {
            throw new Error('first attempt fails');
          }
        },
      })
      .addTask({ id: 'b', run: noop });
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(
      events.map((e) => `${e.type}:${e.taskId}`),
      ['task:start:a', 'task:retry:a', 'task:start:a', 'task:complete:a', 'task:start:b', 'task:complete:b'],
    );
  });
});

describe('run: deterministic dispatch', () => {
  it('starts ready tasks in lexicographic order', async () => {
    const scheduler = new DagScheduler();
    for (const id of ['d', 'b', 'a', 'c']) {
      scheduler.addTask({ id, run: noop });
    }
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(startedIds(events), ['a', 'b', 'c', 'd']);
  });

  it('starts newly unblocked tasks in lexicographic order', async () => {
    const scheduler = new DagScheduler().addTask({ id: 'r', run: noop });
    for (const id of ['z', 'm', 'a']) {
      scheduler.addTask({ id, deps: ['r'], run: noop });
    }
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(startedIds(events), ['r', 'a', 'm', 'z']);
  });

  it('with one slot, picks the smallest ready id each time a slot frees', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({ id: 'c', run: noop })
      .addTask({ id: 'b', deps: ['a'], run: noop })
      .addTask({ id: 'a', run: noop });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.deepEqual(startedIds(events), ['a', 'b', 'c']);
    assert.deepEqual(summary.order, ['a', 'b', 'c']);
  });
});

// ---------------------------------------------------------------------------
// Retries
// ---------------------------------------------------------------------------

describe('run: retries', () => {
  it('succeeds on a later attempt', async () => {
    const attempts: number[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 2 },
      run: async (ctx) => {
        attempts.push(ctx.attempt);
        if (ctx.attempt < 3) {
          throw new Error(`fail ${ctx.attempt}`);
        }
        return 'ok';
      },
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(attempts, [1, 2, 3]);
    assert.deepEqual(resultOf(summary, 'a'), { id: 'a', status: 'succeeded', attempts: 3, value: 'ok' });
  });

  it('fails with the last error after exhausting retries', async () => {
    const errors: Error[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 2 },
      run: (ctx) => {
        const err = new Error(`fail ${ctx.attempt}`);
        errors.push(err);
        throw err;
      },
    });

    const summary = await scheduler.run();
    const result = resultOf(summary, 'a');

    assert.equal(summary.succeeded, false);
    assert.equal(result.status, 'failed');
    assert.equal(result.attempts, 3);
    assert.equal(errors.length, 3);
    assert.equal(result.error, errors[2]);
    assert.deepEqual(summary.order, ['a']);
  });

  it('does not retry without a retry policy', async () => {
    let calls = 0;
    const failure = new Error('nope');
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      run: () => {
        calls += 1;
        return Promise.reject(failure);
      },
    });

    const summary = await scheduler.run();

    assert.equal(calls, 1);
    assert.deepEqual(snapshot(summary), { a: 'failed/1' });
    assert.equal(resultOf(summary, 'a').error, failure);
  });

  it('waits delayMs between attempts', async () => {
    const startTimes: number[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 1, delayMs: 25 },
      run: (ctx) => {
        startTimes.push(Date.now());
        if (ctx.attempt === 1) {
          throw new Error('first');
        }
      },
    });

    await scheduler.run();

    const [first, second] = startTimes;
    assert.ok(first !== undefined && second !== undefined);
    assert.ok(second - first >= 20, `waited only ${second - first}ms`);
  });

  it('cancels cleanly when aborted during the retry delay', async () => {
    const controller = new AbortController();
    let calls = 0;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        retry: { maxRetries: 3, delayMs: 500 },
        run: () => {
          calls += 1;
          throw new Error('flaky');
        },
      })
      .addTask({ id: 'b', deps: ['a'], run: noop });
    const events = recordEvents(scheduler);
    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 5);
      }
    });

    const startedAt = Date.now();
    const summary = await scheduler.run(controller.signal);
    const elapsed = Date.now() - startedAt;

    assert.ok(elapsed < 200, `run took ${elapsed}ms; retry wait was not cancelled`);
    assert.equal(calls, 1);
    assert.deepEqual(snapshot(summary), { a: 'cancelled/1', b: 'cancelled/0' });
    assert.deepEqual(startedIds(events), ['a']);
    assert.deepEqual(summary.order, []);
  });

  it('does not retry a failure that happens after the run was aborted', async () => {
    const controller = new AbortController();
    let calls = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 3 },
      run: async (ctx) => {
        calls += 1;
        controller.abort();
        await sleep(1);
        throw new Error(`aborted=${String(ctx.signal.aborted)}`);
      },
    });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run(controller.signal);

    assert.equal(calls, 1);
    assert.equal(events.some((e) => e.type === 'task:retry'), false);
    assert.deepEqual(snapshot(summary), { a: 'cancelled/1' });
  });
});

// ---------------------------------------------------------------------------
// Failure modes
// ---------------------------------------------------------------------------

describe('run: fail-fast', () => {
  it('starts every task of a dispatch batch even when an earlier one throws synchronously', async () => {
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run: () => {
          throw new Error('sync boom');
        },
      })
      .addTask({ id: 'b', run: (ctx) => waitForAbort(ctx.signal) });

    const summary = await scheduler.run();

    assert.deepEqual(snapshot(summary), { a: 'failed/1', b: 'cancelled/1' });
  });

  it('aborts in-flight tasks, cancels pending ones and waits for in-flight cleanup', async () => {
    const failure = new Error('boom');
    const cStarted = defer();
    const signals: Record<string, AbortSignal> = {};
    let cleanupDone = false;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run: async () => {
          await cStarted.promise;
          throw failure;
        },
      })
      .addTask({
        id: 'b',
        run: async (ctx) => {
          signals.b = ctx.signal;
          try {
            await waitForAbort(ctx.signal);
          } finally {
            await sleep(10);
            cleanupDone = true;
          }
        },
      })
      .addTask({
        id: 'c',
        run: async (ctx) => {
          signals.c = ctx.signal;
          cStarted.resolve();
          await sleep(15);
          return 'c-value';
        },
      })
      .addTask({ id: 'd', deps: ['b'], run: noop })
      .addTask({ id: 'e', deps: ['a'], run: noop });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(snapshot(summary), {
      a: 'failed/1',
      b: 'cancelled/1',
      c: 'succeeded/1',
      d: 'cancelled/0',
      e: 'cancelled/0',
    });
    assert.equal(resultOf(summary, 'a').error, failure);
    assert.equal(resultOf(summary, 'c').value, 'c-value');
    assert.equal(signals.b?.aborted, true);
    assert.equal(signals.c?.aborted, true);
    assert.equal(cleanupDone, true);
    assert.deepEqual(summary.order, ['a', 'c']);
    assert.deepEqual(startedIds(events), ['a', 'b', 'c']);
    assert.deepEqual(
      completions(events).filter((c) => c.endsWith('cancelled/0')),
      ['d:cancelled/0', 'e:cancelled/0'],
    );
  });

  it('starts no further tasks after a failure', async () => {
    let laterCalls = 0;
    const scheduler = new DagScheduler({ concurrency: 1, failureMode: 'fail-fast' })
      .addTask({
        id: 'a',
        run: () => {
          throw new Error('boom');
        },
      })
      .addTask({ id: 'b', run: () => void (laterCalls += 1) })
      .addTask({ id: 'c', run: () => void (laterCalls += 1) });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(laterCalls, 0);
    assert.deepEqual(startedIds(events), ['a']);
    assert.deepEqual(snapshot(summary), { a: 'failed/1', b: 'cancelled/0', c: 'cancelled/0' });
    assert.deepEqual(
      completions(events).filter((c) => c.endsWith('cancelled/0')),
      ['b:cancelled/0', 'c:cancelled/0'],
    );
  });

  it('only fails fast once retries are exhausted', async () => {
    const signals: AbortSignal[] = [];
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            throw new Error('transient');
          }
        },
      })
      .addTask({
        id: 'b',
        run: async (ctx) => {
          await sleep(5);
          signals.push(ctx.signal);
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(signals[0]?.aborted, false);
  });
});

describe('run: continue-on-error', () => {
  it('skips direct and transitive dependents while independent branches succeed', async () => {
    const failure = new Error('boom');
    const signals: AbortSignal[] = [];
    let skippedCalls = 0;
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({
        id: 'a',
        run: async () => {
          await sleep(1);
          throw failure;
        },
      })
      .addTask({ id: 'b', deps: ['a'], run: () => void (skippedCalls += 1) })
      .addTask({ id: 'c', deps: ['b'], run: () => void (skippedCalls += 1) })
      .addTask({ id: 'd', deps: ['a', 'x'], run: () => void (skippedCalls += 1) })
      .addTask({
        id: 'x',
        run: async (ctx) => {
          await sleep(10);
          signals.push(ctx.signal);
          return 'x';
        },
      })
      .addTask({ id: 'y', deps: ['x'], run: (ctx) => `${String(ctx.results.get('x'))}y` });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(skippedCalls, 0);
    assert.deepEqual(snapshot(summary), {
      a: 'failed/1',
      b: 'skipped/0',
      c: 'skipped/0',
      d: 'skipped/0',
      x: 'succeeded/1',
      y: 'succeeded/1',
    });
    assert.equal(resultOf(summary, 'a').error, failure);
    assert.equal(resultOf(summary, 'y').value, 'xy');
    assert.equal(signals[0]?.aborted, false);
    assert.deepEqual(summary.order, ['a', 'x', 'y']);
    assert.deepEqual(
      completions(events).filter((c) => c.includes(':skipped/')),
      ['b:skipped/0', 'c:skipped/0', 'd:skipped/0'],
    );
  });

  it('skips dependents only after retries are exhausted', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({
        id: 'a',
        retry: { maxRetries: 2 },
        run: () => {
          throw new Error('always');
        },
      })
      .addTask({ id: 'b', deps: ['a'], run: noop })
      .addTask({ id: 'z', run: noop });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.deepEqual(snapshot(summary), { a: 'failed/3', b: 'skipped/0', z: 'succeeded/1' });
    assert.equal(events.filter((e) => e.type === 'task:retry').length, 2);
  });
});

// ---------------------------------------------------------------------------
// External cancellation
// ---------------------------------------------------------------------------

describe('run: external cancellation', () => {
  type SignalSource = 'constructor' | 'run';

  function setUp(
    source: SignalSource,
    signal: AbortSignal,
    concurrency?: number,
  ): { scheduler: DagScheduler; run: () => Promise<RunSummary> } {
    if (source === 'constructor') {
      const scheduler = new DagScheduler(concurrency === undefined ? { signal } : { signal, concurrency });
      return { scheduler, run: () => scheduler.run() };
    }

    const unrelated = new AbortController().signal;
    const scheduler = new DagScheduler(
      concurrency === undefined ? { signal: unrelated } : { signal: unrelated, concurrency },
    );
    return { scheduler, run: () => scheduler.run(signal) };
  }

  for (const source of ['constructor', 'run'] as const) {
    describe(`via ${source} signal`, () => {
      it('cancels every task without running any when already aborted', async () => {
        const controller = new AbortController();
        controller.abort();
        let calls = 0;
        const { scheduler, run } = setUp(source, controller.signal);
        scheduler
          .addTask({ id: 'c', run: () => void (calls += 1) })
          .addTask({ id: 'b', deps: ['c'], run: () => void (calls += 1) })
          .addTask({ id: 'a', run: () => void (calls += 1) });
        const events = recordEvents(scheduler);

        const summary = await run();

        assert.equal(calls, 0);
        assert.equal(summary.succeeded, false);
        assert.deepEqual(summary.order, []);
        assert.deepEqual(snapshot(summary), { a: 'cancelled/0', b: 'cancelled/0', c: 'cancelled/0' });
        assert.deepEqual(completions(events), ['a:cancelled/0', 'c:cancelled/0', 'b:cancelled/0']);
        assert.equal(events.length, 3);
      });

      it('aborts in-flight tasks and cancels pending ones when aborted mid-run', async () => {
        const controller = new AbortController();
        const bStarted = defer();
        const signals: Record<string, AbortSignal> = {};
        let pendingCalls = 0;
        const { scheduler, run } = setUp(source, controller.signal, 2);
        scheduler
          .addTask({
            id: 'a',
            run: async (ctx) => {
              signals.a = ctx.signal;
              await waitForAbort(ctx.signal);
            },
          })
          .addTask({
            id: 'b',
            run: async (ctx) => {
              signals.b = ctx.signal;
              bStarted.resolve();
              await sleep(10);
              return 'b-value';
            },
          })
          .addTask({ id: 'c', deps: ['a'], run: () => void (pendingCalls += 1) })
          .addTask({ id: 'd', run: () => void (pendingCalls += 1) });
        const events = recordEvents(scheduler);

        const running = run();
        await bStarted.promise;
        controller.abort();
        const summary = await running;

        assert.equal(pendingCalls, 0);
        assert.equal(summary.succeeded, false);
        assert.deepEqual(snapshot(summary), {
          a: 'cancelled/1',
          b: 'succeeded/1',
          c: 'cancelled/0',
          d: 'cancelled/0',
        });
        assert.equal(resultOf(summary, 'b').value, 'b-value');
        assert.equal(signals.a?.aborted, true);
        assert.equal(signals.b?.aborted, true);
        assert.deepEqual(summary.order, ['b']);
        assert.deepEqual(startedIds(events), ['a', 'b']);
        assert.deepEqual(
          completions(events).filter((c) => c.endsWith('cancelled/0')),
          ['c:cancelled/0', 'd:cancelled/0'],
        );
      });
    });
  }
});

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

describe('events', () => {
  it('emits start, retry and complete in order for a successful run', async () => {
    const failure = new Error('transient');
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            throw failure;
          }
          return 'a';
        },
      })
      .addTask({ id: 'b', deps: ['a'], run: () => 'b' });
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error: failure },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'task:start', taskId: 'b', attempt: 1 },
      { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('emits failed and skipped completions in continue-on-error', async () => {
    const failure = new Error('always');
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({
        id: 'a',
        retry: { maxRetries: 1 },
        run: () => {
          throw failure;
        },
      })
      .addTask({ id: 'b', deps: ['a'], run: noop });
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error: failure },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', status: 'failed', attempts: 2 },
      { type: 'task:complete', taskId: 'b', status: 'skipped', attempts: 0 },
    ]);
  });

  it('emits task:start synchronously right before each invocation', async () => {
    const events: RunEvent[] = [];
    const lastSeen: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 2 });
    scheduler.onEvent((event) => {
      events.push(event);
    });
    for (const id of ['a', 'b', 'c']) {
      scheduler.addTask({
        id,
        retry: { maxRetries: 1 },
        run: (ctx) => {
          const last = events[events.length - 1];
          lastSeen.push(last?.type === 'task:start' ? `${last.taskId}#${last.attempt}` : 'none');
          if (ctx.taskId === 'b' && ctx.attempt === 1) {
            throw new Error('retry b');
          }
        },
      });
    }

    await scheduler.run();

    assert.deepEqual(lastSeen.slice().sort(), ['a#1', 'b#1', 'b#2', 'c#1']);
  });

  it('emits exactly one task:complete per task', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 })
      .addTask({ id: 'a', run: () => sleep(2) })
      .addTask({
        id: 'b',
        retry: { maxRetries: 1 },
        run: async () => {
          await sleep(1);
          throw new Error('boom');
        },
      })
      .addTask({ id: 'c', run: (ctx) => waitForAbort(ctx.signal) })
      .addTask({ id: 'd', deps: ['a'], run: noop })
      .addTask({ id: 'e', deps: ['b'], run: noop });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    const completed = events.filter((e) => e.type === 'task:complete').map((e) => e.taskId);
    assert.deepEqual(completed.slice().sort(), ['a', 'b', 'c', 'd', 'e']);
    for (const [id, result] of summary.results) {
      const event = events.find((e) => e.type === 'task:complete' && e.taskId === id);
      assert.ok(event && event.type === 'task:complete');
      assert.equal(event.status, result.status);
      assert.equal(event.attempts, result.attempts);
    }
  });

  it('delivers events to every listener', async () => {
    const scheduler = new DagScheduler().addTask({ id: 'a', run: noop });
    const first = recordEvents(scheduler);
    const second = recordEvents(scheduler);

    await scheduler.run();

    assert.equal(first.length, 2);
    assert.deepEqual(second, first);
  });

  it('stops delivering after unsubscribe, which is idempotent', async () => {
    const scheduler = new DagScheduler().addTask({ id: 'a', run: noop });
    const removed: RunEvent[] = [];
    const unsubscribe = scheduler.onEvent((event) => {
      removed.push(event);
    });
    const kept = recordEvents(scheduler);

    unsubscribe();
    unsubscribe();
    await scheduler.run();

    assert.deepEqual(removed, []);
    assert.equal(kept.length, 2);
  });

  it('honours an unsubscribe made from inside a listener', async () => {
    const scheduler = new DagScheduler().addTask({ id: 'a', run: noop }).addTask({ id: 'b', run: noop });
    const received: RunEvent[] = [];
    const unsubscribe = scheduler.onEvent((event) => {
      received.push(event);
      unsubscribe();
    });

    await scheduler.run();

    assert.equal(received.length, 1);
  });
});

// ---------------------------------------------------------------------------
// Reuse
// ---------------------------------------------------------------------------

describe('repeated runs', () => {
  it('runs with fresh state each time', async () => {
    let runNumber = 0;
    const calls: Record<string, number> = { a: 0, b: 0 };
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          calls.a = (calls.a ?? 0) + 1;
          if (runNumber === 1 || ctx.attempt === 1) {
            throw new Error(`run ${runNumber} attempt ${ctx.attempt}`);
          }
          return runNumber;
        },
      })
      .addTask({
        id: 'b',
        deps: ['a'],
        run: (ctx) => {
          calls.b = (calls.b ?? 0) + 1;
          return ctx.results.get('a');
        },
      });
    const events = recordEvents(scheduler);

    runNumber = 1;
    const first = await scheduler.run();
    const firstEventCount = events.length;
    runNumber = 2;
    const second = await scheduler.run();

    assert.deepEqual(snapshot(first), { a: 'failed/2', b: 'cancelled/0' });
    assert.deepEqual(first.order, ['a']);
    assert.deepEqual(snapshot(second), { a: 'succeeded/2', b: 'succeeded/1' });
    assert.deepEqual(second.order, ['a', 'b']);
    assert.equal(resultOf(second, 'b').value, 2);
    assert.notEqual(first.results, second.results);
    assert.deepEqual(calls, { a: 4, b: 1 });
    assert.deepEqual(startedIds(events.slice(firstEventCount)), ['a', 'a', 'b']);
  });

  it('is not affected by an abort that ended a previous run', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler().addTask({ id: 'a', run: (ctx) => ctx.signal.aborted });

    controller.abort();
    const aborted = await scheduler.run(controller.signal);
    const fresh = await scheduler.run();

    assert.deepEqual(snapshot(aborted), { a: 'cancelled/0' });
    assert.deepEqual(snapshot(fresh), { a: 'succeeded/1' });
    assert.equal(resultOf(fresh, 'a').value, false);
  });
});
