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
  resolve(value: T): void;
  reject(error: unknown): void;
}

function deferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type CompleteEvent = Extract<RunEvent, { type: 'task:complete' }>;
type StartEvent = Extract<RunEvent, { type: 'task:start' }>;
type RetryEvent = Extract<RunEvent, { type: 'task:retry' }>;

function record(scheduler: DagScheduler): RunEvent[] {
  const events: RunEvent[] = [];
  scheduler.onEvent((event) => events.push(event));
  return events;
}

function completes(events: readonly RunEvent[]): CompleteEvent[] {
  return events.filter((e): e is CompleteEvent => e.type === 'task:complete');
}

function starts(events: readonly RunEvent[]): StartEvent[] {
  return events.filter((e): e is StartEvent => e.type === 'task:start');
}

function retries(events: readonly RunEvent[]): RetryEvent[] {
  return events.filter((e): e is RetryEvent => e.type === 'task:retry');
}

function resultOf(summary: RunSummary, id: string): TaskResult {
  const result = summary.results.get(id);
  assert.ok(result, `missing result for ${id}`);
  return result;
}

/** Every listed task has exactly one task:complete event with the given status. */
function assertCompletedOnce(
  events: readonly RunEvent[],
  expected: Record<string, TaskResult['status']>,
): void {
  const all = completes(events);
  assert.equal(all.length, Object.keys(expected).length, 'one task:complete per task');
  for (const [id, status] of Object.entries(expected)) {
    const forTask = all.filter((e) => e.taskId === id);
    assert.equal(forTask.length, 1, `exactly one task:complete for ${id}`);
    assert.equal(forTask[0]?.status, status, `task:complete status for ${id}`);
  }
}

