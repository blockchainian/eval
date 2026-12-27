import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler, type Task } from '../src/index.ts';

function waitForTimer(delayMs = 0): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, delayMs));
}

describe('Concurrency and retries', () => {
  it('lets cancellation run between retries with no configured delay', async () => {
    const controller = new AbortController();
    const scheduler = new TaskScheduler([{
      id: 'send', retry: { maxRetries: 2 },
      run: ({ attempt }) => {
        if (attempt === 1) {
          setTimeout(() => controller.abort(), 0);
        }
        throw new Error('busy');
      },
    }]);

    const run = await scheduler.run({ signal: controller.signal });

    assert.deepEqual(run.results.get('send'), { taskId: 'send', status: 'cancelled', attempts: 1 });
  });

  it('holds capacity across attempts, including the delay', async () => {
    const tasks: Task[] = ['a', 'b', 'c', 'd'].map(id => ({
      id,
      retry: { maxRetries: 1, delayMs: 12 },
      run: async ({ attempt }) => {
        await waitForTimer();
        if (attempt === 1) {
          throw new Error('retry');
        }
      },
    }));
    const scheduler = new TaskScheduler(tasks, { concurrency: 2 });
    const activeIds = new Set<string>();
    let peakCount = 0;
    scheduler.subscribe(event => {
      if (event.type === 'start') {
        activeIds.add(event.taskId);
        peakCount = Math.max(peakCount, activeIds.size);
      } else if (event.type === 'complete') {
        activeIds.delete(event.taskId);
      }
    });

    const run = await scheduler.run();

    assert.equal(run.success, true);
    assert.equal(peakCount, 2);
    assert.equal(activeIds.size, 0);
  });

  it('delays a retry and notifies subscribers synchronously until unsubscribed', async () => {
    const retryError = new Error('busy');
    const history: unknown[] = [];
    const scheduler = new TaskScheduler([{
      id: 'send',
      retry: { maxRetries: 1, delayMs: 20 },
      run: ({ taskId, attempt }) => {
        history.push([taskId, attempt]);
        if (attempt === 1) {
          throw retryError;
        }
        return 'sent';
      },
    }]);
    const unsubscribe = scheduler.subscribe(event => history.push(event));

    const startedAt = performance.now();
    const run = await scheduler.run();
    const elapsedMs = performance.now() - startedAt;
    unsubscribe();
    unsubscribe();
    await scheduler.run({ signal: AbortSignal.abort() });

    assert.ok(elapsedMs >= 18);
    assert.equal(run.results.get('send')?.output, 'sent');
    assert.deepEqual(history, [
      { type: 'start', taskId: 'send', attempt: 1 },
      ['send', 1],
      { type: 'retry', taskId: 'send', attempt: 1, error: retryError },
      { type: 'start', taskId: 'send', attempt: 2 },
      ['send', 2],
      { type: 'complete', taskId: 'send', status: 'succeeded', attempts: 2 },
    ]);
  });

  it('reports the last rejection after exhausting retries', async () => {
    const scheduler = new TaskScheduler([{
      id: 'fetch', retry: { maxRetries: 2 }, run: ctx => Promise.reject(ctx.attempt),
    }]);

    const run = await scheduler.run();

    assert.equal(run.success, false);
    assert.deepEqual(run.results.get('fetch'), {
      taskId: 'fetch', attempts: 3, status: 'failed', error: 3,
    });
    assert.deepEqual(run.completionOrder, ['fetch']);
  });

  it('interrupts a pending retry delay', async () => {
    const controller = new AbortController();
    const scheduler = new TaskScheduler([{
      id: 'send', retry: { maxRetries: 1, delayMs: 1000 }, run: () => Promise.reject('busy'),
    }]);
    scheduler.subscribe(event => {
      if (event.type === 'retry') {
        setTimeout(() => controller.abort(), 1);
      }
    });

    const startedAt = performance.now();
    const run = await scheduler.run({ signal: controller.signal });

    assert.ok(performance.now() - startedAt < 900);
    assert.deepEqual(run.results.get('send'), { taskId: 'send', status: 'cancelled', attempts: 1 });
    assert.deepEqual(run.completionOrder, []);
  });
});

