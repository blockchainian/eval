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

function delay(ms: number): Promise<void> {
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

describe('Errors', () => {
  it('sets exact names and inheritance for all custom errors', () => {
    const base = new SchedulerError('base');
    assert.ok(base instanceof Error);
    assert.equal(base.name, 'SchedulerError');

    const dup = new DuplicateTaskError('a');
    assert.ok(dup instanceof SchedulerError);
    assert.equal(dup.name, 'DuplicateTaskError');
    assert.equal(dup.taskId, 'a');

    const unknown = new UnknownDependencyError('b', 'missing');
    assert.ok(unknown instanceof SchedulerError);
    assert.equal(unknown.name, 'UnknownDependencyError');
    assert.equal(unknown.taskId, 'b');
    assert.equal(unknown.dependencyId, 'missing');

    const cycle = new CycleDetectedError(['a', 'b', 'a']);
    assert.ok(cycle instanceof SchedulerError);
    assert.equal(cycle.name, 'CycleDetectedError');
    assert.deepEqual(cycle.cycle, ['a', 'b', 'a']);

    const config = new InvalidConfigError('concurrency', 'bad value');
    assert.ok(config instanceof SchedulerError);
    assert.equal(config.name, 'InvalidConfigError');
    assert.equal(config.field, 'concurrency');
  });
});

describe('Graph validation and topologicalSort', () => {
  it('rejects empty or whitespace-only task IDs', () => {
    for (const badId of ['', '   ', '\t\n']) {
      assert.throws(
        () => validateGraph([{ id: badId, run: () => 1 }]),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.field, 'id');
          return true;
        }
      );

      const scheduler = new DagScheduler();
      assert.throws(
        () => scheduler.addTask({ id: badId, run: () => 1 }),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.field, 'id');
          return true;
        }
      );
    }
  });

  it('rejects duplicate task IDs', () => {
    const tasks: TaskDefinition[] = [
      { id: 'a', run: () => 1 },
      { id: 'a', run: () => 2 },
    ];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof DuplicateTaskError);
        assert.equal(err.taskId, 'a');
        return true;
      }
    );

    const scheduler = new DagScheduler().addTask({ id: 'a', run: () => 1 });
    assert.throws(
      () => scheduler.addTask({ id: 'a', run: () => 2 }),
      (err: unknown) => {
        assert.ok(err instanceof DuplicateTaskError);
        assert.equal(err.taskId, 'a');
        return true;
      }
    );
  });

  it('rejects unknown dependencies', () => {
    const tasks: TaskDefinition[] = [{ id: 'a', deps: ['missing'], run: () => 1 }];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof UnknownDependencyError);
        assert.equal(err.taskId, 'a');
        assert.equal(err.dependencyId, 'missing');
        return true;
      }
    );
  });

  it('detects self-loops with exact cycle array', () => {
    const tasks: TaskDefinition[] = [{ id: 'a', deps: ['a'], run: () => 1 }];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof CycleDetectedError);
        assert.deepEqual(err.cycle, ['a', 'a']);
        return true;
      }
    );
  });

  it('detects multi-node cycles and reports closed cycle path', () => {
    const tasks: TaskDefinition[] = [
      { id: 'root', run: () => 0 },
      { id: 'a', deps: ['b'], run: () => 1 },
      { id: 'b', deps: ['c'], run: () => 2 },
      { id: 'c', deps: ['a', 'root'], run: () => 3 },
    ];

    assert.throws(
      () => validateGraph(tasks),
      (err: unknown) => {
        assert.ok(err instanceof CycleDetectedError);
        assert.ok(err.cycle.length === 4);
        assert.equal(err.cycle[0], err.cycle[err.cycle.length - 1]);
        assert.deepEqual([...new Set(err.cycle)].sort(), ['a', 'b', 'c']);
        return true;
      }
    );
  });

  it('rejects invalid retry policies in validateGraph and addTask', () => {
    const invalidPolicies = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Infinity },
      { maxRetries: Number.NaN },
      { maxRetries: 1, delayMs: -5 },
      { maxRetries: 1, delayMs: Infinity },
      { maxRetries: 1, delayMs: Number.NaN },
    ];

    for (const retry of invalidPolicies) {
      assert.throws(
        () => validateGraph([{ id: 'a', retry, run: () => 1 }]),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.field, 'retry');
          return true;
        }
      );

      const scheduler = new DagScheduler();
      assert.throws(
        () => scheduler.addTask({ id: 'a', retry, run: () => 1 }),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.field, 'retry');
          return true;
        }
      );
    }
  });

  it('rejects invalid scheduler options', () => {
    for (const concurrency of [0, -1, 1.5, Number.NaN, -Infinity]) {
      assert.throws(
        () => new DagScheduler({ concurrency }),
        (err: unknown) => {
          assert.ok(err instanceof InvalidConfigError);
          assert.equal(err.field, 'concurrency');
          return true;
        }
      );
    }

    assert.throws(
      () => new DagScheduler({ failureMode: 'invalid' as FailureMode }),
      (err: unknown) => {
        assert.ok(err instanceof InvalidConfigError);
        assert.equal(err.field, 'failureMode');
        return true;
      }
    );
  });

  it('sorts deterministically with lexicographical tie-breaking', () => {
    const tasks: TaskDefinition[] = [
      { id: 'd', deps: ['b', 'c'], run: () => 4 },
      { id: 'c', deps: ['a'], run: () => 3 },
      { id: 'b', deps: ['a', 'a'], run: () => 2 },
      { id: 'z', run: () => 5 },
      { id: 'a', run: () => 1 },
    ];

    assert.deepEqual(topologicalSort(tasks), ['a', 'b', 'c', 'd', 'z']);
  });

  it('rejects run() on invalid graph without executing any task', async () => {
    let executed = false;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'ok',
        run: () => {
          executed = true;
          return 'ok';
        },
      })
      .addTask({
        id: 'broken',
        deps: ['nonexistent'],
        run: () => 'never',
      });

    await assert.rejects(
      () => scheduler.run(),
      (err: unknown) => {
        assert.ok(err instanceof UnknownDependencyError);
        assert.equal(err.taskId, 'broken');
        assert.equal(err.dependencyId, 'nonexistent');
        return true;
      }
    );
    assert.equal(executed, false);
  });
});

