import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, type RunResult, type Task, type TaskEvent } from '../src/index.ts';

function createGate() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

function checkOutcomes(run: RunResult, expected: Record<string, [string, number]>) {
  const actual = Object.fromEntries(
    Array.from(run.results, ([key, { id, status, attempts }]) => {
      assert.equal(key, id);
      return [id, [status, attempts]];
    }),
  );
  assert.deepEqual(actual, expected);
  assert.equal(run.success, Object.values(expected).every(([status]) => status === 'succeeded'));
}

describe('dependency execution', () => {
  it('succeeds with no work', async () => {
    const run = await new Scheduler([]).run();
    checkOutcomes(run, {});
    assert.deepEqual(run.completionOrder, []);
  });

  it('passes only direct outputs through a chain, diamond and wider fan-in', async () => {
    const edges: Record<string, string[]> = {
      root: [],
      first: ['root'],
      second: ['first'],
      left: ['second'],
      right: ['second'],
      join: ['left', 'right', 'left'],
      x: ['join'],
      y: ['join'],
      z: ['join'],
      end: ['x', 'y', 'z'],
      other: [],
    };
    const seen = new Map<string, unknown>();
    const tasks: Task[] = Object.entries(edges).reverse().map(([id, dependencies]) => ({
      id,
      dependencies,
      run(context) {
        for (const method of ['set', 'delete', 'clear']) {
          assert.equal(method in context.outputs, false);
        }
        seen.set(context.id, Object.fromEntries(context.outputs));
        return id === 'root' ? undefined : id.toUpperCase();
      },
    }));

    const run = await new Scheduler(tasks).run();
    assert.ok(run.success);
    assert.equal(run.results.size, tasks.length);
    assert.equal(run.completionOrder.length, tasks.length);
    for (const [id, deps] of Object.entries(edges)) {
      assert.deepEqual(seen.get(id), Object.fromEntries(deps.map((dep) => [
        dep, dep === 'root' ? undefined : dep.toUpperCase(),
      ])));
      for (const dep of deps) {
        assert.ok(run.completionOrder.indexOf(dep) < run.completionOrder.indexOf(id));
      }
    }
  });

  it('keeps task definitions intact and starts each run with fresh state', async () => {
    let value = 0;
    const signals: AbortSignal[] = [];
    const tasks: readonly Task[] = Object.freeze([
      Object.freeze({ id: 'source', run: () => ++value }),
      { id: 'sink', dependencies: Object.freeze(['source', 'source']), run({ outputs, signal }) {
        signals.push(signal);
        return outputs.get('source');
      } },
    ]);
    const scheduler = new Scheduler(tasks);
    const first = await scheduler.run();
    const second = await scheduler.run();

    assert.notEqual(signals[0], signals[1]);
    assert.notEqual(first.completionOrder, second.completionOrder);
    for (const [index, run] of [first, second].entries()) {
      checkOutcomes(run, { source: ['succeeded', 1], sink: ['succeeded', 1] });
      assert.equal(run.results.get('sink')?.output, index + 1);
      assert.deepEqual(run.completionOrder, ['source', 'sink']);
    }
  });
});

describe('dispatch', () => {
  it('fills capacity in string order and prioritizes newly ready tasks', async () => {
    const release = createGate();
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    const tasks: Task[] = ['z', 'a', 'B', 'A'].map(id => ({
      id,
      dependencies: id === 'a' ? ['B'] : [],
      async run() {
        starts.push(id);
        peak = Math.max(peak, ++active);
        if (id === 'A') {
          await release.promise;
        }
        active--;
        return id;
      },
    }));

    const scheduler = new Scheduler(tasks, { concurrency: 2 });
    scheduler.subscribe(event => {
      if (event.type === 'complete' && event.id === 'z') {
        release.open();
      }
    });
    const run = await scheduler.run();
    assert.equal(peak, 2);
    assert.deepEqual(starts, ['A', 'B', 'a', 'z']);
    assert.deepEqual(run.completionOrder, ['B', 'a', 'z', 'A']);
  });

  it('starts every independent task by default', async () => {
    const gate = createGate();
    let started = 0;
    const tasks = Array.from({ length: 32 }, (_, i) => ({
      id: String(i),
      run() {
        if (++started === 32) {
          gate.open();
        }
        return gate.promise;
      },
    }));
    const run = await new Scheduler(tasks).run();
    assert.ok(run.success);
    assert.equal(started, tasks.length);
  });
});