function snapshot(results: ReadonlyMap<string, unknown>): Record<string, unknown> {
  return Object.fromEntries([...results.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

function isError<E extends Error>(
  ctor: abstract new (...args: never[]) => E,
  check: (err: E) => void,
): (err: unknown) => boolean {
  return (err: unknown) => {
    assert.ok(err instanceof ctor, `expected ${ctor.name}, got ${String(err)}`);
    assert.ok(err instanceof SchedulerError);
    assert.ok(err instanceof Error);
    assert.equal(err.name, ctor.name);
    check(err);
    return true;
  };
}

const noop = (): void => {};

/**
 * Checks the documented cycle invariant without assuming a traversal order:
 * starts and ends with the same id, has no other repeats, consists exactly of
 * the expected members, and each consecutive pair is a real dependency edge
 * (consistently in one direction).
 */
function assertValidCycle(
  cycle: readonly string[],
  deps: Record<string, readonly string[]>,
  members: readonly string[],
): void {
  assert.ok(cycle.length >= 2, 'cycle has at least two entries');
  assert.equal(cycle[0], cycle[cycle.length - 1], 'cycle starts and ends with the same id');
  const inner = cycle.slice(0, -1);
  assert.equal(new Set(inner).size, inner.length, 'no node repeats inside the cycle');
  assert.deepEqual([...inner].sort(), [...members].sort(), 'cycle contains exactly the cycle nodes');
  const dependsOn = (from: string, to: string): boolean => (deps[from] ?? []).includes(to);
  const pairs: Array<[string, string]> = [];
  for (let i = 0; i + 1 < cycle.length; i++) pairs.push([cycle[i]!, cycle[i + 1]!]);
  const forward = pairs.every(([x, y]) => dependsOn(x, y));
  const backward = pairs.every(([x, y]) => dependsOn(y, x));
  assert.ok(forward || backward, `every step of ${JSON.stringify(cycle)} is a dependency edge`);
}

function tasksFrom(deps: Record<string, readonly string[]>): TaskDefinition[] {
  return Object.entries(deps).map(([id, d]) => ({ id, deps: d, run: noop }));
}

// ---------------------------------------------------------------------------
// Graph validation
// ---------------------------------------------------------------------------

describe('graph validation', () => {
  it('rejects empty or whitespace-only ids', () => {
    for (const id of ['', '   ', '\t\n']) {
      assert.throws(
        () => new DagScheduler().addTask({ id, run: noop }),
        isError(InvalidConfigError, (e) => assert.equal(e.field, 'id')),
      );
      assert.throws(
        () => validateGraph([{ id, run: noop }]),
        isError(InvalidConfigError, (e) => assert.equal(e.field, 'id')),
      );
    }
  });

  it('rejects duplicate ids', () => {
    const s = new DagScheduler().addTask({ id: 'a', run: noop });
    assert.throws(
      () => s.addTask({ id: 'a', run: noop }),
      isError(DuplicateTaskError, (e) => assert.equal(e.taskId, 'a')),
    );
    assert.throws(
      () => validateGraph([{ id: 'x', run: noop }, { id: 'y', run: noop }, { id: 'x', run: noop }]),
      isError(DuplicateTaskError, (e) => assert.equal(e.taskId, 'x')),
    );
  });

  it('addTask returns this for chaining and accepts deps added later', async () => {
    const s = new DagScheduler();
    const returned = s.addTask({ id: 'b', deps: ['a'], run: noop });
    assert.equal(returned, s);
    s.addTask({ id: 'a', run: noop }).validate();
    const summary = await s.run();
    assert.equal(summary.succeeded, true);
  });

  it('rejects unknown dependencies via validate(), validateGraph() and run() without executing tasks', async () => {
    let invoked = 0;
    const s = new DagScheduler()
      .addTask({ id: 'ok', run: () => void invoked++ })
      .addTask({ id: 'b', deps: ['ok', 'ghost'], run: () => void invoked++ });
    const check = isError(UnknownDependencyError, (e) => {
      assert.equal(e.taskId, 'b');
      assert.equal(e.dependencyId, 'ghost');
    });
    assert.throws(() => s.validate(), check);
    assert.throws(() => validateGraph([{ id: 'b', deps: ['ghost'], run: noop }]), check);
    const events = record(s);
    await assert.rejects(() => s.run(), check);
    assert.equal(invoked, 0, 'no task runs when validation fails');
    assert.deepEqual(events, []);
  });

  it('detects a self-loop as [id, id]', async () => {
    const check = isError(CycleDetectedError, (e) => assert.deepEqual([...e.cycle], ['a', 'a']));
    assert.throws(() => validateGraph([{ id: 'a', deps: ['a'], run: noop }]), check);
    const s = new DagScheduler().addTask({ id: 'a', deps: ['a'], run: noop });
    assert.throws(() => s.validate(), check);
    await assert.rejects(() => s.run(), check);
  });

  it('detects a two-node cycle', () => {
    const deps = { a: ['b'], b: ['a'] };
    assert.throws(
      () => validateGraph(tasksFrom(deps)),
      isError(CycleDetectedError, (e) => assertValidCycle(e.cycle, deps, ['a', 'b'])),
    );
  });

  it('detects a multi-node cycle and reports only the nodes on it', async () => {
    // d and e lead into / hang off the cycle a -> b -> c -> a but are not part of it.
    const deps: Record<string, readonly string[]> = {
      d: ['a'],
      a: ['b'],
      b: ['c'],
      c: ['a'],
      e: [],
      f: ['e', 'c'],
    };
    const check = isError(CycleDetectedError, (e) => assertValidCycle(e.cycle, deps, ['a', 'b', 'c']));
    assert.throws(() => validateGraph(tasksFrom(deps)), check);
    assert.throws(() => topologicalSort(tasksFrom(deps)), check);

    let invoked = 0;
    const s = new DagScheduler();
    for (const [id, d] of Object.entries(deps)) s.addTask({ id, deps: d, run: () => void invoked++ });
    await assert.rejects(() => s.run(), check);
    assert.equal(invoked, 0);
  });

  it('rejects invalid concurrency', () => {
    for (const concurrency of [0, -1, 1.5, Number.NaN, -Infinity]) {
      assert.throws(
        () => new DagScheduler({ concurrency }),
        isError(InvalidConfigError, (e) => assert.equal(e.field, 'concurrency')),
        `concurrency ${concurrency}`,
      );
    }
    for (const concurrency of [1, 3, Infinity]) new DagScheduler({ concurrency });
  });

  it('rejects an invalid failureMode', () => {
    assert.throws(
      () => new DagScheduler({ failureMode: 'explode' as FailureMode }),
      isError(InvalidConfigError, (e) => assert.equal(e.field, 'failureMode')),
    );
    new DagScheduler({ failureMode: 'fail-fast' });
    new DagScheduler({ failureMode: 'continue-on-error' });
  });

  it('rejects invalid retry policies in addTask and validateGraph', () => {
    const bad = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Number.NaN },
      { maxRetries: Infinity },
      { maxRetries: 1, delayMs: -1 },
      { maxRetries: 1, delayMs: Number.NaN },
      { maxRetries: 1, delayMs: Infinity },
    ];
    for (const retry of bad) {
      const check = isError(InvalidConfigError, (e) => assert.equal(e.field, 'retry'));
      assert.throws(() => new DagScheduler().addTask({ id: 'a', retry, run: noop }), check, JSON.stringify(retry));
      assert.throws(() => validateGraph([{ id: 'a', retry, run: noop }]), check, JSON.stringify(retry));
    }
    const s = new DagScheduler();
    s.addTask({ id: 'a', retry: { maxRetries: 0 }, run: noop });
    s.addTask({ id: 'b', retry: { maxRetries: 2, delayMs: 0 }, run: noop });
    s.addTask({ id: 'c', retry: { maxRetries: 2, delayMs: 1.5 }, run: noop });
    s.validate();
  });

  it('deduplicates repeated deps', async () => {
    let seen: Record<string, unknown> = {};
    const s = new DagScheduler()
      .addTask({ id: 'a', run: () => 1 })
      .addTask({ id: 'b', deps: ['a', 'a', 'a'], run: (ctx) => void (seen = snapshot(ctx.results)) });
    const summary = await s.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(seen, { a: 1 });
  });
});

// ---------------------------------------------------------------------------
// topologicalSort
// ---------------------------------------------------------------------------

describe('topologicalSort', () => {
  it('picks the lexicographically smallest ready id each step', () => {
    // Ready initially: c, d -> c; then a becomes ready and beats d.
    const order = topologicalSort(tasksFrom({ d: [], b: ['d'], c: [], a: ['c'] }));
    assert.deepEqual(order, ['c', 'a', 'd', 'b']);
  });

  it('uses plain JS string comparison (code units, not locale)', () => {
    const order = topologicalSort(tasksFrom({ b: [], a: [], B: [], '9': [], '10': [] }));
    assert.deepEqual(order, ['10', '9', 'B', 'a', 'b']);
  });

  it('places every dependency before its dependents', () => {
    const deps = { e: ['d', 'b'], d: ['c'], c: ['a'], b: ['a'], a: [], z: [] };
    const order = topologicalSort(tasksFrom(deps));
    assert.equal(order.length, 6);
    assert.deepEqual([...order].sort(), ['a', 'b', 'c', 'd', 'e', 'z']);
    for (const [id, d] of Object.entries(deps)) {
      for (const dep of d) assert.ok(order.indexOf(dep) < order.indexOf(id), `${dep} before ${id}`);
    }
    assert.deepEqual(order, ['a', 'b', 'c', 'd', 'e', 'z']);
  });

  it('validates before sorting', () => {
    assert.throws(() => topologicalSort(tasksFrom({ a: ['nope'] })), UnknownDependencyError);
  });
});

// ---------------------------------------------------------------------------
// Basic execution
// ---------------------------------------------------------------------------

describe('execution', () => {
  it('runs an empty scheduler', async () => {
    const s = new DagScheduler();
    const events = record(s);
    const summary = await s.run();
    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual([...summary.order], []);
    assert.deepEqual(events, []);
  });

  it('runs a linear chain, passing only the direct dependency result', async () => {
    const seen: Record<string, Record<string, unknown>> = {};
    const contexts: Array<Pick<TaskContext, 'taskId' | 'attempt'>> = [];
    const task = (id: string, deps: string[], value: unknown): TaskDefinition => ({
      id,
      deps,
      run: async (ctx) => {
        contexts.push({ taskId: ctx.taskId, attempt: ctx.attempt });
        seen[id] = snapshot(ctx.results);
        await sleep(1);
        return value;
      },
    });
    // Added in reverse order on purpose.
    const s = new DagScheduler()
      .addTask(task('c', ['b'], 'C'))
      .addTask(task('b', ['a'], 'B'))
      .addTask(task('a', [], 'A'));
    const summary = await s.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual([...summary.order], ['a', 'b', 'c']);
    assert.deepEqual(seen, { a: {}, b: { a: 'A' }, c: { b: 'B' } });
    assert.deepEqual(contexts, [
      { taskId: 'a', attempt: 1 },
      { taskId: 'b', attempt: 1 },
      { taskId: 'c', attempt: 1 },
    ]);
    for (const [id, value] of [['a', 'A'], ['b', 'B'], ['c', 'C']] as const) {
      const r = resultOf(summary, id);
      assert.equal(r.id, id);
      assert.equal(r.status, 'succeeded');
      assert.equal(r.attempts, 1);
      assert.equal(r.value, value);
    }
  });

  it('runs a diamond; the join sees both parents but not the root', async () => {
    const seen: Record<string, Record<string, unknown>> = {};
    const s = new DagScheduler()
      .addTask({ id: 'a', run: () => 1 })
      .addTask({ id: 'b', deps: ['a'], run: (ctx) => ((seen.b = snapshot(ctx.results)), 2) })
      .addTask({ id: 'c', deps: ['a'], run: async (ctx) => ((seen.c = snapshot(ctx.results)), 3) })
      .addTask({ id: 'd', deps: ['b', 'c'], run: (ctx) => ((seen.d = snapshot(ctx.results)), 4) });
    const summary = await s.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(seen, { b: { a: 1 }, c: { a: 1 }, d: { b: 2, c: 3 } });
    assert.equal(summary.order[0], 'a');
    assert.equal(summary.order[3], 'd');
    assert.deepEqual([...summary.order].sort(), ['a', 'b', 'c', 'd']);
    assert.equal(resultOf(summary, 'd').value, 4);
  });

  it('runs fan-out/fan-in; the sink sees only its direct deps', async () => {
    const seen: Record<string, Record<string, unknown>> = {};
    const s = new DagScheduler().addTask({ id: 'root', run: () => 'r' });
    const mids = ['m1', 'm2', 'm3', 'm4'];
    for (const [i, id] of mids.entries()) {
      s.addTask({
        id,
        deps: ['root'],
        run: async (ctx) => {
          seen[id] = snapshot(ctx.results);
          await sleep(4 - i);
          return i;
        },
      });
    }
    s.addTask({ id: 'sink', deps: mids, run: (ctx) => ((seen.sink = snapshot(ctx.results)), 'done') });
    const summary = await s.run();

    assert.equal(summary.succeeded, true);
    for (const id of mids) assert.deepEqual(seen[id], { root: 'r' });
    assert.deepEqual(seen.sink, { m1: 0, m2: 1, m3: 2, m4: 3 });
    assert.equal(summary.order[0], 'root');
    assert.equal(summary.order[summary.order.length - 1], 'sink');
    assert.equal(resultOf(summary, 'sink').value, 'done');
    assert.equal(summary.results.size, 6);
  });

  it('does not start a dependent until its dependency has settled', async () => {
    const gate = deferred<string>();
    let bStarted = false;
    const s = new DagScheduler()
      .addTask({ id: 'a', run: () => gate.promise })
      .addTask({ id: 'b', deps: ['a'], run: () => void (bStarted = true) });
    const running = s.run();
    await sleep(10);
    assert.equal(bStarted, false);
    gate.resolve('A');
    const summary = await running;
    assert.equal(bStarted, true);
    assert.equal(summary.succeeded, true);
  });

  it('accepts synchronous tasks and records their values', async () => {
    const s = new DagScheduler().addTask({ id: 'sync', run: () => 42 });
    const summary = await s.run();
    assert.equal(resultOf(summary, 'sync').value, 42);
  });
});

// ---------------------------------------------------------------------------
// Concurrency & dispatch
// ---------------------------------------------------------------------------

describe('concurrency', () => {
  it('never exceeds the concurrency limit and actually reaches it', async () => {
    let active = 0;
    let peak = 0;
    const s = new DagScheduler({ concurrency: 3 });
    for (let i = 0; i < 9; i++) {
      s.addTask({
        id: `t${i}`,
        deps: i >= 6 ? ['t0'] : [],
        run: async () => {
          active++;
          peak = Math.max(peak, active);
          await sleep(2 + (i % 3) * 3);
          active--;
          return i;
        },
      });
    }
    const summary = await s.run();
    assert.equal(summary.succeeded, true);
    assert.equal(peak, 3);
    assert.equal(active, 0);
  });

  it('runs everything in parallel with the default (Infinity) concurrency', async () => {
    const gate = deferred();
    let started = 0;
    const s = new DagScheduler();
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      s.addTask({ id, run: async () => ((started++), await gate.promise) });
    }
    const running = s.run();
    await sleep(5);
    assert.equal(started, 5);
    gate.resolve();
    assert.equal((await running).succeeded, true);
  });

  it('keeps the slot occupied during a retry delay', async () => {
    let aCalls = 0;
    const s = new DagScheduler({ concurrency: 1 });
    const events = record(s);
    s.addTask({
      id: 'a',
      retry: { maxRetries: 1, delayMs: 20 },
      run: () => {
        if (++aCalls === 1) throw new Error('first');
        return 'ok';
      },
    });
    s.addTask({ id: 'b', run: () => 'b' });
    const summary = await s.run();
    assert.equal(summary.succeeded, true);
    const bStart = events.findIndex((e) => e.type === 'task:start' && e.taskId === 'b');
    const aComplete = events.findIndex((e) => e.type === 'task:complete' && e.taskId === 'a');
    assert.ok(aComplete >= 0 && bStart > aComplete, 'b starts only after a reaches a terminal state');
  });
});

