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
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
} from '../src/index.ts';

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
}

function deferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function waitForAbort(signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    signal.addEventListener('abort', () => resolve(), { once: true });
  });
}

function task(id: string, deps: readonly string[] = [], retry?: RetryPolicy): TaskDefinition {
  return { id, deps, retry, run: () => id };
}

function createScheduler(tasks: readonly TaskDefinition[], options?: SchedulerOptions): DagScheduler {
  const scheduler = new DagScheduler(options);
  for (const definition of tasks) {
    scheduler.addTask(definition);
  }
  return scheduler;
}

function recordEvents(scheduler: DagScheduler): RunEvent[] {
  const events: RunEvent[] = [];
  scheduler.onEvent((event) => {
    events.push(event);
  });
  return events;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatEvent(event: RunEvent): string {
  switch (event.type) {
    case 'task:start':
      return `start ${event.taskId}#${event.attempt}`;
    case 'task:retry':
      return `retry ${event.taskId}#${event.attempt} ${messageOf(event.error)}`;
    case 'task:complete':
      return `complete ${event.taskId} ${event.status}#${event.attempts}`;
  }
}

function formatEvents(events: readonly RunEvent[]): string[] {
  return events.map(formatEvent);
}

function startedIds(events: readonly RunEvent[]): string[] {
  return events.flatMap((event) => (event.type === 'task:start' ? [event.taskId] : []));
}

/** Maps every result to "status#attempts" and checks that each result's id matches its key. */
function outcomes(summary: RunSummary): Record<string, string> {
  const entries = [...summary.results].map(([id, result]): [string, string] => {
    assert.equal(result.id, id);
    return [id, `${result.status}#${result.attempts}`];
  });
  return Object.fromEntries(entries);
}

function resultOf(summary: RunSummary, id: string): TaskResult {
  const result = summary.results.get(id);
  assert.ok(result, `missing result for ${id}`);
  return result;
}

/** Every task gets exactly one task:complete, and it matches the final TaskResult. */
function assertCompletedOnce(events: readonly RunEvent[], summary: RunSummary): void {
  const completions = new Map<string, string[]>();
  for (const event of events) {
    if (event.type === 'task:complete') {
      completions.set(event.taskId, [...(completions.get(event.taskId) ?? []), `${event.status}#${event.attempts}`]);
    }
  }

  const expected = Object.fromEntries(Object.entries(outcomes(summary)).map(([id, outcome]) => [id, [outcome]]));
  assert.deepEqual(Object.fromEntries(completions), expected);
}

/** Every task:start comes after a successful task:complete of each of the task's deps. */
function assertDepsSettledBeforeStart(events: readonly RunEvent[], graph: Readonly<Record<string, readonly string[]>>): void {
  events.forEach((event, index) => {
    if (event.type !== 'task:start') {
      return;
    }

    for (const dep of graph[event.taskId] ?? []) {
      const depCompletion = events.findIndex(
        (other) => other.type === 'task:complete' && other.taskId === dep && other.status === 'succeeded',
      );
      assert.ok(
        depCompletion !== -1 && depCompletion < index,
        `${event.taskId} started before its dependency ${dep} succeeded`,
      );
    }
  });
}

type ErrorClass<E> = new (...args: never[]) => E;

function expectError<E extends SchedulerError>(
  ErrorType: ErrorClass<E>,
  fields: Record<string, unknown> = {},
  check?: (error: E) => void,
): (error: unknown) => boolean {
  return (error) => {
    assert.ok(error instanceof ErrorType, `expected ${ErrorType.name}, got ${String(error)}`);
    assert.ok(error instanceof SchedulerError);
    assert.ok(error instanceof Error);
    assert.equal(error.name, ErrorType.name);
    for (const [key, value] of Object.entries(fields)) {
      assert.deepEqual((error as unknown as Record<string, unknown>)[key], value, `${ErrorType.name}.${key}`);
    }
    check?.(error);
    return true;
  };
}

function rotations(ids: readonly string[]): string[] {
  return ids.map((_, index) => [...ids.slice(index), ...ids.slice(0, index)].join('>'));
}

/**
 * The cycle must start and end with the same id and list exactly the cycle members in edge order.
 * The SPEC does not fix the starting node or the edge direction, so any rotation of either direction is accepted.
 */
function assertCycle(cycle: readonly string[], members: readonly string[]): void {
  assert.equal(cycle.length, members.length + 1, `cycle ${JSON.stringify(cycle)} has the wrong length`);
  assert.equal(cycle[0], cycle.at(-1), `cycle ${JSON.stringify(cycle)} must start and end with the same id`);

  const body = cycle.slice(0, -1).join('>');
  const accepted = [...rotations(members), ...rotations([...members].reverse())];
  assert.ok(accepted.includes(body), `cycle ${JSON.stringify(cycle)} does not match ${JSON.stringify(members)}`);
}

const invalidRetryPolicies: ReadonlyArray<[string, RetryPolicy]> = [
  ['negative maxRetries', { maxRetries: -1 }],
  ['fractional maxRetries', { maxRetries: 1.5 }],
  ['NaN maxRetries', { maxRetries: Number.NaN }],
  ['infinite maxRetries', { maxRetries: Number.POSITIVE_INFINITY }],
  ['negative delayMs', { maxRetries: 1, delayMs: -1 }],
  ['NaN delayMs', { maxRetries: 1, delayMs: Number.NaN }],
  ['infinite delayMs', { maxRetries: 1, delayMs: Number.POSITIVE_INFINITY }],
];

const invalidIds: readonly string[] = ['', '   ', '\t\n'];

// ---------------------------------------------------------------------------
// Graph validation
// ---------------------------------------------------------------------------

describe('graph validation', () => {
  describe('validateGraph', () => {
    it('rejects invalid task definitions with typed errors and fields', () => {
      const cases: ReadonlyArray<{ name: string; tasks: TaskDefinition[]; matches: (error: unknown) => boolean }> = [
        ...invalidIds.map((id) => ({
          name: `invalid id ${JSON.stringify(id)}`,
          tasks: [task('a'), task(id)],
          matches: expectError(InvalidConfigError, { field: 'id' }),
        })),
        {
          name: 'duplicate id',
          tasks: [task('a'), task('b'), task('a')],
          matches: expectError(DuplicateTaskError, { taskId: 'a' }),
        },
        {
          name: 'unknown dependency',
          tasks: [task('a'), task('b', ['a', 'ghost'])],
          matches: expectError(UnknownDependencyError, { taskId: 'b', dependencyId: 'ghost' }),
        },
        ...invalidRetryPolicies.map(([name, retry]) => ({
          name,
          tasks: [task('a', [], retry)],
          matches: expectError(InvalidConfigError, { field: 'retry' }),
        })),
      ];

      for (const { name, tasks, matches } of cases) {
        assert.throws(() => validateGraph(tasks), matches, name);
      }
    });

    it('accepts valid graphs including boundary retry policies and repeated deps', () => {
      validateGraph([]);
      validateGraph([
        task('a'),
        task('b', ['a'], { maxRetries: 0 }),
        task('c', ['a', 'b', 'a'], { maxRetries: 0, delayMs: 0 }),
        task('d', [], { maxRetries: 3, delayMs: 2.5 }),
      ]);
    });

    it('reports a self-loop as [id, id]', () => {
      assert.throws(
        () => validateGraph([task('x'), task('a', ['x', 'a'])]),
        expectError(CycleDetectedError, { cycle: ['a', 'a'] }),
      );
    });

    it('reports the complete multi-node cycle and nothing outside it', () => {
      const cases: ReadonlyArray<{ name: string; tasks: TaskDefinition[]; members: string[] }> = [
        {
          name: 'two-node cycle',
          tasks: [task('a', ['b']), task('b', ['a'])],
          members: ['a', 'b'],
        },
        {
          name: 'three-node cycle with an upstream root, a downstream tail and an isolated task',
          tasks: [
            task('root'),
            task('a', ['root', 'b']),
            task('b', ['c']),
            task('c', ['a']),
            task('tail', ['a']),
            task('lonely'),
          ],
          members: ['a', 'b', 'c'],
        },
      ];

      for (const { name, tasks, members } of cases) {
        assert.throws(
          () => validateGraph(tasks),
          expectError(CycleDetectedError, {}, (error) => assertCycle(error.cycle, members)),
          name,
        );
      }
    });
  });

  describe('DagScheduler registration', () => {
    it('addTask rejects invalid ids, duplicates and retry policies immediately', () => {
      for (const id of invalidIds) {
        assert.throws(() => new DagScheduler().addTask(task(id)), expectError(InvalidConfigError, { field: 'id' }));
      }

      const scheduler = new DagScheduler().addTask(task('a'));
      assert.throws(() => scheduler.addTask(task('a')), expectError(DuplicateTaskError, { taskId: 'a' }));

      for (const [name, retry] of invalidRetryPolicies) {
        assert.throws(
          () => new DagScheduler().addTask(task('a', [], retry)),
          expectError(InvalidConfigError, { field: 'retry' }),
          name,
        );
      }
    });

    it('addTask returns the scheduler for chaining', () => {
      const scheduler = new DagScheduler();
      assert.equal(scheduler.addTask(task('a')).addTask(task('b', ['a'])), scheduler);
    });

    it('validate() and run() report graph errors without running any task or emitting events', async () => {
      const cases: ReadonlyArray<{ name: string; tasks: TaskDefinition[]; matches: (error: unknown) => boolean }> = [
        {
          name: 'unknown dependency',
          tasks: [task('a'), task('b', ['ghost'])],
          matches: expectError(UnknownDependencyError, { taskId: 'b', dependencyId: 'ghost' }),
        },
        {
          name: 'self-loop',
          tasks: [task('a'), task('b', ['b'])],
          matches: expectError(CycleDetectedError, { cycle: ['b', 'b'] }),
        },
        {
          name: 'multi-node cycle',
          tasks: [task('a'), task('b', ['a', 'd']), task('c', ['b']), task('d', ['c'])],
          matches: expectError(CycleDetectedError, {}, (error) => assertCycle(error.cycle, ['b', 'd', 'c'])),
        },
      ];

      for (const { name, tasks, matches } of cases) {
        const invoked: string[] = [];
        const scheduler = createScheduler(
          tasks.map((definition) => ({ ...definition, run: () => invoked.push(definition.id) })),
        );
        const events = recordEvents(scheduler);

        assert.throws(() => scheduler.validate(), matches, `${name}: validate()`);
        await assert.rejects(scheduler.run(), matches, `${name}: run()`);
        assert.deepEqual(invoked, [], `${name}: no task may run`);
        assert.deepEqual(events, [], `${name}: no events`);
      }
    });

    it('deduplicates deps without mutating the registered definition', async () => {
      const deps = Object.freeze(['a', 'a']);
      const seen: Array<Record<string, unknown>> = [];
      const definition = Object.freeze({
        id: 'b',
        deps,
        run: (ctx: TaskContext) => {
          seen.push(Object.fromEntries(ctx.results));
          return 'B';
        },
      });
      const scheduler = createScheduler([task('a'), definition]);

      const summary = await scheduler.run();

      assert.deepEqual(outcomes(summary), { a: 'succeeded#1', b: 'succeeded#1' });
      assert.deepEqual(seen, [{ a: 'a' }]);
      assert.deepEqual(definition.deps, ['a', 'a']);
    });
  });
});

// ---------------------------------------------------------------------------
// topologicalSort
// ---------------------------------------------------------------------------

describe('topologicalSort', () => {
  const cases: ReadonlyArray<{ name: string; tasks: TaskDefinition[]; expected: string[] }> = [
    { name: 'empty graph', tasks: [], expected: [] },
    {
      name: 'independent tasks sorted lexicographically',
      tasks: [task('c'), task('a'), task('b')],
      expected: ['a', 'b', 'c'],
    },
    {
      name: 'smallest ready id wins even if a smaller id becomes ready later',
      tasks: [task('a', ['d']), task('b'), task('c'), task('d', ['c'])],
      expected: ['b', 'c', 'd', 'a'],
    },
    {
      name: 'diamond with siblings ordered lexicographically',
      tasks: [task('a', ['x', 'y']), task('y', ['z']), task('x', ['z']), task('z')],
      expected: ['z', 'x', 'y', 'a'],
    },
    {
      name: 'plain code-unit comparison, not locale or numeric',
      tasks: [task('b'), task('a'), task('B'), task('9'), task('10')],
      expected: ['10', '9', 'B', 'a', 'b'],
    },
  ];

  it('returns a deterministic order with lexicographic tie-breaking regardless of input order', () => {
    for (const { name, tasks, expected } of cases) {
      assert.deepEqual(topologicalSort(tasks), expected, name);
      assert.deepEqual(topologicalSort([...tasks].reverse()), expected, `${name} (reversed input)`);
    }
  });

  it('validates the graph first', () => {
    assert.throws(
      () => topologicalSort([task('a', ['b']), task('b', ['a'])]),
      expectError(CycleDetectedError, {}, (error) => assertCycle(error.cycle, ['a', 'b'])),
    );
    assert.throws(
      () => topologicalSort([task('a', ['missing'])]),
      expectError(UnknownDependencyError, { taskId: 'a', dependencyId: 'missing' }),
    );
  });
});

// ---------------------------------------------------------------------------
// Constructor options
// ---------------------------------------------------------------------------

describe('DagScheduler constructor options', () => {
  it('rejects invalid concurrency and failureMode with InvalidConfigError', () => {
    for (const concurrency of [0, -1, 1.5, Number.NaN, Number.NEGATIVE_INFINITY]) {
      assert.throws(
        () => new DagScheduler({ concurrency }),
        expectError(InvalidConfigError, { field: 'concurrency' }),
        `concurrency ${concurrency}`,
      );
    }

    for (const failureMode of ['fail-slow', '', 'FAIL-FAST']) {
      assert.throws(
        () => new DagScheduler({ failureMode: failureMode as unknown as FailureMode }),
        expectError(InvalidConfigError, { field: 'failureMode' }),
        `failureMode ${JSON.stringify(failureMode)}`,
      );
    }
  });

  it('accepts defaults and valid options', () => {
    const valid: ReadonlyArray<SchedulerOptions | undefined> = [
      undefined,
      {},
      { concurrency: 1 },
      { concurrency: 8 },
      { concurrency: Number.POSITIVE_INFINITY },
      { failureMode: 'fail-fast' },
      { failureMode: 'continue-on-error' },
      { signal: new AbortController().signal },
    ];

    for (const options of valid) {
      assert.ok(new DagScheduler(options) instanceof DagScheduler, JSON.stringify(options));
    }
  });
});

// ---------------------------------------------------------------------------
// Running: empty graph, dependencies and ctx.results
// ---------------------------------------------------------------------------

describe('run: empty scheduler', () => {
  it('resolves to a successful empty summary without events', async () => {
    const scheduler = new DagScheduler();
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
    assert.deepEqual(events, []);
  });
});

describe('run: dependencies and ctx.results', () => {
  type Graph = Readonly<Record<string, readonly string[]>>;

  const valueOf = (id: string): string => `value:${id}`;

  const cases: ReadonlyArray<{ name: string; graph: Graph; sync: boolean }> = [
    { name: 'linear chain (sync tasks)', graph: { a: [], b: ['a'], c: ['b'], d: ['c'] }, sync: true },
    { name: 'linear chain (async tasks)', graph: { a: [], b: ['a'], c: ['b'] }, sync: false },
    { name: 'diamond', graph: { a: [], b: ['a'], c: ['a'], d: ['b', 'c'] }, sync: false },
    {
      name: 'fan-out / fan-in',
      graph: { root: [], w1: ['root'], w2: ['root'], w3: ['root'], w4: ['root'], sink: ['w1', 'w2', 'w3', 'w4'] },
      sync: false,
    },
  ];

  it('runs every task after its deps and passes only direct dependency values', async () => {
    for (const { name, graph, sync } of cases) {
      const contexts = new Map<string, { taskId: string; attempt: number; aborted: boolean; results: Record<string, unknown> }>();
      const tasks = Object.entries(graph).map(([id, deps]): TaskDefinition => ({
        id,
        deps,
        run: (ctx) => {
          contexts.set(id, {
            taskId: ctx.taskId,
            attempt: ctx.attempt,
            aborted: ctx.signal.aborted,
            results: Object.fromEntries(ctx.results),
          });
          return sync ? valueOf(id) : sleep(1).then(() => valueOf(id));
        },
      }));
      const scheduler = createScheduler(tasks);
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      const ids = Object.keys(graph);
      assert.equal(summary.succeeded, true, name);
      assert.deepEqual(outcomes(summary), Object.fromEntries(ids.map((id) => [id, 'succeeded#1'])), name);
      for (const id of ids) {
        assert.equal(resultOf(summary, id).value, valueOf(id), `${name}: value of ${id}`);
        assert.deepEqual(
          contexts.get(id),
          {
            taskId: id,
            attempt: 1,
            aborted: false,
            results: Object.fromEntries((graph[id] ?? []).map((dep) => [dep, valueOf(dep)])),
          },
          `${name}: ctx of ${id}`,
        );
      }

      assert.deepEqual([...summary.order].sort(), [...ids].sort(), `${name}: order lists every task once`);
      for (const [id, deps] of Object.entries(graph)) {
        for (const dep of deps) {
          assert.ok(summary.order.indexOf(dep) < summary.order.indexOf(id), `${name}: ${dep} settles before ${id}`);
        }
      }
      assertDepsSettledBeforeStart(events, graph);
      assertCompletedOnce(events, summary);
    }
  });

  it('records order chronologically by settlement, not by id or registration', async () => {
    const delays: Record<string, number> = { a: 0, b: 25, c: 2, d: 0 };
    const scheduler = createScheduler([
      { id: 'd', deps: ['b', 'c'], run: () => 'D' },
      { id: 'b', deps: ['a'], run: () => sleep(delays.b ?? 0).then(() => 'B') },
      { id: 'c', deps: ['a'], run: () => sleep(delays.c ?? 0).then(() => 'C') },
      { id: 'a', run: () => 'A' },
    ]);

    const summary = await scheduler.run();

    assert.deepEqual(summary.order, ['a', 'c', 'b', 'd']);
  });
});

// ---------------------------------------------------------------------------
// Concurrency and dispatch order
// ---------------------------------------------------------------------------

describe('run: concurrency', () => {
  function trackActive(): { run: () => Promise<void>; readonly peak: number } {
    let active = 0;
    let peak = 0;
    return {
      run: async () => {
        active += 1;
        peak = Math.max(peak, active);
        await sleep(5);
        active -= 1;
      },
      get peak() {
        return peak;
      },
    };
  }

  it('never runs more than `concurrency` tasks at once', async () => {
    const cases: ReadonlyArray<{ options: SchedulerOptions; peak: number }> = [
      { options: { concurrency: 1 }, peak: 1 },
      { options: { concurrency: 2 }, peak: 2 },
      { options: { concurrency: 4 }, peak: 4 },
      { options: { concurrency: Number.POSITIVE_INFINITY }, peak: 6 },
      { options: {}, peak: 6 },
    ];

    for (const { options, peak } of cases) {
      const tracker = trackActive();
      const ids = ['t1', 't2', 't3', 't4', 't5', 't6'];
      const scheduler = createScheduler(ids.map((id) => ({ id, run: tracker.run })), options);

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(tracker.peak, peak, `concurrency ${String(options.concurrency)}`);
    }
  });

  it('respects the limit across dependency levels', async () => {
    const tracker = trackActive();
    const scheduler = createScheduler(
      [
        { id: 'root', run: tracker.run },
        ...['c1', 'c2', 'c3', 'c4', 'c5'].map((id) => ({ id, deps: ['root'], run: tracker.run })),
        { id: 'sink', deps: ['c1', 'c2', 'c3', 'c4', 'c5'], run: tracker.run },
      ],
      { concurrency: 2 },
    );

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(tracker.peak, 2);
  });

  it('keeps the slot occupied while a task waits between retry attempts', async () => {
    const scheduler = createScheduler(
      [
        {
          id: 'a',
          retry: { maxRetries: 1, delayMs: 20 },
          run: (ctx) => {
            if (ctx.attempt === 1) {
              throw new Error('flaky');
            }
            return 'A';
          },
        },
        task('b'),
      ],
      { concurrency: 1 },
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(formatEvents(events), [
      'start a#1',
      'retry a#1 flaky',
      'start a#2',
      'complete a succeeded#2',
      'start b#1',
      'complete b succeeded#1',
    ]);
  });
});

describe('run: deterministic dispatch', () => {
  it('starts ready tasks in lexicographic id order', async () => {
    const cases: ReadonlyArray<{ name: string; tasks: TaskDefinition[]; options: SchedulerOptions; starts: string[] }> = [
      {
        name: 'independent tasks, unlimited concurrency',
        tasks: [task('c'), task('a'), task('b')],
        options: {},
        starts: ['a', 'b', 'c'],
      },
      {
        name: 'independent tasks, one slot',
        tasks: [task('d'), task('b'), task('c'), task('a')],
        options: { concurrency: 1 },
        starts: ['a', 'b', 'c', 'd'],
      },
      {
        name: 'siblings released by the same dependency',
        tasks: [task('z', ['r']), task('y', ['r']), task('x', ['r']), task('r')],
        options: {},
        starts: ['r', 'x', 'y', 'z'],
      },
      {
        name: 'a newly ready smaller id overtakes a task that was ready earlier',
        tasks: [{ id: 'a', run: () => sleep(5).then(() => 'A') }, task('c'), task('b', ['a'])],
        options: { concurrency: 1 },
        starts: ['a', 'b', 'c'],
      },
    ];

    for (const { name, tasks, options, starts } of cases) {
      const scheduler = createScheduler(tasks, options);
      const events = recordEvents(scheduler);

      await scheduler.run();

      assert.deepEqual(startedIds(events), starts, name);
    }
  });
});

// ---------------------------------------------------------------------------
// Retries
// ---------------------------------------------------------------------------

describe('run: retries', () => {
  it('retries until success and reports every attempt', async () => {
    const attempts: number[] = [];
    const scheduler = createScheduler([
      {
        id: 'x',
        retry: { maxRetries: 3 },
        run: async (ctx) => {
          attempts.push(ctx.attempt);
          if (ctx.attempt < 3) {
            throw new Error(`fail ${ctx.attempt}`);
          }
          return 'done';
        },
      },
    ]);
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.deepEqual(attempts, [1, 2, 3]);
    assert.equal(summary.succeeded, true);
    assert.deepEqual(resultOf(summary, 'x'), { id: 'x', status: 'succeeded', attempts: 3, value: 'done' });
    assert.deepEqual(formatEvents(events), [
      'start x#1',
      'retry x#1 fail 1',
      'start x#2',
      'retry x#2 fail 2',
      'start x#3',
      'complete x succeeded#3',
    ]);
  });

  it('fails with the last error once retries are exhausted', async () => {
    const cases: ReadonlyArray<{ name: string; retry?: RetryPolicy; attempts: number; sync: boolean }> = [
      { name: 'no retry policy', attempts: 1, sync: true },
      { name: 'maxRetries 0', retry: { maxRetries: 0 }, attempts: 1, sync: false },
      { name: 'maxRetries 2 (sync throw)', retry: { maxRetries: 2 }, attempts: 3, sync: true },
      { name: 'maxRetries 2 (async reject)', retry: { maxRetries: 2, delayMs: 1 }, attempts: 3, sync: false },
    ];

    for (const { name, retry, attempts, sync } of cases) {
      const errors: Error[] = [];
      const scheduler = createScheduler([
        {
          id: 'x',
          retry,
          run: (ctx) => {
            const error = new Error(`fail ${ctx.attempt}`);
            errors.push(error);
            if (sync) {
              throw error;
            }
            return Promise.reject(error);
          },
        },
      ]);
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      const result = resultOf(summary, 'x');
      assert.equal(summary.succeeded, false, name);
      assert.deepEqual(summary.order, ['x'], name);
      assert.equal(result.status, 'failed', name);
      assert.equal(result.attempts, attempts, name);
      assert.equal(result.value, undefined, name);
      assert.equal(result.error, errors.at(-1), `${name}: error is the last thrown error`);
      assert.equal(errors.length, attempts, name);

      const retries = events.filter((event) => event.type === 'task:retry');
      assert.equal(retries.length, attempts - 1, name);
      retries.forEach((event, index) => {
        assert.equal(event.type === 'task:retry' && event.error, errors[index], `${name}: retry error identity`);
      });
      assert.equal(formatEvent(events.at(-1) as RunEvent), `complete x failed#${attempts}`, name);
    }
  });

  it('waits delayMs between attempts', async () => {
    const delayMs = 40;
    const startedAt: number[] = [];
    const scheduler = createScheduler([
      {
        id: 'x',
        retry: { maxRetries: 1, delayMs },
        run: (ctx) => {
          startedAt.push(performance.now());
          if (ctx.attempt === 1) {
            throw new Error('flaky');
          }
          return 'ok';
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.equal(outcomes(summary).x, 'succeeded#2');
    const [first = 0, second = 0] = startedAt;
    assert.ok(second - first >= delayMs - 2, `second attempt started after ${second - first}ms, expected >= ${delayMs}ms`);
  });

  it('cancels cleanly when the run is aborted during the retry delay', async () => {
    const cases: ReadonlyArray<{ name: string; extra: TaskDefinition[]; externalAbort: boolean; expected: Record<string, string> }> = [
      {
        name: 'external signal aborted while waiting',
        extra: [],
        externalAbort: true,
        expected: { x: 'cancelled#1' },
      },
      {
        name: 'fail-fast abort triggered by another task while waiting',
        extra: [{ id: 'y', run: () => sleep(10).then(() => Promise.reject(new Error('y broke'))) }],
        externalAbort: false,
        expected: { x: 'cancelled#1', y: 'failed#1' },
      },
    ];

    for (const { name, extra, externalAbort, expected } of cases) {
      const controller = new AbortController();
      const scheduler = createScheduler([
        {
          id: 'x',
          retry: { maxRetries: 3, delayMs: 1000 },
          run: () => {
            throw new Error('flaky');
          },
        },
        ...extra,
      ]);
      const events = recordEvents(scheduler);
      scheduler.onEvent((event) => {
        if (externalAbort && event.type === 'task:retry') {
          setTimeout(() => controller.abort(), 5);
        }
      });

      const startedAt = performance.now();
      const summary = await scheduler.run(controller.signal);
      const elapsed = performance.now() - startedAt;

      assert.ok(elapsed < 500, `${name}: run took ${elapsed}ms; the retry wait was not cancelled`);
      assert.deepEqual(outcomes(summary), expected, name);
      assert.equal(summary.succeeded, false, name);
      const xEvents = formatEvents(events).filter((line) => line.includes(' x'));
      assert.deepEqual(xEvents, ['start x#1', 'retry x#1 flaky', 'complete x cancelled#1'], name);
      assertCompletedOnce(events, summary);
    }
  });
});

// ---------------------------------------------------------------------------
// Failure modes
// ---------------------------------------------------------------------------

describe('run: fail-fast (default)', () => {
  it('aborts in-flight tasks, cancels unstarted ones and waits for in-flight cleanup', async () => {
    const boom = new Error('boom');
    const invoked: string[] = [];
    const observedAbort: Record<string, boolean> = {};
    let cleanedUp = false;

    const scheduler = createScheduler(
      [
        {
          id: 'a',
          run: async () => {
            await sleep(10);
            throw boom;
          },
        },
        {
          id: 'b',
          run: async (ctx) => {
            await waitForAbort(ctx.signal);
            observedAbort.b = ctx.signal.aborted;
            throw new Error('b interrupted');
          },
        },
        {
          id: 'c',
          run: async (ctx) => {
            await waitForAbort(ctx.signal);
            observedAbort.c = ctx.signal.aborted;
            await sleep(20);
            cleanedUp = true;
            return 'cleaned';
          },
        },
        { id: 'd', deps: ['b'], run: () => invoked.push('d') },
        { id: 'e', run: () => invoked.push('e') },
      ],
      { concurrency: 3 },
    );
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(cleanedUp, true, 'run() resolved before in-flight task c settled');
    assert.deepEqual(observedAbort, { b: true, c: true });
    assert.deepEqual(invoked, []);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(outcomes(summary), {
      a: 'failed#1',
      b: 'cancelled#1',
      c: 'succeeded#1',
      d: 'cancelled#0',
      e: 'cancelled#0',
    });
    assert.equal(resultOf(summary, 'a').error, boom);
    assert.equal(resultOf(summary, 'c').value, 'cleaned');
    assert.deepEqual(summary.order, ['a', 'c']);
    assert.deepEqual(startedIds(events), ['a', 'b', 'c']);
    assertCompletedOnce(events, summary);
  });

  it('only aborts after retries are exhausted', async () => {
    const signalDuringRetry: boolean[] = [];
    let siblingSignal: AbortSignal | undefined;
    const scheduler = createScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 5 },
        run: async () => {
          await sleep(2);
          throw new Error('a broke');
        },
      },
      {
        id: 'b',
        run: async (ctx) => {
          siblingSignal = ctx.signal;
          await waitForAbort(ctx.signal);
          throw new Error('b interrupted');
        },
      },
    ]);
    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        signalDuringRetry.push(siblingSignal?.aborted ?? true);
      }
    });

    const summary = await scheduler.run();

    assert.deepEqual(signalDuringRetry, [false]);
    assert.deepEqual(outcomes(summary), { a: 'failed#2', b: 'cancelled#1' });
    assert.deepEqual(summary.order, ['a']);
  });
});

