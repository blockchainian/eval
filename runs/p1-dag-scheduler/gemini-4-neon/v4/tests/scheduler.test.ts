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
import type { RunEvent, TaskDefinition } from '../src/index.ts';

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

function createNoopTask(id: string, deps?: readonly string[]): TaskDefinition<string> {
  return {
    id,
    deps,
    run: () => id,
  };
}

describe('Graph validation and topological sort', () => {
  it('rejects empty or whitespace-only task IDs', () => {
    for (const invalidId of ['', '   ', '\t\n']) {
      assert.throws(
        () => validateGraph([createNoopTask(invalidId)]),
        (error: unknown) => {
          assert.ok(error instanceof InvalidConfigError);
          assert.ok(error instanceof SchedulerError);
          assert.equal(error.name, 'InvalidConfigError');
          assert.equal(error.field, 'id');
          return true;
        },
      );
    }
  });

  it('rejects duplicate task IDs', () => {
    assert.throws(
      () => validateGraph([createNoopTask('build'), createNoopTask('build')]),
      (error: unknown) => {
        assert.ok(error instanceof DuplicateTaskError);
        assert.equal(error.name, 'DuplicateTaskError');
        assert.equal(error.taskId, 'build');
        return true;
      },
    );
  });

  it('rejects unknown dependencies', () => {
    assert.throws(
      () => validateGraph([createNoopTask('deploy', ['missing-build'])]),
      (error: unknown) => {
        assert.ok(error instanceof UnknownDependencyError);
        assert.equal(error.name, 'UnknownDependencyError');
        assert.equal(error.taskId, 'deploy');
        assert.equal(error.dependencyId, 'missing-build');
        return true;
      },
    );
  });

  it('rejects self-loop dependencies with exact cycle path', () => {
    assert.throws(
      () => validateGraph([createNoopTask('loop', ['loop'])]),
      (error: unknown) => {
        assert.ok(error instanceof CycleDetectedError);
        assert.equal(error.name, 'CycleDetectedError');
        assert.deepEqual(error.cycle, ['loop', 'loop']);
        return true;
      },
    );
  });

  it('rejects multi-node cycles with ordered start-to-start cycle path', () => {
    const tasks = [
      createNoopTask('entry', ['a']),
      createNoopTask('a', ['b']),
      createNoopTask('b', ['c']),
      createNoopTask('c', ['a']),
    ];

    assert.throws(
      () => validateGraph(tasks),
      (error: unknown) => {
        assert.ok(error instanceof CycleDetectedError);
        assert.equal(error.name, 'CycleDetectedError');
        assert.equal(error.cycle.length, 4);
        assert.equal(error.cycle[0], error.cycle[error.cycle.length - 1]);
        assert.deepEqual(error.cycle, ['a', 'b', 'c', 'a']);
        return true;
      },
    );
  });

  it('rejects invalid retry policies', () => {
    const invalidPolicies = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Number.NaN },
      { maxRetries: Infinity },
      { maxRetries: 1, delayMs: -5 },
      { maxRetries: 1, delayMs: Number.NaN },
      { maxRetries: 1, delayMs: Infinity },
    ];

    for (const retry of invalidPolicies) {
      assert.throws(
        () => validateGraph([{ id: 'task', retry, run: () => 'ok' }]),
        (error: unknown) => {
          assert.ok(error instanceof InvalidConfigError);
          assert.equal(error.field, 'retry');
          return true;
        },
      );
    }
  });

  it('produces deterministic lexicographical tie-breaking in topologicalSort', () => {
    const tasks = [
      createNoopTask('z'),
      createNoopTask('m'),
      createNoopTask('a'),
      createNoopTask('d', ['a', 'z']),
      createNoopTask('b', ['a']),
      createNoopTask('c', ['a']),
    ];

    const sorted = topologicalSort(tasks);
    assert.deepEqual(sorted, ['a', 'b', 'c', 'm', 'z', 'd']);
  });

  it('handles duplicate entries in task deps during topologicalSort', () => {
    const tasks = [
      createNoopTask('parent'),
      createNoopTask('child', ['parent', 'parent']),
    ];

    const sorted = topologicalSort(tasks);
    assert.deepEqual(sorted, ['parent', 'child']);
  });

  it('validates and sorts deep chains without exhausting the call stack', () => {
    const depth = 5000;
    const tasks: TaskDefinition<number>[] = [];

    for (let index = 0; index < depth; index += 1) {
      const id = `t${String(index).padStart(5, '0')}`;
      const deps = index === 0 ? [] : [`t${String(index - 1).padStart(5, '0')}`];
      tasks.push({ id, deps, run: () => index });
    }

    const sorted = topologicalSort(tasks);
    assert.equal(sorted.length, depth);
    assert.equal(sorted[0], 't00000');
    assert.equal(sorted[depth - 1], 't04999');
  });
});

