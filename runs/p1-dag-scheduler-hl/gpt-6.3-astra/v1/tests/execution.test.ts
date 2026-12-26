import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, type Task } from '../src/index.ts';

function gate() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => {
    release = resolve;
  });
  return { promise, release };
}

describe('dispatch', () => {
  it('limits fan-out, fills freed slots and waits for every input before joining', async () => {
    const gates = [gate(), gate(), gate(), gate()];
    const started = gates.map(() => gate());
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    const branches: Task[] = gates.map((branch, index) => ({
      id: String(index),
      deps: ['root'],
      async run({ taskId, outputs }) {
        starts.push(taskId);
        peak = Math.max(peak, ++active);
        started[index]!.release();
        await branch.promise;
        active--;
        return String(outputs.get('root')) + taskId;
      },
    }));
    const scheduler = new Scheduler([
      { id: 'root', run: () => 'out' },
      ...branches.reverse(),
      {
        id: 'join', deps: branches.map(branch => branch.id),
        run: ({ outputs }) => [...outputs.values()].sort(),
      },
    ], { concurrency: 2 });

    const pending = scheduler.run();
    await started[1]!.promise;
    gates[1]!.release();
    await started[2]!.promise;
    gates[2]!.release();
    await started[3]!.promise;
    gates[3]!.release();
    gates[0]!.release();
    const summary = await pending;

    assert.equal(peak, 2);
    assert.deepEqual(starts, ['0', '1', '2', '3']);
    assert.deepEqual(summary.order, ['root', '1', '2', '3', '0', 'join']);
    assert.deepEqual(summary.results.get('join'), {
      taskId: 'join', status: 'succeeded', attempts: 1, output: ['out0', 'out1', 'out2', 'out3'],
    });
  });
});

describe('retries and lifecycle events', () => {
  it('emits synchronous events in invocation order and unsubscribes independently', async () => {
    const events: unknown[] = [];
    const error = new Error('retry');
    const scheduler = new Scheduler([{
      id: 'a', retry: { maxRetries: 1 },
      run({ taskId, attempt }) {
        events.push([taskId, attempt]);
        if (attempt === 1) {
          throw error;
        }
        return 'done';
      },
    }]);
    const record = (event: unknown) => events.push(event);
    const unsubscribe = scheduler.on('task:start', record);
    scheduler.on('task:start', record);
    scheduler.on('task:retry', record);
    scheduler.on('task:complete', record);
    unsubscribe();
    unsubscribe();

    const summary = await scheduler.run();
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      ['a', 1],
      { type: 'task:retry', taskId: 'a', attempt: 1, error },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      ['a', 2],
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);
    assert.deepEqual(summary.results.get('a'), {
      taskId: 'a', status: 'succeeded', attempts: 2, output: 'done',
    });
  });

  it('holds the slot throughout the retry delay', async () => {
    const calls: string[] = [];
    const delayMs = 20;
    let failedAt = 0;
    let elapsed = 0;
    const scheduler = new Scheduler([
      {
        id: 'a', retry: { maxRetries: 1, delayMs },
        run({ attempt }) {
          calls.push('a');
          if (attempt === 1) {
            failedAt = performance.now();
            return Promise.reject('busy');
          }
          elapsed = performance.now() - failedAt;
        },
      },
      { id: 'b', run: () => calls.push('b') },
    ], { concurrency: 1 });

    await scheduler.run();
    assert.deepEqual(calls, ['a', 'a', 'b']);
    assert.ok(elapsed >= delayMs - 1, 'retry ran before the configured delay');
  });

  it('records the last rejection when retries run out', async () => {
    const scheduler = new Scheduler([{
      id: 'a', retry: { maxRetries: 2 }, run: ({ attempt }) => Promise.reject(attempt),
    }]);
    const retries: number[] = [];
    scheduler.on('task:retry', event => retries.push(event.attempt));
    const summary = await scheduler.run();

    assert.deepEqual(retries, [1, 2]);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results.get('a'), {
      taskId: 'a', status: 'failed', attempts: 3, error: 3,
    });
  });

  it('interrupts an outstanding delay without another invocation', async () => {
    const controller = new AbortController();
    let calls = 0;
    const scheduler = new Scheduler([{
      id: 'a', retry: { maxRetries: 1, delayMs: 1000 },
      run() {
        calls++;
        throw new Error('retry');
      },
    }]);
    scheduler.on('task:retry', () => setTimeout(() => controller.abort(), 0));
    const startedAt = performance.now();
    const summary = await scheduler.run({ signal: controller.signal });

    assert.ok(performance.now() - startedAt < 900);
    assert.equal(calls, 1);
    assert.deepEqual(summary.order, []);
    assert.deepEqual(summary.results.get('a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
  });
});

