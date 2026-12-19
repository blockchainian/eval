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

describe('Retries', () => {
  it('succeeds on a retry attempt after sync throws and async rejections', async () => {
    const cases: readonly {
      name: string;
      fail: (attempt: number) => never | Promise<never>;
    }[] = [
      {
        name: 'sync throw',
        fail: (attempt) => {
          throw new Error(`sync boom ${attempt}`);
        },
      },
      {
        name: 'async rejection',
        fail: async (attempt) => {
          await Promise.resolve();
          throw new Error(`async boom ${attempt}`);
        },
      },
    ];

    for (const testCase of cases) {
      const seenAttempts: number[] = [];

      const scheduler = new DagScheduler([
        {
          id: 'flaky',
          retry: { maxRetries: 3 },
          run: (context) => {
            seenAttempts.push(context.attempt);
            if (context.attempt < 3) {
              return testCase.fail(context.attempt);
            }

            return `ok-via-${testCase.name}`;
          },
        },
      ]);

      const result = await scheduler.run();

      assert.equal(result.success, true, testCase.name);
      assert.deepEqual(seenAttempts, [1, 2, 3], testCase.name);
      assert.deepEqual(
        result.outcomes['flaky'],
        {
          taskId: 'flaky',
          status: 'succeeded',
          attempts: 3,
          value: `ok-via-${testCase.name}`,
        },
        testCase.name,
      );
      assert.deepEqual(result.completionOrder, ['flaky'], testCase.name);
    }
  });

  it('exhausts retries and preserves the final error', async () => {
    const cases: readonly {
      name: string;
      maxRetries?: number;
      expectedAttempts: number;
      isAsync: boolean;
    }[] = [
      {
        name: 'default policy (0 retries) sync throw',
        expectedAttempts: 1,
        isAsync: false,
      },
      {
        name: 'explicit maxRetries: 2 sync throw',
        maxRetries: 2,
        expectedAttempts: 3,
        isAsync: false,
      },
      {
        name: 'explicit maxRetries: 2 async rejection',
        maxRetries: 2,
        expectedAttempts: 3,
        isAsync: true,
      },
    ];

    for (const testCase of cases) {
      const errorsByAttempt: Error[] = [];
      const task: TaskDefinition = {
        id: 'always-fails',
        retry:
          testCase.maxRetries === undefined
            ? undefined
            : { maxRetries: testCase.maxRetries },
        run: (context) => {
          const err = new Error(`${testCase.name} attempt ${context.attempt}`);
          errorsByAttempt.push(err);

          if (testCase.isAsync) {
            return Promise.reject(err);
          }

          throw err;
        },
      };

      const scheduler = new DagScheduler([task]);
      const result = await scheduler.run();
      const finalError = errorsByAttempt[errorsByAttempt.length - 1];

      assert.equal(result.success, false, testCase.name);
      assert.equal(
        errorsByAttempt.length,
        testCase.expectedAttempts,
        testCase.name,
      );
      assert.deepEqual(
        result.outcomes['always-fails'],
        {
          taskId: 'always-fails',
          status: 'failed',
          attempts: testCase.expectedAttempts,
          error: finalError,
        },
        testCase.name,
      );
      assert.deepEqual(result.completionOrder, ['always-fails'], testCase.name);
    }
  });

  it('defaults delayMs to 0 and respects explicit retry delayMs', async () => {
    const defaultTimestamps: number[] = [];
    const defaultScheduler = new DagScheduler([
      {
        id: 'no-delay',
        retry: { maxRetries: 2 },
        run: (context) => {
          defaultTimestamps.push(performance.now());
          if (context.attempt < 3) {
            throw new Error('retry me');
          }

          return 'fast';
        },
      },
    ]);

    const defaultResult = await defaultScheduler.run();

    assert.equal(defaultResult.success, true);
    assert.equal(defaultTimestamps.length, 3);

    const delayedTimestamps: number[] = [];
    const delayMs = 40;
    const delayedScheduler = new DagScheduler([
      {
        id: 'with-delay',
        retry: { maxRetries: 2, delayMs },
        run: (context) => {
          delayedTimestamps.push(performance.now());
          if (context.attempt < 3) {
            throw new Error('retry later');
          }

          return 'delayed';
        },
      },
    ]);

    const delayedResult = await delayedScheduler.run();

    assert.equal(delayedResult.success, true);
    assert.equal(delayedTimestamps.length, 3);

    const t0 = delayedTimestamps[0];
    const t1 = delayedTimestamps[1];
    const t2 = delayedTimestamps[2];
    assert.ok(t0 !== undefined && t1 !== undefined && t2 !== undefined);
    assert.ok(
      t1 - t0 >= 30,
      `Expected >= 30ms between attempt 1 and 2, got ${t1 - t0}ms`,
    );
    assert.ok(
      t2 - t1 >= 30,
      `Expected >= 30ms between attempt 2 and 3, got ${t2 - t1}ms`,
    );
  });

  it('aborts promptly when cancelled during a retry delay without running the next attempt', async () => {
    const controller = new AbortController();
    const seenAttempts: number[] = [];

    const scheduler = new DagScheduler([
      {
        id: 'long-delay',
        retry: { maxRetries: 2, delayMs: 5000 },
        run: (context) => {
          seenAttempts.push(context.attempt);
          throw new Error('transient failure');
        },
      },
    ]);

    scheduler.subscribe((event) => {
      if (event.type === 'task:retry' && event.taskId === 'long-delay') {
        controller.abort();
      }
    });

    const startedAt = performance.now();
    const result = await scheduler.run({ signal: controller.signal });
    const elapsedMs = performance.now() - startedAt;

    assert.ok(
      elapsedMs < 500,
      `Expected cancellation during delay to finish < 500ms, got ${elapsedMs}ms`,
    );
    assert.deepEqual(seenAttempts, [1]);
    assert.equal(result.success, false);
    assert.deepEqual(result.outcomes['long-delay'], {
      taskId: 'long-delay',
      status: 'cancelled',
      attempts: 1,
    });
    assert.deepEqual(result.completionOrder, []);
  });
});

