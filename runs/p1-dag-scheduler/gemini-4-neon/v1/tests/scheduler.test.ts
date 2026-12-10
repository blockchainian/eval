import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  SchedulerError,
  topologicalSort,
  UnknownDependencyError,
  validateGraph,
} from '../src/index.ts';
import type { FailureMode, RunEvent, TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createDeferred<T = void>(): {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
} {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Errors hierarchy', () => {
  it('sets exact class names and inheritance', () => {
    const base = new SchedulerError('base');
    assert.equal(base.name, 'SchedulerError');
    assert.ok(base instanceof Error);

    const dup = new DuplicateTaskError('a');
    assert.equal(dup.name, 'DuplicateTaskError');
    assert.equal(dup.taskId, 'a');
    assert.ok(dup instanceof SchedulerError);

    const unk = new UnknownDependencyError('a', 'b');
    assert.equal(unk.name, 'UnknownDependencyError');
    assert.equal(unk.taskId, 'a');
    assert.equal(unk.dependencyId, 'b');
    assert.ok(unk instanceof SchedulerError);

    const cyc = new CycleDetectedError(['a', 'b', 'a']);
    assert.equal(cyc.name, 'CycleDetectedError');
    assert.deepEqual(cyc.cycle, ['a', 'b', 'a']);
    assert.ok(cyc instanceof SchedulerError);

    const cfg = new InvalidConfigError('concurrency', 'bad value');
    assert.equal(cfg.name, 'InvalidConfigError');
    assert.equal(cfg.field, 'concurrency');
    assert.ok(cfg instanceof SchedulerError);
  });
});

