import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler } from '../src/index.ts';
import { recordEvents } from './helpers.ts';

describe('lifecycle notifications', () => {
  it('reports starts, retries and completions in order', async () => {
    const attemptError = new Error('first attempt');
    const scheduler = new TaskScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1 },
        run: ({ attempt }) => {
          if (attempt === 1) {
            throw attemptError;
          }
        },
      },
    ]);
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'retry', taskId: 'a', failedAttempt: 1, error: attemptError },
      { type: 'start', taskId: 'a', attempt: 2 },
      { type: 'complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);
  });

  it('delivers the start synchronously before the invocation', async () => {
    const steps: string[] = [];
    const scheduler = new TaskScheduler([{ id: 'a', run: () => steps.push('invoked') }]);
    scheduler.subscribe((event) => steps.push(event.type));

    await scheduler.run();

    assert.deepEqual(steps, ['start', 'invoked', 'complete']);
  });

  it('completes the failed task before the tasks it cancels', async () => {
    const scheduler = new TaskScheduler([
      { id: 'b', run: () => Promise.reject(new Error('failure')) },
      { id: 'a', dependencies: ['b'], run: () => undefined },
    ]);
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events.slice(1), [
      { type: 'complete', taskId: 'b', status: 'failed', attempts: 1 },
      { type: 'complete', taskId: 'a', status: 'cancelled', attempts: 0 },
    ]);
  });

  it('ignores errors thrown by a listener', async () => {
    const scheduler = new TaskScheduler([{ id: 'a', run: () => undefined }]);
    scheduler.subscribe(() => {
      throw new Error('listener failure');
    });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(events.length, 2);
  });
});

describe('unsubscribing', () => {
  it('removes only its own subscription, however often it is called', async () => {
    const scheduler = new TaskScheduler([{ id: 'a', run: () => undefined }]);
    let deliveryCount = 0;
    const listener = (): void => {
      deliveryCount += 1;
    };
    const unsubscribeFirst = scheduler.subscribe(listener);
    scheduler.subscribe(listener);

    unsubscribeFirst();
    unsubscribeFirst();
    await scheduler.run();

    assert.equal(deliveryCount, 2);
  });

  it('takes effect during a run', async () => {
    const scheduler = new TaskScheduler([{ id: 'a', run: () => undefined }]);
    const eventTypes: string[] = [];
    const unsubscribe = scheduler.subscribe((event) => {
      eventTypes.push(event.type);
      unsubscribe();
    });

    await scheduler.run();

    assert.deepEqual(eventTypes, ['start']);
  });
});
