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
  type RetryPolicy,
  type RunEvent,
  type SchedulerOptions,
  type TaskDefinition,
} from '../src/index.ts';

function createGate() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { release, wait };
}

function task(id: string, deps?: readonly string[]): TaskDefinition {
  return { id, deps, run: () => id };
}

function invalidField(field: string) {
  return (error: unknown) =>
    error instanceof InvalidConfigError && error.name === 'InvalidConfigError' && error.field === field;
}

describe('graph validation', () => {
  it('rejects a blank ID during registration and standalone validation', () => {
    const blank = task('  ');
    assert.throws(() => new DagScheduler().addTask(blank), invalidField('id'));
    assert.throws(() => validateGraph([blank]), invalidField('id'));
  });

  it('reports a duplicate ID', () => {
    const first = task('same');
    const second = task('same');
    const scheduler = new DagScheduler().addTask(first);
    const isDuplicate = (error: unknown) =>
      error instanceof DuplicateTaskError &&
      error instanceof SchedulerError &&
      error.name === 'DuplicateTaskError' &&
      error.taskId === 'same';

    assert.throws(() => scheduler.addTask(second), isDuplicate);
    assert.throws(() => validateGraph([first, second]), isDuplicate);
  });

  it('rejects an unknown dependency before invoking any task', async () => {
    let invocations = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'independent', run: () => { invocations++; } })
      .addTask(task('consumer', ['missing']));
    const isMissingDependency = (error: unknown) =>
      error instanceof UnknownDependencyError &&
      error.name === 'UnknownDependencyError' &&
      error.taskId === 'consumer' &&
      error.dependencyId === 'missing';

    assert.throws(() => scheduler.validate(), isMissingDependency);
    await assert.rejects(scheduler.run(), isMissingDependency);
    assert.equal(invocations, 0);
  });

  it('reports a self-loop with both endpoints', () => {
    assert.throws(() => validateGraph([task('self', ['self'])]), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      assert.equal(error.name, 'CycleDetectedError');
      assert.deepEqual(error.cycle, ['self', 'self']);
      return true;
    });
  });

  it('reports a closed, directed cycle without including the path into it', () => {
    const dependencies = new Map<string, string>([['a', 'b'], ['b', 'c'], ['c', 'a']]);
    const tasks = [task('tail', ['a']), task('a', ['b']), task('b', ['c']), task('c', ['a'])];

    assert.throws(() => topologicalSort(tasks), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      const cycle = error.cycle;
      assert.equal(cycle.length, 4);
      assert.equal(cycle[0], cycle.at(-1));
      assert.deepEqual(new Set(cycle.slice(0, -1)), new Set(dependencies.keys()));
      for (let index = 0; index < cycle.length - 1; index++) {
        assert.equal(dependencies.get(cycle[index]!), cycle[index + 1]);
      }
      return true;
    });
  });

  it('rejects invalid concurrency values', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(() => new DagScheduler({ concurrency }), invalidField('concurrency'));
    }
  });

  it('rejects an invalid failure mode', () => {
    const failureMode = 'ignore' as SchedulerOptions['failureMode'];
    assert.throws(() => new DagScheduler({ failureMode }), invalidField('failureMode'));
  });

  it('rejects invalid retry counts and delays on both public paths', () => {
    const invalidPolicies: RetryPolicy[] = [
      { maxRetries: -1 },
      { maxRetries: 1.5 },
      { maxRetries: Infinity },
      { maxRetries: 1, delayMs: -1 },
      { maxRetries: 1, delayMs: NaN },
      { maxRetries: 1, delayMs: Infinity },
    ];

    for (const retry of invalidPolicies) {
      const definition = { ...task('retried'), retry };
      assert.throws(() => validateGraph([definition]), invalidField('retry'));
      assert.throws(() => new DagScheduler().addTask(definition), invalidField('retry'));
    }
  });

  it('reevaluates the lexical minimum whenever a dependency is resolved', () => {
    const tasks = [task('z'), task('a', ['B']), task('b'), task('B'), task('A', ['z'])];
    assert.deepEqual(topologicalSort(tasks), ['B', 'a', 'b', 'z', 'A']);
  });
});