describe('run: continue-on-error', () => {
  it('skips direct and transitive dependents while independent branches finish', async () => {
    const boom = new Error('boom');
    const invoked: string[] = [];
    const gSignal: { aborted?: boolean } = {};
    const scheduler = createScheduler(
      [
        { id: 'a', run: () => sleep(5).then(() => Promise.reject(boom)) },
        { id: 'b', deps: ['a'], run: () => invoked.push('b') },
        { id: 'c', deps: ['b'], run: () => invoked.push('c') },
        { id: 'd', deps: ['a', 'e'], run: () => invoked.push('d') },
        { id: 'e', run: () => 'E' },
        { id: 'f', deps: ['e'], run: (ctx) => `F(${String(ctx.results.get('e'))})` },
        {
          id: 'g',
          run: async (ctx) => {
            await sleep(20);
            gSignal.aborted = ctx.signal.aborted;
            return 'G';
          },
        },
      ],
      { failureMode: 'continue-on-error' },
    );
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(outcomes(summary), {
      a: 'failed#1',
      b: 'skipped#0',
      c: 'skipped#0',
      d: 'skipped#0',
      e: 'succeeded#1',
      f: 'succeeded#1',
      g: 'succeeded#1',
    });
    assert.equal(resultOf(summary, 'a').error, boom);
    assert.equal(resultOf(summary, 'f').value, 'F(E)');
    assert.equal(resultOf(summary, 'g').value, 'G');
    assert.deepEqual(gSignal, { aborted: false });
    assert.deepEqual(invoked, []);
    assert.deepEqual(summary.order, ['e', 'f', 'a', 'g']);
    assert.deepEqual(startedIds(events).sort(), ['a', 'e', 'f', 'g']);
    assertCompletedOnce(events, summary);
  });
});