describe('deterministic dispatch', () => {
  it('starts ready tasks in lexicographic order regardless of insertion order (concurrency 1)', async () => {
    const s = new DagScheduler({ concurrency: 1 });
    const events = record(s);
    for (const id of ['e', 'c', 'a', 'd', 'b']) s.addTask({ id, run: async () => sleep(1) });
    const summary = await s.run();
    assert.deepEqual(starts(events).map((e) => e.taskId), ['a', 'b', 'c', 'd', 'e']);
    assert.deepEqual([...summary.order], ['a', 'b', 'c', 'd', 'e']);
  });

  it('starts ready tasks in lexicographic order with unlimited concurrency', async () => {
    const s = new DagScheduler();
    const events = record(s);
    s.addTask({ id: 'root', run: noop });
    for (const id of ['z', 'x', 'y']) s.addTask({ id, deps: ['root'], run: noop });
    for (const id of ['q', 'p']) s.addTask({ id, run: noop });
    await s.run();
    const order = starts(events).map((e) => e.taskId);
    assert.deepEqual(order.slice(0, 3), ['p', 'q', 'root']);
    assert.deepEqual(order.slice(3), ['x', 'y', 'z']);
  });

  it('a newly ready task with a smaller id beats an older ready task for a freed slot', async () => {
    // Ready at start: m, z -> m runs. When m finishes, a (dep on m) and z are both ready -> a first.
    const s = new DagScheduler({ concurrency: 1 });
    const events = record(s);
    s.addTask({ id: 'z', run: noop });
    s.addTask({ id: 'a', deps: ['m'], run: noop });
    s.addTask({ id: 'm', run: noop });
    await s.run();
    assert.deepEqual(starts(events).map((e) => e.taskId), ['m', 'a', 'z']);
  });

  it('fills freed slots in lexicographic order as tasks finish (concurrency 2)', async () => {
    const gates = new Map<string, Deferred<void>>();
    const started: string[] = [];
    const s = new DagScheduler({ concurrency: 2 });
    for (const id of ['d', 'b', 'e', 'a', 'c']) {
      const gate = deferred();
      gates.set(id, gate);
      s.addTask({ id, run: async () => ((started.push(id)), await gate.promise) });
    }
    const running = s.run();
    await sleep(5);
    assert.deepEqual(started, ['a', 'b']);
    gates.get('b')!.resolve();
    await sleep(5);
    assert.deepEqual(started, ['a', 'b', 'c']);
    gates.get('a')!.resolve();
    await sleep(5);
    assert.deepEqual(started, ['a', 'b', 'c', 'd']);
    gates.get('d')!.resolve();
    gates.get('c')!.resolve();
    await sleep(5);
    assert.deepEqual(started, ['a', 'b', 'c', 'd', 'e']);
    gates.get('e')!.resolve();
    const summary = await running;
    assert.deepEqual([...summary.order], ['b', 'a', 'd', 'c', 'e']);
  });
});

