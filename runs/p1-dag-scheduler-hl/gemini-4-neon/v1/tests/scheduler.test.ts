import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { LifecycleEvent, TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createDeferred<T = void>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
} {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Execution topologies and direct-only dependency outputs', () => {
  it('runs a linear graph with sync and async tasks and exposes direct dependencies only', async () => {
    const observedKeys = new Map<string, string[]>();
    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: (ctx) => {
          observedKeys.set(ctx.taskId, [...ctx.dependencies.keys()]);
          assert.equal(ctx.attempt, 1);
          return 10;
        },
      },
      {
        id: 'b',
        dependencies: ['a'],
        run: async (ctx) => {
          observedKeys.set(ctx.taskId, [...ctx.dependencies.keys()]);
          return (ctx.dependencies.get('a') as number) + 5;
        },
      },
      {
        id: 'c',
        dependencies: ['b', 'b'],
        run: (ctx) => {
          observedKeys.set(ctx.taskId, [...ctx.dependencies.keys()]);
          assert.equal(ctx.dependencies.has('a'), false);
          assert.equal(ctx.dependencies.get('a'), undefined);
          assert.throws(() => {
            (ctx.dependencies as Map<string, unknown>).set('x', 1);
          }, TypeError);
          return (ctx.dependencies.get('b') as number) * 2;
        },
      },
    ]);

    const result = await scheduler.run();
    assert.equal(result.success, true);
    assert.deepEqual(result.completionOrder, ['a', 'b', 'c']);
    assert.deepEqual(observedKeys.get('a'), []);
    assert.deepEqual(observedKeys.get('b'), ['a']);
    assert.deepEqual(observedKeys.get('c'), ['b']);

    const resC = result.results.get('c');
    assert.ok(resC && resC.status === 'succeeded');
    assert.equal(resC.value, 30);
    assert.equal(resC.attempts, 1);
  });

  it('runs diamond and fan-out/fan-in graphs excluding unrelated and transitive outputs', async () => {
    const scheduler = new DagScheduler([
      { id: 'unrelated', run: () => 'secret' },
      { id: 'root', run: () => 2 },
      {
        id: 'left',
        dependencies: ['root'],
        run: async (ctx) => {
          await delay(10);
          return (ctx.dependencies.get('root') as number) + 3;
        },
      },
      {
        id: 'right',
        dependencies: ['root'],
        run: async (ctx) => {
          await delay(5);
          return (ctx.dependencies.get('root') as number) * 4;
        },
      },
      {
        id: 'join',
        dependencies: ['left', 'right', 'left'],
        run: (ctx) => {
          assert.deepEqual([...ctx.dependencies.keys()].sort(), ['left', 'right']);
          assert.equal(ctx.dependencies.has('root'), false);
          assert.equal(ctx.dependencies.has('unrelated'), false);
          return (
            (ctx.dependencies.get('left') as number) +
            (ctx.dependencies.get('right') as number)
          );
        },
      },
    ]);

    const result = await scheduler.run();
    assert.equal(result.success, true);
    const joinRes = result.results.get('join');
    assert.ok(joinRes && joinRes.status === 'succeeded');
    assert.equal(joinRes.value, 13);
    assert.ok(result.completionOrder.indexOf('root') < result.completionOrder.indexOf('left'));
    assert.ok(result.completionOrder.indexOf('root') < result.completionOrder.indexOf('right'));
    assert.ok(result.completionOrder.indexOf('left') < result.completionOrder.indexOf('join'));
    assert.ok(result.completionOrder.indexOf('right') < result.completionOrder.indexOf('join'));
  });
});

