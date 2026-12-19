import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  SchedulerError,
  UnknownDependencyError,
  topologicalSort,
  validateGraph,
  type FailureMode,
  type RunEvent,
  type RunSummary,
  type TaskDefinition,
} from '../src/index.ts';

function task(id: string, deps?: readonly string[]): TaskDefinition<string> {
  return { id, deps, run: () => id };
}

function gate() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => { open = resolve; });
  return { open, promise };
}

function statuses(summary: RunSummary) {
  return Object.fromEntries([...summary.results].map(([id, result]) => [id, result.status]));
}

function record(scheduler: DagScheduler) {
  const events: RunEvent[] = [];
  scheduler.onEvent((event) => events.push(event));
  return events;
}

describe('graph and configuration', () => {
  it('validates IDs and retry policies at registration and in standalone graphs', () => {
    const invalid: [TaskDefinition, string][] = [
      ...['', ' \t', 1 as unknown as string].map((id): [TaskDefinition, string] => [task(id), 'id']),
      ...[-1, 0.5, NaN, Infinity].map((maxRetries): [TaskDefinition, string] => [
        { ...task('a'), retry: { maxRetries } }, 'retry',
      ]),
      ...[-1, NaN, Infinity].map((delayMs): [TaskDefinition, string] => [
        { ...task('a'), retry: { maxRetries: 0, delayMs } }, 'retry',
      ]),
    ];
    for (const [definition, field] of invalid) {
      const expected = { name: 'InvalidConfigError', field };
      assert.throws(() => validateGraph([definition]), expected);
      assert.throws(() => new DagScheduler().addTask(definition), expected);
    }
    for (const concurrency of [0, -1, 1.1, -Infinity, NaN, null as unknown as number]) {
      assert.throws(() => new DagScheduler({ concurrency }), {
        name: 'InvalidConfigError', field: 'concurrency',
      });
    }
    assert.throws(() => new DagScheduler({ failureMode: 'other' as FailureMode }), {
      name: 'InvalidConfigError', field: 'failureMode',
    });
    assert.ok(new InvalidConfigError('id', 'invalid') instanceof SchedulerError);
    assert.equal(new SchedulerError('message').name, 'SchedulerError');
    for (const addDuplicate of [
      () => validateGraph([task('a'), task('a')]),
      () => new DagScheduler().addTask(task('a')).addTask(task('a')),
    ]) {
      assert.throws(addDuplicate, (error: unknown) =>
        error instanceof DuplicateTaskError && error.name === 'DuplicateTaskError' && error.taskId === 'a');
    }
  });

  it('rejects invalid graphs before emitting events or invoking tasks', async () => {
    const unknown = new DagScheduler()
      .addTask({ id: 'root', run: () => assert.fail('unexpected execution') })
      .addTask(task('child', ['missing']));
    const events = record(unknown);
    const missing = (error: unknown) => error instanceof UnknownDependencyError &&
      error.name === 'UnknownDependencyError' && error.taskId === 'child' && error.dependencyId === 'missing';
    assert.throws(() => unknown.validate(), missing);
    await assert.rejects(unknown.run(AbortSignal.abort()), missing);
    assert.deepEqual(events, []);

    for (const [definitions, members] of [
      [[task('a', ['a'])], ['a']],
      [[task('root', ['a']), task('a', ['b']), task('b', ['c']), task('c', ['a'])], ['a', 'b', 'c']],
    ] as const) {
      assert.throws(() => topologicalSort(definitions), (error: unknown) => {
        assert.ok(error instanceof CycleDetectedError);
        assert.equal(error.name, 'CycleDetectedError');
        assert.equal(error.cycle.at(-1), error.cycle[0]);
        assert.deepEqual(error.cycle.slice(0, -1).sort(), members);
        for (const [index, id] of error.cycle.slice(0, -1).entries()) {
          assert.ok(definitions.find((definition) => definition.id === id)?.deps?.includes(error.cycle[index + 1]!));
        }
        return true;
      });
    }
  });

  it('sorts each newly ready ID using standard string comparison', () => {
    const definitions = [task('z'), task('_'), task('a', ['A', 'A']), task('A'), task('Z', ['A'])];
    assert.deepEqual(topologicalSort(definitions), ['A', 'Z', '_', 'a', 'z']);
    assert.deepEqual(topologicalSort([...definitions].reverse()), ['A', 'Z', '_', 'a', 'z']);
    assert.deepEqual(topologicalSort([]), []);
  });
});