// ---------------------------------------------------------------------------
// Retries
// ---------------------------------------------------------------------------

describe('retries', () => {
  it('succeeds on a later attempt', async () => {
    const attempts: number[] = [];
    const s = new DagScheduler();
    const events = record(s);
    s.addTask({
      id: 'flaky',
      retry: { maxRetries: 3 },
      run: async (ctx) => {
        attempts.push(ctx.attempt);
        if (ctx.attempt < 3) throw new Error(`boom ${ctx.attempt}`);
        return 'finally';
      },
    });
    const summary = await s.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(attempts, [1, 2, 3]);
    const r = resultOf(summary, 'flaky');
    assert.equal(r.status, 'succeeded');
    assert.equal(r.attempts, 3);
    assert.equal(r.value, 'finally');
    assert.deepEqual(retries(events).map((e) => e.attempt), [1, 2]);
  });

  it('fails after exhausting retries, keeping the last error', async () => {
    const errors: Error[] = [];
    const s = new DagScheduler();
    const events = record(s);
    s.addTask({
      id: 'bad',
      retry: { maxRetries: 2 },
      run: (ctx) => {
        const err = new Error(`fail ${ctx.attempt}`);
        errors.push(err);
        throw err; // synchronous throw must be handled too
      },
    });
    const summary = await s.run();
    assert.equal(summary.succeeded, false);
    const r = resultOf(summary, 'bad');
    assert.equal(r.status, 'failed');
    assert.equal(r.attempts, 3);
    assert.equal(errors.length, 3);
    assert.equal(r.error, errors[2]);
    assert.deepEqual([...summary.order], ['bad']);
    assert.equal(retries(events).length, 2);
    assert.deepEqual(
      retries(events).map((e) => e.error),
      [errors[0], errors[1]],
    );
  });

  it('does not retry without a policy or with maxRetries 0', async () => {
    const s = new DagScheduler({ failureMode: 'continue-on-error' });
    const events = record(s);
    s.addTask({ id: 'none', run: () => Promise.reject(new Error('x')) });
    s.addTask({ id: 'zero', retry: { maxRetries: 0, delayMs: 5 }, run: () => Promise.reject(new Error('y')) });
    const summary = await s.run();
    assert.equal(resultOf(summary, 'none').attempts, 1);
    assert.equal(resultOf(summary, 'zero').attempts, 1);
    assert.equal(resultOf(summary, 'none').status, 'failed');
    assert.equal(retries(events).length, 0);
  });

  it('waits delayMs between attempts', async () => {
    const times: number[] = [];
    const s = new DagScheduler().addTask({
      id: 'slow-retry',
      retry: { maxRetries: 2, delayMs: 30 },
      run: (ctx) => {
        times.push(performance.now());
        if (ctx.attempt < 3) throw new Error('again');
        return 'ok';
      },
    });
    const summary = await s.run();
    assert.equal(resultOf(summary, 'slow-retry').attempts, 3);
    assert.equal(times.length, 3);
    assert.ok(times[1]! - times[0]! >= 25, `gap 1 was ${times[1]! - times[0]!}ms`);
    assert.ok(times[2]! - times[1]! >= 25, `gap 2 was ${times[2]! - times[1]!}ms`);
  });

  it('abort during the retry delay cancels immediately without another attempt', async () => {
    const controller = new AbortController();
    let calls = 0;
    const s = new DagScheduler();
    const events = record(s);
    s.addTask({
      id: 'waiting',
      retry: { maxRetries: 5, delayMs: 2000 },
      run: () => {
        calls++;
        throw new Error('nope');
      },
    });
    s.onEvent((e) => {
      if (e.type === 'task:retry') setTimeout(() => controller.abort(), 10);
    });
    const t0 = performance.now();
    const summary = await s.run(controller.signal);
    const elapsed = performance.now() - t0;

    assert.ok(elapsed < 1000, `run took ${elapsed}ms; the delay was not cancelled`);
    assert.equal(calls, 1);
    const r = resultOf(summary, 'waiting');
    assert.equal(r.status, 'cancelled');
    assert.equal(r.attempts, 1);
    assert.equal(summary.succeeded, false);
    assert.deepEqual([...summary.order], []);
    assert.equal(starts(events).length, 1);
    assertCompletedOnce(events, { waiting: 'cancelled' });
  });
});

