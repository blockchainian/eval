import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type {
  LifecycleEvent,
  TaskCompleteEvent,
  TaskDefinition,
  TaskOutcome
} from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason?: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function createAbortError(message = 'Aborted'): Error {
  const error = new Error(message);
  error.name = 'AbortError';

  return error;
}

describe('External Cancellation', () => {
  it('cancels all tasks without invoking any when the scheduler signal is pre-aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    const invoked: string[] = [];
    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        run: () => {
          invoked.push('a');

          return 'a-value';
        }
      },
      {
        id: 'b',
        dependencies: ['a'],
        run: () => {
          invoked.push('b');

          return 'b-value';
        }
      }
    ];

    const scheduler = new DagScheduler(tasks, { signal: controller.signal });
    const summary = await scheduler.run();

    assert.deepEqual(invoked, []);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, []);
    assert.deepEqual(summary.results, {
      a: { id: 'a', status: 'cancelled', attempts: 0 },
      b: { id: 'b', status: 'cancelled', attempts: 0 }
    });
  });

  it('cancels all tasks without invoking any when the per-run signal is pre-aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    const invoked: string[] = [];
    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        run: () => {
          invoked.push('a');

          return 'a-value';
        }
      },
      {
        id: 'b',
        dependencies: ['a'],
        run: () => {
          invoked.push('b');

          return 'b-value';
        }
      }
    ];

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run({ signal: controller.signal });

    assert.deepEqual(invoked, []);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, []);
    assert.deepEqual(summary.results, {
      a: { id: 'a', status: 'cancelled', attempts: 0 },
      b: { id: 'b', status: 'cancelled', attempts: 0 }
    });
  });

  it('notifies in-flight tasks, waits for settlement, and cancels unstarted tasks on mid-run scheduler cancellation', async () => {
    const controller = new AbortController();
    const resolveStarted = createDeferred();
    const rejectStarted = createDeferred();
    const releaseResolveTask = createDeferred<string>();
    const releaseRejectTask = createDeferred<string>();

    const abortEvents: string[] = [];
    const invoked: string[] = [];
    let runSettled = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'resolves',
        run: async ({ signal }) => {
          invoked.push('resolves');
          signal.addEventListener('abort', () => {
            abortEvents.push('resolves');
          });
          resolveStarted.resolve();

          return await releaseResolveTask.promise;
        }
      },
      {
        id: 'rejects',
        run: async ({ signal }) => {
          invoked.push('rejects');
          signal.addEventListener('abort', () => {
            abortEvents.push('rejects');
          });
          rejectStarted.resolve();

          return await releaseRejectTask.promise;
        }
      },
      {
        id: 'unstarted',
        dependencies: ['resolves'],
        run: () => {
          invoked.push('unstarted');

          return 'never';
        }
      }
    ];

    const scheduler = new DagScheduler(tasks, { signal: controller.signal });
    const runPromise = scheduler.run().then((summary) => {
      runSettled = true;

      return summary;
    });

    await Promise.all([resolveStarted.promise, rejectStarted.promise]);

    controller.abort();

    assert.deepEqual([...abortEvents].sort(), ['rejects', 'resolves']);
    assert.equal(runSettled, false);

    releaseRejectTask.reject(createAbortError('cancelled in flight'));
    await Promise.resolve();
    assert.equal(runSettled, false);

    releaseResolveTask.resolve('completed-ok');

    const summary = await runPromise;

    assert.equal(runSettled, true);
    assert.deepEqual(invoked, ['rejects', 'resolves']);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['resolves']);
    assert.deepEqual(summary.results, {
      resolves: {
        id: 'resolves',
        status: 'succeeded',
        attempts: 1,
        value: 'completed-ok'
      },
      rejects: {
        id: 'rejects',
        status: 'cancelled',
        attempts: 1
      },
      unstarted: {
        id: 'unstarted',
        status: 'cancelled',
        attempts: 0
      }
    });
  });

  it('handles mid-run per-run cancellation and allows subsequent runs with a fresh signal to succeed', async () => {
    const firstController = new AbortController();
    const resolveStarted = createDeferred();
    const rejectStarted = createDeferred();
    const releaseResolveTask = createDeferred<string>();
    const releaseRejectTask = createDeferred<string>();

    let runIndex = 0;
    const abortObserved: string[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'resolves',
        run: async ({ signal }) => {
          if (runIndex === 0) {
            signal.addEventListener('abort', () => {
              abortObserved.push('resolves');
            });
            resolveStarted.resolve();

            return await releaseResolveTask.promise;
          }

          return 'fresh-resolves';
        }
      },
      {
        id: 'rejects',
        run: async ({ signal }) => {
          if (runIndex === 0) {
            signal.addEventListener('abort', () => {
              abortObserved.push('rejects');
            });
            rejectStarted.resolve();

            return await releaseRejectTask.promise;
          }

          return 'fresh-rejects';
        }
      },
      {
        id: 'downstream',
        dependencies: ['resolves', 'rejects'],
        run: ({ dependencies }) => {
          return `${String(dependencies['resolves'])}+${String(dependencies['rejects'])}`;
        }
      }
    ];

    const scheduler = new DagScheduler(tasks);
    const firstRunPromise = scheduler.run({ signal: firstController.signal });

    await Promise.all([resolveStarted.promise, rejectStarted.promise]);
    firstController.abort();

    assert.deepEqual([...abortObserved].sort(), ['rejects', 'resolves']);

    releaseResolveTask.resolve('partial-ok');
    releaseRejectTask.reject(createAbortError('aborted'));

    const firstSummary = await firstRunPromise;

    assert.equal(firstSummary.success, false);
    assert.deepEqual(firstSummary.completionOrder, ['resolves']);
    assert.deepEqual(firstSummary.results, {
      resolves: {
        id: 'resolves',
        status: 'succeeded',
        attempts: 1,
        value: 'partial-ok'
      },
      rejects: {
        id: 'rejects',
        status: 'cancelled',
        attempts: 1
      },
      downstream: {
        id: 'downstream',
        status: 'cancelled',
        attempts: 0
      }
    });

    runIndex = 1;
    const secondController = new AbortController();
    const secondSummary = await scheduler.run({
      signal: secondController.signal
    });

    assert.equal(secondSummary.success, true);
    assert.deepEqual(secondSummary.completionOrder, [
      'rejects',
      'resolves',
      'downstream'
    ]);
    assert.deepEqual(secondSummary.results, {
      resolves: {
        id: 'resolves',
        status: 'succeeded',
        attempts: 1,
        value: 'fresh-resolves'
      },
      rejects: {
        id: 'rejects',
        status: 'succeeded',
        attempts: 1,
        value: 'fresh-rejects'
      },
      downstream: {
        id: 'downstream',
        status: 'succeeded',
        attempts: 1,
        value: 'fresh-resolves+fresh-rejects'
      }
    });
  });

  it('preserves skipped dependents and emits complete once when external cancellation occurs during continue-on-error', async () => {
    const controller = new AbortController();
    const failError = new Error('branch-a-failed');
    const branchBStarted = createDeferred();
    const branchBRelease = createDeferred<string>();
    const skippedCompleted = createDeferred();

    const completeEvents: TaskCompleteEvent[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'a-fail',
        run: () => {
          throw failError;
        }
      },
      {
        id: 'a-dep',
        dependencies: ['a-fail'],
        run: () => {
          return 'never-runs';
        }
      },
      {
        id: 'a-transitive',
        dependencies: ['a-dep'],
        run: () => {
          return 'never-runs';
        }
      },
      {
        id: 'b-running',
        run: async ({ signal }) => {
          branchBStarted.resolve();

          return await new Promise<string>((resolve, reject) => {
            signal.addEventListener('abort', () => {
              reject(createAbortError('b cancelled'));
            });
            void branchBRelease.promise.then(resolve, reject);
          });
        }
      },
      {
        id: 'b-downstream',
        dependencies: ['b-running'],
        run: () => {
          return 'never-runs';
        }
      }
    ];

    const scheduler = new DagScheduler(tasks, {
      failureMode: 'continue-on-error'
    });

    scheduler.subscribe((event) => {
      if (event.type === 'complete') {
        completeEvents.push(event);

        if (
          completeEvents.some((e) => e.taskId === 'a-dep') &&
          completeEvents.some((e) => e.taskId === 'a-transitive')
        ) {
          skippedCompleted.resolve();
        }
      }
    });

    const runPromise = scheduler.run({ signal: controller.signal });

    await Promise.all([branchBStarted.promise, skippedCompleted.promise]);

    controller.abort();

    const summary = await runPromise;

    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['a-fail']);
    assert.deepEqual(summary.results, {
      'a-fail': {
        id: 'a-fail',
        status: 'failed',
        attempts: 1,
        error: failError
      },
      'a-dep': {
        id: 'a-dep',
        status: 'skipped',
        attempts: 0
      },
      'a-transitive': {
        id: 'a-transitive',
        status: 'skipped',
        attempts: 0
      },
      'b-running': {
        id: 'b-running',
        status: 'cancelled',
        attempts: 1
      },
      'b-downstream': {
        id: 'b-downstream',
        status: 'cancelled',
        attempts: 0
      }
    });

    const completionsByTask = new Map<string, TaskCompleteEvent[]>();

    for (const event of completeEvents) {
      const existing = completionsByTask.get(event.taskId);

      if (existing !== undefined) {
        existing.push(event);
      } else {
        completionsByTask.set(event.taskId, [event]);
      }
    }

    for (const task of tasks) {
      const eventsForTask = completionsByTask.get(task.id);
      const outcome: TaskOutcome | undefined = summary.results[task.id];

      assert.ok(eventsForTask !== undefined, `missing complete for ${task.id}`);
      assert.equal(eventsForTask.length, 1, `duplicate complete for ${task.id}`);
      assert.ok(outcome !== undefined);
      assert.deepEqual(eventsForTask[0], {
        type: 'complete',
        taskId: task.id,
        status: outcome.status,
        attempts: outcome.attempts
      });
    }
  });
});