describe('DagScheduler configuration and registration', () => {
  it('rejects invalid concurrency values', () => {
    const invalidValues = [0, -1, 1.5, Number.NaN, -Infinity];

    for (const concurrency of invalidValues) {
      assert.throws(
        () => new DagScheduler({ concurrency }),
        (error: unknown) => {
          assert.ok(error instanceof InvalidConfigError);
          assert.equal(error.field, 'concurrency');
          return true;
        },
      );
    }
  });

  it('rejects invalid failureMode values', () => {
    assert.throws(
      () => new DagScheduler({ failureMode: 'unknown-mode' as 'fail-fast' }),
      (error: unknown) => {
        assert.ok(error instanceof InvalidConfigError);
        assert.equal(error.field, 'failureMode');
        return true;
      },
    );
  });

  it('validates task ID, duplicates, and retry policy on addTask and supports chaining', () => {
    const scheduler = new DagScheduler();
    const returned = scheduler.addTask(createNoopTask('first'));
    assert.equal(returned, scheduler);

    assert.throws(
      () => scheduler.addTask(createNoopTask('  ')),
      (error: unknown) => error instanceof InvalidConfigError && error.field === 'id',
    );

    assert.throws(
      () => scheduler.addTask(createNoopTask('first')),
      (error: unknown) => error instanceof DuplicateTaskError && error.taskId === 'first',
    );

    assert.throws(
      () => scheduler.addTask({ id: 'bad-retry', retry: { maxRetries: -1 }, run: () => 1 }),
      (error: unknown) => error instanceof InvalidConfigError && error.field === 'retry',
    );
  });

  it('rejects run() on invalid graph without executing any task', async () => {
    let executed = false;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        deps: ['b'],
        run: () => {
          executed = true;
          return 'a';
        },
      })
      .addTask({
        id: 'b',
        deps: ['a'],
        run: () => {
          executed = true;
          return 'b';
        },
      });

    await assert.rejects(
      () => scheduler.run(),
      (error: unknown) => error instanceof CycleDetectedError,
    );
    assert.equal(executed, false);
  });
});

describe('DagScheduler execution and dependency resolution', () => {
  it('resolves immediately for an empty scheduler', async () => {
    const scheduler = new DagScheduler();
    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.order, []);
  });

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
        deps: ['step1', 'step1'],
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

  it('executes a diamond DAG and aggregates direct dependency results', async () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'root', run: () => 2 })
      .addTask({
        id: 'left',
        deps: ['root'],
        run: async (ctx) => (ctx.results.get('root') as number) + 3,
      })
      .addTask({
        id: 'right',
        deps: ['root'],
        run: async (ctx) => (ctx.results.get('root') as number) * 4,
      })
      .addTask({
        id: 'join',
        deps: ['left', 'right'],
        run: (ctx) => {
          assert.equal(ctx.results.has('root'), false);
          return (ctx.results.get('left') as number) + (ctx.results.get('right') as number);
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.order[0], 'root');
    assert.equal(summary.order[3], 'join');
    assert.equal(summary.results.get('join')?.value, 13);
  });

  it('executes a fan-out/fan-in DAG correctly', async () => {
    const scheduler = new DagScheduler().addTask({ id: 'source', run: () => 'seed' });

    const workerIds = ['w1', 'w2', 'w3', 'w4'];
    for (const workerId of workerIds) {
      scheduler.addTask({
        id: workerId,
        deps: ['source'],
        run: async (ctx) => `${String(ctx.results.get('source'))}:${workerId}`,
      });
    }

    scheduler.addTask({
      id: 'sink',
      deps: workerIds,
      run: (ctx) => workerIds.map((id) => ctx.results.get(id)),
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.results.get('sink')?.value, [
      'seed:w1',
      'seed:w2',
      'seed:w3',
      'seed:w4',
    ]);
  });
});