// ---------------------------------------------------------------------------
// Failure modes
// ---------------------------------------------------------------------------

describe('fail-fast', () => {
  it('aborts in-flight tasks, cancels pending ones and waits for in-flight cleanup', async () => {
    const started = { fail: deferred(), slow: deferred(), resolves: deferred() };
    const failGate = deferred<never>();
    const resolvesGate = deferred<string>();
    const signals: Record<string, AbortSignal> = {};
    let slowCleanedUp = false;
    let unstartedInvoked = false;

    // Default failureMode is fail-fast.
    const s = new DagScheduler({ concurrency: 3 });
    const events = record(s);
    s.addTask({
      id: 'a-fail',
      run: (ctx) => {
        signals.fail = ctx.signal;
        started.fail.resolve();
        return failGate.promise;
      },
    });
    s.addTask({
      id: 'b-slow',
      run: (ctx) => {
        signals.slow = ctx.signal;
        started.slow.resolve();
        return new Promise((_, reject) => {
          ctx.signal.addEventListener('abort', () => {
            setTimeout(() => {
              slowCleanedUp = true;
              reject(new Error('aborted'));
            }, 15);
          });
        });
      },
    });
    s.addTask({
      id: 'c-resolves',
      run: (ctx) => {
        signals.resolves = ctx.signal;
        started.resolves.resolve();
        return resolvesGate.promise;
      },
    });
    s.addTask({ id: 'd-unstarted', run: () => void (unstartedInvoked = true) });
    s.addTask({ id: 'e-dependent', deps: ['b-slow'], run: () => void (unstartedInvoked = true) });

    let settled = false;
    const running = s.run().then((summary) => ((settled = true), summary));
    await Promise.all([started.fail.promise, started.slow.promise, started.resolves.promise]);
    assert.equal(signals.slow?.aborted, false);

    const failure = new Error('task failed');
    failGate.reject(failure);
    await sleep(5);
    assert.equal(signals.slow?.aborted, true, 'in-flight task sees ctx.signal.aborted');
    assert.equal(signals.resolves?.aborted, true, 'in-flight task sees ctx.signal.aborted');
    assert.equal(settled, false, 'run() waits for in-flight tasks');

    await sleep(30);
    assert.equal(slowCleanedUp, true);
    assert.equal(settled, false, 'run() still waits for the task that has not settled');

    resolvesGate.resolve('late value');
    const summary = await running;

    assert.equal(unstartedInvoked, false);
    assert.equal(summary.succeeded, false);
    const fail = resultOf(summary, 'a-fail');
    assert.equal(fail.status, 'failed');
    assert.equal(fail.attempts, 1);
    assert.equal(fail.error, failure);
    const slow = resultOf(summary, 'b-slow');
    assert.equal(slow.status, 'cancelled', 'rejecting after internal abort counts as cancelled');
    assert.equal(slow.attempts, 1);
    const resolves = resultOf(summary, 'c-resolves');
    assert.equal(resolves.status, 'succeeded');
    assert.equal(resolves.value, 'late value');
    for (const id of ['d-unstarted', 'e-dependent']) {
      assert.equal(resultOf(summary, id).status, 'cancelled');
      assert.equal(resultOf(summary, id).attempts, 0);
    }
    assert.deepEqual([...summary.order], ['a-fail', 'c-resolves']);
    assert.deepEqual(starts(events).map((e) => e.taskId), ['a-fail', 'b-slow', 'c-resolves']);
    assertCompletedOnce(events, {
      'a-fail': 'failed',
      'b-slow': 'cancelled',
      'c-resolves': 'succeeded',
      'd-unstarted': 'cancelled',
      'e-dependent': 'cancelled',
    });
  });

  it('cancels a task that is waiting in a retry delay', async () => {
    const failGate = deferred<never>();
    let retryCalls = 0;
    const s = new DagScheduler({ failureMode: 'fail-fast' });
    s.addTask({ id: 'a', run: () => failGate.promise });
    s.addTask({
      id: 'b',
      retry: { maxRetries: 3, delayMs: 2000 },
      run: () => {
        retryCalls++;
        throw new Error('b fails');
      },
    });
    s.onEvent((e) => {
      if (e.type === 'task:retry' && e.taskId === 'b') setTimeout(() => failGate.reject(new Error('a fails')), 5);
    });
    const t0 = performance.now();
    const summary = await s.run();
    assert.ok(performance.now() - t0 < 1000, 'retry delay was cut short');
    assert.equal(retryCalls, 1);
    assert.equal(resultOf(summary, 'a').status, 'failed');
    assert.equal(resultOf(summary, 'b').status, 'cancelled');
    assert.equal(resultOf(summary, 'b').attempts, 1);
  });
});