describe('retries and notifications', () => {
  it('holds capacity during backoff and emits synchronous events around invocations', async () => {
    const history: (TaskEvent | string)[] = [];
    const times: number[] = [];
    const error = new Error('temporary');
    const scheduler = new Scheduler([
      {
        id: 'a',
        retry: { maxRetries: 2, delayMs: 25 },
        run({ attempt }) {
          history.push('call ' + attempt);
          times.push(performance.now());
          if (attempt === 1) {
            throw error;
          }
          return 'ok';
        },
      },
      { id: 'b', run: () => history.push('other') },
    ], { concurrency: 1 });
    const unsubscribe = scheduler.subscribe(event => history.push(event));
    const run = await scheduler.run();
    checkOutcomes(run, { a: ['succeeded', 2], b: ['succeeded', 1] });
    assert.equal(run.results.get('a')?.output, 'ok');
    assert.ok(times[1]! - times[0]! >= 23);
    assert.deepEqual(history, [
      { type: 'start', id: 'a', attempt: 1 },
      'call 1',
      { type: 'retry', id: 'a', attempt: 1, error },
      { type: 'start', id: 'a', attempt: 2 },
      'call 2',
      { type: 'complete', id: 'a', status: 'succeeded', attempts: 2 },
      { type: 'start', id: 'b', attempt: 1 },
      'other',
      { type: 'complete', id: 'b', status: 'succeeded', attempts: 1 },
    ]);

    unsubscribe();
    unsubscribe();
    history.length = 0;
    await scheduler.run();
    assert.deepEqual(history, ['call 1', 'call 2', 'other']);
  });

  it('reports the last rejection after exhausting retries', async () => {
    const events: TaskEvent[] = [];
    const scheduler = new Scheduler([{
      id: 'a',
      retry: { maxRetries: 2 },
      run: ({ attempt }) => Promise.reject(attempt),
    }]);
    scheduler.subscribe(event => events.push(event));
    const run = await scheduler.run();
    checkOutcomes(run, { a: ['failed', 3] });
    assert.equal(run.results.get('a')?.error, 3);
    assert.deepEqual(run.completionOrder, ['a']);
    assert.deepEqual(events.filter(event => event.type === 'retry'), [
      { type: 'retry', id: 'a', attempt: 1, error: 1 },
      { type: 'retry', id: 'a', attempt: 2, error: 2 },
    ]);
    assert.deepEqual(events.filter(event => event.type === 'complete'), [
      { type: 'complete', id: 'a', status: 'failed', attempts: 3 },
    ]);
  });

  it('interrupts a pending retry timer immediately', async () => {
    const controller = new AbortController();
    const scheduler = new Scheduler([{
      id: 'a',
      retry: { maxRetries: 1, delayMs: 3000 },
      run: () => Promise.reject('retry'),
    }]);
    scheduler.subscribe(event => {
      if (event.type === 'retry') {
        setTimeout(() => controller.abort(), 5);
      }
    });
    const start = performance.now();
    const run = await scheduler.run({ signal: controller.signal });
    assert.ok(performance.now() - start < 1500);
    checkOutcomes(run, { a: ['cancelled', 1] });
    assert.deepEqual(run.completionOrder, []);
  });
});