describe('Graph validation and topologicalSort', () => {
  it('rejects empty or whitespace-only task IDs', () => {
    assert.throws(
      () => validateGraph([{ id: '', run: () => 1 }]),
      (err: unknown) => err instanceof InvalidConfigError && err.field === 'id',
    );
    assert.throws(
      () => validateGraph([{ id: '   ', run: () => 1 }]),
      (err: unknown) => err instanceof InvalidConfigError && err.field === 'id',
    );

    const scheduler = new DagScheduler();
    assert.throws(
      () => scheduler.addTask({ id: '\t\n', run: () => 1 }),
      (err: unknown) => err instanceof InvalidConfigError && err.field === 'id',
    );
  });

  it('rejects duplicate task IDs', () => {
    assert.throws(
      () =>
        validateGraph([
          { id: 'a', run: () => 1 },
          { id: 'a', run: () => 2 },
        ]),
      (err: unknown) => err instanceof DuplicateTaskError && err.taskId === 'a',
    );

    const scheduler = new DagScheduler();
    scheduler.addTask({ id: 'a', run: () => 1 });
    assert.throws(
      () => scheduler.addTask({ id: 'a', run: () => 2 }),
      (err: unknown) => err instanceof DuplicateTaskError && err.taskId === 'a',
    );
  });

  it('rejects unknown dependencies', () => {
    assert.throws(
      () => validateGraph([{ id: 'a', deps: ['missing'], run: () => 1 }]),
      (err: unknown) =>
        err instanceof UnknownDependencyError &&
        err.taskId === 'a' &&
        err.dependencyId === 'missing',
    );
  });

  it('detects self-loop cycles', () => {
    assert.throws(
      () => validateGraph([{ id: 'a', deps: ['a'], run: () => 1 }]),
      (err: unknown) => {
        if (!(err instanceof CycleDetectedError)) return false;
        assert.deepEqual(err.cycle, ['a', 'a']);
        return true;
      },
    );
  });

  it('detects multi-node cycles and returns exact cycle sequence', () => {
    const tasks: TaskDefinition[] = [
      { id: 'root', deps: ['a'], run: () => 0 },
      { id: 'a', deps: ['b'], run: () => 1 },
      { id: 'b', deps: ['c'], run: () => 2 },
      { id: 'c', deps: ['a'], run: () => 3 },
    ];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        if (!(err instanceof CycleDetectedError)) return false;
        assert.equal(err.cycle[0], err.cycle[err.cycle.length - 1]);
        assert.equal(err.cycle.length, 4);
        assert.ok(!err.cycle.includes('root'));
        assert.deepEqual(err.cycle, ['a', 'b', 'c', 'a']);
        return true;
      },
    );
  });

  it('validates retry policy fields', () => {
    const invalidRetries = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Number.NaN },
      { maxRetries: Infinity },
      { maxRetries: 1, delayMs: -10 },
      { maxRetries: 1, delayMs: Number.NaN },
      { maxRetries: 1, delayMs: Infinity },
    ];

    for (const retry of invalidRetries) {
      assert.throws(
        () => validateGraph([{ id: 'a', retry, run: () => 1 }]),
        (err: unknown) => err instanceof InvalidConfigError && err.field === 'retry',
      );

      const scheduler = new DagScheduler();
      assert.throws(
        () => scheduler.addTask({ id: 'a', retry, run: () => 1 }),
        (err: unknown) => err instanceof InvalidConfigError && err.field === 'retry',
      );
    }

    // Valid edge values: 0 retries, 0 delay
    validateGraph([{ id: 'a', retry: { maxRetries: 0, delayMs: 0 }, run: () => 1 }]);
  });

  it('validates constructor options (concurrency and failureMode)', () => {
    const invalidConcurrencies = [0, -1, 1.5, Number.NaN, -Infinity];
    for (const concurrency of invalidConcurrencies) {
      assert.throws(
        () => new DagScheduler({ concurrency }),
        (err: unknown) => err instanceof InvalidConfigError && err.field === 'concurrency',
      );
    }

    assert.throws(
      () => new DagScheduler({ failureMode: 'invalid' as FailureMode }),
      (err: unknown) => err instanceof InvalidConfigError && err.field === 'failureMode',
    );

    // Valid options
    assert.ok(new DagScheduler({ concurrency: Infinity }));
    assert.ok(new DagScheduler({ concurrency: 1, failureMode: 'continue-on-error' }));
  });

  it('performs deterministic topologicalSort with lexicographical tie-breaking', () => {
    assert.deepEqual(topologicalSort([]), []);

    const tasks: TaskDefinition[] = [
      { id: 'd', deps: ['b', 'c'], run: () => 0 },
      { id: 'c', deps: ['a'], run: () => 0 },
      { id: 'b', deps: ['a', 'a'], run: () => 0 },
      { id: 'z', run: () => 0 },
      { id: 'a', run: () => 0 },
      { id: 'm', deps: ['b'], run: () => 0 },
    ];

    // Step-by-step ready set:
    // {a, z} -> pick a -> unlocks b, c -> {b, c, z}
    // pick b -> unlocks m -> {c, m, z}
    // pick c -> unlocks d -> {d, m, z}
    // pick d -> {m, z} -> pick m -> pick z
    assert.deepEqual(topologicalSort(tasks), ['a', 'b', 'c', 'd', 'm', 'z']);
  });

  it('rejects run() without executing any tasks when graph validation fails', async () => {
    let executed = false;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run: () => {
          executed = true;
          return 1;
        },
      })
      .addTask({
        id: 'b',
        deps: ['nonexistent'],
        run: () => {
          executed = true;
          return 2;
        },
      });

    await assert.rejects(
      () => scheduler.run(),
      (err: unknown) =>
        err instanceof UnknownDependencyError &&
        err.taskId === 'b' &&
        err.dependencyId === 'nonexistent',
    );
    assert.equal(executed, false);
  });
});

