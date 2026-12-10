import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler } from '../src/index.ts';
import type { LifecycleEvent, RunOptions, SchedulerOptions, Task } from '../src/index.ts';
import { gate } from './gates.ts';

describe('failure modes', () => {
  it('signals active tasks, cancels pending work, and waits for normal active resolution', async () => {
    const failure = gate();
    const finishActive = gate();
    const notified = gate();
    const failureError = new Error('failure');
    const events: LifecycleEvent[] = [];
    let observedReason: unknown;
    let settled = false;
    const scheduler = new TaskScheduler([
      { id: 'a', run: async () => { await failure.promise; throw failureError; } },
      {
        id: 'b',
        run: async ({ signal }) => {
          signal.addEventListener('abort', () => {
            observedReason = signal.reason;
            notified.release();
          });
          await finishActive.promise;
          return 'done';
        },
      },
      {
        id: 'c',
        run: ({ signal }) => new Promise((_, reject) => {
          signal.addEventListener('abort', () => reject(new Error('stopped')));
        }),
      },
      { id: 'd', run: () => assert.fail('pending task ran') },
    ], { concurrency: 3 });
    scheduler.subscribe((event) => events.push(event));

    const run = scheduler.run().then((summary) => {
      settled = true;
      return summary;
    });
    failure.release();
    await notified.promise;
    assert.equal(observedReason, failureError);
    assert.equal(settled, false);
    assert.ok(events.some((event) => event.type === 'completion' && event.taskId === 'd'));

    finishActive.release();
    const summary = await run;
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['a', 'b']);
    assert.deepEqual(summary.results, new Map<string, unknown>([
      ['a', { taskId: 'a', status: 'failed', attempts: 1, error: failureError }],
      ['b', { taskId: 'b', status: 'succeeded', attempts: 1, output: 'done' }],
      ['c', { taskId: 'c', status: 'cancelled', attempts: 1 }],
      ['d', { taskId: 'd', status: 'cancelled', attempts: 0 }],
    ]));
    assert.deepEqual(events.filter((event) => event.type === 'completion').map((event) => event.taskId).sort(),
      ['a', 'b', 'c', 'd']);
  });

  it('does not start another ready task after a synchronous fail-fast failure', async () => {
    const starts: string[] = [];
    const scheduler = new TaskScheduler([
      { id: 'a', run: () => { throw new Error('failed'); } },
      { id: 'b', run: () => undefined },
    ]);
    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        starts.push(event.taskId);
      }
    });

    await scheduler.run();
    assert.deepEqual(starts, ['a']);
  });

  it('skips direct and transitive dependents and runs independent branches', async () => {
    const ran: string[] = [];
    const events: LifecycleEvent[] = [];
    const scheduler = new TaskScheduler([
      { id: 'a', run: () => { throw new Error('failed'); } },
      { id: 'b', dependencies: ['a'], run: () => ran.push('b') },
      { id: 'c', dependencies: ['a', 'b', 'd'], run: () => ran.push('c') },
      { id: 'd', run: ({ signal }) => { assert.equal(signal.aborted, false); ran.push('d'); } },
      { id: 'e', dependencies: ['d'], run: () => ran.push('e') },
      { id: 'f', dependencies: ['c'], run: () => ran.push('f') },
    ], { failureMode: 'continue-on-error' });
    scheduler.subscribe((event) => events.push(event));

    const summary = await scheduler.run();
    assert.deepEqual(ran, ['d', 'e']);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['a', 'd', 'e']);
    for (const id of ['b', 'c', 'f']) {
      assert.deepEqual(summary.results.get(id), { taskId: id, status: 'skipped', attempts: 0 });
    }
    assert.deepEqual(events.filter((event) => event.type === 'completion').map((event) => event.taskId).sort(),
      ['a', 'b', 'c', 'd', 'e', 'f']);
  });
});

describe('external cancellation', () => {
  for (const source of ['scheduler', 'run'] as const) {
    function configure(controller: AbortController): [SchedulerOptions, RunOptions] {
      const other = new AbortController();
      return [
        { concurrency: 2, signal: source === 'scheduler' ? controller.signal : other.signal },
        { signal: source === 'run' ? controller.signal : other.signal },
      ];
    }

    describe(`${source} signal`, () => {
      it('settles every task without invoking it when pre-aborted', async () => {
        const controller = new AbortController();
        controller.abort();
        const [options, runOptions] = configure(controller);
        let calls = 0;
        const tasks: Task[] = [
          { id: 'a', run: () => calls++ },
          { id: 'b', dependencies: ['a'], run: () => calls++ },
        ];
        const events: LifecycleEvent[] = [];
        const scheduler = new TaskScheduler(tasks, options);
        scheduler.subscribe((event) => events.push(event));

        const summary = await scheduler.run(runOptions);
        assert.equal(calls, 0);
        assert.equal(summary.success, false);
        assert.deepEqual(summary.completionOrder, []);
        assert.deepEqual([...summary.results.values()], [
          { taskId: 'a', status: 'cancelled', attempts: 0 },
          { taskId: 'b', status: 'cancelled', attempts: 0 },
        ]);
        assert.deepEqual(events, [
          { type: 'completion', taskId: 'a', status: 'cancelled', attempts: 0 },
          { type: 'completion', taskId: 'b', status: 'cancelled', attempts: 0 },
        ]);
      });

      it('signals both active tasks and waits for the slow one to resolve', async () => {
        const controller = new AbortController();
        const [options, runOptions] = configure(controller);
        const release = gate();
        const signals: AbortSignal[] = [];
        let settled = false;
        const scheduler = new TaskScheduler([
          { id: 'a', run: ({ signal }) => { signals.push(signal); return release.promise; } },
          {
            id: 'b',
            retry: { maxRetries: 3 },
            run: ({ signal }) => {
              signals.push(signal);
              return new Promise((_, reject) => {
                signal.addEventListener('abort', () => reject(signal.reason));
              });
            },
          },
          { id: 'c', run: () => assert.fail('pending task ran') },
        ], options);

        const run = scheduler.run(runOptions).then((summary) => {
          settled = true;
          return summary;
        });
        controller.abort();
        assert.deepEqual(signals.map((signal) => signal.aborted), [true, true]);
        await Promise.resolve();
        assert.equal(settled, false);

        release.release();
        const summary = await run;
        assert.equal(summary.success, false);
        assert.deepEqual(summary.completionOrder, ['a']);
        assert.equal(summary.results.get('a')?.status, 'succeeded');
        assert.deepEqual(summary.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
        assert.deepEqual(summary.results.get('c'), { taskId: 'c', status: 'cancelled', attempts: 0 });
      });
    });
  }
});
