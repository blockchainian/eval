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
  RetryPolicy,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TerminalTaskStatus,
} from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (error: unknown) => void;
}

interface ControlledRun {
  readonly run: (ctx: TaskContext) => Promise<unknown>;
  readonly contexts: TaskContext[];
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: unknown) => void;
}

interface ExpectedResult {
  readonly status: TerminalTaskStatus;
  readonly attempts: number;
  readonly value?: unknown;
  readonly error?: unknown;
}

function createDeferred<T = unknown>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Creates a task body whose settlement is driven by the test. Every invocation
 * records its context; with `rejectOnAbort` the body rejects as soon as
 * `ctx.signal` aborts, like a well-behaved cancellable task.
 */
function createControlledRun(options: { rejectOnAbort?: boolean } = {}): ControlledRun {
  const deferred = createDeferred<unknown>();
  const contexts: TaskContext[] = [];

  function run(ctx: TaskContext): Promise<unknown> {
    contexts.push(ctx);

    if (options.rejectOnAbort) {
      ctx.signal.addEventListener('abort', () => {
        deferred.reject(new Error(`${ctx.taskId} aborted`));
      });
    }

    return deferred.promise;
  }

  return { run, contexts, resolve: deferred.resolve, reject: deferred.reject };
}

function catchError(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }

  return assert.fail('expected the function to throw');
}

async function catchRejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }

  return assert.fail('expected the promise to reject');
}

function formatEvents(events: readonly RunEvent[]): string[] {
  return events.map((event) => {
    if (event.type === 'task:start') {
      return `start ${event.taskId}#${event.attempt}`;
    }

    if (event.type === 'task:retry') {
      return `retry ${event.taskId}#${event.attempt}`;
    }

    return `complete ${event.taskId} ${event.status} ${event.attempts}`;
  });
}

function listCompletedIds(events: readonly RunEvent[]): string[] {
  return events
    .filter((event) => event.type === 'task:complete')
    .map((event) => event.taskId)
    .sort();
}

function listStartedIds(events: readonly RunEvent[]): string[] {
  return events.filter((event) => event.type === 'task:start').map((event) => event.taskId);
}

function assertResult(summary: RunSummary, id: string, expected: ExpectedResult): void {
  const result = summary.results.get(id);

  assert.ok(result, `missing result for ${id}`);
  assert.equal(result.id, id);
  assert.equal(result.status, expected.status, `status of ${id}`);
  assert.equal(result.attempts, expected.attempts, `attempts of ${id}`);

  if ('value' in expected) {
    assert.deepEqual(result.value, expected.value, `value of ${id}`);
  }

  if ('error' in expected) {
    assert.equal(result.error, expected.error, `error of ${id}`);
  }
}

/**
 * Asserts that `cycle` is closed, visits exactly `members`, and that every
 * consecutive pair is an edge of the graph, all in one consistent direction.
 */
function assertCycle(cycle: readonly string[], deps: Record<string, readonly string[]>, members: string[]): void {
  assert.equal(cycle.length, members.length + 1, `cycle ${cycle.join(' -> ')}`);
  assert.equal(cycle[0], cycle[cycle.length - 1]);
  assert.deepEqual([...cycle.slice(0, -1)].sort(), [...members].sort());

  const pairs = cycle.slice(0, -1).map((from, index) => [from, cycle[index + 1] ?? ''] as const);
  const followsDeps = pairs.every(([from, to]) => (deps[from] ?? []).includes(to));
  const followsDependents = pairs.every(([from, to]) => (deps[to] ?? []).includes(from));

  assert.ok(followsDeps || followsDependents, `cycle ${cycle.join(' -> ')} does not follow graph edges`);
}

describe('errors', () => {
  it('extend SchedulerError and Error with their exact class name', () => {
    const cases: Array<[Error, string]> = [
      [new SchedulerError('boom'), 'SchedulerError'],
      [new DuplicateTaskError('a'), 'DuplicateTaskError'],
      [new UnknownDependencyError('a', 'b'), 'UnknownDependencyError'],
      [new CycleDetectedError(['a', 'a']), 'CycleDetectedError'],
      [new InvalidConfigError('retry', 'bad retry'), 'InvalidConfigError'],
    ];

    for (const [error, name] of cases) {
      assert.ok(error instanceof Error);
      assert.ok(error instanceof SchedulerError);
      assert.equal(error.name, name);
    }
  });

  it('expose their constructor arguments as fields', () => {
    assert.equal(new SchedulerError('boom').message, 'boom');
    assert.equal(new DuplicateTaskError('a').taskId, 'a');

    const unknown = new UnknownDependencyError('a', 'b');
    assert.equal(unknown.taskId, 'a');
    assert.equal(unknown.dependencyId, 'b');

    assert.deepEqual(new CycleDetectedError(['a', 'b', 'a']).cycle, ['a', 'b', 'a']);
    assert.equal(new InvalidConfigError('retry', 'bad retry').field, 'retry');
  });
});