describe('DagScheduler execution', () => {
  it('handles an empty scheduler', async () => {
    const scheduler = new DagScheduler();
    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.order, []);
  });

  it('executes linear, diamond, and fan-out/fan-in DAGs and passes only direct deps in ctx.results', async () => {
    const seenKeys = new Map<string, string[]>();

    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run: (ctx) => {
          seenKeys.set('a', [...ctx.results.keys()]);
          return 10;
        },
      })
      .addTask({
        id: 'b',
        deps: ['a', 'a'], // duplicate dep should be deduplicated
        run: async (ctx) => {
          seenKeys.set('b', [...ctx.results.keys()]);
          return (ctx.results.get('a') as number) + 5;
        },
      })
      .addTask({
        id: 'c',
        deps: ['a'],
        run: async (ctx) => {
          seenKeys.set('c', [...ctx.results.keys()]);
          return undefined;
        },
      })
      .addTask({
        id: 'd',
        deps: ['b', 'c'],
        run: (ctx) => {
          seenKeys.set('d', [...ctx.results.keys()].sort());
          assert.equal(ctx.results.has('a'), false);
          assert.equal(ctx.results.has('c'), true);
          assert.equal(ctx.results.get('c'), undefined);
          return (ctx.results.get('b') as number) * 2;
        },
      });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.size, 4);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, value: 10 });
    assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'succeeded', attempts: 1, value: 15 });
    assert.deepEqual(summary.results.get('c'), {
      id: 'c',
      status: 'succeeded',
      attempts: 1,
      value: undefined,
    });
    assert.deepEqual(summary.results.get('d'), { id: 'd', status: 'succeeded', attempts: 1, value: 30 });

    assert.deepEqual(seenKeys.get('a'), []);
    assert.deepEqual(seenKeys.get('b'), ['a']);
    assert.deepEqual(seenKeys.get('c'), ['a']);
    assert.deepEqual(seenKeys.get('d'), ['b', 'c']);

    assert.equal(summary.order[0], 'a');
    assert.equal(summary.order[summary.order.length - 1], 'd');
    assert.equal(summary.order.length, 4);
  });

  it('enforces concurrency limit including retry delays', async () => {
    let active = 0;
    let peak = 0;

    const scheduler = new DagScheduler({ concurrency: 2 });
    for (const id of ['t1', 't2', 't3', 't4', 't5']) {
      scheduler.addTask({
        id,
        retry: id === 't1' ? { maxRetries: 1, delayMs: 25 } : undefined,
        run: async (ctx) => {
          if (ctx.attempt === 1) {
            active += 1;
            peak = Math.max(peak, active);
          }
          await delay(15);
          if (id === 't1' && ctx.attempt === 1) {
            throw new Error('transient');
          }
          active -= 1;
          return id;
        },
      });
    }

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.equal(peak, 2);
    assert.equal(active, 0);
  });

  it('dispatches ready tasks in deterministic lexicographical order', async () => {
    const startOrder: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 });

    for (const id of ['delta', 'alpha', 'charlie', 'bravo']) {
      scheduler.addTask({
        id,
        run: async () => {
          startOrder.push(id);
          await delay(5);
          return id;
        },
      });
    }

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(startOrder, ['alpha', 'bravo', 'charlie', 'delta']);
    assert.deepEqual(summary.order, ['alpha', 'bravo', 'charlie', 'delta']);
  });
});

describe('Retries', () => {
  it('retries failed attempts and succeeds within maxRetries', async () => {
    const attemptsSeen: number[] = [];
    const events: RunEvent[] = [];

    const scheduler = new DagScheduler();
    scheduler.onEvent((e) => events.push(e));
    scheduler.addTask({
      id: 'flaky',
      retry: { maxRetries: 2, delayMs: 15 },
      run: async (ctx) => {
        attemptsSeen.push(ctx.attempt);
        if (ctx.attempt < 3) {
          throw new Error(`fail-${ctx.attempt}`);
        }
        return 'ok';
      },
    });

    const startTime = Date.now();
    const summary = await scheduler.run();
    const elapsed = Date.now() - startTime;

    assert.equal(summary.succeeded, true);
    assert.deepEqual(attemptsSeen, [1, 2, 3]);
    assert.ok(elapsed >= 25, `Expected retry delays >= 25ms, got ${elapsed}ms`);
    assert.deepEqual(summary.results.get('flaky'), {
      id: 'flaky',
      status: 'succeeded',
      attempts: 3,
      value: 'ok',
    });

    assert.deepEqual(
      events.map((e) => e.type),
      ['task:start', 'task:retry', 'task:start', 'task:retry', 'task:start', 'task:complete'],
    );
    assert.equal(events[1]?.type === 'task:retry' && events[1].attempt, 1);
    assert.equal(events[3]?.type === 'task:retry' && events[3].attempt, 2);
  });

  it('fails after exhausting retries', async () => {
    const boom = new Error('permanent');
    const scheduler = new DagScheduler().addTask({
      id: 'bad',
      retry: { maxRetries: 2, delayMs: 0 },
      run: () => {
        throw boom;
      },
    });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.results.get('bad'), {
      id: 'bad',
      status: 'failed',
      attempts: 3,
      error: boom,
    });
    assert.deepEqual(summary.order, ['bad']);
  });

  it('cancels immediately if aborted during retry delay', async () => {
    const controller = new AbortController();
    const events: RunEvent[] = [];
    let invocations = 0;

    const scheduler = new DagScheduler().addTask({
      id: 'slow-retry',
      retry: { maxRetries: 3, delayMs: 5000 },
      run: () => {
        invocations += 1;
        throw new Error('fail once');
      },
    });

    scheduler.onEvent((e) => {
      events.push(e);
      if (e.type === 'task:retry') {
        setTimeout(() => controller.abort(), 15);
      }
    });

    const startTime = Date.now();
    const summary = await scheduler.run(controller.signal);
    const elapsed = Date.now() - startTime;

    assert.equal(summary.succeeded, false);
    assert.equal(invocations, 1);
    assert.ok(elapsed < 1000, `Expected quick cancellation, took ${elapsed}ms`);
    assert.deepEqual(summary.results.get('slow-retry'), {
      id: 'slow-retry',
      status: 'cancelled',
      attempts: 1,
    });
    assert.deepEqual(summary.order, []);
    assert.deepEqual(
      events.map((e) => e.type),
      ['task:start', 'task:retry', 'task:complete'],
    );
  });
});

