import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  SchedulerError,
  UnknownDependencyError,
  topologicalSort,
  validateGraph,
} from '../src/index.ts';
import type { FailureMode, RunEvent, TaskDefinition } from '../src/index.ts';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

describe('Graph validation and topologicalSort', () => {
  it('rejects empty or whitespace-only task IDs', () => {
    const emptyTask: TaskDefinition = { id: '', run: () => 1 };
    const whitespaceTask: TaskDefinition = { id: '   \t\n ', run: () => 1 };

    assert.throws(
      () => validateGraph([emptyTask]),
      (err: unknown) => {
        assert.ok(err instanceof InvalidConfigError);
        assert.ok(err instanceof SchedulerError);
        assert.equal(err.name, 'InvalidConfigError');
        assert.equal(err.field, 'id');
        return true;
      },
    );

    assert.throws(
      () => validateGraph([whitespaceTask]),
      (err: unknown) => err instanceof InvalidConfigError && err.field === 'id',
    );
  });

  it('rejects duplicate task IDs', () => {
    const tasks: TaskDefinition[] = [
      { id: 'build', run: () => 1 },
      { id: 'build', run: () => 2 },
    ];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof DuplicateTaskError);
        assert.equal(err.name, 'DuplicateTaskError');
        assert.equal(err.taskId, 'build');
        return true;
      },
    );
  });

  it('rejects unknown dependencies', () => {
    const tasks: TaskDefinition[] = [
      { id: 'a', run: () => 1 },
      { id: 'b', deps: ['missing'], run: () => 2 },
    ];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof UnknownDependencyError);
        assert.equal(err.name, 'UnknownDependencyError');
        assert.equal(err.taskId, 'b');
        assert.equal(err.dependencyId, 'missing');
        return true;
      },
    );
  });

  it('detects self-loop cycles', () => {
    const tasks: TaskDefinition[] = [{ id: 'a', deps: ['a'], run: () => 1 }];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof CycleDetectedError);
        assert.equal(err.name, 'CycleDetectedError');
        assert.deepEqual(err.cycle, ['a', 'a']);
        return true;
      },
    );
  });

  it('detects multi-node cycles and returns an ordered cycle path', () => {
    const tasks: TaskDefinition[] = [
      { id: 'root', run: () => 0 },
      { id: 'a', deps: ['b'], run: () => 1 },
      { id: 'b', deps: ['c'], run: () => 2 },
      { id: 'c', deps: ['a'], run: () => 3 },
    ];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof CycleDetectedError);
        assert.equal(err.cycle.length, 4);
        assert.equal(err.cycle[0], err.cycle[err.cycle.length - 1]);
        const uniqueNodes = new Set(err.cycle.slice(0, -1));
        assert.deepEqual(uniqueNodes, new Set(['a', 'b', 'c']));
        return true;
      },
    );
  });

  it('validates retry policies on validateGraph and addTask', () => {
    const invalidRetries = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Infinity },
      { maxRetries: Number.NaN },
      { maxRetries: 1, delayMs: -5 },
      { maxRetries: 1, delayMs: Infinity },
      { maxRetries: 1, delayMs: Number.NaN },
    ];

    for (const retry of invalidRetries) {
      assert.throws(
        () => validateGraph([{ id: 't', retry, run: () => 1 }]),
        (err: unknown) => err instanceof InvalidConfigError && err.field === 'retry',
      );

      const scheduler = new DagScheduler();
      assert.throws(
        () => scheduler.addTask({ id: 't', retry, run: () => 1 }),
        (err: unknown) => err instanceof InvalidConfigError && err.field === 'retry',
      );
    }
  });

  it('breaks ties deterministically in lexicographical order in topologicalSort', () => {
    const tasks: TaskDefinition[] = [
      { id: 'z', run: () => 'z' },
      { id: 'm', run: () => 'm' },
      { id: 'a', run: () => 'a' },
      { id: 'd', deps: ['a', 'a'], run: () => 'd' },
      { id: 'b', deps: ['a'], run: () => 'b' },
      { id: 'c', deps: ['b', 'm'], run: () => 'c' },
    ];

    const order = topologicalSort(tasks);
    assert.deepEqual(order, ['a', 'b', 'd', 'm', 'c', 'z']);
  });
});

