import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler } from '../src/index.ts';

function createGate() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });

  return { promise, open };
}

describe('failure modes', () => {
  it('aborts on the first failure by default and waits for both active tasks', async () => {
    const failure = new Error('failed');
    const aborted = createGate();
    const release = createGate();
    const started: string[] = [];
    const scheduler = new Scheduler([
      {
        id: 'a',
        run: async ({ signal }) => {
          signal.addEventListener('abort', aborted.open, { once: true });
          await release.promise;
          return 42;
        },
      },
      {
        id: 'b',
        retry: { maxRetries: 2 },
        run: async ({ signal }) => {
          await aborted.promise;
          signal.throwIfAborted();
        },
      },
      { id: 'c', run: () => Promise.reject(failure) },
      { id: 'd', run: () => assert.fail('queued task started') },
      { id: 'e', dependencies: ['a'], run: () => assert.fail('dependent started') },
    ], { concurrency: 3 });
    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        started.push(event.id);
      }
    });

    let settled = false;
    const run = scheduler.run().then((summary) => {
      settled = true;
      return summary;
    });
    await aborted.promise;
    // Let all pending promise reactions run while a is still blocked.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    assert.equal(settled, false);
    release.open();

    const { success, results, completionOrder } = await run;
    assert.equal(success, false);
    assert.deepEqual(started, ['a', 'b', 'c']);
    assert.deepEqual(completionOrder, ['c', 'a']);
    assert.deepEqual(results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, output: 42 });
    assert.deepEqual(results.get('c'), { id: 'c', status: 'failed', attempts: 1, error: failure });
    assert.deepEqual(results.get('b'), { id: 'b', status: 'cancelled', attempts: 1 });
    for (const id of ['d', 'e']) {
      assert.deepEqual(results.get(id), { id, status: 'cancelled', attempts: 0 });
    }
  });

  it('skips only descendants of failures in continue-on-error mode', async () => {
    const failure = new Error('root failure');
    const skip = () => assert.fail('blocked task started');
    const scheduler = new Scheduler([
      { id: 'a', run: () => { throw failure; } },
      { id: 'b', dependencies: ['a'], run: skip },
      { id: 'c', dependencies: ['a', 'x'], run: skip },
      { id: 'd', dependencies: ['b', 'c'], run: skip },
      { id: 'x', run: ({ signal }) => signal.aborted },
      { id: 'y', dependencies: ['x'], run: () => 7 },
    ], { concurrency: 1, failureMode: 'continue-on-error' });
    const completed: string[] = [];
    scheduler.subscribe((event) => {
      if (event.type === 'complete') {
        completed.push(event.id);
      }
    });

    const { success, results, completionOrder } = await scheduler.run();
    assert.equal(success, false);
    assert.deepEqual(completed.sort(), ['a', 'b', 'c', 'd', 'x', 'y']);
    assert.deepEqual(completionOrder, ['a', 'x', 'y']);
    assert.deepEqual(results.get('a'), { id: 'a', status: 'failed', attempts: 1, error: failure });
    for (const id of ['b', 'c', 'd']) {
      assert.deepEqual(results.get(id), { id, status: 'skipped', attempts: 0 });
    }
    assert.deepEqual(results.get('x'), { id: 'x', status: 'succeeded', attempts: 1, output: false });
    assert.deepEqual(results.get('y'), { id: 'y', status: 'succeeded', attempts: 1, output: 7 });
  });
});

for (const source of ['scheduler', 'run'] as const) {
  describe(`external cancellation via the ${source} signal`, () => {
    it('cancels all tasks without invoking any when already aborted', async () => {
      const schedulerSignal = new AbortController();
      const runSignal = new AbortController();
      const controller = source === 'scheduler' ? schedulerSignal : runSignal;
      controller.abort();
      const fail = () => assert.fail('task started');
      const scheduler = new Scheduler([
        { id: 'a', run: fail },
        { id: 'b', dependencies: ['a'], run: fail },
      ], { signal: schedulerSignal.signal });

      const summary = await scheduler.run({ signal: runSignal.signal });
      assert.equal(summary.success, false);
      assert.deepEqual(summary.completionOrder, []);
      for (const id of ['a', 'b']) {
        assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
      }
    });

    it('signals active tasks and keeps normal results after an abort', async () => {
      const schedulerSignal = new AbortController();
      const runSignal = new AbortController();
      const controller = source === 'scheduler' ? schedulerSignal : runSignal;
      const active = createGate();
      const release = createGate();
      const observed: string[] = [];
      const scheduler = new Scheduler([
        {
          id: 'a',
          run: async ({ signal }) => {
            signal.addEventListener('abort', () => observed.push('a'));
            await release.promise;
            return 'done';
          },
        },
        {
          id: 'b',
          run: async ({ signal }) => {
            signal.addEventListener('abort', () => observed.push('b'));
            active.open();
            await release.promise;
            throw new Error('cancelled in flight');
          },
        },
        { id: 'c', run: () => assert.fail('queued task started') },
      ], { signal: schedulerSignal.signal, concurrency: 2, failureMode: 'continue-on-error' });

      const run = scheduler.run({ signal: runSignal.signal });
      await active.promise;
      controller.abort();
      assert.deepEqual(observed.sort(), ['a', 'b']);
      release.open();

      const { success, results, completionOrder } = await run;
      assert.equal(success, false);
      assert.deepEqual(completionOrder, ['a']);
      assert.deepEqual(results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, output: 'done' });
      assert.deepEqual(results.get('b'), { id: 'b', status: 'cancelled', attempts: 1 });
      assert.deepEqual(results.get('c'), { id: 'c', status: 'cancelled', attempts: 0 });
    });
  });
}