describe('Task subscriptions', () => {
  it('keeps a new subscription when the old one is removed again', async () => {
    const scheduler = new TaskScheduler([{ id: 'send', run: () => undefined }]);
    let eventCount = 0;
    const countEvents = () => eventCount++;
    const unsubscribe = scheduler.subscribe(countEvents);
    unsubscribe();
    scheduler.subscribe(countEvents);
    unsubscribe();

    await scheduler.run();

    assert.equal(eventCount, 2);
  });
});

describe('Failure modes', () => {
  it('aborts siblings, waits for their outcomes and prevents further dispatch by default', async () => {
    const scheduler = new TaskScheduler([
      { id: 'a', run: async ({ signal }) => {
        await waitForTimer();
        return signal.aborted;
      } },
      { id: 'b', run: async () => { throw new Error('failed'); } },
      { id: 'c', run: async ({ signal }) => {
        await waitForTimer();
        signal.throwIfAborted();
      } },
      { id: 'd', run: () => 'unexpected' },
    ], { concurrency: 3 });
    const completedIds: string[] = [];
    scheduler.subscribe(event => {
      if (event.type === 'complete') {
        completedIds.push(event.taskId);
      }
    });

    const run = await scheduler.run();

    assert.equal(run.success, false);
    assert.equal(run.results.get('a')?.output, true);
    assert.equal(run.results.get('b')?.status, 'failed');
    assert.deepEqual(run.results.get('c'), { taskId: 'c', status: 'cancelled', attempts: 1 });
    assert.deepEqual(run.results.get('d'), { taskId: 'd', status: 'cancelled', attempts: 0 });
    assert.deepEqual(run.completionOrder, ['b', 'a']);
    assert.deepEqual(completedIds.sort(), ['a', 'b', 'c', 'd']);
  });

  it('skips only the failed branch in continue-on-error mode', async () => {
    const scheduler = new TaskScheduler([
      { id: 'a', run: () => { throw new Error('failed'); } },
      { id: 'b', dependencies: ['a'], run: () => 'unexpected' },
      { id: 'c', dependencies: ['b'], run: () => 'unexpected' },
      { id: 'd', run: ctx => ctx.signal.aborted },
    ], { failureMode: 'continue-on-error', concurrency: 1 });

    const run = await scheduler.run();

    assert.equal(run.success, false);
    assert.deepEqual(run.completionOrder, ['a', 'd']);
    assert.equal(run.results.get('d')?.output, false);
    for (const taskId of ['b', 'c']) {
      assert.deepEqual(run.results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
    }
  });
});

for (const scope of ['scheduler', 'run']) {
  describe(`External cancellation via ${scope} signal`, () => {
    function createControllers() {
      const schedulerController = new AbortController();
      const runController = new AbortController();
      const controller = scope === 'scheduler' ? schedulerController : runController;
      return { controller, schedulerController, runController };
    }

    it('signals in-flight tasks and cancels waiting tasks', async () => {
      const { controller, schedulerController, runController } = createControllers();
      const scheduler = new TaskScheduler([
        { id: 'a', run: async ({ signal }) => {
          controller.abort();
          await waitForTimer();
          return signal.aborted;
        } },
        { id: 'b', run: () => 'unexpected' },
      ], { signal: schedulerController.signal, concurrency: 1 });

      const run = await scheduler.run({ signal: runController.signal });

      assert.equal(run.success, false);
      assert.equal(run.results.get('a')?.output, true);
      assert.deepEqual(run.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
      assert.deepEqual(run.completionOrder, ['a']);
    });

    it('does not dispatch with an already aborted signal', async () => {
      const { controller, schedulerController, runController } = createControllers();
      controller.abort();
      let invocationCount = 0;
      const scheduler = new TaskScheduler([
        { id: 'a', run: () => invocationCount++ },
        { id: 'b', dependencies: ['a'], run: () => invocationCount++ },
      ], { signal: schedulerController.signal });

      const run = await scheduler.run({ signal: runController.signal });

      assert.equal(invocationCount, 0);
      assert.equal(run.success, false);
      assert.deepEqual(run.completionOrder, []);
      for (const taskId of ['a', 'b']) {
        assert.deepEqual(run.results.get(taskId), { taskId, status: 'cancelled', attempts: 0 });
      }
    });
  });
}