describe('Concurrency and deterministic dispatch', () => {
  it('enforces the concurrency limit including during retry delays', async () => {
    let activeNow = 0;
    let peakActive = 0;
    let retryingAttempts = 0;

    const scheduler = new DagScheduler({ concurrency: 2 });

    scheduler.addTask({
      id: 'a-retrying',
      retry: { maxRetries: 1, delayMs: 25 },
      run: async () => {
        if (retryingAttempts === 0) {
          activeNow += 1;
          peakActive = Math.max(peakActive, activeNow);
          retryingAttempts += 1;
          throw new Error('transient');
        }
        try {
          await new Promise((resolve) => setTimeout(resolve, 10));
          return 'recovered';
        } finally {
          activeNow -= 1;
        }
      },
    });

    for (const taskId of ['b', 'c', 'd']) {
      scheduler.addTask({
        id: taskId,
        run: async () => {
          activeNow += 1;
          peakActive = Math.max(peakActive, activeNow);
          try {
            await new Promise((resolve) => setTimeout(resolve, 15));
            return taskId;
          } finally {
            activeNow -= 1;
          }
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.ok(peakActive <= 2, `Expected peak active <= 2, got ${peakActive}`);
  });

  it('dispatches ready tasks in lexicographical ID order', async () => {
    const startOrder: string[] = [];

    const scheduler = new DagScheduler({ concurrency: 1 });
    for (const taskId of ['delta', 'alpha', 'charlie', 'bravo']) {
      scheduler.addTask({
        id: taskId,
        run: () => {
          startOrder.push(taskId);
          return taskId;
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(startOrder, ['alpha', 'bravo', 'charlie', 'delta']);
  });
});

describe('Retry behavior', () => {
  it('retries failed attempts and succeeds when a later attempt passes', async () => {
    const attemptsSeen: number[] = [];

    const scheduler = new DagScheduler().addTask({
      id: 'flaky',
      retry: { maxRetries: 2, delayMs: 0 },
      run: (ctx) => {
        attemptsSeen.push(ctx.attempt);
        if (ctx.attempt < 3) {
          throw new Error(`fail-${ctx.attempt}`);
        }
        return 'ok';
      },
    });

    const summary = await scheduler.run();
    const result = summary.results.get('flaky');

    assert.equal(summary.succeeded, true);
    assert.deepEqual(attemptsSeen, [1, 2, 3]);
    assert.equal(result?.status, 'succeeded');
    assert.equal(result?.attempts, 3);
    assert.equal(result?.value, 'ok');
  });

  it('fails after exhausting maxRetries and preserves the last error', async () => {
    const lastError = new Error('final-failure');

    const scheduler = new DagScheduler().addTask({
      id: 'always-fails',
      retry: { maxRetries: 2, delayMs: 0 },
      run: (ctx) => {
        if (ctx.attempt === 3) {
          throw lastError;
        }
        throw new Error(`attempt-${ctx.attempt}`);
      },
    });

    const summary = await scheduler.run();
    const result = summary.results.get('always-fails');

    assert.equal(summary.succeeded, false);
    assert.equal(result?.status, 'failed');
    assert.equal(result?.attempts, 3);
    assert.equal(result?.error, lastError);
    assert.deepEqual(summary.order, ['always-fails']);
  });

  it('respects retry delayMs between attempts', async () => {
    const timestamps: number[] = [];

    const scheduler = new DagScheduler().addTask({
      id: 'delayed',
      retry: { maxRetries: 1, delayMs: 35 },
      run: (ctx) => {
        timestamps.push(Date.now());
        if (ctx.attempt === 1) {
          throw new Error('retry-me');
        }
        return 'done';
      },
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(timestamps.length, 2);
    const elapsedMs = timestamps[1]! - timestamps[0]!;
    assert.ok(elapsedMs >= 25, `Expected delay >= 25ms, got ${elapsedMs}ms`);
  });

  it('cancels cleanly when aborted during a retry delay without starting the next attempt', async () => {
    const controller = new AbortController();
    let invocations = 0;

    const scheduler = new DagScheduler().addTask({
      id: 'waiting-retry',
      retry: { maxRetries: 3, delayMs: 5000 },
      run: () => {
        invocations += 1;
        throw new Error('temporary');
      },
    });

    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 10);
      }
    });

    const startedAt = Date.now();
    const summary = await scheduler.run(controller.signal);
    const elapsedMs = Date.now() - startedAt;
    const result = summary.results.get('waiting-retry');

    assert.equal(summary.succeeded, false);
    assert.equal(invocations, 1);
    assert.equal(result?.status, 'cancelled');
    assert.equal(result?.attempts, 1);
    assert.deepEqual(summary.order, []);
    assert.ok(elapsedMs < 1000, `Expected immediate abort during retry delay, got ${elapsedMs}ms`);
  });
});

describe('Failure modes', () => {
  it('aborts in-flight tasks, cancels pending tasks, and waits for cleanup in fail-fast mode', async () => {
    const cleanupDone = createDeferred<void>();
    const finisherStarted = createDeferred<void>();
    const cancellableStarted = createDeferred<void>();
    const triggerFailure = createDeferred<void>();

    let cleanupCompletedBeforeResolve = false;
    let cancellableSawAbort = false;
    let pendingRan = false;

    const scheduler = new DagScheduler({ failureMode: 'fail-fast' })
      .addTask({
        id: 'a-failer',
        run: async () => {
          await Promise.all([finisherStarted.promise, cancellableStarted.promise]);
          await triggerFailure.promise;
          throw new Error('boom');
        },
      })
      .addTask({
        id: 'b-finisher',
        run: async (ctx) => {
          finisherStarted.resolve();
          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => resolve(), { once: true });
          });
          await cleanupDone.promise;
          cleanupCompletedBeforeResolve = true;
          return 'finished-anyway';
        },
      })
      .addTask({
        id: 'c-cancellable',
        run: async (ctx) => {
          cancellableStarted.resolve();
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => {
                cancellableSawAbort = true;
                reject(new Error('aborted-by-signal'));
              },
              { once: true },
            );
          });
        },
      })
      .addTask({
        id: 'd-pending',
        deps: ['b-finisher'],
        run: () => {
          pendingRan = true;
          return 'should-not-run';
        },
      });

    const runPromise = scheduler.run();
    await Promise.all([finisherStarted.promise, cancellableStarted.promise]);

    triggerFailure.resolve();
    await new Promise((resolve) => setTimeout(resolve, 10));
    cleanupDone.resolve();

    const summary = await runPromise;

    assert.equal(summary.succeeded, false);
    assert.equal(cleanupCompletedBeforeResolve, true);
    assert.equal(cancellableSawAbort, true);
    assert.equal(pendingRan, false);

    assert.equal(summary.results.get('a-failer')?.status, 'failed');
    assert.equal(summary.results.get('b-finisher')?.status, 'succeeded');
    assert.equal(summary.results.get('b-finisher')?.value, 'finished-anyway');
    assert.equal(summary.results.get('c-cancellable')?.status, 'cancelled');
    assert.equal(summary.results.get('d-pending')?.status, 'cancelled');
    assert.equal(summary.results.get('d-pending')?.attempts, 0);
    assert.deepEqual(summary.order, ['a-failer', 'b-finisher']);
  });

  it('skips direct and transitive dependents while independent branches succeed in continue-on-error mode', async () => {
    let skippedBranchRan = false;

    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({
        id: 'bad-root',
        run: () => {
          throw new Error('root-failed');
        },
      })
      .addTask({
        id: 'direct-child',
        deps: ['bad-root'],
        run: () => {
          skippedBranchRan = true;
          return 'no';
        },
      })
      .addTask({
        id: 'grandchild',
        deps: ['direct-child'],
        run: () => {
          skippedBranchRan = true;
          return 'no';
        },
      })
      .addTask({
        id: 'good-root',
        run: () => 'ok-root',
      })
      .addTask({
        id: 'good-child',
        deps: ['good-root'],
        run: (ctx) => `${String(ctx.results.get('good-root'))}->child`,
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(skippedBranchRan, false);
    assert.equal(summary.results.get('bad-root')?.status, 'failed');
    assert.equal(summary.results.get('direct-child')?.status, 'skipped');
    assert.equal(summary.results.get('direct-child')?.attempts, 0);
    assert.equal(summary.results.get('grandchild')?.status, 'skipped');
    assert.equal(summary.results.get('grandchild')?.attempts, 0);
    assert.equal(summary.results.get('good-root')?.status, 'succeeded');
    assert.equal(summary.results.get('good-child')?.status, 'succeeded');
    assert.equal(summary.results.get('good-child')?.value, 'ok-root->child');
    assert.ok(summary.order.includes('bad-root'));
    assert.ok(summary.order.includes('good-root'));
    assert.ok(summary.order.includes('good-child'));
    assert.equal(summary.order.includes('direct-child'), false);
    assert.equal(summary.order.includes('grandchild'), false);
  });

  it('handles many synchronously failing tasks with concurrency 1 without stack overflow', async () => {
    const taskCount = 3000;
    const scheduler = new DagScheduler({ concurrency: 1, failureMode: 'continue-on-error' });

    for (let index = 0; index < taskCount; index += 1) {
      scheduler.addTask({
        id: `sync-fail-${String(index).padStart(4, '0')}`,
        run: () => {
          throw new Error('sync-boom');
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.size, taskCount);
    assert.equal(summary.order.length, taskCount);
  });
});

describe('External cancellation', () => {
  it('cancels all tasks without running any when constructor signal is pre-aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    let ran = false;
    const events: RunEvent[] = [];

    const scheduler = new DagScheduler({ signal: controller.signal })
      .addTask({
        id: 'b',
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

    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();

    assert.equal(ran, false);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, []);
    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 0);
    assert.equal(summary.results.get('b')?.status, 'cancelled');
    assert.deepEqual(events, [
      { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
      { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
    ]);
  });

  it('cancels all tasks without running any when run(signal) is pre-aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    let ran = false;
    const scheduler = new DagScheduler().addTask({
      id: 'only',
      run: () => {
        ran = true;
      },
    });

    const summary = await scheduler.run(controller.signal);

    assert.equal(ran, false);
    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('only')?.status, 'cancelled');
    assert.equal(summary.results.get('only')?.attempts, 0);
  });

  it('aborts mid-run via constructor signal and waits for in-flight tasks to settle', async () => {
    const controller = new AbortController();
    const taskStarted = createDeferred<void>();

    const scheduler = new DagScheduler({ signal: controller.signal })
      .addTask({
        id: 'in-flight',
        run: async (ctx) => {
          taskStarted.resolve();
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener('abort', () => reject(new Error('stopped')), { once: true });
          });
        },
      })
      .addTask({
        id: 'pending',
        deps: ['in-flight'],
        run: () => 'never',
      });

    const runPromise = scheduler.run();
    await taskStarted.promise;
    controller.abort();

    const summary = await runPromise;

    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('in-flight')?.status, 'cancelled');
    assert.equal(summary.results.get('in-flight')?.attempts, 1);
    assert.equal(summary.results.get('pending')?.status, 'cancelled');
    assert.equal(summary.results.get('pending')?.attempts, 0);
  });

  it('aborts mid-run via run(signal) while allowing resolving in-flight task to succeed', async () => {
    const controller = new AbortController();
    const taskStarted = createDeferred<void>();

    const scheduler = new DagScheduler()
      .addTask({
        id: 'graceful',
        run: async (ctx) => {
          taskStarted.resolve();
          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => resolve(), { once: true });
          });
          return 'saved';
        },
      })
      .addTask({
        id: 'next',
        deps: ['graceful'],
        run: () => 'never',
      });

    const runPromise = scheduler.run(controller.signal);
    await taskStarted.promise;
    controller.abort();

    const summary = await runPromise;

    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('graceful')?.status, 'succeeded');
    assert.equal(summary.results.get('graceful')?.value, 'saved');
    assert.equal(summary.results.get('next')?.status, 'cancelled');
    assert.deepEqual(summary.order, ['graceful']);
  });
});

