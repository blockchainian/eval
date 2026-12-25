import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, type Task } from '../src/index.ts';

function gate() {
  let open!: () => void;
  const pending = new Promise<void>(resolve => { open = resolve; });
  return { pending, open };
}

describe('dispatch and settlement', () => {
  it('limits peak activity and records resolution order', async () => {
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    const lastStarted = gate();
    const first = gate();
    const second = gate();
    const tasks: Task[] = ['c', 'b', 'a'].map(id => ({
      id,
      async run() {
        starts.push(id);
        peak = Math.max(peak, ++active);
        if (id === 'a') {
          await first.pending;
        } else if (id === 'b') {
          await second.pending;
        } else {
          lastStarted.open();
        }
        active--;
      },
    }));
    const scheduler = new Scheduler(tasks, { concurrency: 2 });
    const run = scheduler.run();
    second.open();
    await lastStarted.pending;
    first.open();
    const summary = await run;
    assert.deepEqual(starts, ['a', 'b', 'c']);
    assert.equal(peak, 2);
    assert.deepEqual(summary.order, ['b', 'c', 'a']);
  });

  it('preserves synchronous success before a synchronous failure', async () => {
    const scheduler = new Scheduler([
      { id: 'a', run: () => 1 },
      { id: 'b', run: () => { throw new Error('failure'); } },
    ]);
    const completed: string[] = [];
    scheduler.on('task:complete', event => completed.push(event.taskId));
    const summary = await scheduler.run();
    assert.deepEqual(summary.order, ['a', 'b']);
    assert.deepEqual(completed, summary.order);
  });
});

