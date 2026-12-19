import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TaskScheduler } from '../src/index.ts';
import type { Task, TaskEvent, TaskOutcome } from '../src/index.ts';

function latch() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => { open = resolve; });
  return { promise, open };
}

describe('failure modes', () => {
  it('stops unbounded dispatch immediately after a synchronous failure', async () => {
    const reason = new Error('synchronous failure');
    const summary = await new TaskScheduler([
      { id: 'b', run: () => 'queued' },
      { id: 'a', run: () => { throw reason; } },
    ]).run();
    assert.deepEqual(summary.completionOrder, ['a']);
    assert.deepEqual(summary.results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error: reason });
    assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
  });

  it('fails fast, signals active tasks, and waits for both resolution and rejection after abort', async () => {
    const fail = latch();
    const finish = latch();
    const queuedCancelled = latch();
    const reason = new Error('original failure');
    const signals: AbortSignal[] = [];
    const invoked: string[] = [];
    const events: TaskEvent[] = [];
    const scheduler = new TaskScheduler([
      { id: 'a', run: async () => { await fail.promise; throw reason; } },
      { id: 'b', run: async ({ signal }) => {
        signals.push(signal);
        await finish.promise;
        return 42;
      } },
      { id: 'c', retry: { maxRetries: 2 }, run: async ({ signal }) => {
        signals.push(signal);
        await finish.promise;
        throw new Error('late rejection');
      } },
      { id: 'd', run: () => invoked.push('d') },
      { id: 'dependent', dependencies: ['a'], run: () => invoked.push('dependent') },
    ], { concurrency: 3 });
    scheduler.subscribe((event) => {
      events.push(event);
      if (event.type === 'completion' && event.taskId === 'd') {
        queuedCancelled.open();
      }
    });

    let finished = false;
    const run = scheduler.run().then((summary) => { finished = true; return summary; });
    assert.equal(signals.length, 2);
    assert.equal(signals[0], signals[1]);
    let abortEvents = 0;
    signals[0]!.addEventListener('abort', () => { abortEvents++; });
    fail.open();
    await queuedCancelled.promise;
    assert.equal(finished, false);
    assert.equal(abortEvents, 1);
    assert.equal(signals[0]!.reason, reason);

    finish.open();
    const { success, results, completionOrder } = await run;
    assert.equal(success, false);
    assert.deepEqual(invoked, []);
    assert.deepEqual(completionOrder, ['a', 'b']);
    assert.deepEqual(results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error: reason });
    assert.deepEqual(results.get('b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: 42 });
    for (const [taskId, attempts] of [['c', 1], ['d', 0], ['dependent', 0]] as const) {
      assert.deepEqual(results.get(taskId), { taskId, status: 'cancelled', attempts });
    }
    assert.deepEqual(events.filter(({ type }) => type === 'retry'), []);
    assert.deepEqual(
      events.filter(({ type }) => type === 'completion').map(({ taskId }) => taskId).sort(),
      ['a', 'b', 'c', 'd', 'dependent'],
    );
  });

  it('skips shared direct and transitive dependents once while independent branches finish', async () => {
    const reason = new Error('branch failed');
    const starts: string[] = [];
    const completions: string[] = [];
    const scheduler = new TaskScheduler([
      { id: 'a', run: () => { throw reason; } },
      { id: 'b', dependencies: ['a'], run: () => 'unreachable' },
      { id: 'c', dependencies: ['a', 'b', 'independent'], run: () => 'unreachable' },
      { id: 'independent', run: ({ signal }) => {
        assert.equal(signal.aborted, false);
        return 4;
      } },
      { id: 'leaf', dependencies: ['independent'], run: ({ dependencyOutputs }) => dependencyOutputs.independent },
    ], { failureMode: 'continue-on-error' });
    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        starts.push(event.taskId);
      }
      if (event.type === 'completion') {
        completions.push(event.taskId);
      }
    });
    const { success, results, completionOrder } = await scheduler.run();
    assert.equal(success, false);
    assert.deepEqual(starts, ['a', 'independent', 'leaf']);
    assert.deepEqual(completionOrder, ['a', 'independent', 'leaf']);
    assert.deepEqual(completions.sort(), ['a', 'b', 'c', 'independent', 'leaf']);
    assert.deepEqual(results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error: reason });
    for (const taskId of ['b', 'c']) {
      assert.deepEqual(results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
    }
    assert.deepEqual(results.get('leaf'), { taskId: 'leaf', status: 'succeeded', attempts: 1, output: 4 });
  });
});