describe('Concurrency limit and deterministic dispatch', () => {
  it('enforces concurrency limit including during retry delays', async () => {
    let active = 0;
    let peakActive = 0;
    let startedDuringRetryDelay = false;
    let inRetryDelay = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 40 },
        run: async (ctx) => {
          if (ctx.attempt === 1) {
            active += 1;
            peakActive = Math.max(peakActive, active);
            inRetryDelay = true;
            throw new Error('fail first');
          }
          inRetryDelay = false;
          await delay(10);
          active -= 1;
          return 'a-ok';
        },
      },
      {
        id: 'b',
        run: async () => {
          active += 1;
          peakActive = Math.max(peakActive, active);
          await delay(20);
          active -= 1;
          return 'b-ok';
        },
      },
      {
        id: 'c',
        run: async () => {
          if (inRetryDelay) {
            startedDuringRetryDelay = true;
          }
          active += 1;
          peakActive = Math.max(peakActive, active);
          await delay(10);
          active -= 1;
          return 'c-ok';
        },
      },
    ];

    // Concurrency = 1: while 'a' is waiting in its 40ms retry delay, 'b' and 'c' must NOT start!
    const scheduler1 = new DagScheduler(tasks, { concurrency: 1 });
    const res1 = await scheduler1.run();
    assert.equal(res1.success, true);
    assert.equal(peakActive, 1);
    assert.equal(startedDuringRetryDelay, false);

    // Concurrency = 2: peak active must not exceed 2
    active = 0;
    peakActive = 0;
    const scheduler2 = new DagScheduler(
      ['t1', 't2', 't3', 't4', 't5'].map((id) => ({
        id,
        run: async () => {
          active += 1;
          peakActive = Math.max(peakActive, active);
          await delay(15);
          active -= 1;
          return id;
        },
      })),
      { concurrency: 2 },
    );
    const res2 = await scheduler2.run();
    assert.equal(res2.success, true);
    assert.equal(peakActive, 2);
  });

  it('dispatches ready tasks in deterministic lexicographical ID order', async () => {
    const startOrder: string[] = [];
    const scheduler = new DagScheduler(
      ['z', 'm', 'a', 'B', 'a10', 'a2'].map((id) => ({
        id,
        run: async () => {
          startOrder.push(id);
          await delay(5);
          return id;
        },
      })),
      { concurrency: 2 },
    );

    const res = await scheduler.run();
    assert.equal(res.success, true);
    assert.deepEqual(startOrder, ['B', 'a', 'a10', 'a2', 'm', 'z']);
  });
});

describe('Retries', () => {
  it('succeeds on retry after sync throws and async rejections with 1-based attempt numbers', async () => {
    const attempts: number[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'flaky',
        retry: { maxRetries: 2 },
        run: (ctx) => {
          attempts.push(ctx.attempt);
          if (ctx.attempt === 1) {
            throw new Error('sync boom');
          }
          if (ctx.attempt === 2) {
            return Promise.reject(new Error('async boom'));
          }
          return 'recovered';
        },
      },
    ]);

    const result = await scheduler.run();
    assert.equal(result.success, true);
    assert.deepEqual(attempts, [1, 2, 3]);
    const taskRes = result.results.get('flaky');
    assert.ok(taskRes && taskRes.status === 'succeeded');
    assert.equal(taskRes.attempts, 3);
    assert.equal(taskRes.value, 'recovered');
  });

  it('exhausts retries and fails with the final error', async () => {
    const scheduler = new DagScheduler([
      {
        id: 'always-fails',
        retry: { maxRetries: 2, delayMs: 5 },
        run: (ctx) => {
          throw new Error(`attempt-${ctx.attempt}`);
        },
      },
    ]);

    const result = await scheduler.run();
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['always-fails']);
    const taskRes = result.results.get('always-fails');
    assert.ok(taskRes && taskRes.status === 'failed');
    assert.equal(taskRes.attempts, 3);
    assert.ok(taskRes.error instanceof Error);
    assert.equal(taskRes.error.message, 'attempt-3');
  });

  it('respects retry delay between attempts', async () => {
    const timestamps: number[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'delayed',
        retry: { maxRetries: 1, delayMs: 50 },
        run: (ctx) => {
          timestamps.push(Date.now());
          if (ctx.attempt === 1) {
            throw new Error('retry me');
          }
          return 'ok';
        },
      },
    ]);

    const result = await scheduler.run();
    assert.equal(result.success, true);
    assert.equal(timestamps.length, 2);
    assert.ok(timestamps[1]! - timestamps[0]! >= 40);
  });

  it('cancels immediately during a retry delay without waiting for the timer', async () => {
    const controller = new AbortController();
    const events: LifecycleEvent[] = [];

    const scheduler = new DagScheduler([
      {
        id: 'slow-retry',
        retry: { maxRetries: 3, delayMs: 5_000 },
        run: () => {
          throw new Error('temporary');
        },
      },
    ]);

    scheduler.subscribe((ev) => {
      events.push(ev);
      if (ev.type === 'task:retry') {
        setTimeout(() => controller.abort('stop-waiting'), 15);
      }
    });

    const start = Date.now();
    const result = await scheduler.run({ signal: controller.signal });
    const elapsed = Date.now() - start;

    assert.ok(elapsed < 1_000, `Expected quick cancellation, took ${elapsed}ms`);
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, []);
    const res = result.results.get('slow-retry');
    assert.ok(res && res.status === 'cancelled');
    assert.equal(res.attempts, 1);
    assert.equal(events.filter((e) => e.type === 'task:complete').length, 1);
  });
});