describe('Failure modes', () => {
  it('fail-fast aborts in-flight tasks, cancels pending tasks, and waits for cleanup', async () => {
    const failError = new Error('kaboom');
    const inflightStarted = createDeferred<void>();
    const inflightFinish = createDeferred<void>();
    let inflightSawAbort = false;
    let inflightCleanedUp = false;
    let pendingRan = false;

    const scheduler = new DagScheduler({ failureMode: 'fail-fast' })
      .addTask({
        id: 'a-fail',
        run: async () => {
          await inflightStarted.promise;
          throw failError;
        },
      })
      .addTask({
        id: 'b-inflight-reject',
        run: async (ctx) => {
          inflightStarted.resolve();
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener('abort', () => {
              inflightSawAbort = true;
              setTimeout(() => {
                inflightCleanedUp = true;
                reject(new Error('aborted'));
              }, 20);
            });
          });
        },
      })
      .addTask({
        id: 'c-inflight-resolve',
        run: async (ctx) => {
          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => {
              setTimeout(() => {
                inflightFinish.resolve();
                resolve();
              }, 15);
            });
          });
          return 'finished-anyway';
        },
      })
      .addTask({
        id: 'd-pending',
        deps: ['c-inflight-resolve'],
        run: () => {
          pendingRan = true;
          return 'never';
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(inflightSawAbort, true);
    assert.equal(inflightCleanedUp, true);
    assert.equal(pendingRan, false);

    assert.deepEqual(summary.results.get('a-fail'), {
      id: 'a-fail',
      status: 'failed',
      attempts: 1,
      error: failError,
    });
    assert.deepEqual(summary.results.get('b-inflight-reject'), {
      id: 'b-inflight-reject',
      status: 'cancelled',
      attempts: 1,
    });
    assert.deepEqual(summary.results.get('c-inflight-resolve'), {
      id: 'c-inflight-resolve',
      status: 'succeeded',
      attempts: 1,
      value: 'finished-anyway',
    });
    assert.deepEqual(summary.results.get('d-pending'), {
      id: 'd-pending',
      status: 'cancelled',
      attempts: 0,
    });
    assert.deepEqual(summary.order, ['a-fail', 'c-inflight-resolve']);
  });

  it('continue-on-error skips direct and transitive dependents while independent branches succeed', async () => {
    const errA = new Error('fail A');
    const errB = new Error('fail B');
    const events: RunEvent[] = [];

    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({
        id: 'a',
        run: async () => {
          await delay(5);
          throw errA;
        },
      })
      .addTask({
        id: 'b',
        run: async () => {
          await delay(15);
          throw errB;
        },
      })
      .addTask({
        id: 'c-dep-a',
        deps: ['a'],
        run: () => 'never',
      })
      .addTask({
        id: 'd-dep-ab',
        deps: ['a', 'b'],
        run: () => 'never',
      })
      .addTask({
        id: 'e-transitive',
        deps: ['c-dep-a'],
        run: () => 'never',
      })
      .addTask({
        id: 'f-independent',
        run: async () => {
          await delay(10);
          return 'ok-f';
        },
      })
      .addTask({
        id: 'g-dep-f',
        deps: ['f-independent'],
        run: (ctx) => `${ctx.results.get('f-independent')}-g`,
      });

    scheduler.onEvent((e) => events.push(e));
    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('a')?.status, 'failed');
    assert.equal(summary.results.get('b')?.status, 'failed');
    assert.deepEqual(summary.results.get('c-dep-a'), { id: 'c-dep-a', status: 'skipped', attempts: 0 });
    assert.deepEqual(summary.results.get('d-dep-ab'), { id: 'd-dep-ab', status: 'skipped', attempts: 0 });
    assert.deepEqual(summary.results.get('e-transitive'), {
      id: 'e-transitive',
      status: 'skipped',
      attempts: 0,
    });
    assert.deepEqual(summary.results.get('f-independent'), {
      id: 'f-independent',
      status: 'succeeded',
      attempts: 1,
      value: 'ok-f',
    });
    assert.deepEqual(summary.results.get('g-dep-f'), {
      id: 'g-dep-f',
      status: 'succeeded',
      attempts: 1,
      value: 'ok-f-g',
    });

    // Only succeeded and failed tasks appear in order
    assert.deepEqual(new Set(summary.order), new Set(['a', 'b', 'f-independent', 'g-dep-f']));
    assert.equal(summary.order.length, 4);

    // task:complete emitted exactly once per task
    const completeCounts = new Map<string, number>();
    for (const e of events) {
      if (e.type === 'task:complete') {
        completeCounts.set(e.taskId, (completeCounts.get(e.taskId) ?? 0) + 1);
      }
    }
    assert.equal(completeCounts.size, 7);
    for (const count of completeCounts.values()) {
      assert.equal(count, 1);
    }
  });
});