describe('DagScheduler configuration and validation', () => {
  it('validates concurrency and failureMode options', () => {
    const invalidConcurrencies = [0, -1, 1.5, Number.NaN, -Infinity];
    for (const concurrency of invalidConcurrencies) {
      assert.throws(
        () => new DagScheduler({ concurrency }),
        (err: unknown) => err instanceof InvalidConfigError && err.field === 'concurrency',
      );
    }

    assert.throws(
      () => new DagScheduler({ failureMode: 'invalid-mode' as FailureMode }),
      (err: unknown) => err instanceof InvalidConfigError && err.field === 'failureMode',
    );
  });

  it('rejects run() with SchedulerError when graph validation fails without running any task', async () => {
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
        run: () => 2,
      });

    await assert.rejects(
      () => scheduler.run(),
      (err: unknown) => err instanceof UnknownDependencyError && err.dependencyId === 'nonexistent',
    );
    assert.equal(executed, false);
  });

  it('handles an empty scheduler run', async () => {
    const scheduler = new DagScheduler();
    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.order, []);
  });
});

describe('DagScheduler DAG execution and ctx.results', () => {
  it('executes a linear chain and passes only direct dependencies in ctx.results', async () => {
    const observedKeys = new Map<string, string[]>();
    const scheduler = new DagScheduler()
      .addTask({
        id: 'step1',
        run: (ctx) => {
          observedKeys.set(ctx.taskId, [...ctx.results.keys()]);
          return 10;
        },
      })
      .addTask({
        id: 'step2',
        deps: ['step1'],
        run: (ctx) => {
          observedKeys.set(ctx.taskId, [...ctx.results.keys()]);
          return (ctx.results.get('step1') as number) + 5;
        },
      })
      .addTask({
        id: 'step3',
        deps: ['step2'],
        run: (ctx) => {
          observedKeys.set(ctx.taskId, [...ctx.results.keys()]);
          return (ctx.results.get('step2') as number) * 2;
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['step1', 'step2', 'step3']);
    assert.equal(summary.results.get('step3')?.value, 30);
    assert.deepEqual(observedKeys.get('step1'), []);
    assert.deepEqual(observedKeys.get('step2'), ['step1']);
    assert.deepEqual(observedKeys.get('step3'), ['step2']);
  });

  it('executes a diamond and fan-out/fan-in DAG with isolated direct dep results', async () => {
    const observedFinalDeps: string[] = [];
    const scheduler = new DagScheduler()
      .addTask({ id: 'root', run: async () => 2 })
      .addTask({
        id: 'branchA',
        deps: ['root'],
        run: async (ctx) => (ctx.results.get('root') as number) * 3,
      })
      .addTask({
        id: 'branchB',
        deps: ['root'],
        run: async (ctx) => (ctx.results.get('root') as number) * 5,
      })
      .addTask({
        id: 'branchC',
        deps: ['root'],
        run: async (ctx) => (ctx.results.get('root') as number) * 7,
      })
      .addTask({
        id: 'join',
        deps: ['branchA', 'branchB', 'branchC', 'branchA'],
        run: async (ctx) => {
          observedFinalDeps.push(...ctx.results.keys());
          const a = ctx.results.get('branchA') as number;
          const b = ctx.results.get('branchB') as number;
          const c = ctx.results.get('branchC') as number;
          return a + b + c;
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.get('join')?.value, 30);
    assert.deepEqual(observedFinalDeps.sort(), ['branchA', 'branchB', 'branchC']);
    assert.equal(summary.order[0], 'root');
    assert.equal(summary.order[summary.order.length - 1], 'join');
  });
});

describe('DagScheduler concurrency and deterministic dispatch', () => {
  it('enforces the concurrency limit including during retry delays', async () => {
    let active = 0;
    let peakActive = 0;
    const scheduler = new DagScheduler({ concurrency: 2 });

    for (let i = 1; i <= 6; i += 1) {
      const id = `t${i}`;
      scheduler.addTask({
        id,
        retry: i === 1 ? { maxRetries: 1, delayMs: 25 } : undefined,
        run: async (ctx) => {
          if (ctx.attempt === 1) {
            active += 1;
            peakActive = Math.max(peakActive, active);
          }

          await sleep(15);

          if (id === 't1' && ctx.attempt === 1) {
            throw new Error('retry once');
          }

          active -= 1;
          return id;
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.ok(peakActive <= 2, `Expected peak active <= 2, got ${peakActive}`);
    assert.equal(active, 0);
  });

  it('dispatches ready tasks in lexicographical ID order', async () => {
    const startOrder: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'delta',
        run: async () => {
          startOrder.push('delta');
        },
      })
      .addTask({
        id: 'alpha',
        run: async () => {
          startOrder.push('alpha');
        },
      })
      .addTask({
        id: 'charlie',
        run: async () => {
          startOrder.push('charlie');
        },
      })
      .addTask({
        id: 'bravo',
        run: async () => {
          startOrder.push('bravo');
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(startOrder, ['alpha', 'bravo', 'charlie', 'delta']);
  });
});

describe('DagScheduler retry behavior', () => {
  it('succeeds on retry and records attempts and events', async () => {
    const events: RunEvent[] = [];
    const seenAttempts: number[] = [];

    const scheduler = new DagScheduler().addTask({
      id: 'flaky',
      retry: { maxRetries: 2, delayMs: 0 },
      run: async (ctx) => {
        seenAttempts.push(ctx.attempt);
        if (ctx.attempt < 3) {
          throw new Error(`boom-${ctx.attempt}`);
        }
        return 'ok';
      },
    });
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();
    const result = summary.results.get('flaky');

    assert.equal(summary.succeeded, true);
    assert.deepEqual(seenAttempts, [1, 2, 3]);
    assert.equal(result?.status, 'succeeded');
    assert.equal(result?.attempts, 3);
    assert.equal(result?.value, 'ok');
    assert.deepEqual(
      events.map((e) => `${e.type}:${e.taskId}:${'attempt' in e ? e.attempt : e.status}`),
      [
        'task:start:flaky:1',
        'task:retry:flaky:1',
        'task:start:flaky:2',
        'task:retry:flaky:2',
        'task:start:flaky:3',
        'task:complete:flaky:succeeded',
      ],
    );
  });

  it('fails after exhausting retries', async () => {
    const finalError = new Error('permanent failure');
    const scheduler = new DagScheduler().addTask({
      id: 'always-fail',
      retry: { maxRetries: 2, delayMs: 0 },
      run: () => {
        throw finalError;
      },
    });

    const summary = await scheduler.run();
    const result = summary.results.get('always-fail');

    assert.equal(summary.succeeded, false);
    assert.equal(result?.status, 'failed');
    assert.equal(result?.attempts, 3);
    assert.equal(result?.error, finalError);
    assert.deepEqual(summary.order, ['always-fail']);
  });

  it('respects retry delayMs', async () => {
    const timestamps: number[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'delayed',
      retry: { maxRetries: 1, delayMs: 40 },
      run: (ctx) => {
        timestamps.push(Date.now());
        if (ctx.attempt === 1) {
          throw new Error('retry me');
        }
        return 'done';
      },
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(timestamps.length, 2);
    const elapsed = timestamps[1]! - timestamps[0]!;
    assert.ok(elapsed >= 30, `Expected delay >= 30ms, got ${elapsed}ms`);
  });

  it('cancels immediately if aborted during retry delay without starting next attempt', async () => {
    const controller = new AbortController();
    let invocations = 0;

    const scheduler = new DagScheduler().addTask({
      id: 'retry-wait',
      retry: { maxRetries: 3, delayMs: 5000 },
      run: () => {
        invocations += 1;
        throw new Error('fail first');
      },
    });

    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort('stop waiting'), 15);
      }
    });

    const start = Date.now();
    const summary = await scheduler.run(controller.signal);
    const elapsed = Date.now() - start;

    assert.equal(summary.succeeded, false);
    assert.equal(invocations, 1);
    assert.equal(summary.results.get('retry-wait')?.status, 'cancelled');
    assert.equal(summary.results.get('retry-wait')?.attempts, 1);
    assert.deepEqual(summary.order, []);
    assert.ok(elapsed < 1000, `Expected quick cancellation, took ${elapsed}ms`);
  });
});

describe('DagScheduler failure modes', () => {
  it('aborts in-flight tasks, cancels pending tasks, and waits for cleanup in fail-fast mode', async () => {
    const startedA = createDeferred();
    const startedB = createDeferred();
    let bCleanedUp = false;
    let cStarted = false;
    let dStarted = false;

    const scheduler = new DagScheduler({ concurrency: 3, failureMode: 'fail-fast' })
      .addTask({
        id: 'a-fail',
        run: async () => {
          startedA.resolve();
          await startedB.promise;
          throw new Error('a failed');
        },
      })
      .addTask({
        id: 'b-inflight-reject',
        run: async (ctx) => {
          startedB.resolve();
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => {
                setTimeout(() => {
                  bCleanedUp = true;
                  reject(new Error('aborted'));
                }, 20);
              },
              { once: true },
            );
          });
        },
      })
      .addTask({
        id: 'c-inflight-resolve',
        run: async (ctx) => {
          cStarted = true;
          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => setTimeout(resolve, 10), { once: true });
          });
          return 'finished-anyway';
        },
      })
      .addTask({
        id: 'd-pending',
        deps: ['c-inflight-resolve'],
        run: () => {
          dStarted = true;
          return 'never';
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(bCleanedUp, true);
    assert.equal(cStarted, true);
    assert.equal(dStarted, false);
    assert.equal(summary.results.get('a-fail')?.status, 'failed');
    assert.equal(summary.results.get('b-inflight-reject')?.status, 'cancelled');
    assert.equal(summary.results.get('b-inflight-reject')?.attempts, 1);
    assert.equal(summary.results.get('c-inflight-resolve')?.status, 'succeeded');
    assert.equal(summary.results.get('c-inflight-resolve')?.value, 'finished-anyway');
    assert.equal(summary.results.get('d-pending')?.status, 'cancelled');
    assert.equal(summary.results.get('d-pending')?.attempts, 0);
    assert.deepEqual(summary.order, ['a-fail', 'c-inflight-resolve']);
  });

  it('skips direct and transitive dependents while independent branches succeed in continue-on-error mode', async () => {
    const completeEvents = new Map<string, number>();
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({
        id: 'fail-root',
        run: async () => {
          throw new Error('root failed');
        },
      })
      .addTask({
        id: 'fail-other',
        run: async () => {
          throw new Error('other failed');
        },
      })
      .addTask({
        id: 'child',
        deps: ['fail-root'],
        run: () => 'should not run',
      })
      .addTask({
        id: 'grandchild',
        deps: ['child', 'fail-other'],
        run: () => 'should not run',
      })
      .addTask({
        id: 'independent',
        run: async () => {
          await sleep(10);
          return 'ok';
        },
      })
      .addTask({
        id: 'independent-child',
        deps: ['independent'],
        run: (ctx) => `${ctx.results.get('independent')}-child`,
      });

    scheduler.onEvent((event) => {
      if (event.type === 'task:complete') {
        completeEvents.set(event.taskId, (completeEvents.get(event.taskId) ?? 0) + 1);
      }
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('fail-root')?.status, 'failed');
    assert.equal(summary.results.get('fail-other')?.status, 'failed');
    assert.equal(summary.results.get('child')?.status, 'skipped');
    assert.equal(summary.results.get('child')?.attempts, 0);
    assert.equal(summary.results.get('grandchild')?.status, 'skipped');
    assert.equal(summary.results.get('grandchild')?.attempts, 0);
    assert.equal(summary.results.get('independent')?.status, 'succeeded');
    assert.equal(summary.results.get('independent-child')?.status, 'succeeded');
    assert.equal(summary.results.get('independent-child')?.value, 'ok-child');

    for (const [taskId, count] of completeEvents) {
      assert.equal(count, 1, `Expected task:complete once for ${taskId}, got ${count}`);
    }
    assert.equal(completeEvents.size, 6);
  });
});

describe('DagScheduler external cancellation', () => {
  it('cancels all tasks without invoking run() when constructor signal is pre-aborted', async () => {
    const controller = new AbortController();
    controller.abort('already aborted');

    let invoked = false;
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler({ signal: controller.signal })
      .addTask({
        id: 'a',
        run: () => {
          invoked = true;
        },
      })
      .addTask({
        id: 'b',
        deps: ['a'],
        run: () => {
          invoked = true;
        },
      });
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();

    assert.equal(invoked, false);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, []);
    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 0);
    assert.equal(summary.results.get('b')?.status, 'cancelled');
    assert.equal(summary.results.get('b')?.attempts, 0);
    assert.equal(events.length, 2);
    assert.ok(events.every((e) => e.type === 'task:complete' && e.status === 'cancelled'));
  });

  it('cancels all tasks without invoking run() when run(signal) is pre-aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    let invoked = false;
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      run: () => {
        invoked = true;
      },
    });

    const summary = await scheduler.run(controller.signal);

    assert.equal(invoked, false);
    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 0);
  });

  it('aborts mid-run via run(signal) and constructor signal', async () => {
    const runController = new AbortController();
    const started = createDeferred();

    const scheduler = new DagScheduler()
      .addTask({
        id: 'slow',
        run: async (ctx) => {
          started.resolve();
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener('abort', () => reject(new Error('cancelled')), {
              once: true,
            });
          });
        },
      })
      .addTask({
        id: 'after-slow',
        deps: ['slow'],
        run: () => 'never',
      });

    const runPromise = scheduler.run(runController.signal);
    await started.promise;
    runController.abort('user cancelled');

    const summary = await runPromise;

    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('slow')?.status, 'cancelled');
    assert.equal(summary.results.get('slow')?.attempts, 1);
    assert.equal(summary.results.get('after-slow')?.status, 'cancelled');
    assert.equal(summary.results.get('after-slow')?.attempts, 0);

    // Also test mid-run abort via constructor signal.
    const ctorController = new AbortController();
    const startedCtor = createDeferred();
    const scheduler2 = new DagScheduler({ signal: ctorController.signal }).addTask({
      id: 'slow2',
      run: async (ctx) => {
        startedCtor.resolve();
        await new Promise<void>((_, reject) => {
          ctx.signal.addEventListener('abort', () => reject(new Error('ctor cancelled')), {
            once: true,
          });
        });
      },
    });

    const runPromise2 = scheduler2.run();
    await startedCtor.promise;
    ctorController.abort('ctor abort');

    const summary2 = await runPromise2;
    assert.equal(summary2.succeeded, false);
    assert.equal(summary2.results.get('slow2')?.status, 'cancelled');
  });
});