describe('graph', () => {
  describe('validateGraph', () => {
    it('accepts an empty graph and a valid DAG', () => {
      validateGraph([]);
      validateGraph([
        { id: 'a', run: () => 1 },
        { id: 'b', deps: ['a'], run: () => 2 },
        { id: 'c', deps: ['a', 'b'], retry: { maxRetries: 0, delayMs: 0 }, run: () => 3 },
      ]);
    });

    it('rejects empty and whitespace-only ids with InvalidConfigError(id)', () => {
      for (const id of ['', '   ', '\t\n']) {
        const error = catchError(() => validateGraph([{ id, run: () => 1 }]));

        assert.ok(error instanceof InvalidConfigError, `id ${JSON.stringify(id)}`);
        assert.equal(error.field, 'id');
      }
    });

    it('rejects duplicate ids with DuplicateTaskError', () => {
      const error = catchError(() =>
        validateGraph([
          { id: 'a', run: () => 1 },
          { id: 'b', run: () => 2 },
          { id: 'a', run: () => 3 },
        ]),
      );

      assert.ok(error instanceof DuplicateTaskError);
      assert.equal(error.taskId, 'a');
    });

    it('rejects unknown dependencies with UnknownDependencyError', () => {
      const error = catchError(() =>
        validateGraph([
          { id: 'a', run: () => 1 },
          { id: 'b', deps: ['a', 'missing'], run: () => 2 },
        ]),
      );

      assert.ok(error instanceof UnknownDependencyError);
      assert.equal(error.taskId, 'b');
      assert.equal(error.dependencyId, 'missing');
    });

    it('rejects a self-loop with cycle [a, a]', () => {
      const error = catchError(() => validateGraph([{ id: 'a', deps: ['a'], run: () => 1 }]));

      assert.ok(error instanceof CycleDetectedError);
      assert.deepEqual(error.cycle, ['a', 'a']);
    });

    it('rejects a multi-node cycle and reports it as a closed path', () => {
      const deps = { a: ['c'], b: ['a'], c: ['b'] };

      const error = catchError(() =>
        validateGraph([
          { id: 'a', deps: deps.a, run: () => 1 },
          { id: 'b', deps: deps.b, run: () => 2 },
          { id: 'c', deps: deps.c, run: () => 3 },
        ]),
      );

      assert.ok(error instanceof CycleDetectedError);
      assertCycle(error.cycle, deps, ['a', 'b', 'c']);
    });

    it('reports only the nodes on the cycle, not those leading into or out of it', () => {
      const deps = { root: [], x: ['root', 'z'], y: ['x'], z: ['y'], tail: ['x'] };

      const error = catchError(() =>
        validateGraph(Object.entries(deps).map(([id, taskDeps]) => ({ id, deps: taskDeps, run: () => id }))),
      );

      assert.ok(error instanceof CycleDetectedError);
      assertCycle(error.cycle, deps, ['x', 'y', 'z']);
    });

    it('rejects invalid retry policies with InvalidConfigError(retry)', () => {
      const invalidPolicies: RetryPolicy[] = [
        { maxRetries: -1 },
        { maxRetries: 1.5 },
        { maxRetries: Number.NaN },
        { maxRetries: Number.POSITIVE_INFINITY },
        { maxRetries: 1, delayMs: -1 },
        { maxRetries: 1, delayMs: Number.NaN },
        { maxRetries: 1, delayMs: Number.POSITIVE_INFINITY },
      ];

      for (const retry of invalidPolicies) {
        const error = catchError(() => validateGraph([{ id: 'a', retry, run: () => 1 }]));

        assert.ok(error instanceof InvalidConfigError, `retry ${JSON.stringify(retry)}`);
        assert.equal(error.field, 'retry');
      }
    });

    it('accepts boundary retry policies', () => {
      validateGraph([
        { id: 'a', retry: { maxRetries: 0 }, run: () => 1 },
        { id: 'b', retry: { maxRetries: 0, delayMs: 0 }, run: () => 2 },
        { id: 'c', retry: { maxRetries: 3, delayMs: 2.5 }, run: () => 3 },
      ]);
    });
  });

  describe('topologicalSort', () => {
    it('breaks ties with plain JS string comparison regardless of insertion order', () => {
      const order = topologicalSort(['b', 'a', 'B', '_', 'c'].map((id) => ({ id, run: () => id })));

      assert.deepEqual(order, ['B', '_', 'a', 'b', 'c']);
    });

    it('picks the smallest ready id at every step', () => {
      const order = topologicalSort([
        { id: 'd', run: () => 'd' },
        { id: 'a', deps: ['b'], run: () => 'a' },
        { id: 'b', run: () => 'b' },
      ]);

      assert.deepEqual(order, ['b', 'a', 'd']);
    });

    it('does not let a dependent jump ahead of a smaller ready id', () => {
      const order = topologicalSort([
        { id: 'x', run: () => 'x' },
        { id: 'b', deps: ['x'], run: () => 'b' },
        { id: 'c', run: () => 'c' },
      ]);

      assert.deepEqual(order, ['c', 'x', 'b']);
    });

    it('orders a diamond with a fan-in deterministically', () => {
      const order = topologicalSort([
        { id: 'sink', deps: ['left', 'right', 'solo'], run: () => 0 },
        { id: 'right', deps: ['root'], run: () => 0 },
        { id: 'left', deps: ['root'], run: () => 0 },
        { id: 'root', run: () => 0 },
        { id: 'solo', run: () => 0 },
      ]);

      assert.deepEqual(order, ['root', 'left', 'right', 'solo', 'sink']);
    });

    it('validates the graph first', () => {
      assert.throws(
        () => topologicalSort([{ id: 'a', deps: ['b'], run: () => 1 }, { id: 'b', deps: ['a'], run: () => 2 }]),
        CycleDetectedError,
      );
      assert.throws(() => topologicalSort([{ id: 'a', deps: ['missing'], run: () => 1 }]), UnknownDependencyError);
      assert.throws(() => topologicalSort([{ id: ' ', run: () => 1 }]), InvalidConfigError);
    });
  });
});