describe('DagScheduler execution', () => {
  it('handles an empty scheduler cleanly', async () => {
    const scheduler = new DagScheduler();
    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.order, []);
  });

  it('executes linear, diamond, and fan-out/fan-in DAGs with direct-only ctx.results', async () => {
    const observedResultKeys = new Map<string, string[]>();

    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run: (ctx) => {
          observedResultKeys.set('a', [...ctx.results.keys()]);
          return 10;
        },
      })
      .addTask({
        id: 'b',
        deps: ['a', 'a'],
        run: async (ctx) => {
          observedResultKeys.set('b', [...ctx.results.keys()]);
          await delay(5);
          return (ctx.results.get('a') as number) + 5;
        },
      })
      .addTask({
        id: 'c',
        deps: ['a'],
        run: async (ctx) => {
          observedResultKeys.set('c', [...ctx.results.keys()]);
          await delay(10);
          return (ctx.results.get('a') as number) * 2;
        },
      })
      .addTask({
        id: 'd',
        deps: ['b', 'c'],
        run: (ctx) => {
          observedResultKeys.set('d', [...ctx.results.keys()].sort());
          assert.equal(ctx.results.has('a'), false);
          return (ctx.results.get('b') as number) + (ctx.results.get('c') as number);
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.get('a')?.value, 10);
    assert.equal(summary.results.get('b')?.value, 15);
    assert.equal(summary.results.get('c')?.value, 20);
    assert.equal(summary.results.get('d')?.value, 35);
    assert.deepEqual(observedResultKeys.get('a'), []);
    assert.deepEqual(observedResultKeys.get('b'), ['a']);
    assert.deepEqual(observedResultKeys.get('c'), ['a']);
    assert.deepEqual(observedResultKeys.get('d'), ['b', 'c']);
    assert.equal(summary.order[0], 'a');
    assert.equal(summary.order[summary.order.length - 1], 'd');
  });

  it('enforces concurrency limit including during retry delays', async () => {
    let active = 0;
    let peak = 0;
    let retryingInDelay = false;
    let overlapDuringRetryDelay = false;

    const scheduler = new DagScheduler({ concurrency: 2 });

    scheduler.addTask({
      id: 't1',
      retry: { maxRetries: 1, delayMs: 30 },
      run: async (ctx) => {
        active += 1;
        peak = Math.max(peak, active);
        if (ctx.attempt === 1) {
          retryingInDelay = true;
          active -= 1;
          throw new Error('fail first');
        }
        retryingInDelay = false;
        await delay(10);
        active -= 1;
        return 't1';
      },
    });

    for (const id of ['t2', 't3', 't4']) {
      scheduler.addTask({
        id,
        run: async () => {
          active += 1;
          peak = Math.max(peak, active);
          if (retryingInDelay && active >= 2) {
            overlapDuringRetryDelay = true;
          }
          await delay(15);
          active -= 1;
          return id;
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.ok(peak <= 2);
    assert.equal(overlapDuringRetryDelay, false);
  });

  it('dispatches ready tasks in deterministic lexicographical order', async () => {
    const started: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 });

    for (const id of ['delta', 'alpha', 'charlie', 'bravo']) {
      scheduler.addTask({
        id,
        run: async () => {
          started.push(id);
          await delay(2);
          return id;
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(started, ['alpha', 'bravo', 'charlie', 'delta']);
    assert.deepEqual(summary.order, ['alpha', 'bravo', 'charlie', 'delta']);
  });
});

describe('Retries', () => {
  it('retries failed attempts and succeeds when a later attempt resolves', async () => {
    const attemptsSeen: number[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'flaky',
      retry: { maxRetries: 2, delayMs: 10 },
      run: (ctx) => {
        attemptsSeen.push(ctx.attempt);
        if (ctx.attempt < 3) {
          throw new Error(`attempt ${ctx.attempt} failed`);
        }
        return 'recovered';
      },
    });

    const startTime = Date.now();
    const summary = await scheduler.run();
    const elapsed = Date.now() - startTime;

    assert.equal(summary.succeeded, true);
    assert.deepEqual(attemptsSeen, [1, 2, 3]);
    assert.ok(elapsed >= 15);
    assert.deepEqual(summary.results.get('flaky'), {
      id: 'flaky',
      status: 'succeeded',
      attempts: 3,
      value: 'recovered',
    });
  });

  it('fails after exhausting retries and records error and attempts', async () => {
    const err = new Error('persistent failure');
    const scheduler = new DagScheduler().addTask({
      id: 'always-fail',
      retry: { maxRetries: 2, delayMs: 0 },
      run: () => {
        throw err;
      },
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['always-fail']);
    assert.deepEqual(summary.results.get('always-fail'), {
      id: 'always-fail',
      status: 'failed',
      attempts: 3,
      error: err,
    });
  });

  it('cancels immediately when aborted during retry delay without starting next attempt', async () => {
    const controller = new AbortController();
    let attempts = 0;

    const scheduler = new DagScheduler().addTask({
      id: 'slow-retry',
      retry: { maxRetries: 3, delayMs: 5000 },
      run: () => {
        attempts += 1;
        throw new Error('boom');
      },
    });

    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 15);
      }
    });

    const startTime = Date.now();
    const summary = await scheduler.run(controller.signal);
    const elapsed = Date.now() - startTime;

    assert.equal(summary.succeeded, false);
    assert.equal(attempts, 1);
    assert.ok(elapsed < 1000);
    assert.deepEqual(summary.results.get('slow-retry'), {
      id: 'slow-retry',
      status: 'cancelled',
      attempts: 1,
    });
    assert.deepEqual(summary.order, []);
  });
});

describe('Failure modes', () => {
  it('fail-fast aborts in-flight tasks, cancels pending tasks, and waits for cleanup', async () => {
    const inFlightAbortObserved = createDeferred<boolean>();
    const cleanupDone = createDeferred<void>();
    let cleanupFinishedBeforeRunResolved = false;

    const scheduler = new DagScheduler({ concurrency: 3, failureMode: 'fail-fast' })
      .addTask({
        id: 'a-fail',
        run: async () => {
          await delay(10);
          throw new Error('boom');
        },
      })
      .addTask({
        id: 'b-reject-on-abort',
        run: async (ctx) => {
          await new Promise<void>((_, reject) => {
            ctx.signal.addEventListener(
              'abort',
              () => {
                inFlightAbortObserved.resolve(ctx.signal.aborted);
                setTimeout(() => {
                  cleanupFinishedBeforeRunResolved = true;
                  cleanupDone.resolve();
                  reject(new Error('aborted'));
                }, 20);
              },
              { once: true }
            );
          });
        },
      })
      .addTask({
        id: 'c-resolve-on-abort',
        run: async (ctx) => {
          await new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => setTimeout(resolve, 15), { once: true });
          });
          return 'still-finished';
        },
      })
      .addTask({
        id: 'd-pending',
        deps: ['c-resolve-on-abort'],
        run: () => 'never-runs',
      });

    const summary = await scheduler.run();

    assert.equal(await inFlightAbortObserved.promise, true);
    assert.equal(cleanupFinishedBeforeRunResolved, true);
    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('a-fail')?.status, 'failed');
    assert.equal(summary.results.get('b-reject-on-abort')?.status, 'cancelled');
    assert.equal(summary.results.get('b-reject-on-abort')?.attempts, 1);
    assert.deepEqual(summary.results.get('c-resolve-on-abort'), {
      id: 'c-resolve-on-abort',
      status: 'succeeded',
      attempts: 1,
      value: 'still-finished',
    });
    assert.deepEqual(summary.results.get('d-pending'), {
      id: 'd-pending',
      status: 'cancelled',
      attempts: 0,
    });
    assert.deepEqual(summary.order, ['a-fail', 'c-resolve-on-abort']);
  });

  it('continue-on-error skips direct and transitive dependents while independent branches succeed', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({
        id: 'root-fail',
        run: async () => {
          await delay(5);
          throw new Error('fail');
        },
      })
      .addTask({
        id: 'child-1',
        deps: ['root-fail'],
        run: () => 'skip',
      })
      .addTask({
        id: 'grandchild',
        deps: ['child-1'],
        run: () => 'skip',
      })
      .addTask({
        id: 'independent-a',
        run: async () => {
          await delay(10);
          return 'ok-a';
        },
      })
      .addTask({
        id: 'independent-b',
        deps: ['independent-a'],
        run: (ctx) => `${ctx.results.get('independent-a')}-b`,
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('root-fail')?.status, 'failed');
    assert.deepEqual(summary.results.get('child-1'), {
      id: 'child-1',
      status: 'skipped',
      attempts: 0,
    });
    assert.deepEqual(summary.results.get('grandchild'), {
      id: 'grandchild',
      status: 'skipped',
      attempts: 0,
    });
    assert.deepEqual(summary.results.get('independent-a'), {
      id: 'independent-a',
      status: 'succeeded',
      attempts: 1,
      value: 'ok-a',
    });
    assert.deepEqual(summary.results.get('independent-b'), {
      id: 'independent-b',
      status: 'succeeded',
      attempts: 1,
      value: 'ok-a-b',
    });
    assert.deepEqual(summary.order, ['root-fail', 'independent-a', 'independent-b']);
  });
});

