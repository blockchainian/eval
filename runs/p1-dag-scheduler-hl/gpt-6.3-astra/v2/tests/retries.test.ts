import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, type TaskEvent } from '../src/index.ts';

describe('retries and lifecycle events', () => {
  it('notifies synchronously around each invocation and unsubscribes idempotently', async () => {
    const error = new Error('temporary');
    const log: (TaskEvent | number)[] = [];
    const scheduler = new Scheduler([{
      id: 'a', retry: { maxRetries: 1 },
      run: ({ attempt }) => {
        log.push(attempt);
        if (attempt === 1) {
          throw error;
        }
        return 'ok';
      },
    }]);
    const unsubscribe = scheduler.subscribe(event => log.push(event));
    const completed: TaskEvent[] = [];
    scheduler.subscribe(event => {
      if (event.type === 'complete') {
        completed.push(event);
      }
    });

    const run = scheduler.run();
    const first = [
      { type: 'start', id: 'a', attempt: 1 }, 1,
      { type: 'retry', id: 'a', attempt: 1, error },
    ];
    assert.deepEqual(log, first);
    const result = await run;
    const complete = { type: 'complete', id: 'a', status: 'succeeded', attempts: 2 };
    assert.deepEqual(log, [...first, { type: 'start', id: 'a', attempt: 2 }, 2, complete]);
    assert.deepEqual(result.completionOrder, ['a']);
    assert.deepEqual(result.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, output: 'ok' });

    unsubscribe();
    unsubscribe();
    log.length = 0;
    await scheduler.run();
    assert.deepEqual(log, [1, 2]);
    assert.deepEqual(completed, [complete, complete]);
  });

  it('reports only the final rejection after exhausting retries', async () => {
    const events: TaskEvent[] = [];
    const scheduler = new Scheduler([{
      id: 'a', retry: { maxRetries: 2 }, run: ({ attempt }) => Promise.reject(attempt),
    }]);
    scheduler.subscribe(event => events.push(event));

    const result = await scheduler.run();
    assert.equal(result.success, false);
    assert.deepEqual(result.results.get('a'), { id: 'a', status: 'failed', attempts: 3, error: 3 });
    assert.deepEqual(result.completionOrder, ['a']);
    assert.deepEqual(events.map(event => event.type), ['start', 'retry', 'start', 'retry', 'start', 'complete']);
    assert.deepEqual(events.at(-1), { type: 'complete', id: 'a', status: 'failed', attempts: 3 });
  });

  it('holds the concurrency slot for the entire delay', async () => {
    const calls: string[] = [];
    const times: number[] = [];
    const scheduler = new Scheduler([
      {
        id: 'a', retry: { maxRetries: 1, delayMs: 15 },
        run: ({ attempt }) => {
          times.push(performance.now());
          calls.push('a');
          if (attempt === 1) {
            throw new Error('retry');
          }
        },
      },
      { id: 'b', run: () => calls.push('b') },
    ], { concurrency: 1 });

    assert.equal((await scheduler.run()).success, true);
    assert.ok(times[1]! - times[0]! >= 15);
    assert.deepEqual(calls, ['a', 'a', 'b']);
  });

  it('interrupts a pending delay and completes each cancelled task once', async () => {
    const controller = new AbortController();
    const events: TaskEvent[] = [];
    const scheduler = new Scheduler([
      { id: 'a', retry: { maxRetries: 2, delayMs: 1000 }, run: () => Promise.reject('retry') },
      { id: 'b', run: () => assert.fail('queued task ran') },
    ], { concurrency: 1 });
    scheduler.subscribe(event => {
      events.push(event);
      if (event.type === 'retry') {
        queueMicrotask(() => controller.abort());
      }
    });

    const start = performance.now();
    const summary = await scheduler.run({ signal: controller.signal });
    assert.ok(performance.now() - start < 1000);
    assert.deepEqual(summary.completionOrder, []);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(events.filter(event => event.type === 'complete').sort((a, b) => a.id < b.id ? -1 : 1), [
      { type: 'complete', id: 'a', attempts: 1, status: 'cancelled' },
      { type: 'complete', id: 'b', attempts: 0, status: 'cancelled' },
    ]);
  });
});