// ---------------------------------------------------------------------------
// External cancellation
// ---------------------------------------------------------------------------

describe('run: external cancellation', () => {
  type Source = 'constructor' | 'run';
  const sources: readonly Source[] = ['constructor', 'run'];

  /** Wires `signal` through the chosen source; the other source gets a live signal to prove the two are combined. */
  function wire(source: Source, signal: AbortSignal): { options: SchedulerOptions; runSignal: AbortSignal } {
    const idle = new AbortController().signal;
    return source === 'constructor'
      ? { options: { signal }, runSignal: idle }
      : { options: { signal: idle }, runSignal: signal };
  }

  it('cancels every task without running any when the signal is already aborted', async () => {
    for (const source of sources) {
      const invoked: string[] = [];
      const tasks: TaskDefinition[] = ['a', 'b', 'c'].map((id) => ({
        id,
        deps: id === 'b' ? ['a'] : [],
        run: () => invoked.push(id),
      }));
      const { options, runSignal } = wire(source, AbortSignal.abort());
      const scheduler = createScheduler(tasks, options);
      const events = recordEvents(scheduler);

      const summary = await scheduler.run(runSignal);

      assert.deepEqual(invoked, [], source);
      assert.equal(summary.succeeded, false, source);
      assert.deepEqual(summary.order, [], source);
      assert.deepEqual(outcomes(summary), { a: 'cancelled#0', b: 'cancelled#0', c: 'cancelled#0' }, source);
      assert.deepEqual(
        formatEvents(events).sort(),
        ['complete a cancelled#0', 'complete b cancelled#0', 'complete c cancelled#0'],
        source,
      );
    }
  });

  it('aborts in-flight tasks and cancels the rest when aborted mid-run', async () => {
    for (const source of sources) {
      const controller = new AbortController();
      const started = { b: deferred(), c: deferred() };
      const invoked: string[] = [];
      const observedAbort: Record<string, boolean> = {};
      const { options, runSignal } = wire(source, controller.signal);
      const scheduler = createScheduler(
        [
          { id: 'a', run: () => 'A' },
          {
            id: 'b',
            deps: ['a'],
            run: async (ctx) => {
              started.b.resolve();
              await waitForAbort(ctx.signal);
              observedAbort.b = ctx.signal.aborted;
              throw new Error('b interrupted');
            },
          },
          {
            id: 'c',
            run: async (ctx) => {
              started.c.resolve();
              await waitForAbort(ctx.signal);
              observedAbort.c = ctx.signal.aborted;
              await sleep(5);
              return 'late';
            },
          },
          { id: 'd', deps: ['b'], run: () => invoked.push('d') },
          { id: 'e', deps: ['c'], run: () => invoked.push('e') },
        ],
        options,
      );
      const events = recordEvents(scheduler);

      const running = scheduler.run(runSignal);
      await Promise.all([started.b.promise, started.c.promise]);
      controller.abort();
      const summary = await running;

      assert.deepEqual(observedAbort, { b: true, c: true }, source);
      assert.deepEqual(invoked, [], source);
      assert.equal(summary.succeeded, false, source);
      assert.deepEqual(
        outcomes(summary),
        { a: 'succeeded#1', b: 'cancelled#1', c: 'succeeded#1', d: 'cancelled#0', e: 'cancelled#0' },
        source,
      );
      assert.equal(resultOf(summary, 'c').value, 'late', source);
      assert.deepEqual(summary.order, ['a', 'c'], source);
      assertCompletedOnce(events, summary);
    }
  });
});

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