describe('Failure modes', () => {
  it('fail-fast (default): signals in-flight tasks, settles resolution vs post-cancel rejection, cancels unstarted, and waits', async () => {
    const resolveGate = createDeferred<void>();
    const rejectGate = createDeferred<void>();
    let unstartedInvoked = false;
    let inFlightObservedAbort = false;

    const scheduler = new DagScheduler([
      {
        id: 'a-fails',
        run: async () => {
          await delay(15);
          throw new Error('fatal');
        },
      },
      {
        id: 'b-resolves-after-cancel',
        run: async (ctx) => {
          ctx.signal.addEventListener('abort', () => {
            inFlightObservedAbort = true;
            setTimeout(() => resolveGate.resolve(), 20);
          });
          await resolveGate.promise;
          return 'finished-anyway';
        },
      },
      {
        id: 'c-rejects-after-cancel',
        run: async (ctx) => {
          ctx.signal.addEventListener('abort', () => {
            setTimeout(() => rejectGate.reject(new Error('aborted')), 20);
          });
          await rejectGate.promise;
          return 'never';
        },
      },
      {
        id: 'd-unstarted',
        dependencies: ['b-resolves-after-cancel'],
        run: () => {
          unstartedInvoked = true;
          return 'nope';
        },
      },
    ]);

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.equal(inFlightObservedAbort, true);
    assert.equal(unstartedInvoked, false);

    const aRes = result.results.get('a-fails');
    assert.ok(aRes && aRes.status === 'failed');
    assert.equal(aRes.attempts, 1);

    const bRes = result.results.get('b-resolves-after-cancel');
    assert.ok(bRes && bRes.status === 'succeeded');
    assert.equal(bRes.value, 'finished-anyway');
    assert.equal(bRes.attempts, 1);

    const cRes = result.results.get('c-rejects-after-cancel');
    assert.ok(cRes && cRes.status === 'cancelled');
    assert.equal(cRes.attempts, 1);

    const dRes = result.results.get('d-unstarted');
    assert.ok(dRes && dRes.status === 'cancelled');
    assert.equal(dRes.attempts, 0);

    // Only succeeded and failed tasks appear in completionOrder
    assert.deepEqual(result.completionOrder, ['a-fails', 'b-resolves-after-cancel']);
  });

  it('continue-on-error: skips direct and transitive dependents while independent branches succeed', async () => {
    const scheduler = new DagScheduler(
      [
        {
          id: 'fail-root',
          run: async () => {
            await delay(5);
            throw new Error('branch-error');
          },
        },
        {
          id: 'direct-dep',
          dependencies: ['fail-root'],
          run: () => 'never',
        },
        {
          id: 'transitive-dep',
          dependencies: ['direct-dep'],
          run: () => 'never',
        },
        {
          id: 'ok-root',
          run: async () => {
            await delay(10);
            return 'ok-1';
          },
        },
        {
          id: 'ok-child',
          dependencies: ['ok-root'],
          run: (ctx) => `${ctx.dependencies.get('ok-root')}-2`,
        },
        {
          id: 'mixed-dep',
          dependencies: ['fail-root', 'ok-root'],
          run: () => 'never',
        },
      ],
      { failureMode: 'continue-on-error' },
    );

    const completedCounts = new Map<string, number>();
    scheduler.subscribe((ev) => {
      if (ev.type === 'task:complete') {
        completedCounts.set(ev.taskId, (completedCounts.get(ev.taskId) ?? 0) + 1);
      }
    });

    const result = await scheduler.run();
    assert.equal(result.success, false);

    assert.equal(result.results.get('fail-root')?.status, 'failed');
    assert.equal(result.results.get('direct-dep')?.status, 'skipped');
    assert.equal(result.results.get('direct-dep')?.attempts, 0);
    assert.equal(result.results.get('transitive-dep')?.status, 'skipped');
    assert.equal(result.results.get('transitive-dep')?.attempts, 0);
    assert.equal(result.results.get('mixed-dep')?.status, 'skipped');
    assert.equal(result.results.get('mixed-dep')?.attempts, 0);

    const okChild = result.results.get('ok-child');
    assert.ok(okChild && okChild.status === 'succeeded');
    assert.equal(okChild.value, 'ok-1-2');

    assert.deepEqual(result.completionOrder, ['fail-root', 'ok-root', 'ok-child']);
    for (const id of result.results.keys()) {
      assert.equal(completedCounts.get(id), 1);
    }
  });
});