describe('Events and reusability', () => {
  it('emits task:start, task:retry, and task:complete accurately and supports idempotent unsubscribe', async () => {
    const allEvents: RunEvent[] = [];
    const temporaryEvents: RunEvent[] = [];
    const retryError = new Error('retry-once');

    const scheduler = new DagScheduler().addTask({
      id: 'work',
      retry: { maxRetries: 1, delayMs: 0 },
      run: (ctx) => {
        if (ctx.attempt === 1) {
          throw retryError;
        }
        return 'ok';
      },
    });

    scheduler.onEvent((event) => allEvents.push(event));
    const unsubscribe = scheduler.onEvent((event) => {
      temporaryEvents.push(event);
      unsubscribe();
      unsubscribe();
    });

    // Throwing listener should not break scheduler execution or other listeners.
    scheduler.onEvent(() => {
      throw new Error('observer-bug');
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(temporaryEvents.length, 1);
    assert.deepEqual(allEvents, [
      { type: 'task:start', taskId: 'work', attempt: 1 },
      { type: 'task:retry', taskId: 'work', attempt: 1, error: retryError },
      { type: 'task:start', taskId: 'work', attempt: 2 },
      { type: 'task:complete', taskId: 'work', status: 'succeeded', attempts: 2 },
    ]);
  });

  it('produces independent runs when run() is called multiple times', async () => {
    let counter = 0;

    const scheduler = new DagScheduler()
      .addTask({
        id: 'produce',
        run: () => {
          counter += 1;
          return counter;
        },
      })
      .addTask({
        id: 'consume',
        deps: ['produce'],
        run: (ctx) => (ctx.results.get('produce') as number) * 10,
      });

    const firstRun = await scheduler.run();
    const secondRun = await scheduler.run();

    assert.equal(firstRun.succeeded, true);
    assert.equal(secondRun.succeeded, true);
    assert.equal(firstRun.results.get('consume')?.value, 10);
    assert.equal(secondRun.results.get('consume')?.value, 20);
    assert.notEqual(firstRun.results, secondRun.results);
  });
});