describe('continue-on-error', () => {
  it('skips direct and transitive dependents while independent branches succeed', async () => {
    const xGate = deferred<string>();
    const xStarted = deferred();
    const invoked: string[] = [];
    let xSignal: AbortSignal | undefined;
    const s = new DagScheduler({ failureMode: 'continue-on-error' });
    const events = record(s);
    const track = (id: string, value: unknown) => () => ((invoked.push(id)), value);

    s.addTask({ id: 'a', run: async () => ((invoked.push('a')), await sleep(1), Promise.reject(new Error('a broke'))) });
    s.addTask({ id: 'b', deps: ['a'], run: track('b', 'B') });
    s.addTask({ id: 'c', deps: ['b'], run: track('c', 'C') });
    s.addTask({ id: 'd', deps: ['a', 'x'], run: track('d', 'D') });
    s.addTask({
      id: 'x',
      run: (ctx) => {
        invoked.push('x');
        xSignal = ctx.signal;
        xStarted.resolve();
        return xGate.promise;
      },
    });
    s.addTask({ id: 'y', deps: ['x'], run: (ctx) => ((invoked.push('y')), snapshot(ctx.results)) });
    s.addTask({ id: 'z', run: track('z', 'Z') });

    const running = s.run();
    await xStarted.promise;
    await sleep(10); // a has failed by now
    assert.equal(xSignal?.aborted, false, 'unrelated in-flight task is not aborted');
    xGate.resolve('X');
    const summary = await running;

    assert.equal(summary.succeeded, false);
    assert.equal(resultOf(summary, 'a').status, 'failed');
    assert.equal(resultOf(summary, 'a').attempts, 1);
    for (const id of ['b', 'c', 'd']) {
      assert.equal(resultOf(summary, id).status, 'skipped', id);
      assert.equal(resultOf(summary, id).attempts, 0, id);
    }
    assert.equal(resultOf(summary, 'x').value, 'X');
    assert.deepEqual(resultOf(summary, 'y').value, { x: 'X' });
    assert.equal(resultOf(summary, 'z').value, 'Z');
    for (const id of ['x', 'y', 'z']) assert.equal(resultOf(summary, id).status, 'succeeded');
    assert.deepEqual([...invoked].sort(), ['a', 'x', 'y', 'z']);
    assert.deepEqual([...summary.order].sort(), ['a', 'x', 'y', 'z']);
    assert.ok(summary.order.indexOf('x') < summary.order.indexOf('y'));
    assertCompletedOnce(events, {
      a: 'failed',
      b: 'skipped',
      c: 'skipped',
      d: 'skipped',
      x: 'succeeded',
      y: 'succeeded',
      z: 'succeeded',
    });
  });
});

