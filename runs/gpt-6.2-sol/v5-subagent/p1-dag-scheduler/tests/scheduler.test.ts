import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  SchedulerError,
  UnknownDependencyError,
  topologicalSort,
  validateGraph,
} from '../src/index.ts';
import type {
  FailureMode,
  RunEvent,
  TaskDefinition,
} from '../src/index.ts';

function task(id: string, deps?: readonly string[]): TaskDefinition {
  return { id, deps, run: () => id };
}

function gate() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });

  return { promise, open };
}

describe('graph validation', () => {
  it('rejects empty, whitespace-only, and duplicate IDs', () => {
    const scheduler = new DagScheduler().addTask(task('duplicate'));
    const invalidId = { name: 'InvalidConfigError', field: 'id' };

    for (const id of ['', ' \t\n']) {
      assert.throws(() => validateGraph([task(id)]), invalidId);
      assert.throws(() => scheduler.addTask(task(id)), invalidId);
    }

    assert.throws(() => validateGraph([task('duplicate'), task('duplicate')]), {
      name: 'DuplicateTaskError',
      taskId: 'duplicate',
    });
    assert.throws(() => scheduler.addTask(task('duplicate')), {
      name: 'DuplicateTaskError',
      taskId: 'duplicate',
    });

    assert.ok(new DuplicateTaskError('duplicate') instanceof SchedulerError);
  });

  it('reports the unknown dependency and rejects the run before invoking any task', async () => {
    let calls = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'ready', run: () => { calls += 1; } })
      .addTask(task('broken', ['missing']));
    const expected = {
      name: 'UnknownDependencyError',
      taskId: 'broken',
      dependencyId: 'missing',
    };

    assert.throws(() => scheduler.validate(), expected);
    await assert.rejects(scheduler.run(), expected);
    assert.equal(calls, 0);
    assert.ok(new UnknownDependencyError('broken', 'missing') instanceof SchedulerError);
  });

  it('reports a closed cycle for a self-dependency', () => {
    assert.throws(() => validateGraph([task('self', ['self'])]), {
      name: 'CycleDetectedError',
      cycle: ['self', 'self'],
    });
  });

  it('reports each edge of a multi-node cycle in order', () => {
    const tasks = [task('tail', ['c']), task('b', ['c']), task('a', ['b']), task('c', ['a'])];
    const dependencies = new Map(tasks.map(({ id, deps }) => [id, deps]));

    assert.throws(() => topologicalSort(tasks), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      const { cycle } = error as CycleDetectedError;

      assert.equal(cycle.length, 4);
      assert.equal(cycle[0], cycle[3]);
      assert.deepEqual([...new Set(cycle)].sort(), ['a', 'b', 'c']);
      for (let index = 0; index < cycle.length - 1; index += 1) {
        assert.ok(dependencies.get(cycle[index])?.includes(cycle[index + 1]));
      }

      return true;
    });
  });

  it('rejects invalid scheduler options', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(() => new DagScheduler({ concurrency }), {
        name: 'InvalidConfigError',
        field: 'concurrency',
      });
    }

    assert.throws(() => new DagScheduler({ failureMode: 'ignore' as FailureMode }), {
      name: 'InvalidConfigError',
      field: 'failureMode',
    });
  });

  it('rejects invalid retry counts and delays in graph validation and registration', () => {
    const invalidPolicies = [
      { maxRetries: -1 },
      { maxRetries: NaN },
      { maxRetries: Infinity },
      { maxRetries: 0.5 },
      { maxRetries: 0, delayMs: -1 },
      { maxRetries: 0, delayMs: Infinity },
      { maxRetries: 0, delayMs: NaN },
    ];
    const expected = { name: 'InvalidConfigError', field: 'retry' };

    for (const retry of invalidPolicies) {
      const definition = { ...task('retry'), retry };

      assert.throws(() => validateGraph([definition]), expected);
      assert.throws(() => new DagScheduler().addTask(definition), expected);
    }
  });

  it('picks the lexicographically smallest ready task after each topological step', () => {
    const tasks = [task('z'), task('b', ['A']), task('a'), task('A'), task('B', ['a'])];

    assert.deepEqual(topologicalSort(tasks), ['A', 'a', 'B', 'b', 'z']);
    assert.deepEqual(topologicalSort([...tasks].reverse()), ['A', 'a', 'B', 'b', 'z']);
  });
});