describe('execution and dispatch', () => {
  it('runs an empty graph successfully', async () => {
    const summary = await new DagScheduler().run();
    assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
  });

  it('passes only direct results in a linear graph and deduplicates dependencies', async () => {
    const snapshots = new Map<string, ReadonlyMap<string, unknown>>();
    const scheduler = new DagScheduler();
    scheduler.addTask({
      id: 'end',
      deps: ['middle', 'middle'],
      run: (context) => {
        snapshots.set(context.taskId, context.results);
        return context.results.get('middle');
      },
    }).addTask({
      id: 'middle',
      deps: ['start'],
      run: (context) => {
        snapshots.set(context.taskId, context.results);
        return undefined;
      },
    }).addTask({
      id: 'start',
      run: (context) => {
        snapshots.set(context.taskId, context.results);
        return 4;
      },
    });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['start', 'middle', 'end']);
    assert.deepEqual(snapshots, new Map([
      ['start', new Map()],
      ['middle', new Map([['start', 4]])],
      ['end', new Map([['middle', undefined]])],
    ]));
    assert.deepEqual(summary.results.get('end'), {
      id: 'end', status: 'succeeded', attempts: 1, value: undefined,
    });
  });

  it('joins both branches of a diamond after they succeed', async () => {
    const releaseLeft = createGate();
    const leftStarted = createGate();
    const rightCompleted = createGate();
    const scheduler = new DagScheduler()
      .addTask({ id: 'root', run: () => 2 })
      .addTask({
        id: 'left', deps: ['root'], run: async ({ results }) => {
          leftStarted.release();
          await releaseLeft.wait;
          return Number(results.get('root')) + 1;
        },
      })
      .addTask({
        id: 'right', deps: ['root'], run: ({ results }) => Number(results.get('root')) * 2,
      })
      .addTask({ id: 'join', deps: ['right', 'left'], run: ({ results }) => results });
    const started: string[] = [];
    scheduler.onEvent((event) => {
      if (event.type === 'task:start') {
        started.push(event.taskId);
      }
      if (event.type === 'task:complete' && event.taskId === 'right') {
        rightCompleted.release();
      }
    });

    const running = scheduler.run();
    await leftStarted.wait;
    await rightCompleted.wait;
    assert.deepEqual(started, ['root', 'left', 'right']);
    releaseLeft.release();

    const summary = await running;
    assert.deepEqual(summary.order, ['root', 'right', 'left', 'join']);
    assert.deepEqual(summary.results.get('join')?.value, new Map([['left', 3], ['right', 4]]));
  });

  it('limits active fan-out branches and fills released slots in lexical order', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 });
    const finishBranch = new Map(['A', 'a', 'z'].map((id) => [id, createGate()]));
    const branchStarted = new Map(['A', 'a', 'z'].map((id) => [id, createGate()]));
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    scheduler.addTask({ id: 'root', run: () => 'seed' });
    scheduler.addTask({ id: 'join', deps: ['z', 'a', 'A'], run: ({ results }) => results });
    for (const id of ['z', 'a', 'A']) {
      scheduler.addTask({
        id, deps: ['root'], run: async ({ results }) => {
          starts.push(id);
          active++;
          peak = Math.max(peak, active);
          branchStarted.get(id)!.release();
          await finishBranch.get(id)!.wait;
          active--;
          return [...results];
        },
      });
    }

    const running = scheduler.run();
    await branchStarted.get('a')!.wait;
    assert.deepEqual(starts, ['A', 'a']);
    finishBranch.get('a')!.release();
    await branchStarted.get('z')!.wait;
    finishBranch.get('A')!.release();
    finishBranch.get('z')!.release();

    const summary = await running;
    assert.equal(peak, 2);
    assert.deepEqual(starts, ['A', 'a', 'z']);
    assert.deepEqual(summary.results.get('join')?.value, new Map([
      ['A', [['root', 'seed']]],
      ['a', [['root', 'seed']]],
      ['z', [['root', 'seed']]],
    ]));
  });

  it('records synchronous returns and throws in settlement order', async () => {
    const error = new Error('failed');
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask(task('a'))
      .addTask({ id: 'b', run: () => { throw error; } });
    const completions: string[] = [];
    scheduler.onEvent((event) => {
      if (event.type === 'task:complete') {
        completions.push(event.taskId);
      }
    });

    const summary = await scheduler.run();
    assert.deepEqual(summary.order, ['a', 'b']);
    assert.deepEqual(completions, ['a', 'b']);
  });

  it('isolates results and retry counts across repeated runs', async () => {
    let nextRunValue = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'task',
      retry: { maxRetries: 1 },
      run: ({ attempt }) => {
        if (attempt === 1) {
          throw new Error('retry');
        }
        return ++nextRunValue;
      },
    });

    const first = await scheduler.run();
    const second = await scheduler.run();
    assert.notEqual(first.results, second.results);
    assert.deepEqual(first.results.get('task'), { id: 'task', status: 'succeeded', attempts: 2, value: 1 });
    assert.deepEqual(second.results.get('task'), { id: 'task', status: 'succeeded', attempts: 2, value: 2 });
  });
});