describe('retries and notifications', () => {
  it('emits start before each call, retry after rejection and completion once', async () => {
    const error = new Error('retry');
    const events: unknown[] = [];
    const scheduler = new Scheduler([{
      id: 'job', retry: { maxRetries: 1 },
      async run({ taskId, attempt }) {
        events.push(['call', taskId, attempt]);
        if (attempt === 1) {
          throw error;
        }
        return 'done';
      },
    }]);
    const unsubscribe = [
      scheduler.on('task:start', ({ taskId, attempt }) => events.push(['start', taskId, attempt])),
      scheduler.on('task:retry', event => events.push(['retry', event.taskId, event.attempt, event.error])),
      scheduler.on('task:complete', event => events.push(['end', event.taskId, event.status, event.attempts])),
    ];
    const summary = await scheduler.run();
    assert.deepEqual(events, [
      ['start', 'job', 1], ['call', 'job', 1], ['retry', 'job', 1, error],
      ['start', 'job', 2], ['call', 'job', 2], ['end', 'job', 'succeeded', 2],
    ]);
    assert.deepEqual(summary.results.get('job'), {
      taskId: 'job', status: 'succeeded', attempts: 2, output: 'done',
    });

    for (const remove of unsubscribe) {
      remove();
      remove();
    }
    events.length = 0;
    await scheduler.run();
    assert.deepEqual(events, [['call', 'job', 1], ['call', 'job', 2]]);
  });

  it('keeps its slot during the delay and fails with the final thrown error', async () => {
    const starts: string[] = [];
    const timestamps: number[] = [];
    const scheduler = new Scheduler([
      {
        id: 'a', retry: { maxRetries: 2, delayMs: 20 },
        run({ attempt }) {
          timestamps.push(performance.now());
          throw attempt;
        },
      },
      { id: 'b', run: () => 42 },
    ], { concurrency: 1, failureMode: 'continue-on-error' });
    scheduler.on('task:start', ({ taskId }) => starts.push(taskId));
    const summary = await scheduler.run();
    assert.deepEqual(starts, ['a', 'a', 'a', 'b']);
    assert.ok(timestamps[1]! - timestamps[0]! >= 18);
    assert.ok(timestamps[2]! - timestamps[1]! >= 18);
    assert.deepEqual(summary.results.get('a'), {
      taskId: 'a', status: 'failed', attempts: 3, error: 3,
    });
    assert.deepEqual(summary.order, ['a', 'b']);
  });

  it('interrupts a pending retry when aborted', async () => {
    const controller = new AbortController();
    const retry = gate();
    let calls = 0;
    const scheduler = new Scheduler([{
      id: 'a', retry: { maxRetries: 1, delayMs: 60_000 },
      run() {
        calls++;
        throw new Error('temporary');
      },
    }]);
    scheduler.on('task:retry', retry.open);
    const run = scheduler.run({ signal: controller.signal });
    await retry.pending;
    controller.abort();
    const summary = await run;
    assert.equal(calls, 1);
    assert.deepEqual(summary.results.get('a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.order, []);
  });
});

describe('failure modes', () => {
  it('signals active tasks on failure and waits for both outcomes', async () => {
    const abortObserved = gate();
    const release = gate();
    const failure = new Error('fatal');
    let finished = false;
    let queuedCalls = 0;
    const scheduler = new Scheduler([
      {
        id: 'a', async run({ signal }) {
          signal.addEventListener('abort', abortObserved.open);
          await release.pending;
          return 'ok';
        },
      },
      {
        id: 'b', retry: { maxRetries: 2 },
        async run({ signal }) {
          await release.pending;
          throw signal.reason;
        },
      },
      { id: 'c', async run() { throw failure; } },
      { id: 'd', run: () => ++queuedCalls },
    ], { concurrency: 3 });
    const completed: string[] = [];
    scheduler.on('task:complete', ({ taskId }) => completed.push(taskId));
    const run = scheduler.run().then(summary => {
      finished = true;
      return summary;
    });
    await abortObserved.pending;
    assert.equal(finished, false);
    release.open();
    const summary = await run;
    assert.equal(summary.success, false);
    assert.equal(queuedCalls, 0);
    assert.deepEqual(summary.order, ['c', 'a']);
    assert.deepEqual(completed.sort(), ['a', 'b', 'c', 'd']);
    assert.deepEqual(summary.results.get('a'), {
      taskId: 'a', status: 'succeeded', attempts: 1, output: 'ok',
    });
    assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.results.get('c'), { taskId: 'c', status: 'failed', attempts: 1, error: failure });
    assert.deepEqual(summary.results.get('d'), { taskId: 'd', status: 'cancelled', attempts: 0 });
  });

  it('skips the entire affected branch while independent work succeeds', async () => {
    const scheduler = new Scheduler([
      { id: 'a', run: () => { throw new Error('failed'); } },
      { id: 'b', deps: ['a'], run: () => 1 },
      { id: 'c', deps: ['a', 'b'], run: () => 2 },
      { id: 'd', deps: ['c'], run: () => 3 },
      { id: 'x', run: () => 4 },
      { id: 'y', deps: ['x'], run: ({ signal }) => signal.aborted },
    ], { failureMode: 'continue-on-error' });
    const completed: string[] = [];
    scheduler.on('task:complete', ({ taskId }) => completed.push(taskId));
    const summary = await scheduler.run();
    assert.equal(summary.success, false);
    assert.deepEqual(summary.order, ['a', 'x', 'y']);
    assert.deepEqual(completed.sort(), ['a', 'b', 'c', 'd', 'x', 'y']);
    for (const taskId of ['b', 'c', 'd']) {
      assert.deepEqual(summary.results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
    }
    assert.deepEqual(summary.results.get('y'), {
      taskId: 'y', status: 'succeeded', attempts: 1, output: false,
    });
  });
});

describe('external cancellation', () => {
  for (const source of ['scheduler', 'run'] as const) {
    it(`honors a pre-aborted ${source} signal`, async () => {
      const signals = { scheduler: new AbortController(), run: new AbortController() };
      signals[source].abort();
      let calls = 0;
      const scheduler = new Scheduler([
        { id: 'a', run: () => ++calls }, { id: 'b', deps: ['a'], run: () => ++calls },
      ], { signal: signals.scheduler.signal });
      const summary = await scheduler.run({ signal: signals.run.signal });
      assert.equal(calls, 0);
      assert.equal(summary.success, false);
      assert.deepEqual(summary.order, []);
      for (const taskId of ['a', 'b']) {
        assert.deepEqual(summary.results.get(taskId), { taskId, status: 'cancelled', attempts: 0 });
      }
    });

    it(`reacts to the ${source} signal during execution`, async () => {
      const signals = { scheduler: new AbortController(), run: new AbortController() };
      const started = gate();
      const release = gate();
      const scheduler = new Scheduler([
        { id: 'a', async run({ signal }) {
          await release.pending;
          return signal.aborted;
        } },
        { id: 'b', async run() {
          started.open();
          await release.pending;
          throw new Error('cancelled');
        } },
        { id: 'c', run: () => 42 },
      ], { concurrency: 2, signal: signals.scheduler.signal });
      const run = scheduler.run({ signal: signals.run.signal });
      await started.pending;
      signals[source].abort();
      release.open();
      const summary = await run;
      assert.equal(summary.success, false);
      assert.deepEqual(summary.order, ['a']);
      assert.deepEqual(summary.results.get('a'), {
        taskId: 'a', status: 'succeeded', attempts: 1, output: true,
      });
      assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
      assert.deepEqual(summary.results.get('c'), { taskId: 'c', status: 'cancelled', attempts: 0 });
    });
  }
});