describe('DAG execution', () => {
  it('returns a successful empty summary', async () => {
    assert.deepEqual(await new DagScheduler().run(), {
      succeeded: true,
      results: new Map(),
      order: [],
    });
  });

  it('runs a linear DAG and passes only direct dependency values', async () => {
    const scheduler = new DagScheduler()
      .addTask({
        id: 'last',
        deps: ['middle'],
        run: ({ results }) => {
          assert.deepEqual(results, new Map([['middle', undefined]]));

          return 'done';
        },
      })
      .addTask({
        id: 'first',
        run: ({ results }) => {
          assert.equal(results.size, 0);

          return 4;
        },
      })
      .addTask({
        id: 'middle',
        deps: ['first', 'first'],
        run: ({ results }) => {
          assert.deepEqual(results, new Map([['first', 4]]));
        },
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['first', 'middle', 'last']);
    assert.deepEqual(summary.results.get('last'), {
      id: 'last', status: 'succeeded', attempts: 1, value: 'done',
    });
  });

  it('waits for both arms of a diamond and passes only their results to the join', async () => {
    const leftGate = gate();
    const rightCompleted = gate();
    let joined = false;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'join',
        deps: ['right', 'left'],
        run: ({ results }) => {
          joined = true;
          assert.deepEqual(results, new Map([['left', 2], ['right', 3]]));
        },
      })
      .addTask({
        id: 'left',
        deps: ['root'],
        run: async ({ results }) => {
          assert.deepEqual(results, new Map([['root', 1]]));
          await leftGate.promise;

          return 2;
        },
      })
      .addTask({
        id: 'right',
        deps: ['root'],
        run: ({ results }) => {
          assert.deepEqual(results, new Map([['root', 1]]));

          return 3;
        },
      })
      .addTask({ id: 'root', run: () => 1 })
      .addTask(task('unrelated'));
    scheduler.onEvent((event) => {
      if (event.type === 'task:complete' && event.taskId === 'right') rightCompleted.open();
    });

    const run = scheduler.run();
    await rightCompleted.promise;

    assert.equal(joined, false);
    leftGate.open();

    const summary = await run;

    assert.equal(summary.succeeded, true);
    const branchOrder = summary.order.filter((id) => id !== 'unrelated');
    assert.deepEqual(branchOrder, ['root', 'right', 'left', 'join']);
  });

  it('runs a fan-out/fan-in DAG within the configured concurrency limit', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 }).addTask({ id: 'root', run: () => 10 });
    const branches = ['a', 'b', 'c', 'd', 'e'];
    const release = gate();
    const reachedLimit = gate();
    let active = 0;
    let peak = 0;

    for (const [index, id] of branches.entries()) {
      scheduler.addTask({
        id,
        deps: ['root'],
        run: async ({ results }) => {
          assert.deepEqual(results, new Map([['root', 10]]));
          active += 1;
          peak = Math.max(peak, active);
          if (active === 2) reachedLimit.open();
          await release.promise;
          active -= 1;

          return index;
        },
      });
    }

    scheduler.addTask({
      id: 'join',
      deps: branches,
      run: ({ results }) => {
        assert.deepEqual(results, new Map(branches.map((id, index) => [id, index])));

        return results.size;
      },
    });

    const run = scheduler.run();
    await reachedLimit.promise;
    release.open();

    const summary = await run;

    assert.equal(peak, 2);
    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.get('join')?.value, 5);
  });

  it('dispatches ready tasks in standard JavaScript string order', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask(task('z'))
      .addTask(task('a', ['A']))
      .addTask(task('B', ['A']))
      .addTask(task('A'));
    const started: string[] = [];
    scheduler.onEvent((event) => {
      if (event.type === 'task:start') started.push(event.taskId);
    });

    await scheduler.run();

    assert.deepEqual(started, ['A', 'B', 'a', 'z']);
  });
});