// ---------------------------------------------------------------------------
// External cancellation
// ---------------------------------------------------------------------------

describe('external cancellation', () => {
  type Mode = 'constructor' | 'run';
  const make = (mode: Mode, controller: AbortController, extra: { concurrency?: number; failureMode?: FailureMode } = {}) => {
    if (mode === 'constructor') {
      return { scheduler: new DagScheduler({ ...extra, signal: controller.signal }), runArg: undefined };
    }
    // An unaborted constructor signal must combine with the run() signal.
    const idle = new AbortController();
    return { scheduler: new DagScheduler({ ...extra, signal: idle.signal }), runArg: controller.signal };
  };

  for (const mode of ['constructor', 'run'] as const) {
    it(`pre-aborted ${mode} signal cancels every task without invoking any`, async () => {
      const controller = new AbortController();
      controller.abort();
      const { scheduler: s, runArg } = make(mode, controller);
      const events = record(s);
      let invoked = 0;
      s.addTask({ id: 'a', run: () => void invoked++ });
      s.addTask({ id: 'b', deps: ['a'], run: () => void invoked++ });
      s.addTask({ id: 'c', run: () => void invoked++ });
      const summary = await s.run(runArg);

      assert.equal(invoked, 0);
      assert.equal(summary.succeeded, false);
      assert.deepEqual([...summary.order], []);
      for (const id of ['a', 'b', 'c']) {
        assert.equal(resultOf(summary, id).status, 'cancelled');
        assert.equal(resultOf(summary, id).attempts, 0);
      }
      assert.equal(starts(events).length, 0);
      assertCompletedOnce(events, { a: 'cancelled', b: 'cancelled', c: 'cancelled' });
    });

    for (const failureMode of ['fail-fast', 'continue-on-error'] as const) {
      it(`mid-run abort via ${mode} signal (${failureMode}) aborts in-flight and cancels unstarted tasks`, async () => {
        const controller = new AbortController();
        const { scheduler: s, runArg } = make(mode, controller, { concurrency: 2, failureMode });
        const events = record(s);
        const started = { a: deferred(), b: deferred() };
        const bGate = deferred<string>();
        const signals: Record<string, AbortSignal> = {};
        let laterInvoked = false;

        s.addTask({
          id: 'a',
          run: (ctx) => {
            signals.a = ctx.signal;
            started.a.resolve();
            return new Promise((_, reject) => {
              ctx.signal.addEventListener('abort', () => reject(new Error('a aborted')));
            });
          },
        });
        s.addTask({
          id: 'b',
          run: (ctx) => {
            signals.b = ctx.signal;
            started.b.resolve();
            return bGate.promise;
          },
        });
        s.addTask({ id: 'c', deps: ['a'], run: () => void (laterInvoked = true) });
        s.addTask({ id: 'd', run: () => void (laterInvoked = true) }); // blocked by concurrency

        let settled = false;
        const running = s.run(runArg).then((summary) => ((settled = true), summary));
        await Promise.all([started.a.promise, started.b.promise]);
        controller.abort();
        await sleep(5);
        assert.equal(signals.a?.aborted, true);
        assert.equal(signals.b?.aborted, true);
        assert.equal(settled, false, 'waits for in-flight b');
        bGate.resolve('B');
        const summary = await running;

        assert.equal(laterInvoked, false);
        assert.equal(summary.succeeded, false);
        assert.equal(resultOf(summary, 'a').status, 'cancelled');
        assert.equal(resultOf(summary, 'a').attempts, 1);
        assert.equal(resultOf(summary, 'b').status, 'succeeded');
        assert.equal(resultOf(summary, 'b').value, 'B');
        for (const id of ['c', 'd']) {
          assert.equal(resultOf(summary, id).status, 'cancelled');
          assert.equal(resultOf(summary, id).attempts, 0);
        }
        assert.deepEqual([...summary.order], ['b']);
        assert.deepEqual(starts(events).map((e) => e.taskId), ['a', 'b']);
        assertCompletedOnce(events, { a: 'cancelled', b: 'succeeded', c: 'cancelled', d: 'cancelled' });
      });
    }
  }
});

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