describe('execution and dependencies', () => {
  it('returns an empty successful summary even with a pre-aborted signal', async () => {
    const scheduler = new DagScheduler({ concurrency: Infinity, signal: AbortSignal.abort() });
    assert.deepEqual(await scheduler.run(), { succeeded: true, results: new Map(), order: [] });
  });

  it('exposes only direct dependency values in linear, diamond, and fan-out/fan-in graphs', async () => {
    const graphs: Record<string, readonly string[]>[] = [
      { a: [], b: ['a'], c: ['b'] },
      { a: [], b: ['a'], c: ['a'], d: ['b', 'c', 'b'] },
      { a: [], b: ['a'], c: ['a'], d: ['a'], e: ['b', 'c', 'd'], f: ['a', 'e'] },
    ];
    for (const graph of graphs) {
      const scheduler = new DagScheduler();
      const entries = Object.entries(graph);
      const values = new Map(entries.map(([id]) => [id, id === 'a' ? undefined : { id }]));
      for (const [id, deps] of entries.reverse()) {
        assert.equal(scheduler.addTask({ id, deps, run: (ctx) => {
          assert.equal(ctx.taskId, id);
          assert.equal(ctx.attempt, 1);
          assert.equal(ctx.signal.aborted, false);
          assert.deepEqual(ctx.results, new Map(deps.map((dep) => [dep, values.get(dep)])));
          return values.get(id);
        } }), scheduler);
      }
      const summary = await scheduler.run();
      assert.equal(summary.succeeded, true);
      assert.equal(summary.results.size, values.size);
      for (const [id, value] of values) {
        assert.deepEqual(summary.results.get(id), { id, status: 'succeeded', attempts: 1, value });
      }
    }
  });

  it('fills available slots in sorted order and records actual settlement order', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 });
    const releases = new Map(['a', 'b', 'c', 'd', 'z'].map((id) => [id, gate()]));
    const started = new Map([...releases.keys()].map((id) => [id, gate()]));
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    for (const [id, deps] of [['z', []], ['d', ['b']], ['c', ['b']], ['b', []], ['a', []]] as const) {
      scheduler.addTask({ id, deps, async run() {
        starts.push(id);
        peak = Math.max(peak, ++active);
        started.get(id)!.open();
        await releases.get(id)!.promise;
        active--;
      } });
    }
    const run = scheduler.run();
    await started.get('b')!.promise;
    assert.deepEqual(starts, ['a', 'b']);
    for (const [release, next] of [['b', 'c'], ['c', 'd'], ['d', 'z']] as const) {
      releases.get(release)!.open();
      await started.get(next)!.promise;
    }
    releases.get('z')!.open();
    releases.get('a')!.open();
    assert.deepEqual((await run).order, ['b', 'c', 'd', 'z', 'a']);
    assert.deepEqual(starts, ['a', 'b', 'c', 'd', 'z']);
    assert.equal(peak, 2);
  });
});