describe('External cancellation', () => {
  it('handles pre-aborted scheduler-level and per-run signals without invoking any task', async () => {
    let called = false;
    const configController = new AbortController();
    configController.abort('config-cancel');

    const s1 = new DagScheduler(
      [
        { id: 'a', run: () => ((called = true), 1) },
        { id: 'b', dependencies: ['a'], run: () => ((called = true), 2) },
      ],
      { signal: configController.signal },
    );

    const r1 = await s1.run();
    assert.equal(called, false);
    assert.equal(r1.success, false);
    assert.deepEqual(r1.completionOrder, []);
    assert.equal(r1.results.get('a')?.status, 'cancelled');
    assert.equal(r1.results.get('a')?.attempts, 0);
    assert.equal(r1.results.get('b')?.status, 'cancelled');
    assert.equal(r1.results.get('b')?.attempts, 0);

    const runController = new AbortController();
    runController.abort('run-cancel');
    const s2 = new DagScheduler([{ id: 'x', run: () => ((called = true), 1) }]);
    const r2 = await s2.run({ signal: runController.signal });
    assert.equal(called, false);
    assert.equal(r2.success, false);
    assert.equal(r2.results.get('x')?.status, 'cancelled');
    assert.equal(r2.results.get('x')?.attempts, 0);
  });

  it('handles mid-run cancellation via both scheduler-level and per-run signals', async () => {
    for (const mode of ['config', 'run'] as const) {
      const controller = new AbortController();
      let unstartedRan = false;
      const started = createDeferred<void>();

      const tasks: TaskDefinition[] = [
        {
          id: 'a-resolves',
          run: async (ctx) => {
            started.resolve();
            await new Promise<void>((res) => {
              ctx.signal.addEventListener('abort', () => setTimeout(res, 10), { once: true });
            });
            return 'done';
          },
        },
        {
          id: 'b-rejects',
          run: async (ctx) => {
            await new Promise<void>((_, rej) => {
              ctx.signal.addEventListener('abort', () => rej(new Error('cancelled')), {
                once: true,
              });
            });
          },
        },
        {
          id: 'c-unstarted',
          dependencies: ['a-resolves'],
          run: () => {
            unstartedRan = true;
            return 'nope';
          },
        },
      ];

      const scheduler =
        mode === 'config'
          ? new DagScheduler(tasks, { signal: controller.signal })
          : new DagScheduler(tasks);

      const runPromise =
        mode === 'run' ? scheduler.run({ signal: controller.signal }) : scheduler.run();

      await started.promise;
      controller.abort('mid-run');

      const result = await runPromise;
      assert.equal(result.success, false);
      assert.equal(unstartedRan, false);
      assert.equal(result.results.get('a-resolves')?.status, 'succeeded');
      assert.equal(result.results.get('b-rejects')?.status, 'cancelled');
      assert.equal(result.results.get('b-rejects')?.attempts, 1);
      assert.equal(result.results.get('c-unstarted')?.status, 'cancelled');
      assert.equal(result.results.get('c-unstarted')?.attempts, 0);
      assert.deepEqual(result.completionOrder, ['a-resolves']);
    }
  });
});

