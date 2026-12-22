import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler } from '../src/index.ts';
import type { TaskContext } from '../src/index.ts';
import {
  createDeferred,
  describeOutcomes,
  listCompletions,
  recordEvents,
  rejectOnAbort,
  sleep,
} from './helpers.ts';

function throwError(): never {
  throw new Error('task failure');
}

describe('retries', () => {
  it('fails on the first error by default', async () => {
    const summary = await new TaskScheduler([{ id: 'a', run: throwError }]).run();

    assert.equal(summary.success, false);
    assert.deepEqual(describeOutcomes(summary), { a: 'failed:1' });
    assert.deepEqual(summary.completionOrder, ['a']);
  });

  it('succeeds after synchronous and asynchronous failures', async () => {
    const attempts: number[] = [];
    const summary = await new TaskScheduler([
      {
        id: 'a',
        retry: { maxRetries: 5 },
        run: ({ attempt }) => {
          attempts.push(attempt);

          if (attempt === 1) {
            throw new Error('synchronous');
          }

          return attempt === 2 ? Promise.reject(new Error('asynchronous')) : 'done';
        },
      },
    ]).run();

    assert.deepEqual(attempts, [1, 2, 3]);
    assert.deepEqual(summary.outcomes['a'], {
      taskId: 'a',
      status: 'succeeded',
      attempts: 3,
      output: 'done',
    });
  });

  it('fails with the last error once retries are exhausted', async () => {
    const errors = [new Error('1'), new Error('2'), new Error('3')];
    const summary = await new TaskScheduler([
      {
        id: 'a',
        retry: { maxRetries: 2 },
        run: ({ attempt }) => Promise.reject(errors[attempt - 1]),
      },
    ]).run();

    const outcome = summary.outcomes['a'];
    assert.ok(outcome?.status === 'failed');
    assert.equal(outcome.attempts, 3);
    assert.equal(outcome.error, errors[2]);
  });

  it('waits the configured delay between attempts', async () => {
    const attemptTimes: number[] = [];
    await new TaskScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 30 },
        run: () => {
          attemptTimes.push(performance.now());
          throwError();
        },
      },
    ]).run();

    const elapsedMs = attemptTimes[1]! - attemptTimes[0]!;
    // Timers may fire up to a millisecond early.
    assert.ok(elapsedMs >= 29, `retried after ${elapsedMs} ms`);
  });

  // The second delay is longer than a single timer can wait.
  for (const delayMs of [60_000, 2 ** 40]) {
    it(`cancels a task during a ${delayMs} ms retry delay without waiting it out`, async () => {
      const controller = new AbortController();
      const scheduler = new TaskScheduler([
        { id: 'a', retry: { maxRetries: 1, delayMs }, run: throwError },
      ]);

      const execution = scheduler.run({ signal: controller.signal });
      await sleep(5);
      controller.abort();
      const summary = await execution;

      assert.deepEqual(describeOutcomes(summary), { a: 'cancelled:1' });
      assert.deepEqual(summary.completionOrder, []);
    });
  }
});

describe('fail-fast mode', () => {
  it('signals in-flight tasks, waits for them and cancels unstarted tasks', async () => {
    const taskError = new Error('failure');
    const failingTask = createDeferred();
    let abortReason: unknown;
    let hasResolverFinished = false;
    const scheduler = new TaskScheduler(
      [
        { id: 'a-fails', run: () => failingTask.promise },
        {
          id: 'b-resolves',
          run: async ({ signal }) => {
            await rejectOnAbort(signal).catch((reason) => {
              abortReason = reason;
            });
            await sleep(5);
            hasResolverFinished = true;
            return 'finished';
          },
        },
        {
          id: 'c-rejects',
          retry: { maxRetries: 3 },
          run: ({ signal }) => rejectOnAbort(signal),
        },
        { id: 'd-dependent', dependencies: ['b-resolves'], run: () => undefined },
        { id: 'e-waiting', run: () => undefined },
      ],
      { concurrency: 3 },
    );

    const execution = scheduler.run();
    failingTask.reject(taskError);
    const summary = await execution;

    assert.equal(summary.success, false);
    assert.equal(abortReason, taskError);
    assert.equal(hasResolverFinished, true);
    assert.deepEqual(describeOutcomes(summary), {
      'a-fails': 'failed:1',
      'b-resolves': 'succeeded:1',
      'c-rejects': 'cancelled:1',
      'd-dependent': 'cancelled:0',
      'e-waiting': 'cancelled:0',
    });
    assert.deepEqual(summary.completionOrder, ['a-fails', 'b-resolves']);
  });

  it('starts no other ready task after a synchronous failure', async () => {
    const summary = await new TaskScheduler([
      { id: 'a', run: throwError },
      { id: 'b', run: () => undefined },
    ]).run();

    assert.deepEqual(describeOutcomes(summary), { a: 'failed:1', b: 'cancelled:0' });
  });

  it('cancels another task during its retry delay', async () => {
    const failingTask = createDeferred();
    const scheduler = new TaskScheduler([
      { id: 'fails', run: () => failingTask.promise },
      { id: 'retries', retry: { maxRetries: 1, delayMs: 60_000 }, run: throwError },
    ]);

    const execution = scheduler.run();
    await sleep(2);
    failingTask.reject(new Error('failure'));
    const summary = await execution;

    assert.deepEqual(describeOutcomes(summary), { fails: 'failed:1', retries: 'cancelled:1' });
  });
});

describe('continue-on-error mode', () => {
  it('skips all dependents once and completes independent branches', async () => {
    const receivedSignals: AbortSignal[] = [];
    const runIndependently = async ({ signal }: TaskContext): Promise<void> => {
      receivedSignals.push(signal);
      await sleep(2);
    };
    const scheduler = new TaskScheduler(
      [
        { id: 'fails', run: throwError },
        { id: 'fails-too', run: throwError },
        { id: 'direct', dependencies: ['fails', 'fails-too'], run: () => undefined },
        { id: 'transitive', dependencies: ['direct', 'other'], run: () => undefined },
        { id: 'other', run: runIndependently },
        { id: 'other-dependent', dependencies: ['other'], run: runIndependently },
      ],
      { failureMode: 'continue-on-error' },
    );
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.deepEqual(describeOutcomes(summary), {
      fails: 'failed:1',
      'fails-too': 'failed:1',
      direct: 'skipped:0',
      transitive: 'skipped:0',
      other: 'succeeded:1',
      'other-dependent': 'succeeded:1',
    });
    assert.deepEqual(summary.completionOrder, ['fails', 'fails-too', 'other', 'other-dependent']);
    assert.equal(listCompletions(events).length, 6);
    assert.ok(receivedSignals.every((signal) => !signal.aborted));
  });

  it('retries before skipping dependents', async () => {
    const summary = await new TaskScheduler(
      [
        { id: 'a', retry: { maxRetries: 2 }, run: throwError },
        { id: 'b', dependencies: ['a'], run: () => undefined },
      ],
      { failureMode: 'continue-on-error' },
    ).run();

    assert.deepEqual(describeOutcomes(summary), { a: 'failed:3', b: 'skipped:0' });
  });
});
