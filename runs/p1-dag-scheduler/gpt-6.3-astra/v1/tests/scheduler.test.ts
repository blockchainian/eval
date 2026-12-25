import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
  topologicalSort,
  validateGraph,
  type RunEvent,
  type TaskDefinition,
} from '../src/index.ts';

function task(id: string, ...deps: string[]): TaskDefinition {
  return { id, deps, run: () => id };
}

function gate() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

describe('Graph validation', () => {
  it('rejects blank IDs and duplicates at registration and validation', () => {
    const blank = task(' \t');
    const duplicate = task('a');
    const scheduler = new DagScheduler().addTask(duplicate);

    assert.throws(() => scheduler.addTask(blank), { name: 'InvalidConfigError', field: 'id' });
    assert.throws(() => validateGraph([blank]), InvalidConfigError);
    assert.throws(() => scheduler.addTask(duplicate), DuplicateTaskError);
    assert.throws(() => validateGraph([duplicate, duplicate]), { name: 'DuplicateTaskError', taskId: 'a' });
  });

  for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
    it(`rejects concurrency ${concurrency}`, () => {
      assert.throws(() => new DagScheduler({ concurrency }), {
        name: 'InvalidConfigError', field: 'concurrency',
      });
    });
  }

  it('rejects unsupported failure modes', () => {
    // @ts-expect-error Exercise runtime validation for untyped clients.
    assert.throws(() => new DagScheduler({ failureMode: 'ignore' }), InvalidConfigError);
  });

  for (const retry of [
    { maxRetries: -1 }, { maxRetries: 0.5 }, { maxRetries: Infinity },
    { maxRetries: 1, delayMs: NaN }, { maxRetries: 0, delayMs: -1 },
  ]) {
    it(`rejects maxRetries=${retry.maxRetries}, delayMs=${retry.delayMs}`, () => {
      const invalid = { ...task('a'), retry };
      const expected = { name: 'InvalidConfigError', field: 'retry' };
      assert.throws(() => validateGraph([invalid]), expected);
      assert.throws(() => new DagScheduler().addTask(invalid), expected);
    });
  }

  it('rejects before executing even independent tasks if a dependency is missing', async () => {
    let started = false;
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => { started = true; } })
      .addTask(task('b', 'missing'));

    assert.throws(() => scheduler.validate(), UnknownDependencyError);
    await assert.rejects(scheduler.run(), {
      name: 'UnknownDependencyError', taskId: 'b', dependencyId: 'missing',
    });
    assert.equal(started, false);
  });

  it('reports self-loops and closed cycles without unrelated nodes', () => {
    assert.throws(() => topologicalSort([task('a', 'a')]), {
      name: 'CycleDetectedError', cycle: ['a', 'a'],
    });
    const graph = [task('outside', 'a'), task('a', 'b'), task('b', 'c'), task('c', 'a')];
    assert.throws(() => validateGraph(graph), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      const { cycle } = error;
      assert.equal(cycle.length, 4);
      assert.equal(cycle[0], cycle[3]);
      assert.deepEqual(new Set(cycle), new Set(['a', 'b', 'c']));
      return true;
    });
  });

  it('sorts newly ready tasks alongside existing roots in JS string order', () => {
    const graph = [task('z'), task('b', 'a', 'a'), task('a'), task('Z')];
    assert.deepEqual(topologicalSort(graph), ['Z', 'a', 'b', 'z']);
  });
});