describe('task retries and events', () => {
  it('retries with the next attempt number and emits events around invocations', async () => {
    const temporaryError = new Error('temporary failure');
    const sequence: (RunEvent | number)[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'retry',
      retry: { maxRetries: 1 },
      run: ({ taskId, attempt }) => {
        assert.equal(taskId, 'retry');
        sequence.push(attempt);
        if (attempt === 1) throw temporaryError;

        return 'recovered';
      },
    });
    scheduler.onEvent((event) => sequence.push(event));
    const removed: RunEvent[] = [];
    const unsubscribe = scheduler.onEvent((event) => removed.push(event));
    unsubscribe();
    unsubscribe();

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.results.get('retry'), {
      id: 'retry', status: 'succeeded', attempts: 2, value: 'recovered',
    });
    assert.deepEqual(sequence, [
      { type: 'task:start', taskId: 'retry', attempt: 1 },
      1,
      { type: 'task:retry', taskId: 'retry', attempt: 1, error: temporaryError },
      { type: 'task:start', taskId: 'retry', attempt: 2 },
      2,
      { type: 'task:complete', taskId: 'retry', status: 'succeeded', attempts: 2 },
    ]);
    assert.deepEqual(removed, []);
  });

  it('keeps the final rejection after exhausting retries', async () => {
    const attempts: number[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'retry',
      retry: { maxRetries: 2 },
      run: async ({ attempt }) => {
        attempts.push(attempt);
        throw 'failure ' + attempt;
      },
    });
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['retry']);
    assert.deepEqual(attempts, [1, 2, 3]);
    assert.deepEqual(summary.results.get('retry'), {
      id: 'retry', status: 'failed', attempts: 3, error: 'failure 3',
    });
    assert.deepEqual(events.filter((event) => event.type === 'task:retry'), [
      { type: 'task:retry', taskId: 'retry', attempt: 1, error: 'failure 1' },
      { type: 'task:retry', taskId: 'retry', attempt: 2, error: 'failure 2' },
    ]);
  });

  it('respects retry delays and keeps the concurrency slot during the delay', async () => {
    const delayMs = 30;
    const starts: string[] = [];
    let firstFailureAt = 0;
    let elapsed = 0;
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs },
        run: ({ attempt }) => {
          starts.push('a' + attempt);
          if (attempt === 1) {
            firstFailureAt = performance.now();
            throw new Error('retry');
          }

          elapsed = performance.now() - firstFailureAt;
        },
      })
      .addTask({ id: 'b', run: () => starts.push('b') });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(starts, ['a1', 'a2', 'b']);
    assert.ok(elapsed >= delayMs - 1, 'the next attempt must respect the configured delay');
  });

  it('cancels an outstanding retry delay without invoking the next attempt', async () => {
    const controller = new AbortController();
    const failure = new Error('retry');
    const scheduler = new DagScheduler().addTask({
      id: 'retry',
      retry: { maxRetries: 1, delayMs: 1_500 },
      run: () => { throw failure; },
    });
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => {
      events.push(event);
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 0);
      }
    });

    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      watchdog = setTimeout(() => reject(new Error('Retry cancellation did not settle promptly')), 750);
    });
    const summary = await Promise.race([scheduler.run(controller.signal), deadline])
      .finally(() => clearTimeout(watchdog));

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, []);
    assert.equal(summary.results.get('retry')?.status, 'cancelled');
    assert.equal(summary.results.get('retry')?.attempts, 1);
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'retry', attempt: 1 },
      { type: 'task:retry', taskId: 'retry', attempt: 1, error: failure },
      { type: 'task:complete', taskId: 'retry', status: 'cancelled', attempts: 1 },
    ]);
  });
});

