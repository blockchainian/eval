import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler } from '../src/index.ts';
import type { RunResult, SchedulerEvent, SchedulerOptions, TaskDefinition } from '../src/index.ts';
import { countCalls, createDeferred, sleep, waitForAbort } from './helpers.ts';

type SignalLevel = 'scheduler' | 'run';

interface CancellableRun {
  readonly scheduler: DagScheduler;
  readonly start: () => Promise<RunResult>;
}

/** Wires `signal` into either the scheduler options or the single `run()` call. */
function prepareRun(
  level: SignalLevel,
  tasks: readonly TaskDefinition[],
  signal: AbortSignal,
  options: SchedulerOptions = {},
): CancellableRun {
  if (level === 'scheduler') {
    const scheduler = new DagScheduler(tasks, { ...options, signal });

    return { scheduler, start: () => scheduler.run() };
  }

  const scheduler = new DagScheduler(tasks, options);

  return { scheduler, start: () => scheduler.run({ signal }) };
}

for (const level of ['scheduler', 'run'] as const) {
  describe(`${level}-level signal`, () => {
    describe('aborted before the run starts', () => {
      it('invokes no task and cancels every task with 0 attempts', async () => {
        const controller = new AbortController();
        const a = countCalls({ id: 'a' });
        const b = countCalls({ id: 'b', dependsOn: ['a'] });
        const c = countCalls({ id: 'c' });
        const events: SchedulerEvent[] = [];

        controller.abort();
        const { scheduler, start } = prepareRun(level, [a.task, b.task, c.task], controller.signal);
        scheduler.subscribe((event) => {
          events.push(event);
        });

        const result = await start();

        assert.equal(a.calls() + b.calls() + c.calls(), 0);
        assert.equal(result.success, false);
        assert.deepEqual(
          [...result.results.values()],
          [
            { taskId: 'a', status: 'cancelled', attempts: 0 },
            { taskId: 'b', status: 'cancelled', attempts: 0 },
            { taskId: 'c', status: 'cancelled', attempts: 0 },
          ],
        );
        assert.deepEqual(result.completionOrder, []);
        assert.equal(
          events.some((event) => event.type === 'taskStart'),
          false,
        );
      });
    });

    describe('aborted mid-run', () => {
      it('notifies in-flight tasks, cancels unstarted ones and waits for in-flight ones', async () => {
        const controller = new AbortController();
        const aStarted = createDeferred();
        const bStarted = createDeferred();
        const finished: string[] = [];
        let aSawAbort = false;
        let bSawAbort = false;
        const dependent = countCalls({ id: 'c', dependsOn: ['a'] });
        const unstarted = countCalls({ id: 'd' });

        const tasks: TaskDefinition[] = [
          {
            id: 'a',
            run: async ({ signal }) => {
              aStarted.resolve();
              aSawAbort = await waitForAbort(signal);
              await sleep(20);
              finished.push('a');

              return 'a out';
            },
          },
          {
            id: 'b',
            retry: { maxRetries: 2 },
            run: async ({ signal }) => {
              bStarted.resolve();
              bSawAbort = await waitForAbort(signal);
              await sleep(20);
              finished.push('b');
              throw new Error('b aborted');
            },
          },
          dependent.task,
          unstarted.task,
        ];
        const { start } = prepareRun(level, tasks, controller.signal, { concurrency: 2 });

        const running = start();
        await Promise.all([aStarted.promise, bStarted.promise]);
        controller.abort();
        const result = await running;

        assert.equal(aSawAbort, true);
        assert.equal(bSawAbort, true);
        assert.deepEqual([...finished].sort(), ['a', 'b']);
        assert.equal(dependent.calls(), 0);
        assert.equal(unstarted.calls(), 0);
        assert.equal(result.success, false);
        assert.deepEqual(
          [...result.results.values()],
          [
            { taskId: 'a', status: 'succeeded', attempts: 1, output: 'a out' },
            { taskId: 'b', status: 'cancelled', attempts: 1 },
            { taskId: 'c', status: 'cancelled', attempts: 0 },
            { taskId: 'd', status: 'cancelled', attempts: 0 },
          ],
        );
        assert.deepEqual(result.completionOrder, ['a']);
      });
    });
  });
}

describe('signal scope', () => {
  /** `a` returns after 30 ms or as soon as the run is cancelled; `b` depends on it. */
  function createChain(aborted: boolean[]): TaskDefinition[] {
    return [
      {
        id: 'a',
        run: async ({ signal }) => {
          await waitForAbort(signal, 30);
          aborted.push(signal.aborted);

          return 'a out';
        },
      },
      {
        id: 'b',
        dependsOn: ['a'],
        run: ({ signal }) => {
          aborted.push(signal.aborted);

          return 'b out';
        },
      },
    ];
  }

  /** Aborts `controller` 5 ms after `a` starts, while `a` is still in flight. */
  async function runAbortingAfterStart(scheduler: DagScheduler, controller: AbortController, runSignal?: AbortSignal) {
    const unsubscribe = scheduler.subscribe((event) => {
      if (event.type === 'taskStart' && event.taskId === 'a') {
        setTimeout(() => {
          controller.abort();
        }, 5);
      }
    });

    try {
      return await scheduler.run(runSignal === undefined ? {} : { signal: runSignal });
    } finally {
      unsubscribe();
    }
  }

  it('a scheduler-level abort does not affect a run of a new scheduler', async () => {
    const controller = new AbortController();
    const firstAborted: boolean[] = [];
    const secondAborted: boolean[] = [];

    const first = await runAbortingAfterStart(
      new DagScheduler(createChain(firstAborted), { signal: controller.signal }),
      controller,
    );
    const second = await new DagScheduler(createChain(secondAborted)).run();

    assert.equal(first.success, false);
    assert.deepEqual(firstAborted, [true]);
    assert.equal(first.results.get('b')?.status, 'cancelled');
    assert.equal(second.success, true);
    assert.deepEqual(secondAborted, [false, false]);
    assert.deepEqual(second.completionOrder, ['a', 'b']);
  });

  it('a per-run abort affects only that run of the scheduler', async () => {
    const controller = new AbortController();
    const aborted: boolean[] = [];
    const scheduler = new DagScheduler(createChain(aborted));

    const first = await runAbortingAfterStart(scheduler, controller, controller.signal);
    const firstAborted = aborted.splice(0);
    const second = await scheduler.run();

    assert.equal(first.success, false);
    assert.deepEqual(firstAborted, [true]);
    assert.deepEqual(
      [...first.results.values()],
      [
        { taskId: 'a', status: 'succeeded', attempts: 1, output: 'a out' },
        { taskId: 'b', status: 'cancelled', attempts: 0 },
      ],
    );
    assert.equal(second.success, true);
    assert.deepEqual(aborted, [false, false]);
    assert.deepEqual(
      [...second.results.values()],
      [
        { taskId: 'a', status: 'succeeded', attempts: 1, output: 'a out' },
        { taskId: 'b', status: 'succeeded', attempts: 1, output: 'b out' },
      ],
    );
  });
});
