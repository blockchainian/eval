import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler } from '../src/index.ts';
import type { SchedulerEvent, TaskDefinition } from '../src/index.ts';
import { deferred } from './deferred.ts';

const shouldNotRun = () => assert.fail('Unexpected task invocation');

describe('retries and lifecycle', () => {
  it('keeps the slot during a retry delay and emits synchronous events exactly once per transition', async () => {
    const error = new Error('first attempt');
    const delayMs = 12;
    const events: SchedulerEvent[] = [];
    const removed: SchedulerEvent[] = [];
    let failedAt = 0;
    let retriedAt = 0;
    let eventAtInvocation: SchedulerEvent | undefined;
    const scheduler = new TaskScheduler([
      { id: 'b', run: () => 'next' },
      { id: 'a', retry: { maxRetries: 2, delayMs }, run: ({ attempt }) => {
        eventAtInvocation = events.at(-1);
        if (attempt === 1) {
          failedAt = performance.now();
          throw error;
        }
        retriedAt = performance.now();
        return 'recovered';
      } },
    ], { concurrency: 1 });
    scheduler.subscribe((event) => events.push(event));
    const unsubscribe = scheduler.subscribe((event) => removed.push(event));

    const run = scheduler.run();
    assert.deepEqual(eventAtInvocation, { type: 'start', taskId: 'a', attempt: 1 });
    assert.deepEqual(events, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'retry', taskId: 'a', attempt: 1, error },
    ]);
    unsubscribe();
    unsubscribe();
    const result = await run;

    assert.ok(retriedAt - failedAt >= delayMs);
    assert.deepEqual(eventAtInvocation, { type: 'start', taskId: 'a', attempt: 2 });
    assert.deepEqual(removed, events.slice(0, 2));
    assert.deepEqual(events, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'retry', taskId: 'a', attempt: 1, error },
      { type: 'start', taskId: 'a', attempt: 2 },
      { type: 'completion', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'start', taskId: 'b', attempt: 1 },
      { type: 'completion', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
    assert.equal(result.success, true);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 2, output: 'recovered' });
  });

  it('preserves the final rejection after exactly the configured retries with omitted delay', async () => {
    const errors = [new Error('first'), new Error('second'), new Error('last')];
    const scheduler = new TaskScheduler([
      { id: 'a', retry: { maxRetries: 2 }, run: async ({ attempt }) => { throw errors[attempt - 1]; } },
    ]);
    const events: SchedulerEvent[] = [];
    scheduler.subscribe((event) => events.push(event));
    const result = await scheduler.run();
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['a']);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'failed', attempts: 3, error: errors[2] });
    assert.deepEqual(events.filter(({ type }) => type === 'retry'), [
      { type: 'retry', taskId: 'a', attempt: 1, error: errors[0] },
      { type: 'retry', taskId: 'a', attempt: 2, error: errors[1] },
    ]);
    assert.deepEqual(events.at(-1), { type: 'completion', taskId: 'a', status: 'failed', attempts: 3 });
  });

  it('interrupts a live retry timer without invoking the next attempt or releasing pending work', async () => {
    const controller = new AbortController();
    const retrying = deferred();
    const scheduler = new TaskScheduler([
      { id: 'a', retry: { maxRetries: 1, delayMs: 60_000 }, run: () => { throw new Error('retry'); } },
      { id: 'b', run: shouldNotRun },
    ], { concurrency: 1 });
    const events: SchedulerEvent[] = [];
    scheduler.subscribe((event) => {
      events.push(event);
      if (event.type === 'retry') {
        retrying.resolve();
      }
    });

    const run = scheduler.run({ signal: controller.signal });
    await retrying.promise;
    controller.abort();
    const result = await run;
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, []);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
    assert.deepEqual(events.filter(({ type }) => type === 'completion'), [
      { type: 'completion', taskId: 'b', status: 'cancelled', attempts: 0 },
      { type: 'completion', taskId: 'a', status: 'cancelled', attempts: 1 },
    ]);
  });
});