describe('failure modes', () => {
  it('aborts in-flight tasks on failure and waits for all of them to settle', async () => {
    const ready = gate();
    const abortReceived = gate();
    const release = gate();
    const failure = new Error('root failure');
    const events: RunEvent[] = [];
    let resolved = false;
    let rejectedTaskStarted = false;
    let resolvedTaskSignal: AbortSignal | undefined;
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a-failing',
        run: async () => {
          await ready.promise;
          throw failure;
        },
      })
      .addTask({
        id: 'b-rejecting',
        run: async ({ signal }) => {
          rejectedTaskStarted = true;
          signal.addEventListener('abort', abortReceived.open, { once: true });
          await release.promise;
          throw new Error('stopped after abort');
        },
      })
      .addTask({
        id: 'c-resolving',
        run: async ({ signal }) => {
          resolvedTaskSignal = signal;
          ready.open();
          await release.promise;

          return 'completed cleanup';
        },
      })
      .addTask(task('d-pending'))
      .addTask(task('e-dependent', ['a-failing']));
    scheduler.onEvent((event) => events.push(event));

    const run = scheduler.run().then((summary) => {
      resolved = true;

      return summary;
    });
    await abortReceived.promise;

    assert.equal(rejectedTaskStarted, true);
    assert.equal(resolvedTaskSignal?.aborted, true);
    assert.equal(resolved, false);
    release.open();

    const summary = await run;

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a-failing', 'c-resolving']);
    assert.equal(summary.results.get('a-failing')?.error, failure);
    assert.equal(summary.results.get('b-rejecting')?.status, 'cancelled');
    assert.equal(summary.results.get('b-rejecting')?.attempts, 1);
    assert.deepEqual(summary.results.get('c-resolving'), {
      id: 'c-resolving', status: 'succeeded', attempts: 1, value: 'completed cleanup',
    });
    for (const id of ['d-pending', 'e-dependent']) {
      assert.equal(summary.results.get(id)?.status, 'cancelled');
      assert.equal(summary.results.get(id)?.attempts, 0);
      assert.deepEqual(events.filter((event) => event.taskId === id), [
        { type: 'task:complete', taskId: id, status: 'cancelled', attempts: 0 },
      ]);
    }
  });

  it('skips direct and transitive dependents while independent branches succeed', async () => {
    const failure = new Error('branch failure');
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({ id: 'broken', run: () => { throw failure; } })
      .addTask(task('direct', ['broken']))
      .addTask(task('transitive', ['direct', 'unrelated']))
      .addTask({
        id: 'unrelated',
        run: ({ signal }) => {
          assert.equal(signal.aborted, false);

          return 'available';
        },
      })
      .addTask({
        id: 'unrelated-child',
        deps: ['unrelated'],
        run: ({ results, signal }) => {
          assert.equal(signal.aborted, false);
          assert.deepEqual(results, new Map([['unrelated', 'available']]));
        },
      });
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual([...summary.order].sort(), ['broken', 'unrelated', 'unrelated-child']);
    assert.equal(summary.results.get('broken')?.error, failure);
    assert.equal(summary.results.get('unrelated')?.status, 'succeeded');
    assert.equal(summary.results.get('unrelated-child')?.status, 'succeeded');
    for (const id of ['direct', 'transitive']) {
      assert.equal(summary.results.get(id)?.status, 'skipped');
      assert.equal(summary.results.get(id)?.attempts, 0);
      assert.deepEqual(events.filter((event) => event.taskId === id), [
        { type: 'task:complete', taskId: id, status: 'skipped', attempts: 0 },
      ]);
    }
  });
});