describe('DagScheduler events, reusability, and robustness', () => {
  it('supports idempotent onEvent unsubscribe and isolates throwing listeners', async () => {
    const seen: RunEvent[] = [];
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => 1 })
      .addTask({ id: 'b', deps: ['a'], run: () => 2 });

    const unsubscribe = scheduler.onEvent((event) => {
      seen.push(event);
      if (event.type === 'task:complete' && event.taskId === 'a') {
        unsubscribe();
        unsubscribe();
      }
    });

    scheduler.onEvent(() => {
      throw new Error('listener bug');
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(
      seen.map((e) => `${e.type}:${e.taskId}`),
      ['task:start:a', 'task:complete:a'],
    );
  });

  it('produces independent results across repeated and concurrent run() calls', async () => {
    let counter = 0;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'first',
        run: async () => {
          counter += 1;
          const myVal = counter;
          await sleep(5);
          return myVal;
        },
      })
      .addTask({
        id: 'second',
        deps: ['first'],
        run: (ctx) => (ctx.results.get('first') as number) * 10,
      });

    const [run1, run2] = await Promise.all([scheduler.run(), scheduler.run()]);
    const run3 = await scheduler.run();

    assert.equal(run1.succeeded, true);
    assert.equal(run2.succeeded, true);
    assert.equal(run3.succeeded, true);
    assert.equal(run1.results.get('second')?.value, (run1.results.get('first')?.value as number) * 10);
    assert.equal(run2.results.get('second')?.value, (run2.results.get('first')?.value as number) * 10);
    assert.equal(run3.results.get('second')?.value, 30);
    assert.notEqual(run1.results, run2.results);
  });

  it('handles deep graphs without stack overflow', async () => {
    const depth = 3000;
    const scheduler = new DagScheduler();
    const tasks: TaskDefinition[] = [];

    for (let i = 0; i < depth; i += 1) {
      const id = `n${String(i).padStart(4, '0')}`;
      const deps = i === 0 ? undefined : [`n${String(i - 1).padStart(4, '0')}`];
      const task: TaskDefinition = {
        id,
        deps,
        run: (ctx) => (i === 0 ? 1 : (ctx.results.get(deps![0]!) as number) + 1),
      };
      tasks.push(task);
      scheduler.addTask(task);
    }

    const sorted = topologicalSort(tasks);
    assert.equal(sorted.length, depth);
    assert.equal(sorted[0], 'n0000');
    assert.equal(sorted[depth - 1], `n${String(depth - 1).padStart(4, '0')}`);

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.get(`n${String(depth - 1).padStart(4, '0')}`)?.value, depth);
  });

  it('defends against external mutation of deps array and ctx.results', async () => {
    const deps = ['a'];
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => 42 })
      .addTask({
        id: 'b',
        deps,
        run: (ctx) => {
          (ctx.results as Map<string, unknown>).set('injected', 999);
          return ctx.results.get('a');
        },
      })
      .addTask({
        id: 'c',
        deps: ['a'],
        run: (ctx) => ctx.results.has('injected'),
      });

    deps.push('nonexistent');

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.get('b')?.value, 42);
    assert.equal(summary.results.get('c')?.value, false);
  });
});
