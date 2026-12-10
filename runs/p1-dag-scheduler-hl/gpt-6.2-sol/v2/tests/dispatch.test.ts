import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { TaskScheduler } from '../src/index.ts';

describe('concurrency and dispatch', () => {
  test('enforces the limit and chooses the smallest ID each time a slot opens', async () => {
    const a = Promise.withResolvers<void>();
    const b = Promise.withResolvers<void>();
    const queued = Promise.withResolvers<void>();
    const newlyReady = Promise.withResolvers<void>();
    const started: string[] = [];
    let active = 0;
    let peak = 0;

    function track(gate: Promise<void>) {
      return async ({ taskId }: { taskId: string }) => {
        started.push(taskId);
        active++;
        peak = Math.max(peak, active);
        try {
          await gate;
        } finally {
          active--;
        }
      };
    }

    const scheduler = new TaskScheduler([
      { id: 'z', run: track(queued.promise) },
      { id: 'B', run: track(b.promise) },
      { id: '0', dependencies: ['B'], run: track(newlyReady.promise) },
      { id: 'a', run: track(a.promise) },
    ], { concurrency: 2 });

    const running = scheduler.run();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.deepEqual(started, ['B', 'a']);

    b.resolve();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.deepEqual(started, ['B', 'a', '0']);

    newlyReady.resolve();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.deepEqual(started, ['B', 'a', '0', 'z']);

    queued.resolve();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    a.resolve();
    const summary = await running;

    assert.equal(peak, 2);
    assert.equal(active, 0);
    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['B', '0', 'z', 'a']);
  });

  test('starts every independent task in lexicographical order by default', async () => {
    const gate = Promise.withResolvers<void>();
    const started: string[] = [];
    const scheduler = new TaskScheduler(['z', 'a', 'A', '0'].map(id => ({
      id,
      run: ({ taskId }: { taskId: string }) => {
        started.push(taskId);

        return gate.promise;
      },
    })));

    const running = scheduler.run();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    const startsBeforeRelease = [...started];
    gate.resolve();

    assert.deepEqual(startsBeforeRelease, ['0', 'A', 'a', 'z']);
    assert.equal((await running).success, true);
  });
});

describe('retries', () => {
  test('waits before a successful retry and holds its concurrency slot throughout', async () => {
    const delayMs = 40;
    const failure = new Error('retry this attempt');
    const started: string[] = [];
    let retryAt: number | undefined;
    let secondAttemptAt: number | undefined;
    const scheduler = new TaskScheduler([
      { id: 'queued', run: () => started.push('queued') },
      {
        id: 'active',
        retry: { maxRetries: 1, delayMs },
        run: ({ attempt }) => {
          started.push(`active:${attempt}`);
          if (attempt === 1) {
            throw failure;
          }

          secondAttemptAt = performance.now();

          return 'recovered';
        },
      },
    ], { concurrency: 1 });
    scheduler.subscribe(event => {
      if (event.type === 'retry') {
        retryAt = performance.now();
        assert.equal(event.taskId, 'active');
        assert.equal(event.attempt, 1);
        assert.equal(event.error, failure);
      }
    });

    const summary = await scheduler.run();

    assert.deepEqual(started, ['active:1', 'active:2', 'queued']);
    assert.ok(retryAt !== undefined);
    assert.ok(secondAttemptAt !== undefined);
    assert.ok(secondAttemptAt - retryAt >= delayMs - 3);
    assert.equal(summary.success, true);
    assert.deepEqual(summary.results.get('active'), {
      taskId: 'active', status: 'succeeded', attempts: 2, output: 'recovered',
    });
    assert.deepEqual(summary.completionOrder, ['active', 'queued']);
  });

  test('uses the final rejection when the configured retry count is exhausted', async () => {
    const errors = [new Error('first'), new Error('second'), new Error('final')];
    const attempts: number[] = [];
    const retries: unknown[] = [];
    const scheduler = new TaskScheduler([{
      id: 'job',
      retry: { maxRetries: 2 },
      run: async ({ attempt }) => {
        attempts.push(attempt);
        throw errors[attempt - 1];
      },
    }]);
    scheduler.subscribe(event => {
      if (event.type === 'retry') {
        retries.push([event.taskId, event.attempt, event.error]);
      }
    });

    const summary = await scheduler.run();

    assert.deepEqual(attempts, [1, 2, 3]);
    assert.deepEqual(retries, [['job', 1, errors[0]], ['job', 2, errors[1]]]);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.results.get('job'), {
      taskId: 'job', status: 'failed', attempts: 3, error: errors[2],
    });
    assert.deepEqual(summary.completionOrder, ['job']);
  });

  test('omits retries by default', async () => {
    const error = new Error('no retry configured');
    const scheduler = new TaskScheduler([{
      id: 'plain',
      run: () => {
        throw error;
      },
    }]);
    const events: string[] = [];
    scheduler.subscribe(event => events.push(event.type));

    const summary = await scheduler.run();

    assert.deepEqual(events, ['start', 'completion']);
    assert.deepEqual(summary.results.get('plain'), {
      taskId: 'plain', status: 'failed', attempts: 1, error,
    });
  });

  test('interrupts the retry wait on cancellation', async () => {
    const controller = new AbortController();
    const retrying = Promise.withResolvers<void>();
    const events: unknown[] = [];
    const failure = new Error('would otherwise retry');
    const scheduler = new TaskScheduler([
      {
        id: 'active',
        retry: { maxRetries: 1, delayMs: 5000 },
        run: () => {
          throw failure;
        },
      },
      { id: 'queued', run: () => assert.fail('Started queued work after cancellation') },
    ], { concurrency: 1 });
    scheduler.subscribe(event => {
      if (event.type === 'retry') {
        events.push([event.type, event.taskId, event.attempt]);
        retrying.resolve();
      } else if (event.type === 'start') {
        events.push([event.type, event.taskId, event.attempt]);
      }
    });

    const running = scheduler.run({ signal: controller.signal });
    await retrying.promise;
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    const cancelledAt = performance.now();
    controller.abort();
    const summary = await running;

    assert.ok(performance.now() - cancelledAt < 2000);
    assert.deepEqual(events, [['start', 'active', 1], ['retry', 'active', 1]]);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.results.get('active'), { taskId: 'active', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.results.get('queued'), { taskId: 'queued', status: 'cancelled', attempts: 0 });
    assert.deepEqual(summary.completionOrder, []);
  });
});