describe('events', () => {
  it('emits start, retry and complete synchronously in order', async () => {
    const flaky = new Error('flaky');
    const lastEventSeenByRun: string[] = [];
    const scheduler = new DagScheduler();
    const events = recordEvents(scheduler);
    scheduler
      .addTask({
        id: 'a',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          lastEventSeenByRun.push(formatEvent(events.at(-1) as RunEvent));
          if (ctx.attempt === 1) {
            throw flaky;
          }
          return 'A';
        },
      })
      .addTask({
        id: 'b',
        deps: ['a'],
        run: async () => {
          lastEventSeenByRun.push(formatEvent(events.at(-1) as RunEvent));
          return 'B';
        },
      });

    const summary = await scheduler.run();

    assert.deepEqual(formatEvents(events), [
      'start a#1',
      'retry a#1 flaky',
      'start a#2',
      'complete a succeeded#2',
      'start b#1',
      'complete b succeeded#1',
    ]);
    assert.deepEqual(events[1], { type: 'task:retry', taskId: 'a', attempt: 1, error: flaky });
    assert.deepEqual(lastEventSeenByRun, ['start a#1', 'start a#2', 'start b#1']);
    assertCompletedOnce(events, summary);
  });

  it('onEvent returns an idempotent unsubscribe function', async () => {
    const scheduler = createScheduler([task('a'), task('b', ['a'])]);
    const removed: RunEvent[] = [];
    const unsubscribe = scheduler.onEvent((event) => {
      removed.push(event);
    });
    const kept = recordEvents(scheduler);

    unsubscribe();
    unsubscribe();
    await scheduler.run();

    assert.deepEqual(removed, []);
    assert.deepEqual(formatEvents(kept), [
      'start a#1',
      'complete a succeeded#1',
      'start b#1',
      'complete b succeeded#1',
    ]);
  });
});