describe('DagScheduler', () => {
  describe('configuration', () => {
    it('rejects invalid concurrency with InvalidConfigError(concurrency)', () => {
      for (const concurrency of [0, -1, 1.5, Number.NaN, Number.NEGATIVE_INFINITY]) {
        const error = catchError(() => new DagScheduler({ concurrency }));

        assert.ok(error instanceof InvalidConfigError, `concurrency ${concurrency}`);
        assert.equal(error.field, 'concurrency');
      }
    });

    it('accepts positive integer and infinite concurrency and no options', () => {
      new DagScheduler();
      new DagScheduler({});
      new DagScheduler({ concurrency: 1 });
      new DagScheduler({ concurrency: 7 });
      new DagScheduler({ concurrency: Number.POSITIVE_INFINITY });
    });

    it('rejects an unknown failureMode with InvalidConfigError(failureMode)', () => {
      const options = { failureMode: 'retry-forever' } as unknown as SchedulerOptions;

      const error = catchError(() => new DagScheduler(options));

      assert.ok(error instanceof InvalidConfigError);
      assert.equal(error.field, 'failureMode');
    });

    it('addTask returns the scheduler for chaining', () => {
      const scheduler = new DagScheduler();

      const returned = scheduler.addTask({ id: 'a', run: () => 1 }).addTask({ id: 'b', run: () => 2 });

      assert.equal(returned, scheduler);
    });

    it('addTask rejects empty ids, duplicates and invalid retry policies', () => {
      const scheduler = new DagScheduler().addTask({ id: 'a', run: () => 1 });

      const emptyId = catchError(() => scheduler.addTask({ id: '  ', run: () => 1 }));
      assert.ok(emptyId instanceof InvalidConfigError);
      assert.equal(emptyId.field, 'id');

      const duplicate = catchError(() => scheduler.addTask({ id: 'a', run: () => 2 }));
      assert.ok(duplicate instanceof DuplicateTaskError);
      assert.equal(duplicate.taskId, 'a');

      const badRetry = catchError(() => scheduler.addTask({ id: 'b', retry: { maxRetries: -1 }, run: () => 1 }));
      assert.ok(badRetry instanceof InvalidConfigError);
      assert.equal(badRetry.field, 'retry');

      const badDelay = catchError(() =>
        scheduler.addTask({ id: 'c', retry: { maxRetries: 1, delayMs: -5 }, run: () => 1 }),
      );
      assert.ok(badDelay instanceof InvalidConfigError);
      assert.equal(badDelay.field, 'retry');
    });

    it('addTask accepts dependencies that are registered later', async () => {
      const scheduler = new DagScheduler()
        .addTask({ id: 'b', deps: ['a'], run: (ctx) => Number(ctx.results.get('a')) + 1 })
        .addTask({ id: 'a', run: () => 1 });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['a', 'b']);
      assertResult(summary, 'b', { status: 'succeeded', attempts: 1, value: 2 });
    });

    it('validate() reports graph errors that addTask cannot see', () => {
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', deps: ['b'], run: () => 1 })
        .addTask({ id: 'b', deps: ['a'], run: () => 2 });

      const error = catchError(() => scheduler.validate());

      assert.ok(error instanceof CycleDetectedError);
      assertCycle(error.cycle, { a: ['b'], b: ['a'] }, ['a', 'b']);

      new DagScheduler().addTask({ id: 'a', run: () => 1 }).validate();
    });

    it('run() rejects with the validation error without running tasks or emitting events', async () => {
      const invoked: string[] = [];
      const events: RunEvent[] = [];

      const unknownDep = new DagScheduler()
        .addTask({ id: 'a', run: () => invoked.push('a') })
        .addTask({ id: 'b', deps: ['ghost'], run: () => invoked.push('b') });
      unknownDep.onEvent((event) => events.push(event));

      const cyclic = new DagScheduler()
        .addTask({ id: 'ok', run: () => invoked.push('ok') })
        .addTask({ id: 'x', deps: ['y'], run: () => invoked.push('x') })
        .addTask({ id: 'y', deps: ['x'], run: () => invoked.push('y') });
      cyclic.onEvent((event) => events.push(event));

      const unknownError = await catchRejection(unknownDep.run());
      const cycleError = await catchRejection(cyclic.run());

      assert.ok(unknownError instanceof UnknownDependencyError);
      assert.equal(unknownError.taskId, 'b');
      assert.equal(unknownError.dependencyId, 'ghost');
      assert.ok(cycleError instanceof CycleDetectedError);
      assert.deepEqual(invoked, []);
      assert.deepEqual(events, []);
    });

    it('deduplicates repeated deps without mutating the definition', async () => {
      const seen: Array<Record<string, unknown>> = [];
      const definition: TaskDefinition = Object.freeze({
        id: 'b',
        deps: Object.freeze(['a', 'a', 'a']),
        run: (ctx: TaskContext) => {
          seen.push(Object.fromEntries(ctx.results));
          return 'b';
        },
      });
      let aRuns = 0;

      const scheduler = new DagScheduler()
        .addTask({
          id: 'a',
          run: () => {
            aRuns += 1;
            return 'a';
          },
        })
        .addTask(definition);
      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(aRuns, 1);
      assert.deepEqual(seen, [{ a: 'a' }]);
      assert.deepEqual(definition.deps, ['a', 'a', 'a']);
    });
  });

  describe('execution', () => {
    it('resolves an empty graph to a succeeded summary with no results', async () => {
      const summary = await new DagScheduler().run();

      assert.equal(summary.succeeded, true);
      assert.equal(summary.results.size, 0);
      assert.deepEqual(summary.order, []);
    });

    it('runs a linear chain and passes only the direct dependency in ctx.results', async () => {
      const seen: Record<string, Record<string, unknown>> = {};
      const scheduler = new DagScheduler()
        .addTask({
          id: 'c',
          deps: ['b'],
          run: (ctx) => {
            seen.c = Object.fromEntries(ctx.results);
            return Number(ctx.results.get('b')) * 10;
          },
        })
        .addTask({
          id: 'b',
          deps: ['a'],
          run: async (ctx) => {
            seen.b = Object.fromEntries(ctx.results);
            return Number(ctx.results.get('a')) + 1;
          },
        })
        .addTask({
          id: 'a',
          run: (ctx) => {
            seen.a = Object.fromEntries(ctx.results);
            return 1;
          },
        });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['a', 'b', 'c']);
      assert.deepEqual(seen, { a: {}, b: { a: 1 }, c: { b: 2 } });
      assert.equal(summary.results.size, 3);
      assertResult(summary, 'a', { status: 'succeeded', attempts: 1, value: 1 });
      assertResult(summary, 'b', { status: 'succeeded', attempts: 1, value: 2 });
      assertResult(summary, 'c', { status: 'succeeded', attempts: 1, value: 20 });
    });

    it('runs a diamond, records settle order chronologically and passes both branches to the join', async () => {
      const seen: Record<string, Record<string, unknown>> = {};
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: () => 'A' })
        .addTask({
          id: 'b',
          deps: ['a'],
          run: async (ctx) => {
            seen.b = Object.fromEntries(ctx.results);
            await sleep(15);
            return 'B';
          },
        })
        .addTask({
          id: 'c',
          deps: ['a'],
          run: async (ctx) => {
            seen.c = Object.fromEntries(ctx.results);
            await sleep(1);
            return 'C';
          },
        })
        .addTask({
          id: 'd',
          deps: ['b', 'c'],
          run: (ctx) => {
            seen.d = Object.fromEntries(ctx.results);
            return `${String(ctx.results.get('b'))}${String(ctx.results.get('c'))}`;
          },
        });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['a', 'c', 'b', 'd']);
      assert.deepEqual(seen, { b: { a: 'A' }, c: { a: 'A' }, d: { b: 'B', c: 'C' } });
      assertResult(summary, 'd', { status: 'succeeded', attempts: 1, value: 'BC' });
    });

    it('runs a fan-out/fan-in graph and keeps unrelated tasks out of ctx.results', async () => {
      const seen: Record<string, Record<string, unknown>> = {};
      const scheduler = new DagScheduler()
        .addTask({ id: 'root', run: () => 0 })
        .addTask({ id: 'other', run: () => 'unrelated' });

      for (const id of ['m1', 'm2', 'm3']) {
        scheduler.addTask({
          id,
          deps: ['root'],
          run: (ctx) => {
            seen[id] = Object.fromEntries(ctx.results);
            return id;
          },
        });
      }

      scheduler.addTask({
        id: 'sink',
        deps: ['m1', 'm2', 'm3'],
        run: (ctx) => {
          seen.sink = Object.fromEntries(ctx.results);
          return [...ctx.results.values()].join('+');
        },
      });
      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(seen, {
        m1: { root: 0 },
        m2: { root: 0 },
        m3: { root: 0 },
        sink: { m1: 'm1', m2: 'm2', m3: 'm3' },
      });
      assert.equal(summary.results.size, 6);
      assertResult(summary, 'sink', { status: 'succeeded', attempts: 1 });
      assert.deepEqual([...summary.order].sort(), ['m1', 'm2', 'm3', 'other', 'root', 'sink']);
      assert.equal(summary.order[summary.order.length - 1], 'sink');
    });

    it('starts a task only after every dependency has succeeded', async () => {
      const b = createControlledRun();
      const c = createControlledRun();
      const d = createControlledRun();
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: () => 'a' })
        .addTask({ id: 'b', deps: ['a'], run: b.run })
        .addTask({ id: 'c', deps: ['a'], run: c.run })
        .addTask({ id: 'd', deps: ['b', 'c'], run: d.run });

      const summaryPromise = scheduler.run();
      await sleep(5);
      assert.equal(b.contexts.length, 1);
      assert.equal(c.contexts.length, 1);
      assert.equal(d.contexts.length, 0);

      b.resolve('b');
      await sleep(5);
      assert.equal(d.contexts.length, 0);

      c.resolve('c');
      await sleep(5);
      assert.equal(d.contexts.length, 1);

      d.resolve('d');
      const summary = await summaryPromise;

      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['a', 'b', 'c', 'd']);
    });

    it('passes taskId, attempt 1 and an unaborted signal in the context', async () => {
      const contexts: TaskContext[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'only',
        run: (ctx) => {
          contexts.push(ctx);
          return null;
        },
      });

      await scheduler.run();

      assert.equal(contexts.length, 1);
      assert.equal(contexts[0]?.taskId, 'only');
      assert.equal(contexts[0]?.attempt, 1);
      assert.equal(contexts[0]?.signal.aborted, false);
      assert.equal(contexts[0]?.results.size, 0);
    });

    it('treats a synchronous throw as a failed attempt and keeps the thrown error', async () => {
      const boom = new Error('boom');
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        run: () => {
          throw boom;
        },
      });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, ['a']);
      assertResult(summary, 'a', { status: 'failed', attempts: 1, error: boom });
    });
  });

  describe('concurrency', () => {
    it('never runs more than `concurrency` tasks and dispatches ready tasks by id', async () => {
      const gates: Record<string, Deferred<void>> = {};
      const started: string[] = [];
      let active = 0;
      let peak = 0;
      const scheduler = new DagScheduler({ concurrency: 2 });

      for (const id of ['e', 'd', 'c', 'b', 'a']) {
        const gate = createDeferred<void>();
        gates[id] = gate;
        scheduler.addTask({
          id,
          run: async () => {
            started.push(id);
            active += 1;
            peak = Math.max(peak, active);
            await gate.promise;
            active -= 1;
            return id;
          },
        });
      }

      const summaryPromise = scheduler.run();
      await sleep(5);
      assert.deepEqual(started, ['a', 'b']);

      gates.b?.resolve();
      await sleep(5);
      assert.deepEqual(started, ['a', 'b', 'c']);

      gates.a?.resolve();
      await sleep(5);
      assert.deepEqual(started, ['a', 'b', 'c', 'd']);

      gates.d?.resolve();
      gates.c?.resolve();
      await sleep(5);
      assert.deepEqual(started, ['a', 'b', 'c', 'd', 'e']);

      gates.e?.resolve();
      const summary = await summaryPromise;

      assert.equal(peak, 2);
      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['b', 'a', 'd', 'c', 'e']);
    });

    it('keeps the peak at the limit in a timer-driven fan-out', async () => {
      let active = 0;
      let peak = 0;
      const scheduler = new DagScheduler({ concurrency: 3 }).addTask({ id: 'root', run: () => 'root' });

      for (let index = 0; index < 8; index += 1) {
        scheduler.addTask({
          id: `child-${index}`,
          deps: ['root'],
          run: async () => {
            active += 1;
            peak = Math.max(peak, active);
            await sleep(1 + (index % 3));
            active -= 1;
            return index;
          },
        });
      }

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(peak, 3);
    });

    it('starts every ready task at once by default', async () => {
      const runs = ['c', 'a', 'b'].map((id) => ({ id, control: createControlledRun() }));
      const scheduler = new DagScheduler();
      const events: RunEvent[] = [];
      scheduler.onEvent((event) => events.push(event));

      for (const { id, control } of runs) {
        scheduler.addTask({ id, run: control.run });
      }

      const summaryPromise = scheduler.run();
      await sleep(5);
      assert.deepEqual(listStartedIds(events), ['a', 'b', 'c']);

      for (const { control } of runs) {
        control.resolve(null);
      }

      const summary = await summaryPromise;

      assert.equal(summary.succeeded, true);
    });

    it('re-sorts the ready set whenever a task finishes', async () => {
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({ id: 'd', run: () => 'd' })
        .addTask({ id: 'b', run: () => 'b' })
        .addTask({ id: 'a', deps: ['b'], run: () => 'a' });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.deepEqual(listStartedIds(events), ['b', 'a', 'd']);
      assert.deepEqual(summary.order, ['b', 'a', 'd']);
    });

    it('holds the slot while a task waits between retry attempts', async () => {
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({
          id: 'a',
          retry: { maxRetries: 1, delayMs: 20 },
          run: (ctx) => {
            if (ctx.attempt === 1) {
              throw new Error('flaky');
            }

            return 'a';
          },
        })
        .addTask({ id: 'b', run: () => 'b' });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.deepEqual(formatEvents(events), [
        'start a#1',
        'retry a#1',
        'start a#2',
        'complete a succeeded 2',
        'start b#1',
        'complete b succeeded 1',
      ]);
      assert.deepEqual(summary.order, ['a', 'b']);
    });
  });

  describe('retries', () => {
    it('retries a failing task until it succeeds', async () => {
      const first = new Error('first');
      const attempts: number[] = [];
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        retry: { maxRetries: 2 },
        run: (ctx) => {
          attempts.push(ctx.attempt);

          if (ctx.attempt === 1) {
            throw first;
          }

          return 'ok';
        },
      });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(attempts, [1, 2]);
      assertResult(summary, 'a', { status: 'succeeded', attempts: 2, value: 'ok' });
      assert.deepEqual(formatEvents(events), ['start a#1', 'retry a#1', 'start a#2', 'complete a succeeded 2']);
      assert.deepEqual(events[1], { type: 'task:retry', taskId: 'a', attempt: 1, error: first });
    });

    it('fails with the last error after exhausting retries', async () => {
      const errors = [new Error('e1'), new Error('e2'), new Error('e3')];
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        retry: { maxRetries: 2 },
        run: async (ctx) => {
          throw errors[ctx.attempt - 1];
        },
      });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, ['a']);
      assertResult(summary, 'a', { status: 'failed', attempts: 3, error: errors[2] });
      assert.deepEqual(formatEvents(events), [
        'start a#1',
        'retry a#1',
        'start a#2',
        'retry a#2',
        'start a#3',
        'complete a failed 3',
      ]);

      const retryErrors = events.flatMap((event) => (event.type === 'task:retry' ? [event.error] : []));
      assert.equal(retryErrors.length, 2);
      assert.equal(retryErrors[0], errors[0]);
      assert.equal(retryErrors[1], errors[1]);
    });

    it('does not retry without a retry policy or with maxRetries 0', async () => {
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask({
          id: 'a',
          run: () => {
            throw new Error('a');
          },
        })
        .addTask({
          id: 'b',
          retry: { maxRetries: 0, delayMs: 5 },
          run: () => {
            throw new Error('b');
          },
        });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assertResult(summary, 'a', { status: 'failed', attempts: 1 });
      assertResult(summary, 'b', { status: 'failed', attempts: 1 });
      assert.equal(
        events.some((event) => event.type === 'task:retry'),
        false,
      );
    });

    it('waits delayMs between attempts', async () => {
      const startedAt: number[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        retry: { maxRetries: 2, delayMs: 30 },
        run: (ctx) => {
          startedAt.push(Date.now());

          if (ctx.attempt < 3) {
            throw new Error('not yet');
          }

          return 'done';
        },
      });

      const summary = await scheduler.run();

      assertResult(summary, 'a', { status: 'succeeded', attempts: 3, value: 'done' });
      assert.equal(startedAt.length, 3);
      assert.ok((startedAt[1] ?? 0) - (startedAt[0] ?? 0) >= 25, 'first retry waited delayMs');
      assert.ok((startedAt[2] ?? 0) - (startedAt[1] ?? 0) >= 25, 'second retry waited delayMs');
    });

    it('cancels the task immediately when the run aborts during a retry delay', async () => {
      const controller = new AbortController();
      const events: RunEvent[] = [];
      let bRuns = 0;
      const scheduler = new DagScheduler()
        .addTask({
          id: 'a',
          retry: { maxRetries: 3, delayMs: 2000 },
          run: () => {
            throw new Error('nope');
          },
        })
        .addTask({
          id: 'b',
          deps: ['a'],
          run: () => {
            bRuns += 1;
            return 'b';
          },
        });
      scheduler.onEvent((event) => {
        events.push(event);

        if (event.type === 'task:retry') {
          setTimeout(() => controller.abort(), 10);
        }
      });

      const startedAt = Date.now();
      const summary = await scheduler.run(controller.signal);

      assert.ok(Date.now() - startedAt < 1000, 'retry wait was cancelled');
      assert.equal(bRuns, 0);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assertResult(summary, 'a', { status: 'cancelled', attempts: 1 });
      assertResult(summary, 'b', { status: 'cancelled', attempts: 0 });
      assert.deepEqual(formatEvents(events).slice(0, 2), ['start a#1', 'retry a#1']);
      assert.deepEqual(formatEvents(events).slice(2).sort(), ['complete a cancelled 1', 'complete b cancelled 0']);
    });
  });

  describe('fail-fast', () => {
    it('aborts in-flight tasks, cancels pending ones and waits for in-flight cleanup', async () => {
      const failure = new Error('a failed');
      const a = createControlledRun();
      const b = createControlledRun({ rejectOnAbort: true });
      const c = createControlledRun();
      const events: RunEvent[] = [];
      let dRuns = 0;
      let settled = false;
      const scheduler = new DagScheduler({ failureMode: 'fail-fast' })
        .addTask({ id: 'a', run: a.run })
        .addTask({ id: 'b', run: b.run })
        .addTask({ id: 'c', run: c.run })
        .addTask({
          id: 'd',
          deps: ['b'],
          run: () => {
            dRuns += 1;
            return 'd';
          },
        });
      scheduler.onEvent((event) => events.push(event));

      const summaryPromise = scheduler.run().then((summary) => {
        settled = true;
        return summary;
      });
      await sleep(5);
      assert.deepEqual(listStartedIds(events), ['a', 'b', 'c']);
      assert.equal(b.contexts[0]?.signal.aborted, false);

      a.reject(failure);
      await sleep(5);
      assert.equal(b.contexts[0]?.signal.aborted, true);
      assert.equal(c.contexts[0]?.signal.aborted, true);
      assert.equal(settled, false, 'run() must wait for in-flight task c');

      c.resolve('late value');
      const summary = await summaryPromise;

      assert.equal(summary.succeeded, false);
      assert.equal(dRuns, 0);
      assert.deepEqual(summary.order, ['a', 'c']);
      assertResult(summary, 'a', { status: 'failed', attempts: 1, error: failure });
      assertResult(summary, 'b', { status: 'cancelled', attempts: 1 });
      assertResult(summary, 'c', { status: 'succeeded', attempts: 1, value: 'late value' });
      assertResult(summary, 'd', { status: 'cancelled', attempts: 0 });
      assert.deepEqual(listStartedIds(events), ['a', 'b', 'c']);
      assert.deepEqual(listCompletedIds(events), ['a', 'b', 'c', 'd']);

      const completions = formatEvents(events.filter((event) => event.type === 'task:complete'));
      const indexOfA = completions.indexOf('complete a failed 1');
      assert.ok(indexOfA >= 0);
      assert.ok(indexOfA < completions.indexOf('complete b cancelled 1'), 'b settles after a fails');
      assert.equal(completions[completions.length - 1], 'complete c succeeded 1');
      assert.ok(completions.includes('complete d cancelled 0'));
    });

    it('is the default mode and cancels tasks still waiting for a slot', async () => {
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({
          id: 'a',
          run: () => {
            throw new Error('a');
          },
        })
        .addTask({ id: 'b', run: () => 'b' })
        .addTask({ id: 'c', run: () => 'c' });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, ['a']);
      assertResult(summary, 'a', { status: 'failed', attempts: 1 });
      assertResult(summary, 'b', { status: 'cancelled', attempts: 0 });
      assertResult(summary, 'c', { status: 'cancelled', attempts: 0 });
      assert.deepEqual(listStartedIds(events), ['a']);
      assert.equal(formatEvents(events)[0], 'start a#1');
      assert.deepEqual(formatEvents(events).slice(1).sort(), [
        'complete a failed 1',
        'complete b cancelled 0',
        'complete c cancelled 0',
      ]);
    });

    it('cancels a sibling that is waiting out a retry delay', async () => {
      const b = createControlledRun();
      const failure = new Error('b failed');
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler()
        .addTask({
          id: 'a',
          retry: { maxRetries: 5, delayMs: 2000 },
          run: () => {
            throw new Error('a keeps failing');
          },
        })
        .addTask({ id: 'b', run: b.run });
      scheduler.onEvent((event) => events.push(event));

      const startedAt = Date.now();
      const summaryPromise = scheduler.run();
      await sleep(5);
      assert.deepEqual(formatEvents(events).sort(), ['retry a#1', 'start a#1', 'start b#1']);

      b.reject(failure);
      const summary = await summaryPromise;

      assert.ok(Date.now() - startedAt < 1000, 'retry wait was cancelled');
      assert.deepEqual(summary.order, ['b']);
      assertResult(summary, 'a', { status: 'cancelled', attempts: 1 });
      assertResult(summary, 'b', { status: 'failed', attempts: 1, error: failure });
      assert.equal(listStartedIds(events).filter((id) => id === 'a').length, 1);
    });
  });

  describe('continue-on-error', () => {
    it('skips direct and transitive dependents while independent branches succeed', async () => {
      const failure = new Error('a failed');
      const invoked: string[] = [];
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask({
          id: 'a',
          retry: { maxRetries: 1 },
          run: () => {
            invoked.push('a');
            throw failure;
          },
        })
        .addTask({ id: 'b', deps: ['a'], run: () => invoked.push('b') })
        .addTask({ id: 'c', deps: ['b'], run: () => invoked.push('c') })
        .addTask({ id: 'd', deps: ['a', 'x'], run: () => invoked.push('d') })
        .addTask({ id: 'e', deps: ['c'], run: () => invoked.push('e') })
        .addTask({
          id: 'x',
          run: async () => {
            invoked.push('x');
            await sleep(10);
            return 'X';
          },
        })
        .addTask({
          id: 'y',
          deps: ['x'],
          run: (ctx) => {
            invoked.push('y');
            return Object.fromEntries(ctx.results);
          },
        });
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual([...invoked].sort(), ['a', 'a', 'x', 'y']);
      assert.deepEqual(summary.order, ['a', 'x', 'y']);
      assertResult(summary, 'a', { status: 'failed', attempts: 2, error: failure });
      assertResult(summary, 'x', { status: 'succeeded', attempts: 1, value: 'X' });
      assertResult(summary, 'y', { status: 'succeeded', attempts: 1, value: { x: 'X' } });

      for (const id of ['b', 'c', 'd', 'e']) {
        assertResult(summary, id, { status: 'skipped', attempts: 0 });
      }

      assert.deepEqual(listCompletedIds(events), ['a', 'b', 'c', 'd', 'e', 'x', 'y']);
      assert.deepEqual(
        formatEvents(events.filter((event) => event.type === 'task:complete' && event.status === 'skipped')).sort(),
        ['complete b skipped 0', 'complete c skipped 0', 'complete d skipped 0', 'complete e skipped 0'],
      );
    });

    it('does not abort independent in-flight tasks', async () => {
      const a = createControlledRun();
      const x = createControlledRun();
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask({ id: 'a', run: a.run })
        .addTask({ id: 'x', run: x.run });

      const summaryPromise = scheduler.run();
      await sleep(5);
      a.reject(new Error('a failed'));
      await sleep(5);
      assert.equal(x.contexts[0]?.signal.aborted, false);

      x.resolve('X');
      const summary = await summaryPromise;

      assert.deepEqual(summary.order, ['a', 'x']);
      assertResult(summary, 'a', { status: 'failed', attempts: 1 });
      assertResult(summary, 'x', { status: 'succeeded', attempts: 1, value: 'X' });
    });

    it('skips a join even when its other branch succeeded', async () => {
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask({ id: 'a', run: () => 'a' })
        .addTask({
          id: 'b',
          deps: ['a'],
          run: () => {
            throw new Error('b');
          },
        })
        .addTask({ id: 'c', deps: ['a'], run: () => 'c' })
        .addTask({ id: 'd', deps: ['b', 'c'], run: () => 'd' });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assertResult(summary, 'a', { status: 'succeeded', attempts: 1 });
      assertResult(summary, 'b', { status: 'failed', attempts: 1 });
      assertResult(summary, 'c', { status: 'succeeded', attempts: 1, value: 'c' });
      assertResult(summary, 'd', { status: 'skipped', attempts: 0 });
      assert.deepEqual([...summary.order].sort(), ['a', 'b', 'c']);
    });
  });

  describe('cancellation', () => {
    for (const source of ['constructor', 'run'] as const) {
      it(`settles every task as cancelled without running any when the ${source} signal is already aborted`, async () => {
        const controller = new AbortController();
        controller.abort();
        const invoked: string[] = [];
        const events: RunEvent[] = [];
        const scheduler = new DagScheduler(source === 'constructor' ? { signal: controller.signal } : {})
          .addTask({ id: 'a', run: () => invoked.push('a') })
          .addTask({ id: 'b', deps: ['a'], run: () => invoked.push('b') })
          .addTask({ id: 'c', run: () => invoked.push('c') });
        scheduler.onEvent((event) => events.push(event));

        const summary = await scheduler.run(source === 'run' ? controller.signal : undefined);

        assert.deepEqual(invoked, []);
        assert.equal(summary.succeeded, false);
        assert.deepEqual(summary.order, []);
        assert.equal(summary.results.size, 3);

        for (const id of ['a', 'b', 'c']) {
          assertResult(summary, id, { status: 'cancelled', attempts: 0 });
        }

        assert.deepEqual(formatEvents(events).sort(), [
          'complete a cancelled 0',
          'complete b cancelled 0',
          'complete c cancelled 0',
        ]);
      });

      it(`aborts in-flight tasks and cancels pending ones when the ${source} signal fires mid-run`, async () => {
        const controller = new AbortController();
        const idle = new AbortController();
        const a = createControlledRun({ rejectOnAbort: true });
        const b = createControlledRun();
        const events: RunEvent[] = [];
        let cRuns = 0;
        const scheduler = new DagScheduler({ signal: source === 'constructor' ? controller.signal : idle.signal })
          .addTask({ id: 'a', retry: { maxRetries: 3 }, run: a.run })
          .addTask({ id: 'b', run: b.run })
          .addTask({
            id: 'c',
            deps: ['a'],
            run: () => {
              cRuns += 1;
              return 'c';
            },
          });
        scheduler.onEvent((event) => events.push(event));

        const summaryPromise = scheduler.run(source === 'run' ? controller.signal : undefined);
        await sleep(5);
        b.contexts[0]?.signal.addEventListener('abort', () => b.resolve('finished anyway'));
        controller.abort();
        const summary = await summaryPromise;

        assert.equal(a.contexts[0]?.signal.aborted, true);
        assert.equal(b.contexts[0]?.signal.aborted, true);
        assert.equal(cRuns, 0);
        assert.equal(summary.succeeded, false);
        assert.deepEqual(summary.order, ['b']);
        assertResult(summary, 'a', { status: 'cancelled', attempts: 1 });
        assertResult(summary, 'b', { status: 'succeeded', attempts: 1, value: 'finished anyway' });
        assertResult(summary, 'c', { status: 'cancelled', attempts: 0 });
        assert.equal(
          events.some((event) => event.type === 'task:retry'),
          false,
          'an aborted attempt is not retried',
        );
        assert.deepEqual(listStartedIds(events), ['a', 'b']);
        assert.deepEqual(listCompletedIds(events), ['a', 'b', 'c']);
      });
    }
  });

  describe('events', () => {
    it('emits start, retry and complete events in order with their exact shape', async () => {
      const flaky = new Error('flaky');
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: () => 'a' })
        .addTask({
          id: 'b',
          deps: ['a'],
          retry: { maxRetries: 1 },
          run: (ctx) => {
            if (ctx.attempt === 1) {
              throw flaky;
            }

            return 'b';
          },
        })
        .addTask({ id: 'c', deps: ['b'], run: () => 'c' });
      scheduler.onEvent((event) => events.push(event));

      await scheduler.run();

      assert.deepEqual(events, [
        { type: 'task:start', taskId: 'a', attempt: 1 },
        { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 1 },
        { type: 'task:start', taskId: 'b', attempt: 1 },
        { type: 'task:retry', taskId: 'b', attempt: 1, error: flaky },
        { type: 'task:start', taskId: 'b', attempt: 2 },
        { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 2 },
        { type: 'task:start', taskId: 'c', attempt: 1 },
        { type: 'task:complete', taskId: 'c', status: 'succeeded', attempts: 1 },
      ]);
    });

    it('calls listeners synchronously, with task:start right before run()', async () => {
      const log: string[] = [];
      const scheduler = new DagScheduler()
        .addTask({
          id: 'a',
          run: () => {
            log.push('run a');
            return 'a';
          },
        })
        .addTask({
          id: 'b',
          deps: ['a'],
          run: async () => {
            log.push('run b');
            return 'b';
          },
        });
      scheduler.onEvent((event) => log.push(formatEvents([event])[0] ?? ''));

      const summaryPromise = scheduler.run();
      await summaryPromise;
      log.push('resolved');

      assert.deepEqual(log, [
        'start a#1',
        'run a',
        'complete a succeeded 1',
        'start b#1',
        'run b',
        'complete b succeeded 1',
        'resolved',
      ]);
    });

    it('delivers events to every listener and stops after an idempotent unsubscribe', async () => {
      const first: RunEvent[] = [];
      const second: RunEvent[] = [];
      const third: RunEvent[] = [];
      const scheduler = new DagScheduler().addTask({ id: 'a', run: () => 'a' });

      const unsubscribeFirst = scheduler.onEvent((event) => first.push(event));
      scheduler.onEvent((event) => second.push(event));
      scheduler.onEvent((event) => third.push(event));
      unsubscribeFirst();
      unsubscribeFirst();

      await scheduler.run();

      assert.deepEqual(first, []);
      assert.deepEqual(formatEvents(second), ['start a#1', 'complete a succeeded 1']);
      assert.deepEqual(formatEvents(third), ['start a#1', 'complete a succeeded 1']);
    });

    it('stops delivering to a listener that unsubscribes mid-run', async () => {
      const received: RunEvent[] = [];
      const scheduler = new DagScheduler().addTask({ id: 'a', run: () => 'a' }).addTask({ id: 'b', run: () => 'b' });

      const unsubscribe = scheduler.onEvent((event) => {
        received.push(event);
        unsubscribe();
      });

      await scheduler.run();

      assert.deepEqual(formatEvents(received), ['start a#1']);
    });
  });

  describe('reuse', () => {
    it('gives every run fresh state and leaves frozen definitions untouched', async () => {
      const calls: string[] = [];
      const scheduler = new DagScheduler()
        .addTask(
          Object.freeze({
            id: 'a',
            retry: Object.freeze({ maxRetries: 1 }),
            run: (ctx: TaskContext) => {
              calls.push(`a#${ctx.attempt}`);

              if (ctx.attempt === 1) {
                throw new Error('first attempt fails');
              }

              return 'A';
            },
          }),
        )
        .addTask(
          Object.freeze({
            id: 'b',
            deps: Object.freeze(['a']),
            run: (ctx: TaskContext) => `${String(ctx.results.get('a'))}B`,
          }),
        );
      const firstEvents: RunEvent[] = [];
      const unsubscribe = scheduler.onEvent((event) => firstEvents.push(event));

      const first = await scheduler.run();
      unsubscribe();
      const secondEvents: RunEvent[] = [];
      scheduler.onEvent((event) => secondEvents.push(event));
      const second = await scheduler.run();

      assert.notEqual(first, second);
      assert.notEqual(first.results, second.results);
      assert.deepEqual(calls, ['a#1', 'a#2', 'a#1', 'a#2']);
      assert.deepEqual(formatEvents(secondEvents), formatEvents(firstEvents));

      for (const summary of [first, second]) {
        assert.equal(summary.succeeded, true);
        assert.deepEqual(summary.order, ['a', 'b']);
        assertResult(summary, 'a', { status: 'succeeded', attempts: 2, value: 'A' });
        assertResult(summary, 'b', { status: 'succeeded', attempts: 1, value: 'AB' });
      }
    });

    it('recovers after a failed run without altering the earlier summary', async () => {
      let shouldFail = true;
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask({
          id: 'a',
          run: () => {
            if (shouldFail) {
              throw new Error('a');
            }

            return 'a';
          },
        })
        .addTask({ id: 'b', deps: ['a'], run: () => 'b' });

      const failed = await scheduler.run();
      shouldFail = false;
      const recovered = await scheduler.run();

      assert.equal(failed.succeeded, false);
      assert.deepEqual(failed.order, ['a']);
      assertResult(failed, 'a', { status: 'failed', attempts: 1 });
      assertResult(failed, 'b', { status: 'skipped', attempts: 0 });
      assert.equal(recovered.succeeded, true);
      assert.deepEqual(recovered.order, ['a', 'b']);
      assertResult(recovered, 'b', { status: 'succeeded', attempts: 1, value: 'b' });
    });

    it('runs normally after a cancelled run', async () => {
      const controller = new AbortController();
      controller.abort();
      const scheduler = new DagScheduler().addTask({ id: 'a', run: () => 'a' });

      const cancelled = await scheduler.run(controller.signal);
      const fresh = await scheduler.run();

      assertResult(cancelled, 'a', { status: 'cancelled', attempts: 0 });
      assert.equal(fresh.succeeded, true);
      assertResult(fresh, 'a', { status: 'succeeded', attempts: 1, value: 'a' });
    });
  });
});