describe('external cancellation', () => {
  for (const source of ['constructor', 'run'] as const) {
    it('cancels every task when the ' + source + ' signal is already aborted', async () => {
      const constructorController = new AbortController();
      const runController = new AbortController();
      const selectedController = source === 'constructor' ? constructorController : runController;
      selectedController.abort();

      let calls = 0;
      const runTask = () => { calls += 1; };
      const scheduler = new DagScheduler({ signal: constructorController.signal })
        .addTask({ id: 'ready', run: runTask })
        .addTask({ id: 'dependent', deps: ['ready'], run: runTask });
      const events: RunEvent[] = [];
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run(runController.signal);

      assert.equal(calls, 0);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      for (const id of ['ready', 'dependent']) {
        assert.equal(summary.results.get(id)?.status, 'cancelled');
        assert.equal(summary.results.get(id)?.attempts, 0);
        assert.deepEqual(events.filter((event) => event.taskId === id), [
          { type: 'task:complete', taskId: id, status: 'cancelled', attempts: 0 },
        ]);
      }
    });

    it('cancels pending tasks when the ' + source + ' signal aborts mid-run', async () => {
      const constructorController = new AbortController();
      const runController = new AbortController();
      const selectedController = source === 'constructor' ? constructorController : runController;
      const ready = gate();
      const release = gate();
      const receivedSignals: AbortSignal[] = [];
      const scheduler = new DagScheduler({ concurrency: 2, signal: constructorController.signal })
        .addTask({
          id: 'a-resolving',
          run: async ({ signal }) => {
            receivedSignals.push(signal);
            await release.promise;

            return 42;
          },
        })
        .addTask({
          id: 'b-rejecting',
          run: async ({ signal }) => {
            receivedSignals.push(signal);
            ready.open();
            await release.promise;
            throw new Error('stopped');
          },
        })
        .addTask(task('c-pending'));

      const run = scheduler.run(runController.signal);
      await ready.promise;
      selectedController.abort();

      assert.equal(receivedSignals.length, 2);
      assert.ok(receivedSignals.every((signal) => signal.aborted));
      release.open();

      const summary = await run;

      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, ['a-resolving']);
      assert.equal(summary.results.get('a-resolving')?.value, 42);
      assert.equal(summary.results.get('b-rejecting')?.status, 'cancelled');
      assert.equal(summary.results.get('b-rejecting')?.attempts, 1);
      assert.equal(summary.results.get('c-pending')?.status, 'cancelled');
      assert.equal(summary.results.get('c-pending')?.attempts, 0);
    });
  }
});

describe('scheduler reuse', () => {
  it('starts fresh after a failed run and leaves earlier results intact', async () => {
    let rootInvocations = 0;
    const root: TaskDefinition = Object.freeze({
      id: 'root',
      run: () => {
        rootInvocations += 1;
        if (rootInvocations === 1) throw new Error('first run failed');

        return rootInvocations;
      },
    });
    const child = Object.freeze<TaskDefinition>({
      id: 'child',
      deps: Object.freeze(['root', 'root']),
      run: ({ attempt, results, signal }) => {
        assert.equal(attempt, 1);
        assert.equal(signal.aborted, false);

        return results.get('root');
      },
    });
    const scheduler = new DagScheduler().addTask(child).addTask(root);

    const first = await scheduler.run();
    const second = await scheduler.run();
    const third = await scheduler.run();

    assert.equal(first.succeeded, false);
    assert.equal(first.results.get('child')?.status, 'cancelled');
    assert.deepEqual(first.order, ['root']);
    assert.equal(second.succeeded, true);
    assert.equal(second.results.get('child')?.value, 2);
    assert.deepEqual(second.order, ['root', 'child']);
    assert.equal(third.succeeded, true);
    assert.equal(third.results.get('child')?.value, 3);
    assert.deepEqual(child.deps, ['root', 'root']);
  });
});