describe('events', () => {
  it('emits the exact start/retry/complete stream', async () => {
    const retryError = new Error('transient');
    const s = new DagScheduler({ concurrency: 1 });
    const events = record(s);
    s.addTask({ id: 'a', run: () => 'A' });
    s.addTask({
      id: 'b',
      deps: ['a'],
      retry: { maxRetries: 1 },
      run: (ctx) => {
        if (ctx.attempt === 1) throw retryError;
        return 'B';
      },
    });
    await s.run();
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 1 },
      { type: 'task:start', taskId: 'b', attempt: 1 },
      { type: 'task:retry', taskId: 'b', attempt: 1, error: retryError },
      { type: 'task:start', taskId: 'b', attempt: 2 },
      { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 2 },
    ]);
  });

  it('emits task:start synchronously right before each invocation', async () => {
    const s = new DagScheduler();
    const events = record(s);
    const lastAtInvocation: Array<RunEvent | undefined> = [];
    s.addTask({
      id: 'a',
      retry: { maxRetries: 1 },
      run: (ctx) => {
        lastAtInvocation.push(events[events.length - 1]);
        if (ctx.attempt === 1) throw new Error('retry me');
      },
    });
    await s.run();
    assert.deepEqual(lastAtInvocation, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:start', taskId: 'a', attempt: 2 },
    ]);
  });

  it('emits failed completion after exhausting retries', async () => {
    const s = new DagScheduler();
    const events = record(s);
    s.addTask({ id: 'x', retry: { maxRetries: 1 }, run: () => Promise.reject(new Error('no')) });
    await s.run();
    assert.deepEqual(
      events.map((e) => e.type),
      ['task:start', 'task:retry', 'task:start', 'task:complete'],
    );
    assert.deepEqual(completes(events), [{ type: 'task:complete', taskId: 'x', status: 'failed', attempts: 2 }]);
  });

  it('onEvent returns an idempotent unsubscribe that removes only that listener', async () => {
    const s = new DagScheduler().addTask({ id: 'a', run: noop });
    const kept: RunEvent[] = [];
    const removed: RunEvent[] = [];
    s.onEvent((e) => kept.push(e));
    const unsubscribe = s.onEvent((e) => removed.push(e));

    await s.run();
    assert.equal(removed.length, 2);
    assert.equal(kept.length, 2);

    unsubscribe();
    unsubscribe(); // idempotent
    await s.run();
    assert.equal(removed.length, 2, 'unsubscribed listener receives nothing more');
    assert.equal(kept.length, 4, 'other listener is unaffected');
  });

  it('unsubscribing before any run (twice) leaves other listeners intact', async () => {
    const s = new DagScheduler().addTask({ id: 'a', run: noop });
    const log: string[] = [];
    const unsubA = s.onEvent((e) => log.push(`A:${e.type}`));
    s.onEvent((e) => log.push(`B:${e.type}`));
    unsubA();
    unsubA();
    await s.run();
    assert.deepEqual(log, ['B:task:start', 'B:task:complete']);
  });
});

// ---------------------------------------------------------------------------
// Reuse
// ---------------------------------------------------------------------------

describe('reusable scheduler', () => {
  it('produces independent runs with fresh state and untouched task definitions', async () => {
    let flakyCalls = 0;
    const seenAttempts: number[] = [];
    const deps = Object.freeze(['a', 'a']);
    const flaky: TaskDefinition<string> = Object.freeze({
      id: 'b',
      deps,
      retry: Object.freeze({ maxRetries: 1 }),
      run: (ctx: TaskContext) => {
        seenAttempts.push(ctx.attempt);
        if (++flakyCalls === 1) throw new Error('only the very first call fails');
        return `b${flakyCalls}`;
      },
    });
    const s = new DagScheduler().addTask(Object.freeze({ id: 'a', run: () => 'A' })).addTask(flaky);
    const events = record(s);

    const first = await s.run();
    const second = await s.run();

    assert.notEqual(first, second);
    assert.notEqual(first.results, second.results);
    assert.equal(first.succeeded, true);
    assert.equal(second.succeeded, true);
    assert.equal(resultOf(first, 'b').attempts, 2);
    assert.equal(resultOf(first, 'b').value, 'b2');
    assert.equal(resultOf(second, 'b').attempts, 1, 'attempt counter resets per run');
    assert.equal(resultOf(second, 'b').value, 'b3');
    assert.deepEqual(seenAttempts, [1, 2, 1]);
    assert.deepEqual([...first.order], ['a', 'b']);
    assert.deepEqual([...second.order], ['a', 'b']);
    assert.deepEqual([...deps], ['a', 'a'], 'task definition not mutated');
    assert.equal(completes(events).length, 4, 'each run completes each task once');
  });

  it('a cancelled run does not leak into the next run', async () => {
    const s = new DagScheduler({ failureMode: 'fail-fast' });
    let shouldFail = true;
    s.addTask({ id: 'a', run: () => (shouldFail ? Promise.reject(new Error('first run')) : 'ok') });
    s.addTask({ id: 'b', deps: ['a'], run: () => 'b' });

    const aborted = new AbortController();
    aborted.abort();
    const cancelled = await s.run(aborted.signal);
    assert.equal(resultOf(cancelled, 'a').status, 'cancelled');

    const failed = await s.run();
    assert.equal(resultOf(failed, 'a').status, 'failed');
    assert.equal(resultOf(failed, 'b').status, 'cancelled');

    shouldFail = false;
    const ok = await s.run();
    assert.equal(ok.succeeded, true);
    assert.equal(resultOf(ok, 'b').value, 'b');
    assert.equal(resultOf(cancelled, 'a').status, 'cancelled', 'earlier summary unchanged');
    assert.equal(resultOf(failed, 'a').status, 'failed', 'earlier summary unchanged');
  });
});