describe('Lifecycle notifications and unsubscribing', () => {
  it('delivers start, retry, and single completion events synchronously and supports idempotent unsubscribe', async () => {
    const events: LifecycleEvent[] = [];
    const secondEvents: LifecycleEvent[] = [];
    const syncTrace: string[] = [];

    const scheduler = new DagScheduler([
      {
        id: 't1',
        retry: { maxRetries: 1, delayMs: 0 },
        run: (ctx) => {
          syncTrace.push(`run:${ctx.attempt}`);
          if (ctx.attempt === 1) {
            throw new Error('first-fail');
          }
          return 'ok';
        },
      },
    ]);

    const unsub1 = scheduler.subscribe((ev) => {
      events.push(ev);
      if (ev.type === 'task:start') {
        syncTrace.push(`start:${ev.attempt}`);
      }
    });
    const unsub2 = scheduler.subscribe((ev) => {
      secondEvents.push(ev);
      if (ev.type === 'task:start') {
        // Idempotent unsubscribe inside listener
        unsub2();
        unsub2();
      }
    });

    const result = await scheduler.run();
    assert.equal(result.success, true);

    // Verify synchronous delivery order: start before run
    assert.deepEqual(syncTrace, ['start:1', 'run:1', 'start:2', 'run:2']);

    assert.equal(events.length, 4);
    assert.deepEqual(events[0], { type: 'task:start', taskId: 't1', attempt: 1 });
    assert.equal(events[1]!.type, 'task:retry');
    if (events[1]!.type === 'task:retry') {
      assert.equal(events[1]!.taskId, 't1');
      assert.equal(events[1]!.attempt, 1);
      assert.ok(events[1]!.error instanceof Error);
      assert.equal(events[1]!.error.message, 'first-fail');
    }
    assert.deepEqual(events[2], { type: 'task:start', taskId: 't1', attempt: 2 });
    assert.deepEqual(events[3], {
      type: 'task:complete',
      taskId: 't1',
      status: 'succeeded',
      attempts: 2,
    });

    // Second subscriber only received the very first event
    assert.equal(secondEvents.length, 1);

    // Unsubscribe first listener idempotently and run again
    unsub1();
    unsub1();
    const prevCount = events.length;
    await scheduler.run();
    assert.equal(events.length, prevCount);
  });
});

describe('Reusability and immutability', () => {
  it('runs multiple independent executions without mutating original task definitions', async () => {
    let counter = 0;
    const deps = ['a', 'a'];
    const retry = { maxRetries: 1, delayMs: 0 };
    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        run: async () => {
          const val = ++counter;
          await delay(5);
          return val;
        },
      },
      {
        id: 'b',
        dependencies: deps,
        retry,
        run: (ctx) => (ctx.dependencies.get('a') as number) * 10,
      },
    ];

    const scheduler = new DagScheduler(tasks);

    // Mutate caller inputs after construction
    deps.push('nonexistent');
    retry.maxRetries = -99;
    tasks.push({ id: 'extra', run: () => 0 });

    const [r1, r2] = await Promise.all([scheduler.run(), scheduler.run()]);
    assert.equal(r1.success, true);
    assert.equal(r2.success, true);
    assert.equal(r1.results.size, 2);
    assert.equal(r2.results.size, 2);

    const b1 = r1.results.get('b');
    const b2 = r2.results.get('b');
    assert.ok(b1 && b1.status === 'succeeded');
    assert.ok(b2 && b2.status === 'succeeded');
    assert.notEqual(b1.value, b2.value);

    // Subsequent sequential run still works cleanly
    const r3 = await scheduler.run();
    assert.equal(r3.success, true);
    const b3 = r3.results.get('b');
    assert.ok(b3 && b3.status === 'succeeded');
    assert.equal(b3.value, 30);
  });
});