describe('retries and events', () => {
  it('retries with the configured delay, holds the slot, and emits synchronous events', async () => {
    const error = new Error('first attempt');
    const scheduler = new DagScheduler({ concurrency: 1 });
    const events = record(scheduler);
    let failedAt = 0;
    let calls = 0;
    const unsubscribe = scheduler.onEvent(() => { calls++; });
    scheduler.addTask({ id: 'a', retry: { maxRetries: 1, delayMs: 25 }, run({ attempt }) {
      assert.deepEqual(events.at(-1), { type: 'task:start', taskId: 'a', attempt });
      if (attempt === 1) {
        failedAt = performance.now();
        throw error;
      }
      assert.ok(performance.now() - failedAt >= 25);
      unsubscribe();
      unsubscribe();
      return 'ok';
    } }).addTask(task('b'));
    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, value: 'ok' });
    assert.equal(calls, 3);
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'task:start', taskId: 'b', attempt: 1 },
      { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('stops after exhausting retries and preserves the final rejection', async () => {
    const scheduler = new DagScheduler().addTask({ id: 'a', retry: { maxRetries: 2 }, async run({ attempt }) {
      throw attempt;
    } });
    const events = record(scheduler);
    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'failed', attempts: 3, error: 3 });
    assert.deepEqual(events.map((event) => event.type), [
      'task:start', 'task:retry', 'task:start', 'task:retry', 'task:start', 'task:complete',
    ]);
  });

  it('interrupts a retry delay and never invokes the next attempt', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler({ concurrency: 1 }).addTask({
      id: 'a', retry: { maxRetries: 5, delayMs: 60_000 }, run() { throw 'retry'; },
    }).addTask(task('b'));
    const events = record(scheduler);
    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        queueMicrotask(() => controller.abort());
      }
    });
    const summary = await scheduler.run(controller.signal);
    assert.deepEqual(summary.order, []);
    assert.deepEqual(statuses(summary), { a: 'cancelled', b: 'cancelled' });
    assert.equal(summary.results.get('a')?.attempts, 1);
    assert.equal(summary.results.get('b')?.attempts, 0);
    assert.deepEqual(events.filter((event) => event.type === 'task:start'), [
      { type: 'task:start', taskId: 'a', attempt: 1 },
    ]);
  });
});