describe('Dispatch and results', () => {
  it('succeeds vacuously for an empty graph', async () => {
    const summary = await new DagScheduler().run();
    assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
  });

  it('passes only direct values down a chain, including undefined', async () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'c', deps: ['b', 'b'], run: ({ results }) => [...results] })
      .addTask({ id: 'b', deps: ['a'], run: ({ results }) => [...results] })
      .addTask({ id: 'a', run: () => undefined });

    const summary = await scheduler.run();
    assert.deepEqual(summary.order, ['a', 'b', 'c']);
    assert.deepEqual(summary.results.get('c')?.value, [['b', [['a', undefined]]]]);
  });

  for (const width of [2, 12]) {
    it(`joins ${width} branches with only their direct results`, async () => {
      const scheduler = new DagScheduler({ concurrency: Infinity })
        .addTask(task('root')).addTask(task('independent'));
      const branches = Array.from({ length: width }, (_, index) => String(index));
      for (const id of branches) {
        scheduler.addTask({
          id, deps: ['root'],
          run: ({ results }) => [id, ...results],
        });
      }
      scheduler.addTask({ id: 'join', deps: branches, run: ({ results }) => results });

      const summary = await scheduler.run();
      const expected = new Map(branches.map(id => [id, [id, ['root', 'root']]]));
      assert.deepEqual(summary.results.get('join')?.value, expected);
      assert.equal(summary.succeeded, true);
    });
  }

  it('keeps two slots busy and dispatches the smallest ready ID after a release', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 });
    const started: string[] = [];
    const bothRunning = gate();
    const release = gate();
    let active = 0;
    let peak = 0;
    for (const id of ['z', 'b', 'a', 'c']) {
      scheduler.addTask({
        id, deps: id === 'c' ? ['b'] : [],
        async run() {
          started.push(id);
          active++;
          peak = Math.max(peak, active);
          if (active === 2) {
            bothRunning.open();
          }
          if (id === 'a') {
            await release.promise;
          }
          if (id === 'z') {
            release.open();
          }
          active--;
        },
      });
    }

    const run = scheduler.run();
    await bothRunning.promise;
    const summary = await run;
    assert.equal(peak, 2);
    assert.deepEqual(started, ['a', 'b', 'c', 'z']);
    assert.equal(summary.succeeded, true);
  });

  it('records settlement order even when promises settle in reverse in one turn', async () => {
    const first = gate();
    const second = gate();
    const ready = gate();
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => first.promise })
      .addTask({ id: 'b', run: () => { ready.open(); return second.promise; } });

    const run = scheduler.run();
    await ready.promise;
    second.open();
    first.open();
    const summary = await run;
    assert.deepEqual(summary.order, ['b', 'a']);
  });

  it('keeps repeated runs independent and preserves the task receiver', async () => {
    class Counter {
      id = 'counter';
      count = 0;
      run() {
        return ++this.count;
      }
    }
    const scheduler = new DagScheduler().addTask(new Counter());
    const first = await scheduler.run();
    const second = await scheduler.run();

    assert.notEqual(first.results, second.results);
    assert.deepEqual(first.results.get('counter'), {
      id: 'counter', status: 'succeeded', attempts: 1, value: 1,
    });
    assert.equal(second.results.get('counter')?.value, 2);
  });
});

describe('Retries and events', () => {
  it('holds its slot through backoff and reports each attempt synchronously', async () => {
    const events: RunEvent[] = [];
    const error = new Error('temporary');
    const invokedAfter: number[] = [];
    const timestamps: number[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a', retry: { maxRetries: 1, delayMs: 20 },
        run({ attempt }) {
          invokedAfter.push(events.length);
          timestamps.push(performance.now());
          if (attempt === 1) {
            throw error;
          }
          return 42;
        },
      })
      .addTask(task('b'));
    const listener = (event: RunEvent) => { events.push(event); };
    const remove = scheduler.onEvent(listener);
    scheduler.onEvent(listener);
    remove();
    remove();

    const summary = await scheduler.run();
    assert.deepEqual(invokedAfter, [1, 3]);
    assert.ok(timestamps[1]! - timestamps[0]! >= 18);
    assert.deepEqual(summary.results.get('a'), {
      id: 'a', status: 'succeeded', attempts: 2, value: 42,
    });
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', attempts: 2, status: 'succeeded' },
      { type: 'task:start', taskId: 'b', attempt: 1 },
      { type: 'task:complete', taskId: 'b', attempts: 1, status: 'succeeded' },
    ]);
  });

  it('reports the last rejection after exhausting retries', async () => {
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 2 },
      run: ({ attempt }) => Promise.reject(attempt),
    });
    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results.get('a'), {
      id: 'a', status: 'failed', attempts: 3, error: 3,
    });
  });

  it('cancels an outstanding delay without another start', async () => {
    const controller = new AbortController();
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 1, delayMs: 1000 },
      run() { throw new Error('retry'); },
    });
    scheduler.onEvent(event => {
      events.push(event);
      if (event.type === 'task:retry') {
        queueMicrotask(() => controller.abort());
      }
    });

    const summary = await scheduler.run(controller.signal);
    assert.deepEqual(events.map(event => event.type), ['task:start', 'task:retry', 'task:complete']);
    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 1);
    assert.deepEqual(summary.order, []);
  });
});