describe('Lifecycle Notifications', () => {
  it('emits start, retry, and complete synchronously with accurate payloads', async () => {
    const firstError = new Error('transient-1');
    const secondError = new Error('transient-2');
    const timeline: string[] = [];
    const events: LifecycleEvent[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'flaky',
        retry: { maxRetries: 2, delayMs: 0 },
        run: ({ attempt }) => {
          timeline.push(`run:flaky:${attempt}`);

          if (attempt === 1) {
            throw firstError;
          }

          if (attempt === 2) {
            throw secondError;
          }

          return 'ok';
        }
      },
      {
        id: 'next',
        dependencies: ['flaky'],
        run: ({ attempt }) => {
          timeline.push(`run:next:${attempt}`);

          return 'done';
        }
      }
    ];

    const scheduler = new DagScheduler(tasks);

    scheduler.subscribe((event) => {
      events.push(event);

      if (event.type === 'start') {
        timeline.push(`event:start:${event.taskId}:${event.attempt}`);
      } else if (event.type === 'retry') {
        timeline.push(`event:retry:${event.taskId}:${event.attempt}`);
      } else {
        timeline.push(
          `event:complete:${event.taskId}:${event.status}:${event.attempts}`
        );
      }
    });

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(events, [
      { type: 'start', taskId: 'flaky', attempt: 1 },
      { type: 'retry', taskId: 'flaky', attempt: 1, error: firstError },
      { type: 'start', taskId: 'flaky', attempt: 2 },
      { type: 'retry', taskId: 'flaky', attempt: 2, error: secondError },
      { type: 'start', taskId: 'flaky', attempt: 3 },
      { type: 'complete', taskId: 'flaky', status: 'succeeded', attempts: 3 },
      { type: 'start', taskId: 'next', attempt: 1 },
      { type: 'complete', taskId: 'next', status: 'succeeded', attempts: 1 }
    ]);

    assert.deepEqual(timeline, [
      'event:start:flaky:1',
      'run:flaky:1',
      'event:retry:flaky:1',
      'event:start:flaky:2',
      'run:flaky:2',
      'event:retry:flaky:2',
      'event:start:flaky:3',
      'run:flaky:3',
      'event:complete:flaky:succeeded:3',
      'event:start:next:1',
      'run:next:1',
      'event:complete:next:succeeded:1'
    ]);
  });

  it('emits complete exactly once per task across succeeded, failed, skipped, and cancelled statuses', async () => {
    const controller = new AbortController();
    const failure = new Error('boom');
    const runningStarted = createDeferred();
    const readyToAbort = createDeferred();

    const completeEvents: TaskCompleteEvent[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'ok-task',
        run: () => {
          return 42;
        }
      },
      {
        id: 'fail-task',
        run: () => {
          throw failure;
        }
      },
      {
        id: 'skip-task',
        dependencies: ['fail-task'],
        run: () => {
          return 'skipped';
        }
      },
      {
        id: 'cancel-inflight',
        run: async ({ signal }) => {
          runningStarted.resolve();

          return await new Promise<string>((_resolve, reject) => {
            signal.addEventListener('abort', () => {
              reject(createAbortError('cancelled'));
            });
          });
        }
      },
      {
        id: 'cancel-unstarted',
        dependencies: ['cancel-inflight'],
        run: () => {
          return 'never';
        }
      }
    ];

    const scheduler = new DagScheduler(tasks, {
      failureMode: 'continue-on-error'
    });

    scheduler.subscribe((event) => {
      if (event.type === 'complete') {
        completeEvents.push(event);

        const seen = new Set(completeEvents.map((e) => e.taskId));

        if (
          seen.has('ok-task') &&
          seen.has('fail-task') &&
          seen.has('skip-task')
        ) {
          readyToAbort.resolve();
        }
      }
    });

    const runPromise = scheduler.run({ signal: controller.signal });

    await Promise.all([runningStarted.promise, readyToAbort.promise]);
    controller.abort();

    const summary = await runPromise;

    assert.equal(completeEvents.length, tasks.length);

    const byTask = new Map(completeEvents.map((event) => [event.taskId, event]));

    assert.deepEqual(byTask.get('ok-task'), {
      type: 'complete',
      taskId: 'ok-task',
      status: 'succeeded',
      attempts: 1
    });
    assert.deepEqual(byTask.get('fail-task'), {
      type: 'complete',
      taskId: 'fail-task',
      status: 'failed',
      attempts: 1
    });
    assert.deepEqual(byTask.get('skip-task'), {
      type: 'complete',
      taskId: 'skip-task',
      status: 'skipped',
      attempts: 0
    });
    assert.deepEqual(byTask.get('cancel-inflight'), {
      type: 'complete',
      taskId: 'cancel-inflight',
      status: 'cancelled',
      attempts: 1
    });
    assert.deepEqual(byTask.get('cancel-unstarted'), {
      type: 'complete',
      taskId: 'cancel-unstarted',
      status: 'cancelled',
      attempts: 0
    });

    assert.equal(summary.results['ok-task']?.status, 'succeeded');
    assert.equal(summary.results['fail-task']?.status, 'failed');
    assert.equal(summary.results['skip-task']?.status, 'skipped');
    assert.equal(summary.results['cancel-inflight']?.status, 'cancelled');
    assert.equal(summary.results['cancel-unstarted']?.status, 'cancelled');
  });

  it('stops delivering notifications after unsubscribing', async () => {
    const scheduler = new DagScheduler([
      {
        id: 'task-1',
        run: () => {
          return 'ok';
        }
      }
    ]);

    const received: LifecycleEvent[] = [];
    const unsubscribe = scheduler.subscribe((event) => {
      received.push(event);
    });

    await scheduler.run();
    assert.equal(received.length, 2);

    unsubscribe();

    await scheduler.run();
    assert.equal(received.length, 2);
  });

  it('treats repeated unsubscribe calls as idempotent without affecting other subscribers', async () => {
    const scheduler = new DagScheduler([
      {
        id: 'task-1',
        run: () => {
          return 'ok';
        }
      }
    ]);

    const firstEvents: LifecycleEvent[] = [];
    const secondEvents: LifecycleEvent[] = [];

    const unsubscribeFirst = scheduler.subscribe((event) => {
      firstEvents.push(event);
    });
    const unsubscribeSecond = scheduler.subscribe((event) => {
      secondEvents.push(event);
    });

    unsubscribeFirst();
    unsubscribeFirst();
    unsubscribeFirst();

    await scheduler.run();

    assert.equal(firstEvents.length, 0);
    assert.deepEqual(secondEvents, [
      { type: 'start', taskId: 'task-1', attempt: 1 },
      { type: 'complete', taskId: 'task-1', status: 'succeeded', attempts: 1 }
    ]);

    unsubscribeSecond();
    unsubscribeSecond();
  });

  it('safely handles unsubscribing inside a listener during emission', async () => {
    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: () => {
          return 'a';
        }
      },
      {
        id: 'b',
        dependencies: ['a'],
        run: () => {
          return 'b';
        }
      }
    ]);

    const selfUnsubEvents: LifecycleEvent[] = [];
    const peerEvents: LifecycleEvent[] = [];

    let unsubscribeSelf: () => void = () => {};
    unsubscribeSelf = scheduler.subscribe((event) => {
      selfUnsubEvents.push(event);
      unsubscribeSelf();
    });

    scheduler.subscribe((event) => {
      peerEvents.push(event);
    });

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(selfUnsubEvents, [
      { type: 'start', taskId: 'a', attempt: 1 }
    ]);
    assert.deepEqual(peerEvents, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'complete', taskId: 'a', status: 'succeeded', attempts: 1 },
      { type: 'start', taskId: 'b', attempt: 1 },
      { type: 'complete', taskId: 'b', status: 'succeeded', attempts: 1 }
    ]);
  });
});
