import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler } from '../src/index.ts';
import type { LifecycleEvent } from '../src/index.ts';
import { gate } from './gates.ts';

describe('retries', () => {
  it('reports every attempt and succeeds after a synchronous throw and a rejection', async () => {
    const error = new Error('try again');
    const events: LifecycleEvent[] = [];
    const scheduler = new TaskScheduler([{
      id: 'a',
      retry: { maxRetries: 2 },
      run: ({ attempt }) => {
        assert.deepEqual(events.at(-1), { type: 'start', taskId: 'a', attempt });
        if (attempt === 1) {
          throw error;
        }
        if (attempt === 2) {
          return Promise.reject(error);
        }
        return 'ok';
      },
    }]);
    scheduler.subscribe((event) => events.push(event));

    const summary = await scheduler.run();
    assert.equal(summary.success, true);
    assert.deepEqual(summary.results.get('a'), { taskId: 'a', attempts: 3, status: 'succeeded', output: 'ok' });
    assert.deepEqual(events, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'retry', taskId: 'a', attempt: 1, error },
      { type: 'start', taskId: 'a', attempt: 2 },
      { type: 'retry', taskId: 'a', attempt: 2, error },
      { type: 'start', taskId: 'a', attempt: 3 },
      { type: 'completion', taskId: 'a', attempts: 3, status: 'succeeded' },
    ]);
  });

  it('reports the last error when retries run out', async () => {
    const errors = [new Error('first'), new Error('second')];
    const events: LifecycleEvent[] = [];
    const scheduler = new TaskScheduler([{
      id: 'a',
      retry: { maxRetries: 1 },
      run: ({ attempt }) => Promise.reject(errors[attempt - 1]),
    }]);
    scheduler.subscribe((event) => events.push(event));

    const summary = await scheduler.run();
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['a']);
    assert.deepEqual(summary.results.get('a'), { taskId: 'a', attempts: 2, status: 'failed', error: errors[1] });
    assert.deepEqual(events.filter((event) => event.type === 'retry'), [
      { type: 'retry', taskId: 'a', attempt: 1, error: errors[0] },
    ]);
  });

  it('holds its slot during the configured retry delay', async () => {
    const delayMs = 20;
    const starts: string[] = [];
    let retryTime = 0;
    let nextAttemptTime = 0;
    const scheduler = new TaskScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs },
        run: ({ attempt }) => {
          starts.push(`a${attempt}`);
          if (attempt === 1) {
            throw new Error('retry');
          }
          nextAttemptTime = performance.now();
        },
      },
      { id: 'b', run: () => starts.push('b') },
    ], { concurrency: 1 });
    scheduler.subscribe((event) => {
      if (event.type === 'retry') {
        retryTime = performance.now();
      }
    });

    assert.equal((await scheduler.run()).success, true);
    assert.deepEqual(starts, ['a1', 'a2', 'b']);
    assert.ok(nextAttemptTime - retryTime >= delayMs);
  });

  it('cancels a waiting retry without invoking it again', async () => {
    const controller = new AbortController();
    const retrying = gate();
    const events: LifecycleEvent[] = [];
    const scheduler = new TaskScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 60_000 },
        run: () => { throw new Error('retry'); },
      },
      { id: 'b', run: () => undefined },
    ], { concurrency: 1 });
    scheduler.subscribe((event) => {
      events.push(event);
      if (event.type === 'retry') {
        retrying.release();
      }
    });

    const run = scheduler.run({ signal: controller.signal });
    await retrying.promise;
    controller.abort();
    const summary = await run;

    assert.deepEqual(summary.completionOrder, []);
    assert.deepEqual(summary.results.get('a'), { taskId: 'a', attempts: 1, status: 'cancelled' });
    assert.deepEqual(summary.results.get('b'), { taskId: 'b', attempts: 0, status: 'cancelled' });
    assert.deepEqual(events.filter((event) => event.type === 'start'), [
      { type: 'start', taskId: 'a', attempt: 1 },
    ]);
  });
});

describe('subscriptions', () => {
  it('allows idempotent unsubscription during an event', async () => {
    const received: string[] = [];
    const scheduler = new TaskScheduler([
      { id: 'a', run: () => undefined },
      { id: 'b', dependencies: ['a'], run: () => undefined },
    ]);
    const unsubscribe = scheduler.subscribe((event) => {
      received.push(event.type);
      unsubscribe();
      unsubscribe();
    });
    const remaining: LifecycleEvent[] = [];
    scheduler.subscribe((event) => remaining.push(event));

    await scheduler.run();
    assert.deepEqual(received, ['start']);
    assert.deepEqual(remaining, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'completion', taskId: 'a', attempts: 1, status: 'succeeded' },
      { type: 'start', taskId: 'b', attempt: 1 },
      { type: 'completion', taskId: 'b', attempts: 1, status: 'succeeded' },
    ]);
  });
});
