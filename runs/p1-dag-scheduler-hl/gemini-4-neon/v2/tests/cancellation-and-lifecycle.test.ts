import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DagScheduler,
  type LifecycleEvent,
  type TaskDefinition,
} from '../src/index.ts';

interface Deferred<T = void> {
  readonly promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function waitForAbort(signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    signal.addEventListener(
      'abort',
      () => {
        resolve();
      },
      { once: true },
    );
  });
}

describe('External cancellation', () => {
  it('handles pre-aborted scheduler-level and per-run signals without invoking any task', async () => {
    const cases: readonly {
      name: string;
      abortScheduler: boolean;
      abortRun: boolean;
    }[] = [
      {
        name: 'scheduler-level pre-aborted signal',
        abortScheduler: true,
        abortRun: false,
      },
      {
        name: 'per-run pre-aborted signal',
        abortScheduler: false,
        abortRun: true,
      },
      {
        name: 'both signals pre-aborted',
        abortScheduler: true,
        abortRun: true,
      },
    ];

    for (const testCase of cases) {
      const schedulerController = new AbortController();
      const runController = new AbortController();
      const invoked: string[] = [];

      if (testCase.abortScheduler) {
        schedulerController.abort();
      }

      if (testCase.abortRun) {
        runController.abort();
      }

      const tasks: readonly TaskDefinition[] = [
        {
          id: 'a',
          run: () => {
            invoked.push('a');
            return 1;
          },
        },
        {
          id: 'b',
          dependencies: ['a'],
          run: () => {
            invoked.push('b');
            return 2;
          },
        },
      ];

      const scheduler = new DagScheduler(
        tasks,
        testCase.abortScheduler
          ? { signal: schedulerController.signal }
          : undefined,
      );

      const result = await scheduler.run(
        testCase.abortRun ? { signal: runController.signal } : undefined,
      );

      assert.deepEqual(invoked, [], testCase.name);
      assert.equal(result.success, false, testCase.name);
      assert.deepEqual(result.completionOrder, [], testCase.name);
      assert.deepEqual(
        result.outcomes['a'],
        { taskId: 'a', status: 'cancelled', attempts: 0 },
        testCase.name,
      );
      assert.deepEqual(
        result.outcomes['b'],
        { taskId: 'b', status: 'cancelled', attempts: 0 },
        testCase.name,
      );
    }
  });

  it('handles mid-run cancellation for scheduler-level, per-run, and combined signals', async () => {
    const cases: readonly {
      name: string;
      useSchedulerSignal: boolean;
      useRunSignal: boolean;
      abortTarget: 'scheduler' | 'run';
    }[] = [
      {
        name: 'scheduler-level signal only',
        useSchedulerSignal: true,
        useRunSignal: false,
        abortTarget: 'scheduler',
      },
      {
        name: 'per-run signal only',
        useSchedulerSignal: false,
        useRunSignal: true,
        abortTarget: 'run',
      },
      {
        name: 'combined signals with scheduler signal aborting',
        useSchedulerSignal: true,
        useRunSignal: true,
        abortTarget: 'scheduler',
      },
      {
        name: 'combined signals with per-run signal aborting',
        useSchedulerSignal: true,
        useRunSignal: true,
        abortTarget: 'run',
      },
    ];

    for (const testCase of cases) {
      const schedulerController = new AbortController();
      const runController = new AbortController();

      const resolverStarted = createDeferred();
      const rejecterStarted = createDeferred();
      const allowResolverFinish = createDeferred();
      const allowRejecterFinish = createDeferred();

      let resolverSawAbort = false;
      let rejecterSawAbort = false;
      let resolverDone = false;
      let rejecterDone = false;
      let unstartedInvoked = false;

      const scheduler = new DagScheduler(
        [
          {
            id: 'in-flight-resolve',
            run: async (context) => {
              resolverStarted.resolve();
              await waitForAbort(context.signal);
              resolverSawAbort = context.signal.aborted;
              await allowResolverFinish.promise;
              resolverDone = true;
              return 'finished-ok';
            },
          },
          {
            id: 'in-flight-reject',
            run: async (context) => {
              rejecterStarted.resolve();
              await waitForAbort(context.signal);
              rejecterSawAbort = context.signal.aborted;
              await allowRejecterFinish.promise;
              rejecterDone = true;
              throw new Error('stopped-by-cancel');
            },
          },
          {
            id: 'unstarted',
            dependencies: ['in-flight-resolve'],
            run: () => {
              unstartedInvoked = true;
              return 'never';
            },
          },
        ],
        testCase.useSchedulerSignal
          ? { signal: schedulerController.signal }
          : undefined,
      );

      let runSettled = false;
      const runPromise = scheduler
        .run(testCase.useRunSignal ? { signal: runController.signal } : undefined)
        .then((res) => {
          runSettled = true;
          return res;
        });

      await Promise.all([resolverStarted.promise, rejecterStarted.promise]);

      if (testCase.abortTarget === 'scheduler') {
        schedulerController.abort();
      } else {
        runController.abort();
      }

      await new Promise((resolve) => {
        setTimeout(resolve, 20);
      });

      assert.equal(
        runSettled,
        false,
        `${testCase.name}: run() must wait for in-flight tasks`,
      );
      assert.equal(resolverSawAbort, true, testCase.name);
      assert.equal(rejecterSawAbort, true, testCase.name);

      allowRejecterFinish.resolve();
      allowResolverFinish.resolve();

      const result = await runPromise;

      assert.equal(resolverDone, true, testCase.name);
      assert.equal(rejecterDone, true, testCase.name);
      assert.equal(unstartedInvoked, false, testCase.name);
      assert.equal(result.success, false, testCase.name);

      assert.deepEqual(
        result.outcomes['in-flight-resolve'],
        {
          taskId: 'in-flight-resolve',
          status: 'succeeded',
          attempts: 1,
          value: 'finished-ok',
        },
        testCase.name,
      );
      assert.deepEqual(
        result.outcomes['in-flight-reject'],
        {
          taskId: 'in-flight-reject',
          status: 'cancelled',
          attempts: 1,
        },
        testCase.name,
      );
      assert.deepEqual(
        result.outcomes['unstarted'],
        {
          taskId: 'unstarted',
          status: 'cancelled',
          attempts: 0,
        },
        testCase.name,
      );
      assert.deepEqual(
        result.completionOrder,
        ['in-flight-resolve'],
        testCase.name,
      );
    }
  });

  it('reuses a scheduler with a live scheduler-level signal cleanly across multiple runs', async () => {
    const schedulerController = new AbortController();
    let runCount = 0;

    const scheduler = new DagScheduler(
      [
        {
          id: 'work',
          run: (context) => {
            assert.equal(context.signal.aborted, false);
            runCount += 1;
            return runCount;
          },
        },
      ],
      { signal: schedulerController.signal },
    );

    const first = await scheduler.run();
    assert.equal(first.success, true);
    assert.deepEqual(first.outcomes['work'], {
      taskId: 'work',
      status: 'succeeded',
      attempts: 1,
      value: 1,
    });

    const abortedRunController = new AbortController();
    abortedRunController.abort();
    const second = await scheduler.run({ signal: abortedRunController.signal });
    assert.equal(second.success, false);
    assert.deepEqual(second.outcomes['work'], {
      taskId: 'work',
      status: 'cancelled',
      attempts: 0,
    });

    const third = await scheduler.run();
    assert.equal(third.success, true);
    assert.deepEqual(third.outcomes['work'], {
      taskId: 'work',
      status: 'succeeded',
      attempts: 1,
      value: 2,
    });

    schedulerController.abort();
    const fourth = await scheduler.run();
    assert.equal(fourth.success, false);
    assert.deepEqual(fourth.outcomes['work'], {
      taskId: 'work',
      status: 'cancelled',
      attempts: 0,
    });
  });
});