describe('Fail-fast mode', () => {
  it('cancels in-flight and unstarted tasks on failure, waits for in-flight tasks, and records accurate outcomes', async () => {
    const modes: readonly (undefined | 'fail-fast')[] = [
      undefined,
      'fail-fast',
    ];

    for (const failureMode of modes) {
      const label = failureMode ?? 'default';
      const resolverStarted = createDeferred();
      const rejecterStarted = createDeferred();
      const allowResolverFinish = createDeferred();
      const allowRejecterFinish = createDeferred();

      let resolverObservedAbortEvent = false;
      let resolverObservedAbortedFlag = false;
      let rejecterObservedAbortEvent = false;
      let rejecterObservedAbortedFlag = false;
      let resolverFinished = false;
      let rejecterFinished = false;
      let downstreamInvoked = false;
      let queuedInvoked = false;

      const finalFailureError = new Error('fatal failure');

      const scheduler = new DagScheduler(
        [
          {
            id: 'a-resolver',
            run: async (context) => {
              resolverStarted.resolve();
              await waitForAbort(context.signal);
              resolverObservedAbortEvent = true;
              resolverObservedAbortedFlag = context.signal.aborted;
              await allowResolverFinish.promise;
              resolverFinished = true;
              return 'resolved-despite-cancel';
            },
          },
          {
            id: 'b-rejecter',
            run: async (context) => {
              rejecterStarted.resolve();
              await waitForAbort(context.signal);
              rejecterObservedAbortEvent = true;
              rejecterObservedAbortedFlag = context.signal.aborted;
              await allowRejecterFinish.promise;
              rejecterFinished = true;
              throw new Error('rejected-after-cancel');
            },
          },
          {
            id: 'c-failer',
            retry: { maxRetries: 1 },
            run: async (context) => {
              if (context.attempt === 1) {
                await Promise.all([
                  resolverStarted.promise,
                  rejecterStarted.promise,
                ]);
                throw new Error('first attempt failure');
              }

              throw finalFailureError;
            },
          },
          {
            id: 'd-downstream',
            dependencies: ['a-resolver'],
            run: () => {
              downstreamInvoked = true;
              return 'should-not-run';
            },
          },
          {
            id: 'e-queued',
            run: () => {
              queuedInvoked = true;
              return 'should-not-run';
            },
          },
        ],
        {
          concurrency: 3,
          ...(failureMode !== undefined ? { failureMode } : {}),
        },
      );

      let runSettled = false;
      const runPromise = scheduler.run().then((res) => {
        runSettled = true;
        return res;
      });

      await Promise.all([resolverStarted.promise, rejecterStarted.promise]);
      await new Promise((resolve) => {
        setTimeout(resolve, 25);
      });

      assert.equal(
        runSettled,
        false,
        `${label}: run() must wait for in-flight tasks before resolving`,
      );
      assert.equal(resolverObservedAbortEvent, true, label);
      assert.equal(resolverObservedAbortedFlag, true, label);
      assert.equal(rejecterObservedAbortEvent, true, label);
      assert.equal(rejecterObservedAbortedFlag, true, label);

      allowRejecterFinish.resolve();
      allowResolverFinish.resolve();

      const result = await runPromise;

      assert.equal(resolverFinished, true, label);
      assert.equal(rejecterFinished, true, label);
      assert.equal(downstreamInvoked, false, label);
      assert.equal(queuedInvoked, false, label);
      assert.equal(result.success, false, label);

      assert.deepEqual(
        result.outcomes['c-failer'],
        {
          taskId: 'c-failer',
          status: 'failed',
          attempts: 2,
          error: finalFailureError,
        },
        label,
      );
      assert.deepEqual(
        result.outcomes['a-resolver'],
        {
          taskId: 'a-resolver',
          status: 'succeeded',
          attempts: 1,
          value: 'resolved-despite-cancel',
        },
        label,
      );
      assert.deepEqual(
        result.outcomes['b-rejecter'],
        {
          taskId: 'b-rejecter',
          status: 'cancelled',
          attempts: 1,
        },
        label,
      );
      assert.deepEqual(
        result.outcomes['d-downstream'],
        {
          taskId: 'd-downstream',
          status: 'cancelled',
          attempts: 0,
        },
        label,
      );
      assert.deepEqual(
        result.outcomes['e-queued'],
        {
          taskId: 'e-queued',
          status: 'cancelled',
          attempts: 0,
        },
        label,
      );
      assert.deepEqual(
        result.completionOrder,
        ['c-failer', 'a-resolver'],
        label,
      );
    }
  });
});