describe('retry and events', () => {
  it('emits start, retry, and completion synchronously around invocations', async () => {
    const transient = new Error('transient');
    const trace: (RunEvent | number)[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'request',
      retry: { maxRetries: 1 },
      run: ({ attempt }) => {
        trace.push(attempt);
        if (attempt === 1) {
          throw transient;
        }
        return 'ready';
      },
    });
    const unsubscribe = scheduler.onEvent((event) => trace.push(event));

    const summary = await scheduler.run();
    assert.deepEqual(summary.results.get('request'), {
      id: 'request', status: 'succeeded', attempts: 2, value: 'ready',
    });
    assert.deepEqual(trace, [
      { type: 'task:start', taskId: 'request', attempt: 1 },
      1,
      { type: 'task:retry', taskId: 'request', attempt: 1, error: transient },
      { type: 'task:start', taskId: 'request', attempt: 2 },
      2,
      { type: 'task:complete', taskId: 'request', status: 'succeeded', attempts: 2 },
    ]);

    unsubscribe();
    unsubscribe();
    trace.length = 0;
    await scheduler.run();
    assert.deepEqual(trace, [1, 2]);
  });

  it('fails with the last rejection after the retry budget is exhausted', async () => {
    const initial = new Error('initial');
    const final = new Error('final');
    const scheduler = new DagScheduler().addTask({
      id: 'request',
      retry: { maxRetries: 1 },
      run: async ({ attempt }) => {
        throw attempt === 1 ? initial : final;
      },
    });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['request']);
    assert.deepEqual(summary.results.get('request'), {
      id: 'request', status: 'failed', attempts: 2, error: final,
    });
  });

  it('honors the retry delay while holding the concurrency slot', async () => {
    const delayMs = 20;
    let failedAt = 0;
    let retriedAt = 0;
    const starts: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask(task('z'))
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs },
        run: ({ attempt }) => {
          if (attempt === 1) {
            failedAt = performance.now();
            throw new Error('retry');
          }
          retriedAt = performance.now();
        },
      });
    scheduler.onEvent((event) => {
      if (event.type === 'task:start') {
        starts.push(event.taskId);
      }
    });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(starts, ['a', 'a', 'z']);
    assert.ok(retriedAt - failedAt >= delayMs - 2);
  });

  it('cancels a retry delay without another invocation', async () => {
    const controller = new AbortController();
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'request',
      retry: { maxRetries: 2, delayMs: 1000 },
      run: () => { throw new Error('retry'); },
    });
    scheduler.onEvent((event) => {
      events.push(event);
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 0);
      }
    });

    let deadline: ReturnType<typeof setTimeout> | undefined;
    const retryDelayDeadline = new Promise<never>((_resolve, reject) => {
      deadline = setTimeout(() => reject(new Error('aborted retry delay did not settle promptly')), 500);
    });
    try {
      const running = scheduler.run(controller.signal);
      const summary = await Promise.race([running, retryDelayDeadline]);
      assert.deepEqual(events.map((event) => event.type), ['task:start', 'task:retry', 'task:complete']);
      assert.equal(summary.results.get('request')?.status, 'cancelled');
      assert.equal(summary.results.get('request')?.attempts, 1);
      assert.deepEqual(summary.order, []);
    } finally {
      clearTimeout(deadline);
    }
  });
});