describe('failure and cancellation', () => {
  it('fails fast, cancels unstarted work, and waits for in-flight cleanup', async () => {
    const failure = gate();
    const cleanup = gate();
    const aborted = gate();
    const running = gate();
    const error = new Error('failure');
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({ id: 'a', async run() { await failure.promise; throw error; } })
      .addTask({ id: 'b', async run({ signal }) {
        signal.addEventListener('abort', aborted.open, { once: true });
        await cleanup.promise;
        assert.equal(signal.aborted, true);
        throw new Error('cleaned up');
      } })
      .addTask({ id: 'c', async run({ signal }) {
        running.open();
        await cleanup.promise;
        return signal.aborted;
      } })
      .addTask(task('d'))
      .addTask(task('e', ['c']));
    const events = record(scheduler);
    let finished = false;
    const run = scheduler.run().then((summary) => { finished = true; return summary; });
    await running.promise;
    failure.open();
    await aborted.promise;
    assert.equal(finished, false);
    cleanup.open();
    const summary = await run;
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a', 'c']);
    assert.deepEqual(statuses(summary), { a: 'failed', b: 'cancelled', c: 'succeeded', d: 'cancelled', e: 'cancelled' });
    assert.equal(summary.results.get('a')?.error, error);
    assert.equal(summary.results.get('c')?.value, true);
    assert.deepEqual(events.filter((event) => event.type === 'task:complete').map((event) => event.taskId).sort(),
      ['a', 'b', 'c', 'd', 'e']);
    assert.equal(summary.results.get('d')?.attempts, 0);
    assert.equal(summary.results.get('e')?.attempts, 0);
  });

  it('skips all descendants while unrelated branches continue without aborting', async () => {
    const scheduler = new DagScheduler({ concurrency: 1, failureMode: 'continue-on-error' })
      .addTask({ id: 'a', run() { throw 'failed'; } })
      .addTask(task('b', ['a']))
      .addTask(task('c', ['b']))
      .addTask(task('d', ['a', 'e']))
      .addTask({ id: 'e', run: ({ signal }) => signal.aborted })
      .addTask(task('f', ['e']));
    const events = record(scheduler);
    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a', 'e', 'f']);
    assert.deepEqual(statuses(summary), { a: 'failed', b: 'skipped', c: 'skipped', d: 'skipped', e: 'succeeded', f: 'succeeded' });
    assert.equal(summary.results.get('e')?.value, false);
    assert.deepEqual(events.filter((event) => event.type === 'task:complete' && event.status === 'skipped')
      .sort((a, b) => a.taskId.localeCompare(b.taskId)), [
      { type: 'task:complete', taskId: 'b', status: 'skipped', attempts: 0 },
      { type: 'task:complete', taskId: 'c', status: 'skipped', attempts: 0 },
      { type: 'task:complete', taskId: 'd', status: 'skipped', attempts: 0 },
    ]);
  });

  for (const source of ['constructor', 'run'] as const) {
    it(`combines both signals and handles pre-abort and mid-run abort from ${source}`, async () => {
      for (const preAbort of [true, false]) {
        const constructorSignal = new AbortController();
        const runSignal = new AbortController();
        const controller = source === 'constructor' ? constructorSignal : runSignal;
        const release = gate();
        const started = gate();
        const scheduler = new DagScheduler({ signal: constructorSignal.signal })
          .addTask({ id: 'a', async run({ signal }) {
            await release.promise;
            return signal.aborted;
          } })
          .addTask({ id: 'b', async run({ signal }) {
            started.open();
            await release.promise;
            throw signal.reason;
          } })
          .addTask(task('c', ['a']));
        const events = record(scheduler);
        if (preAbort) {
          controller.abort();
        }
        const run = scheduler.run(runSignal.signal);
        if (!preAbort) {
          await started.promise;
          controller.abort();
        }
        release.open();
        const summary = await run;
        assert.equal(summary.succeeded, false);
        assert.deepEqual(summary.order, preAbort ? [] : ['a']);
        assert.deepEqual(statuses(summary), { a: preAbort ? 'cancelled' : 'succeeded', b: 'cancelled', c: 'cancelled' });
        assert.equal(summary.results.get('a')?.value, preAbort ? undefined : true);
        assert.equal(summary.results.get('b')?.attempts, preAbort ? 0 : 1);
        assert.equal(summary.results.get('c')?.attempts, 0);
        assert.equal(events.filter((event) => event.type === 'task:start').length, preAbort ? 0 : 2);
        assert.equal(events.filter((event) => event.type === 'task:complete').length, 3);
      }
    });
  }
});

describe('scheduler reuse', () => {
  it('isolates overlapping runs and starts fresh after cancellation', async () => {
    const release = gate();
    const bothStarted = gate();
    const controller = new AbortController();
    const seenSignals = new Set<AbortSignal>();
    const scheduler = new DagScheduler().addTask({ id: 'a', async run({ attempt, signal }) {
      seenSignals.add(signal);
      if (seenSignals.size === 2) {
        bothStarted.open();
      }
      await release.promise;
      if (signal.aborted) {
        throw signal.reason;
      }
      return attempt;
    } }).addTask(task('b', ['a']));
    const first = scheduler.run(controller.signal);
    const second = scheduler.run();
    await bothStarted.promise;
    controller.abort();
    release.open();
    const [cancelled, successful] = await Promise.all([first, second]);
    const repeated = await scheduler.run();
    assert.deepEqual(statuses(cancelled), { a: 'cancelled', b: 'cancelled' });
    assert.deepEqual(successful, repeated);
    assert.notEqual(successful.results, repeated.results);
    assert.notEqual(successful.order, repeated.order);
    assert.deepEqual(repeated.order, ['a', 'b']);
    assert.equal(repeated.results.get('a')?.value, 1);
    assert.equal(seenSignals.size, 3);
  });
});