describe('failure and cancellation', () => {
  it('skips all blocked descendants while finishing an independent branch', async () => {
    const calls: string[] = [];
    const completed: string[] = [];
    const tasks: Task[] = [
      { id: 'a', run() { throw new Error('failed'); } },
      { id: 'b', dependencies: ['a'], run: () => calls.push('b') },
      { id: 'c', dependencies: ['b', 'd'], run: () => calls.push('c') },
      { id: 'd', run: ({ signal }) => signal.aborted },
      { id: 'e', dependencies: ['d'], run: () => calls.push('e') },
    ];
    const scheduler = new Scheduler(tasks, { failureMode: 'continue-on-error', concurrency: 1 });
    scheduler.subscribe(event => {
      if (event.type === 'complete') {
        completed.push(event.id);
      }
    });
    const run = await scheduler.run();
    checkOutcomes(run, {
      a: ['failed', 1], b: ['skipped', 0], c: ['skipped', 0],
      d: ['succeeded', 1], e: ['succeeded', 1],
    });
    assert.equal(run.results.get('d')?.output, false);
    assert.deepEqual(calls, ['e']);
    assert.deepEqual(completed.sort(), ['a', 'b', 'c', 'd', 'e']);
    assert.deepEqual(run.completionOrder, ['a', 'd', 'e']);
  });

  for (const source of ['scheduler', 'run'] as const) {
    it('honors a pre-aborted ' + source + ' signal', async () => {
      let calls = 0;
      const tasks = ['a', 'b'].map(id => ({ id, run: () => ++calls }));
      const aborted = AbortSignal.abort();
      const live = new AbortController().signal;
      const scheduler = new Scheduler(tasks, { signal: source === 'scheduler' ? aborted : live });
      const run = await scheduler.run({ signal: source === 'run' ? aborted : live });
      checkOutcomes(run, { a: ['cancelled', 0], b: ['cancelled', 0] });
      assert.equal(calls, 0);
      assert.deepEqual(run.completionOrder, []);
    });
  }

  for (const source of ['fail-fast', 'scheduler', 'run'] as const) {
    it('waits for active work after cancellation via ' + source, async () => {
      const configured = new AbortController();
      const external = new AbortController();
      const ready = createGate();
      const release = createGate();
      const observed = createGate();
      const calls: string[] = [];
      const events: TaskEvent[] = [];
      const tasks: Task[] = [
        { id: 'a', async run({ signal }) {
          signal.addEventListener('abort', observed.open);
          await release.promise;
          return signal.aborted;
        } },
        { id: 'b', retry: { maxRetries: 2 }, async run({ signal }) {
          signal.addEventListener('abort', () => calls.push('aborted'));
          ready.open();
          await release.promise;
          throw new Error('late rejection');
        } },
        { id: 'z', run: () => calls.push('unstarted') },
        { id: 'child', dependencies: ['a'], run: () => calls.push('child') },
      ];
      if (source === 'fail-fast') {
        tasks.push({ id: 'c', run: () => Promise.reject('failed') });
      }
      const scheduler = new Scheduler(tasks, {
        concurrency: source === 'fail-fast' ? 3 : 2,
        signal: configured.signal,
      });
      scheduler.subscribe(event => events.push(event));
      let settled = false;
      const pending = scheduler.run({ signal: external.signal }).then(run => {
        settled = true;
        return run;
      });
      await ready.promise;
      if (source === 'scheduler') {
        configured.abort();
      } else if (source === 'run') {
        external.abort();
      }
      await observed.promise;
      await Promise.resolve();
      assert.equal(settled, false);
      release.open();
      const run = await pending;

      checkOutcomes(run, {
        a: ['succeeded', 1], b: ['cancelled', 1], z: ['cancelled', 0], child: ['cancelled', 0],
        ...(source === 'fail-fast' ? { c: ['failed', 1] as [string, number] } : {}),
      });
      assert.equal(run.results.get('a')?.output, true);
      assert.deepEqual(run.completionOrder, source === 'fail-fast' ? ['c', 'a'] : ['a']);
      assert.deepEqual(calls, ['aborted']);
      const completed = events.filter(event => event.type === 'complete');
      assert.equal(completed.length, tasks.length);
      for (const { id, status, attempts } of run.results.values()) {
        assert.deepEqual(completed.find(event => event.id === id), {
          type: 'complete', id, status, attempts,
        });
      }
    });
  }
});