describe('external cancellation', () => {
  it('reports success when every task finishes normally despite cancellation', async () => {
    const controller = new AbortController();
    const summary = await new TaskScheduler([
      { id: 'a', run: async () => { controller.abort(); return 1; } },
    ]).run({ signal: controller.signal });
    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['a']);
  });

  for (const source of ['scheduler', 'run'] as const) {
    it(`honors a pre-aborted ${source} signal alongside a live signal`, async () => {
      const aborted = AbortSignal.abort();
      const live = new AbortController();
      let calls = 0;
      const scheduler = new TaskScheduler([
        { id: 'a', run: () => { calls++; } },
        { id: 'b', dependencies: ['a'], run: () => { calls++; } },
      ], { signal: source === 'scheduler' ? aborted : live.signal });
      const events: TaskEvent[] = [];
      scheduler.subscribe((event) => events.push(event));
      const summary = await scheduler.run({ signal: source === 'run' ? aborted : live.signal });
      const expected: TaskOutcome[] = ['a', 'b'].map((taskId) => ({
        taskId, status: 'cancelled', attempts: 0,
      }));
      assert.equal(calls, 0);
      assert.equal(summary.success, false);
      assert.deepEqual(summary.completionOrder, []);
      assert.deepEqual([...summary.results.values()], expected);
      assert.deepEqual(events, expected.map((outcome) => ({ type: 'completion', ...outcome })));
      assert.equal(live.signal.aborted, false);
    });

    it(`honors mid-run abort from the ${source} signal alongside another live signal`, async () => {
      const configured = new AbortController();
      const perRun = new AbortController();
      const finish = latch();
      const aborted = latch();
      const reason = new Error('external abort');
      let runSignal: AbortSignal | undefined;
      let unexpectedInvocations = 0;
      const scheduler = new TaskScheduler([
        { id: 'a', run: async ({ signal }) => {
          runSignal = signal;
          signal.addEventListener('abort', aborted.open, { once: true });
          await finish.promise;
          return 'resolved';
        } },
        { id: 'b', run: async ({ signal }) => {
          await finish.promise;
          throw signal.reason;
        } },
        { id: 'c', run: () => { unexpectedInvocations++; } },
      ], { signal: configured.signal, concurrency: 2 });

      const run = scheduler.run({ signal: perRun.signal });
      const controller = source === 'scheduler' ? configured : perRun;
      controller.abort(reason);
      await aborted.promise;
      assert.equal(runSignal?.reason, reason);
      assert.equal((source === 'scheduler' ? perRun : configured).signal.aborted, false);
      finish.open();
      const result = await run;
      assert.equal(unexpectedInvocations, 0);
      assert.equal(result.success, false);
      assert.deepEqual(result.completionOrder, ['a']);
      assert.deepEqual(result.results.get('a'), {
        taskId: 'a', status: 'succeeded', attempts: 1, output: 'resolved',
      });
      assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
      assert.deepEqual(result.results.get('c'), { taskId: 'c', status: 'cancelled', attempts: 0 });
    });
  }

  it('interrupts an active retry delay without starting another attempt', async () => {
    const controller = new AbortController();
    const error = new Error('retryable');
    const scheduler = new TaskScheduler([
      { id: 'a', retry: { maxRetries: 1, delayMs: 60_000 }, run: () => { throw error; } },
      { id: 'b', run: () => 'queued' },
    ], { concurrency: 1 });
    const events: TaskEvent[] = [];
    scheduler.subscribe((event) => {
      events.push(event);
      if (event.type === 'retry') {
        queueMicrotask(() => controller.abort());
      }
    });
    const summary = await scheduler.run({ signal: controller.signal });
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, []);
    assert.deepEqual(summary.results.get('a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
    assert.deepEqual(events.filter(({ type }) => type !== 'completion'), [
      { type: 'start', taskId: 'a', attempt: 1 }, { type: 'retry', taskId: 'a', attempt: 1, error },
    ]);
  });
});

describe('run isolation', () => {
  it('reuses frozen definitions across overlapping and subsequent runs', async () => {
    const release = latch();
    const seen: AbortSignal[] = [];
    const attempts: number[] = [];
    const root: Task = Object.freeze({
      id: 'root', retry: Object.freeze({ maxRetries: 1 }),
      run: async ({ signal, attempt }: Parameters<Task['run']>[0]) => {
        const invocation = seen.push(signal);
        attempts.push(attempt);
        await release.promise;
        signal.throwIfAborted();
        return invocation;
      },
    });
    const dependencies = Object.freeze(['root', 'root']);
    const leaf: Task = Object.freeze({
      id: 'leaf', dependencies,
      run: ({ dependencyOutputs }: Parameters<Task['run']>[0]) => dependencyOutputs.root,
    });
    const scheduler = new TaskScheduler(Object.freeze([leaf, root]), { concurrency: 1 });
    const controller = new AbortController();
    const first = scheduler.run({ signal: controller.signal });
    const second = scheduler.run();
    controller.abort();
    release.open();
    const [cancelled, completed] = await Promise.all([first, second]);
    const later = await scheduler.run();
    assert.deepEqual(attempts, [1, 1, 1]);
    assert.equal(new Set(seen).size, 3);
    assert.equal(cancelled.success, false);
    assert.deepEqual(cancelled.results.get('leaf'), { taskId: 'leaf', status: 'cancelled', attempts: 0 });
    assert.deepEqual(completed.results.get('leaf'), { taskId: 'leaf', status: 'succeeded', attempts: 1, output: 2 });
    assert.deepEqual(later.results.get('leaf'), { taskId: 'leaf', status: 'succeeded', attempts: 1, output: 3 });
    assert.deepEqual(dependencies, ['root', 'root']);
  });
});