describe('External cancellation', () => {
  it('handles pre-aborted constructor signal without invoking any task', async () => {
    const controller = new AbortController();
    controller.abort();

    let invoked = false;
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler({ signal: controller.signal })
      .addTask({
        id: 'a',
        run: () => {
          invoked = true;
          return 1;
        },
      })
      .addTask({
        id: 'b',
        deps: ['a'],
        run: () => {
          invoked = true;
          return 2;
        },
      });

    scheduler.onEvent((e) => events.push(e));
    const summary = await scheduler.run();

    assert.equal(invoked, false);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, []);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
    assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
    assert.deepEqual(events, [
      { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
      { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
    ]);
  });

  it('handles pre-aborted run(signal) without invoking any task', async () => {
    const controller = new AbortController();
    controller.abort();

    let invoked = false;
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      run: () => {
        invoked = true;
        return 1;
      },
    });

    const summary = await scheduler.run(controller.signal);

    assert.equal(invoked, false);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
  });

  it('aborts mid-run via constructor signal and run(signal)', async () => {
    for (const source of ['constructor', 'run'] as const) {
      const controller = new AbortController();
      const scheduler = new DagScheduler({
        concurrency: 1,
        signal: source === 'constructor' ? controller.signal : undefined,
      })
        .addTask({
          id: 'a',
          run: async (ctx) => {
            setTimeout(() => controller.abort(), 10);
            await new Promise<void>((_, reject) => {
              ctx.signal.addEventListener('abort', () => reject(new Error('stopped')), {
                once: true,
              });
            });
          },
        })
        .addTask({
          id: 'b',
          run: () => 'never',
        });

      const summary = await scheduler.run(source === 'run' ? controller.signal : undefined);

      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
      assert.deepEqual(summary.order, []);
    }
  });
});