describe('Lifecycle notifications', () => {
  it('delivers start, retry, and complete events synchronously with exact sequences for succeeded, failed, and skipped tasks', async () => {
    const events: LifecycleEvent[] = [];
    const flakyError = new Error('temporary glitch');
    const fatalError = new Error('permanent error');
    const startSeenSynchronously: boolean[] = [];

    const scheduler = new DagScheduler(
      [
        {
          id: 'flaky',
          retry: { maxRetries: 1 },
          run: (context) => {
            const lastEvent = events[events.length - 1];
            startSeenSynchronously.push(
              lastEvent !== undefined &&
                lastEvent.type === 'task:start' &&
                lastEvent.taskId === 'flaky' &&
                lastEvent.attempt === context.attempt,
            );

            if (context.attempt === 1) {
              throw flakyError;
            }

            return 'recovered';
          },
        },
        {
          id: 'failer',
          dependencies: ['flaky'],
          run: (context) => {
            const lastEvent = events[events.length - 1];
            startSeenSynchronously.push(
              lastEvent !== undefined &&
                lastEvent.type === 'task:start' &&
                lastEvent.taskId === 'failer' &&
                lastEvent.attempt === context.attempt,
            );

            throw fatalError;
          },
        },
        {
          id: 'skipped-child',
          dependencies: ['failer'],
          run: () => 'never',
        },
      ],
      { failureMode: 'continue-on-error' },
    );

    scheduler.subscribe((event) => {
      events.push(event);
    });

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.deepEqual(startSeenSynchronously, [true, true, true]);
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'flaky', attempt: 1 },
      { type: 'task:retry', taskId: 'flaky', attempt: 1, error: flakyError },
      { type: 'task:start', taskId: 'flaky', attempt: 2 },
      {
        type: 'task:complete',
        taskId: 'flaky',
        status: 'succeeded',
        attempts: 2,
      },
      { type: 'task:start', taskId: 'failer', attempt: 1 },
      {
        type: 'task:complete',
        taskId: 'failer',
        status: 'failed',
        attempts: 1,
      },
      {
        type: 'task:complete',
        taskId: 'skipped-child',
        status: 'skipped',
        attempts: 0,
      },
    ]);
  });

  it('emits task:complete exactly once per task when tasks are cancelled in fail-fast mode', async () => {
    const events: LifecycleEvent[] = [];

    const scheduler = new DagScheduler([
      {
        id: 'failer',
        run: () => {
          throw new Error('boom');
        },
      },
      {
        id: 'blocked',
        dependencies: ['failer'],
        run: () => 'never',
      },
    ]);

    scheduler.subscribe((event) => {
      events.push(event);
    });

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'failer', attempt: 1 },
      {
        type: 'task:complete',
        taskId: 'failer',
        status: 'failed',
        attempts: 1,
      },
      {
        type: 'task:complete',
        taskId: 'blocked',
        status: 'cancelled',
        attempts: 0,
      },
    ]);
  });

  it('notifies multiple subscribers in order and supports idempotent and mid-dispatch unsubscription', async () => {
    const log: string[] = [];

    const scheduler = new DagScheduler([
      {
        id: 'first',
        run: () => 'one',
      },
      {
        id: 'second',
        dependencies: ['first'],
        run: () => 'two',
      },
    ]);

    let unsub1!: () => void;
    let unsub2!: () => void;
    let unsub3!: () => void;

    unsub1 = scheduler.subscribe((event) => {
      log.push(`sub1:${event.type}:${event.taskId}`);
      if (event.type === 'task:complete' && event.taskId === 'first') {
        unsub1();
        unsub1();
      }
    });

    unsub2 = scheduler.subscribe((event) => {
      log.push(`sub2:${event.type}:${event.taskId}`);
      if (event.type === 'task:complete' && event.taskId === 'first') {
        unsub3();
      }
    });

    unsub3 = scheduler.subscribe((event) => {
      log.push(`sub3:${event.type}:${event.taskId}`);
    });

    const firstRun = await scheduler.run();
    assert.equal(firstRun.success, true);

    assert.deepEqual(log, [
      'sub1:task:start:first',
      'sub2:task:start:first',
      'sub3:task:start:first',
      'sub1:task:complete:first',
      'sub2:task:complete:first',
      'sub2:task:start:second',
      'sub2:task:complete:second',
    ]);

    unsub1();
    unsub3();
    log.length = 0;

    const secondRun = await scheduler.run();
    assert.equal(secondRun.success, true);

    assert.deepEqual(log, [
      'sub2:task:start:first',
      'sub2:task:complete:first',
      'sub2:task:start:second',
      'sub2:task:complete:second',
    ]);

    unsub2();
    unsub2();
    log.length = 0;

    const thirdRun = await scheduler.run();
    assert.equal(thirdRun.success, true);
    assert.deepEqual(log, []);
  });
});