describe('Failure propagation', () => {
  it('aborts running tasks, waits for cleanup and keeps successful resolutions', async () => {
    const cleanup = gate();
    const aborted = gate();
    let pendingStarted = false;
    let resolved = false;
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a',
        async run({ signal }) {
          signal.addEventListener('abort', aborted.open);
          await cleanup.promise;
          return signal.aborted;
        },
      })
      .addTask({
        id: 'b',
        async run({ signal }) {
          await cleanup.promise;
          signal.throwIfAborted();
        },
      })
      .addTask({ id: 'c', run() { throw new Error('fatal'); } })
      .addTask({ id: 'd', run: () => { pendingStarted = true; } });

    const run = scheduler.run().then(summary => {
      resolved = true;
      return summary;
    });
    await aborted.promise;
    await Promise.resolve();
    assert.equal(resolved, false);
    cleanup.open();

    const summary = await run;
    assert.equal(pendingStarted, false);
    assert.deepEqual(summary.order, ['c', 'a']);
    assert.equal(summary.results.get('a')?.value, true);
    assert.equal(summary.results.get('b')?.status, 'cancelled');
    assert.equal(summary.results.get('b')?.attempts, 1);
    assert.equal(summary.results.get('c')?.status, 'failed');
    assert.equal(summary.results.get('d')?.status, 'cancelled');
    assert.equal(summary.results.get('d')?.attempts, 0);
  });

  it('skips each blocked descendant once while independent work continues', async () => {
    const completed: string[] = [];
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask(task('a'))
      .addTask({ id: 'b', run() { throw new Error('failed'); } })
      .addTask(task('c', 'b'))
      .addTask(task('d', 'b'))
      .addTask(task('e', 'c', 'd'))
      .addTask(task('f', 'a'));
    scheduler.onEvent(event => {
      if (event.type === 'task:complete') {
        completed.push(event.taskId);
      }
    });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a', 'b', 'f']);
    assert.deepEqual(completed.sort(), ['a', 'b', 'c', 'd', 'e', 'f']);
    assert.equal(summary.results.get('f')?.status, 'succeeded');
    for (const id of ['c', 'd', 'e']) {
      assert.equal(summary.results.get(id)?.status, 'skipped');
      assert.equal(summary.results.get(id)?.attempts, 0);
    }
  });
});

describe('External cancellation', () => {
  for (const source of ['constructor', 'run'] as const) {
    it(`honors a pre-aborted ${source} signal before dispatch`, async () => {
      const controllers = { constructor: new AbortController(), run: new AbortController() };
      controllers[source].abort();
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ signal: controllers.constructor.signal })
        .addTask(task('a')).addTask(task('b', 'a'));
      scheduler.onEvent(event => events.push(event));

      const summary = await scheduler.run(controllers.run.signal);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assert.equal(events.length, 2);
      for (const id of ['a', 'b']) {
        assert.equal(summary.results.get(id)?.attempts, 0);
        assert.ok(events.some(event => event.type === 'task:complete'
          && event.taskId === id && event.status === 'cancelled' && event.attempts === 0));
      }
    });

    it(`propagates mid-run abort from the ${source} signal`, async () => {
      const controllers = { constructor: new AbortController(), run: new AbortController() };
      const started = gate();
      const scheduler = new DagScheduler({ signal: controllers.constructor.signal, concurrency: 2 })
        .addTask({
          id: 'a',
          run: ({ signal }) => new Promise(resolve => {
            signal.addEventListener('abort', () => resolve('cleaned up'));
          }),
        })
        .addTask({
          id: 'b',
          run: ({ signal }) => new Promise((_, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason));
            started.open();
          }),
        })
        .addTask(task('c'));

      const run = scheduler.run(controllers.run.signal);
      await started.promise;
      controllers[source].abort();
      const summary = await run;
      assert.deepEqual(summary.order, ['a']);
      assert.equal(summary.results.get('a')?.value, 'cleaned up');
      assert.equal(summary.results.get('b')?.status, 'cancelled');
      assert.equal(summary.results.get('b')?.attempts, 1);
      assert.equal(summary.results.get('c')?.status, 'cancelled');
      assert.equal(summary.results.get('c')?.attempts, 0);
    });
  }
});