describe('Continue-on-error mode', () => {
  it('skips direct and transitive dependents while independent branches run uncancelled to completion', async () => {
    const failerFinished = createDeferred();
    const rootError = new Error('branch failed');
    const invoked: string[] = [];
    const independentAbortStates: boolean[] = [];

    const scheduler = new DagScheduler(
      [
        {
          id: 'fail-root',
          retry: { maxRetries: 1 },
          run: (context) => {
            invoked.push(`fail-root:${context.attempt}`);
            if (context.attempt === 2) {
              failerFinished.resolve();
            }

            throw rootError;
          },
        },
        {
          id: 'direct-dep',
          dependencies: ['fail-root'],
          run: () => {
            invoked.push('direct-dep');
            return 'never';
          },
        },
        {
          id: 'transitive-dep',
          dependencies: ['direct-dep'],
          run: () => {
            invoked.push('transitive-dep');
            return 'never';
          },
        },
        {
          id: 'indep-1',
          run: async (context) => {
            invoked.push('indep-1');
            await failerFinished.promise;
            await Promise.resolve();
            independentAbortStates.push(context.signal.aborted);
            return 10;
          },
        },
        {
          id: 'indep-2',
          dependencies: ['indep-1'],
          run: (context) => {
            invoked.push('indep-2');
            independentAbortStates.push(context.signal.aborted);
            return (context.dependencies['indep-1'] as number) + 5;
          },
        },
      ],
      { failureMode: 'continue-on-error' },
    );

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.deepEqual(independentAbortStates, [false, false]);
    assert.equal(invoked.includes('direct-dep'), false);
    assert.equal(invoked.includes('transitive-dep'), false);

    assert.deepEqual(result.outcomes['fail-root'], {
      taskId: 'fail-root',
      status: 'failed',
      attempts: 2,
      error: rootError,
    });
    assert.deepEqual(result.outcomes['direct-dep'], {
      taskId: 'direct-dep',
      status: 'skipped',
      attempts: 0,
    });
    assert.deepEqual(result.outcomes['transitive-dep'], {
      taskId: 'transitive-dep',
      status: 'skipped',
      attempts: 0,
    });
    assert.deepEqual(result.outcomes['indep-1'], {
      taskId: 'indep-1',
      status: 'succeeded',
      attempts: 1,
      value: 10,
    });
    assert.deepEqual(result.outcomes['indep-2'], {
      taskId: 'indep-2',
      status: 'succeeded',
      attempts: 1,
      value: 15,
    });
    assert.deepEqual(result.completionOrder, [
      'fail-root',
      'indep-1',
      'indep-2',
    ]);
  });

  it('settles a diamond dependent as skipped once when both parents fail', async () => {
    const leftError = new Error('left failed');
    const rightError = new Error('right failed');
    const events: LifecycleEvent[] = [];
    let joinInvoked = false;
    let tailInvoked = false;

    const scheduler = new DagScheduler(
      [
        {
          id: 'root',
          run: () => 'root-ok',
        },
        {
          id: 'left',
          dependencies: ['root'],
          run: () => {
            throw leftError;
          },
        },
        {
          id: 'right',
          dependencies: ['root'],
          run: async () => {
            await Promise.resolve();
            throw rightError;
          },
        },
        {
          id: 'join',
          dependencies: ['left', 'right'],
          run: () => {
            joinInvoked = true;
            return 'never';
          },
        },
        {
          id: 'tail',
          dependencies: ['join'],
          run: () => {
            tailInvoked = true;
            return 'never';
          },
        },
      ],
      { failureMode: 'continue-on-error' },
    );

    scheduler.subscribe((event) => {
      events.push(event);
    });

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.equal(joinInvoked, false);
    assert.equal(tailInvoked, false);

    assert.deepEqual(result.outcomes['root'], {
      taskId: 'root',
      status: 'succeeded',
      attempts: 1,
      value: 'root-ok',
    });
    assert.deepEqual(result.outcomes['left'], {
      taskId: 'left',
      status: 'failed',
      attempts: 1,
      error: leftError,
    });
    assert.deepEqual(result.outcomes['right'], {
      taskId: 'right',
      status: 'failed',
      attempts: 1,
      error: rightError,
    });
    assert.deepEqual(result.outcomes['join'], {
      taskId: 'join',
      status: 'skipped',
      attempts: 0,
    });
    assert.deepEqual(result.outcomes['tail'], {
      taskId: 'tail',
      status: 'skipped',
      attempts: 0,
    });
    assert.deepEqual(result.completionOrder, ['root', 'left', 'right']);

    const joinCompletions = events.filter(
      (event) => event.type === 'task:complete' && event.taskId === 'join',
    );
    const tailCompletions = events.filter(
      (event) => event.type === 'task:complete' && event.taskId === 'tail',
    );
    assert.equal(joinCompletions.length, 1);
    assert.equal(tailCompletions.length, 1);
  });
});