describe('failure modes', () => {
  it('cancels pending work immediately on a synchronous final failure', async () => {
    const error = new Error('failure');
    const result = await new TaskScheduler([
      { id: 'a', run: () => { throw error; } }, { id: 'b', run: shouldNotRun },
    ]).run();
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error });
    assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
  });

  it('signals active work, waits for it, and distinguishes resolving from rejecting after cancellation', async () => {
    const failure = deferred();
    const resolving = deferred();
    const aborted = deferred();
    const error = new Error('failure');
    const scheduler = new TaskScheduler([
      { id: 'a', run: async () => { await failure.promise; throw error; } },
      { id: 'b', run: async ({ signal }) => { await resolving.promise; return signal.reason; } },
      { id: 'c', run: ({ signal }) => new Promise((_, reject) => {
        signal.addEventListener('abort', () => { aborted.resolve(); reject(signal.reason); });
      }) },
      { id: 'd', run: shouldNotRun },
      { id: 'e', dependencies: ['b'], run: shouldNotRun },
    ], { concurrency: 3 });
    const events: SchedulerEvent[] = [];
    scheduler.subscribe((event) => events.push(event));
    const run = scheduler.run();
    failure.resolve();
    await aborted.promise;
    const pending = Symbol();
    assert.equal(await Promise.race([run, new Promise((resolve) => setTimeout(resolve, 0, pending))]), pending);
    resolving.resolve();

    const result = await run;
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['a', 'b']);
    assert.deepEqual([...result.results].sort(([a], [b]) => a < b ? -1 : 1), [
      ['a', { taskId: 'a', status: 'failed', attempts: 1, error }],
      ['b', { taskId: 'b', status: 'succeeded', attempts: 1, output: error }],
      ['c', { taskId: 'c', status: 'cancelled', attempts: 1 }],
      ['d', { taskId: 'd', status: 'cancelled', attempts: 0 }],
      ['e', { taskId: 'e', status: 'cancelled', attempts: 0 }],
    ]);
    assert.deepEqual(events.filter(({ type }) => type === 'completion').map(({ taskId }) => taskId).sort(), ['a', 'b', 'c', 'd', 'e']);
  });

  it('skips direct and transitive dependents once and keeps independent branches running', async () => {
    const error = new Error('failure');
    const scheduler = new TaskScheduler([
      { id: 'a', run: () => { throw error; } },
      { id: 'b', dependencies: ['a'], run: shouldNotRun },
      { id: 'c', dependencies: ['a'], run: shouldNotRun },
      { id: 'd', dependencies: ['b', 'c', 'e'], run: shouldNotRun },
      { id: 'e', run: ({ signal }) => signal.aborted },
      { id: 'f', dependencies: ['e'], run: ({ dependencyOutputs }) => dependencyOutputs.e },
    ], { failureMode: 'continue-on-error' });
    const events: SchedulerEvent[] = [];
    scheduler.subscribe((event) => events.push(event));

    const result = await scheduler.run();
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['a', 'e', 'f']);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error });
    for (const taskId of ['b', 'c', 'd']) {
      assert.deepEqual(result.results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
      assert.deepEqual(events.filter((event) => event.taskId === taskId), [
        { type: 'completion', taskId, status: 'skipped', attempts: 0 },
      ]);
    }
    for (const taskId of ['e', 'f']) {
      assert.deepEqual(result.results.get(taskId), { taskId, status: 'succeeded', attempts: 1, output: false });
    }
  });
});

describe('external cancellation', () => {
  it('honors either signal when it is pre-aborted or aborts during a run', async () => {
    for (const source of ['scheduler', 'run'] as const) {
      for (const preAborted of [true, false]) {
        const configured = new AbortController();
        const perRun = new AbortController();
        const controller = source === 'scheduler' ? configured : perRun;
        const cause = new Error(source);
        const release = deferred();
        let observed: unknown;
        const tasks: TaskDefinition[] = [
          { id: 'a', run: async ({ signal }) => {
            signal.addEventListener('abort', () => { observed = signal.reason; });
            await release.promise;
            return 'done';
          } },
          { id: 'b', run: shouldNotRun },
        ];
        if (preAborted) {
          controller.abort(cause);
        }
        const run = new TaskScheduler(tasks, { concurrency: 1, signal: configured.signal }).run({ signal: perRun.signal });
        if (!preAborted) {
          controller.abort(cause);
          assert.equal(observed, cause);
        }
        release.resolve();

        const result = await run;
        assert.equal(result.success, false);
        assert.deepEqual(result.completionOrder, preAborted ? [] : ['a']);
        assert.deepEqual(result.results.get('a'), preAborted
          ? { taskId: 'a', status: 'cancelled', attempts: 0 }
          : { taskId: 'a', status: 'succeeded', attempts: 1, output: 'done' });
        assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
      }
    }
  });
});