describe('failure modes', () => {
  it('fails fast on a synchronous throw and drains both kinds of in-flight task', async () => {
    const aborted = gate();
    const finish = gate();
    const error = new Error('failure');
    const completed: string[] = [];
    const scheduler = new Scheduler([
      { id: 'a', run: () => finish.promise },
      {
        id: 'b',
        async run({ signal }) {
          signal.addEventListener('abort', aborted.release, { once: true });
          await aborted.promise;
          throw new Error('cancelled');
        },
      },
      { id: 'c', run() { throw error; } },
      { id: 'd', run: () => 'unexpected' },
    ]);
    scheduler.on('task:complete', event => completed.push(event.taskId));
    let returned = false;
    const pending = scheduler.run().then(summary => {
      returned = true;
      return summary;
    });

    await aborted.promise;
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(returned, false);
    finish.release();
    const summary = await pending;

    assert.equal(summary.success, false);
    assert.deepEqual(summary.order, ['c', 'a']);
    assert.deepEqual(completed.sort(), ['a', 'b', 'c', 'd']);
    assert.deepEqual(summary.results, new Map([
      ['a', { taskId: 'a', status: 'succeeded', attempts: 1, output: undefined }],
      ['b', { taskId: 'b', status: 'cancelled', attempts: 1 }],
      ['c', { taskId: 'c', status: 'failed', attempts: 1, error }],
      ['d', { taskId: 'd', status: 'cancelled', attempts: 0 }],
    ]));
  });

  it('skips the entire blocked branch and lets unrelated tasks finish', async () => {
    const scheduler = new Scheduler([
      { id: 'a', run() { throw new Error('failure'); } },
      { id: 'b', deps: ['a', 'e'], run: () => 1 },
      { id: 'c', deps: ['a', 'b'], run: () => 2 },
      { id: 'd', deps: ['c'], run: () => 3 },
      { id: 'e', run: ({ signal }) => signal.aborted },
      { id: 'f', deps: ['e'], run: ({ outputs }) => outputs.get('e') },
    ], { failureMode: 'continue-on-error', concurrency: 1 });
    const completed: string[] = [];
    scheduler.on('task:complete', event => completed.push(event.taskId));
    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.deepEqual(summary.order, ['a', 'e', 'f']);
    assert.deepEqual(completed.sort(), ['a', 'b', 'c', 'd', 'e', 'f']);
    for (const taskId of ['b', 'c', 'd']) {
      assert.deepEqual(summary.results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
    }
    assert.deepEqual(summary.results.get('f'), {
      taskId: 'f', status: 'succeeded', attempts: 1, output: false,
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
        { id: 'a', run: () => ++calls },
        { id: 'b', deps: ['a'], run: () => ++calls },
      ], { signal: signals.scheduler.signal });

      const summary = await scheduler.run({ signal: signals.run.signal });
      assert.equal(calls, 0);
      assert.equal(summary.success, false);
      assert.deepEqual(summary.order, []);
      for (const taskId of ['a', 'b']) {
        assert.deepEqual(summary.results.get(taskId), { taskId, status: 'cancelled', attempts: 0 });
      }
    });

    it(`propagates mid-run cancellation from the ${source} signal`, async () => {
      const signals = { scheduler: new AbortController(), run: new AbortController() };
      const started = gate();
      const finish = gate();
      const scheduler = new Scheduler([
        {
          id: 'a',
          async run({ signal }) {
            started.release();
            await finish.promise;
            return signal.aborted;
          },
        },
        { id: 'b', run: () => 'unexpected' },
      ], { concurrency: 1, signal: signals.scheduler.signal });

      const pending = scheduler.run({ signal: signals.run.signal });
      await started.promise;
      signals[source].abort();
      finish.release();
      const summary = await pending;

      assert.equal(summary.success, false);
      assert.deepEqual(summary.order, ['a']);
      assert.deepEqual(summary.results.get('a'), {
        taskId: 'a', status: 'succeeded', attempts: 1, output: true,
      });
      assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
    });
  }
});
