import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, type SchedulerEvent } from '../src/index.ts';

describe('Failure modes', () => {
  it('aborts peers on failure, stops dispatch and waits for active tasks', async () => {
    const events: SchedulerEvent[] = [];
    const observed: string[] = [];
    const scheduler = new Scheduler([
      {
        id: 'a',
        run: ({ signal }) => new Promise<string>(resolve => {
          signal.addEventListener('abort', () => {
            observed.push('a');
            setTimeout(() => resolve('finished'), 0);
          });
        }),
      },
      {
        id: 'b',
        run: ({ signal }) => new Promise<void>((resolve, reject) => {
          signal.addEventListener('abort', () => {
            observed.push('b');
            reject(signal.reason);
          });
        }),
      },
      { id: 'c', run: async () => { throw new Error('failure'); } },
      { id: 'd', run: () => observed.push('d') },
    ], { concurrency: 3 });
    scheduler.subscribe(event => events.push(event));

    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.deepEqual(observed.sort(), ['a', 'b']);
    assert.deepEqual(summary.completionOrder, ['c', 'a']);
    assert.equal(summary.results.get('a')?.output, 'finished');
    assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
    assert.equal(summary.results.get('c')?.status, 'failed');
    assert.deepEqual(summary.results.get('d'), { taskId: 'd', status: 'cancelled', attempts: 0 });

    const completions = events.filter(event => event.type === 'complete');
    assert.deepEqual(completions.map(event => event.taskId).sort(), ['a', 'b', 'c', 'd']);
    for (const event of completions) {
      const result = summary.results.get(event.taskId);
      assert.equal(event.status, result?.status);
      assert.equal(event.attempts, result?.attempts);
    }
  });

  it('skips all descendants while continuing independent branches', async () => {
    const scheduler = new Scheduler([
      { id: 'a', run: () => { throw new Error('failure'); } },
      { id: 'b', dependencies: ['a'], run: () => 1 },
      { id: 'c', dependencies: ['b', 'd'], run: () => 2 },
      { id: 'd', run: ({ signal }) => signal.aborted },
    ], { concurrency: 1, failureMode: 'continue-on-error' });

    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['a', 'd']);
    assert.equal(summary.results.get('d')?.output, false);
    for (const taskId of ['b', 'c']) {
      assert.deepEqual(summary.results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
    }
  });
});

describe('External cancellation', () => {
  for (const source of ['scheduler', 'run']) {
    describe(`signal from ${source}`, () => {
      const createSignals = () => {
        const scheduler = new AbortController();
        const run = new AbortController();
        const controller = source === 'scheduler' ? scheduler : run;
        return { scheduler, run, controller };
      };

      it('never invokes tasks after pre-cancellation', async () => {
        const signals = createSignals();
        signals.controller.abort();
        const invoked: string[] = [];
        const scheduler = new Scheduler([
          { id: 'a', run: () => invoked.push('a') },
          { id: 'b', dependencies: ['a'], run: () => invoked.push('b') },
        ], { signal: signals.scheduler.signal });

        const summary = await scheduler.run({ signal: signals.run.signal });

        assert.deepEqual(invoked, []);
        assert.equal(summary.success, false);
        assert.deepEqual(summary.completionOrder, []);
        for (const taskId of ['a', 'b']) {
          assert.deepEqual(summary.results.get(taskId), { taskId, status: 'cancelled', attempts: 0 });
        }
      });

      it('signals active tasks, honors normal resolution and cancels pending tasks', async () => {
        const signals = createSignals();
        const scheduler = new Scheduler([
          {
            id: 'a',
            async run({ signal }) {
              await Promise.resolve();
              signals.controller.abort();
              return signal.aborted;
            },
          },
          {
            id: 'b',
            async run({ signal }) {
              await Promise.resolve();
              signal.throwIfAborted();
            },
          },
          { id: 'c', dependencies: ['a'], run: () => 1 },
        ], { signal: signals.scheduler.signal });

        const summary = await scheduler.run({ signal: signals.run.signal });

        assert.deepEqual(summary.completionOrder, ['a']);
        assert.equal(summary.results.get('a')?.output, true);
        assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
        assert.deepEqual(summary.results.get('c'), { taskId: 'c', status: 'cancelled', attempts: 0 });
      });
    });
  }

  it('interrupts a pending retry delay without invoking another attempt', async () => {
    const controller = new AbortController();
    const scheduler = new Scheduler([{
      id: 'fetch',
      retry: { maxRetries: 1, delayMs: 1000 },
      run() {
        throw new Error('temporary');
      },
    }]);
    scheduler.subscribe(event => {
      if (event.type === 'retry') {
        setTimeout(() => controller.abort(), 0);
      }
    });

    const start = performance.now();
    const summary = await scheduler.run({ signal: controller.signal });

    assert.ok(performance.now() - start < 900);
    assert.deepEqual(summary.results.get('fetch'), { taskId: 'fetch', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.completionOrder, []);
  });
});