// ---------------------------------------------------------------------------
// Reuse
// ---------------------------------------------------------------------------

describe('reusable scheduler', () => {
  it('runs independently each time with fresh state', async () => {
    let failB = true;
    const signalAbortedInB: boolean[] = [];
    const scheduler = createScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            throw new Error('first attempt');
          }
          return 'A';
        },
      },
      {
        id: 'b',
        deps: ['a'],
        run: (ctx) => {
          signalAbortedInB.push(ctx.signal.aborted);
          if (failB) {
            throw new Error('b broke');
          }
          return 'B';
        },
      },
    ]);
    const events = recordEvents(scheduler);

    const first = await scheduler.run();
    const firstEvents = formatEvents(events.splice(0));

    failB = false;
    scheduler.addTask({ id: 'c', deps: ['b'], run: (ctx) => `C(${String(ctx.results.get('b'))})` });
    const second = await scheduler.run();
    const secondEvents = formatEvents(events.splice(0));

    assert.equal(first.succeeded, false);
    assert.deepEqual(outcomes(first), { a: 'succeeded#2', b: 'failed#1' });
    assert.deepEqual(first.order, ['a', 'b']);
    assert.deepEqual(firstEvents, [
      'start a#1',
      'retry a#1 first attempt',
      'start a#2',
      'complete a succeeded#2',
      'start b#1',
      'complete b failed#1',
    ]);

    assert.equal(second.succeeded, true);
    assert.deepEqual(outcomes(second), { a: 'succeeded#2', b: 'succeeded#1', c: 'succeeded#1' });
    assert.deepEqual(second.order, ['a', 'b', 'c']);
    assert.equal(resultOf(second, 'c').value, 'C(B)');
    assert.deepEqual(secondEvents, [
      'start a#1',
      'retry a#1 first attempt',
      'start a#2',
      'complete a succeeded#2',
      'start b#1',
      'complete b succeeded#1',
      'start c#1',
      'complete c succeeded#1',
    ]);

    assert.deepEqual(signalAbortedInB, [false, false]);
    assert.notEqual(second.results, first.results);
    assert.deepEqual(outcomes(first), { a: 'succeeded#2', b: 'failed#1' }, 'first summary must not change');
  });
});