describe('External cancellation', () => {
  it('handles pre-aborted constructor signal and run signal without invoking any task', async () => {
    for (const source of ['constructor', 'run'] as const) {
      const controller = new AbortController();
      controller.abort();

      let ran = false;
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler(
        source === 'constructor' ? { signal: controller.signal } : undefined,
      )
        .addTask({
          id: 'b',
          deps: ['a'],
          run: () => {
            ran = true;
          },
        })
        .addTask({
          id: 'a',
          run: () => {
            ran = true;
          },
        });

      scheduler.onEvent((e) => events.push(e));
      const summary = await scheduler.run(source === 'run' ? controller.signal : undefined);

      assert.equal(ran, false);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
      assert.deepEqual(events, [
        { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
        { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
      ]);
    }
  });

  it('handles mid-run abort via constructor signal and run signal', async () => {
    for (const source of ['constructor', 'run'] as const) {
      const controller = new AbortController();
      const started = createDeferred<void>();

      const scheduler = new DagScheduler(
        source === 'constructor' ? { signal: controller.signal } : undefined,
      )
        .addTask({
          id: 'a',
          run: async (ctx) => {
            started.resolve();
            await new Promise<void>((_, reject) => {
              ctx.signal.addEventListener('abort', () => reject(new Error('stopped')));
            });
          },
        })
        .addTask({
          id: 'b',
          deps: ['a'],
          run: () => 'never',
        });

      const runPromise = scheduler.run(source === 'run' ? controller.signal : undefined);
      await started.promise;
      controller.abort();

      const summary = await runPromise;
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
      assert.deepEqual(summary.order, []);
    }
  });
});

describe('Events and reusability', () => {
  it('supports onEvent unsubscribe idempotently', async () => {
    const events1: RunEvent[] = [];
    const events2: RunEvent[] = [];

    const scheduler = new DagScheduler().addTask({
      id: 'a',
      run: () => 42,
    });

    const unsub1 = scheduler.onEvent((e) => events1.push(e));
    scheduler.onEvent((e) => events2.push(e));

    unsub1();
    unsub1(); // idempotent

    await scheduler.run();

    assert.equal(events1.length, 0);
    assert.deepEqual(events2, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('allows calling run() multiple times independently without mutating definitions', async () => {
    let counter = 0;
    const taskA: TaskDefinition<number> = {
      id: 'a',
      run: async () => {
        await delay(5);
        counter += 1;
        return counter;
      },
    };
    const taskB: TaskDefinition<number> = {
      id: 'b',
      deps: ['a'],
      run: (ctx) => (ctx.results.get('a') as number) * 10,
    };

    const scheduler = new DagScheduler().addTask(taskA).addTask(taskB);

    const [run1, run2] = await Promise.all([scheduler.run(), scheduler.run()]);
    assert.equal(run1.succeeded, true);
    assert.equal(run2.succeeded, true);
    assert.notEqual(run1.results.get('a')?.value, run2.results.get('a')?.value);
    assert.equal(run1.results.get('b')?.value, (run1.results.get('a')?.value as number) * 10);
    assert.equal(run2.results.get('b')?.value, (run2.results.get('a')?.value as number) * 10);

    const run3 = await scheduler.run();
    assert.equal(run3.succeeded, true);
    assert.equal(run3.results.get('a')?.value, 3);
    assert.equal(run3.results.get('b')?.value, 30);
  });
});