describe('failure modes', () => {
  it('aborts active tasks, cancels pending work, and waits for active cleanup', async () => {
    const triggerFailure = createGate();
    const cleanup = createGate();
    const waitingForCleanup = createGate();
    const rejectionObserved = createGate();
    const pendingCancelled = createGate();
    const error = new Error('original failure');
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a-failure', run: async () => {
          await triggerFailure.wait;
          throw error;
        },
      })
      .addTask({
        id: 'b-cleanup', run: async ({ signal }) => {
          await new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }));
          waitingForCleanup.release();
          await cleanup.wait;
          return 'cleaned';
        },
      })
      .addTask({
        id: 'c-reject', run: async ({ signal }) => {
          await new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }));
          throw signal.reason;
        },
      })
      .addTask(task('z-pending'));
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => {
      events.push(event);
      if (event.type === 'task:complete' && event.taskId === 'z-pending') {
        pendingCancelled.release();
      }
      if (event.type === 'task:complete' && event.taskId === 'c-reject') {
        rejectionObserved.release();
      }
    });

    let finished = false;
    const running = scheduler.run().then((summary) => {
      finished = true;
      return summary;
    });
    triggerFailure.release();
    await Promise.all([waitingForCleanup.wait, pendingCancelled.wait, rejectionObserved.wait]);
    assert.equal(finished, false);
    assert.ok(!events.some((event) => event.type === 'task:start' && event.taskId === 'z-pending'));
    cleanup.release();

    const summary = await running;
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a-failure', 'b-cleanup']);
    assert.equal(summary.results.get('a-failure')?.error, error);
    assert.deepEqual(summary.results.get('b-cleanup'), {
      id: 'b-cleanup', status: 'succeeded', attempts: 1, value: 'cleaned',
    });
    assert.equal(summary.results.get('c-reject')?.status, 'cancelled');
    assert.equal(summary.results.get('c-reject')?.attempts, 1);
    assert.deepEqual(summary.results.get('z-pending'), {
      id: 'z-pending', status: 'cancelled', attempts: 0,
    });
  });

  it('skips shared descendants once and continues across the independent branch', async () => {
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({ id: 'failure', run: () => { throw new Error('cannot run'); } })
      .addTask(task('direct', ['failure']))
      .addTask(task('transitive', ['direct', 'failure']))
      .addTask({ id: 'independent', run: ({ signal }) => signal.aborted })
      .addTask(task('success', ['independent']));
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['failure', 'independent', 'success']);
    assert.equal(summary.results.get('independent')?.value, false);
    assert.equal(summary.results.get('success')?.status, 'succeeded');
    for (const taskId of ['direct', 'transitive']) {
      assert.deepEqual(summary.results.get(taskId), { id: taskId, status: 'skipped', attempts: 0 });
      assert.deepEqual(events.filter((event) => event.taskId === taskId), [
        { type: 'task:complete', taskId, status: 'skipped', attempts: 0 },
      ]);
    }
  });
});

describe('external cancellation', () => {
  it('emits only cancellation completions for a pre-aborted run', async () => {
    const events: RunEvent[] = [];
    let invocations = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => { invocations++; } })
      .addTask({ id: 'b', deps: ['a'], run: () => { invocations++; } });
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run(AbortSignal.abort());
    assert.equal(invocations, 0);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, []);
    assert.deepEqual(new Map(events.map((event) => [event.taskId, event])), new Map([
      ['a', { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 }],
      ['b', { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 }],
    ]));
    assert.equal(events.length, 2);
  });

  for (const signalSource of ['constructor', 'run']) {
    it(`cancels mid-run from the ${signalSource} signal while both are supplied`, async () => {
      const fromConstructor = new AbortController();
      const fromRun = new AbortController();
      const entered = createGate();
      const failed = new Error('interrupted');
      const scheduler = new DagScheduler({
        signal: fromConstructor.signal, concurrency: 1, failureMode: 'continue-on-error',
      }).addTask({
        id: 'a',
        run: ({ signal }) => new Promise<void>((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(failed), { once: true });
          entered.release();
        }),
      }).addTask(task('b'));

      const running = scheduler.run(fromRun.signal);
      await entered.wait;
      const controller = signalSource === 'constructor' ? fromConstructor : fromRun;
      controller.abort();
      const summary = await running;

      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assert.equal(summary.results.get('a')?.status, 'cancelled');
      assert.equal(summary.results.get('a')?.attempts, 1);
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
    });
  }

  it('honors cancellation requested during a task completion event', async () => {
    const controller = new AbortController();
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask(task('a'))
      .addTask(task('b', ['a']))
      .addTask(task('c'));
    scheduler.onEvent((event) => {
      events.push(event);
      if (event.type === 'task:complete' && event.taskId === 'a') {
        controller.abort();
      }
    });

    const summary = await scheduler.run(controller.signal);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(events.filter((event) => event.type === 'task:start').map((event) => event.taskId), ['a']);
    assert.equal(summary.results.get('b')?.status, 'cancelled');
    assert.equal(summary.results.get('c')?.status, 'cancelled');
  });

  it('counts only actual invocations when a start listener aborts the run', async () => {
    const controller = new AbortController();
    const invocations: string[] = [];
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => invocations.push('a') })
      .addTask({ id: 'b', run: () => invocations.push('b') });
    scheduler.onEvent(event => {
      if (event.type === 'task:start') {
        controller.abort();
      }
    });

    const summary = await scheduler.run(controller.signal);

    assert.deepEqual(invocations, []);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
    assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
  });
});