describe('Events and reusability', () => {
  it('emits task:start, task:retry, and task:complete in order and supports idempotent unsubscribe', async () => {
    const events: RunEvent[] = [];
    const unsubEvents: RunEvent[] = [];

    const retryError = new Error('temporary');
    const scheduler = new DagScheduler().addTask({
      id: 'job',
      retry: { maxRetries: 1, delayMs: 0 },
      run: (ctx) => {
        if (ctx.attempt === 1) {
          throw retryError;
        }
        return 'done';
      },
    });

    scheduler.onEvent((event) => events.push(event));
    const unsubscribe = scheduler.onEvent((event) => unsubEvents.push(event));
    unsubscribe();
    unsubscribe();

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(unsubEvents.length, 0);
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'job', attempt: 1 },
      { type: 'task:retry', taskId: 'job', attempt: 1, error: retryError },
      { type: 'task:start', taskId: 'job', attempt: 2 },
      { type: 'task:complete', taskId: 'job', status: 'succeeded', attempts: 2 },
    ]);
  });

  it('allows calling run() multiple times with independent runtime state', async () => {
    let runNumber = 0;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run: () => {
          runNumber += 1;
          return runNumber * 10;
        },
      })
      .addTask({
        id: 'b',
        deps: ['a'],
        run: (ctx) => (ctx.results.get('a') as number) + 1,
      });

    const first = await scheduler.run();
    const second = await scheduler.run();

    assert.equal(first.succeeded, true);
    assert.equal(second.succeeded, true);
    assert.equal(first.results.get('a')?.value, 10);
    assert.equal(first.results.get('b')?.value, 11);
    assert.equal(second.results.get('a')?.value, 20);
    assert.equal(second.results.get('b')?.value, 21);
    assert.notEqual(first.results, second.results);
  });
});
