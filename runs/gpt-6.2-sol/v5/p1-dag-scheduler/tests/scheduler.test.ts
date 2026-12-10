import { deepEqual, equal, ok, rejects, throws } from 'node:assert/strict';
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
import type { RunEvent, TaskDefinition } from '../src/index.ts';

function gate() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });

  return { promise, open };
}

function task(id: string, ...deps: string[]): TaskDefinition<string> {
  return { id, deps, run: () => id };
}

describe('graph validation', () => {
  it('rejects empty IDs, preserves whitespace in valid IDs, and rejects duplicates', () => {
    for (const id of ['', ' \t\n']) {
      throws(() => validateGraph([task(id)]), { name: 'InvalidConfigError', field: 'id' });
      throws(() => new DagScheduler().addTask(task(id)), InvalidConfigError);
    }

    const scheduler = new DagScheduler().addTask(task(' a ')).addTask(task('a'));
    scheduler.validate();
    throws(() => scheduler.addTask(task(' a ')), { name: 'DuplicateTaskError', taskId: ' a ' });
    throws(() => validateGraph([task('a'), task('a')]), DuplicateTaskError);
  });

  it('rejects unknown dependencies before running tasks even with a pre-aborted signal', async () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => { throw new Error('must not run'); } })
      .addTask(task('b', 'missing'));
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => events.push(event));

    throws(() => scheduler.validate(), UnknownDependencyError);
    await rejects(scheduler.run(AbortSignal.abort()), {
      name: 'UnknownDependencyError',
      taskId: 'b',
      dependencyId: 'missing',
    });
    deepEqual(events, []);
  });

  it('reports only the closed cycle in dependency order, including for a self-loop', () => {
    throws(() => validateGraph([task('a', 'a')]), (error) => {
      ok(error instanceof CycleDetectedError);
      ok(error instanceof SchedulerError);
      deepEqual(error.cycle, ['a', 'a']);
      return true;
    });

    const cyclic = [task('root', 'b'), task('a', 'b'), task('b', 'c'), task('c', 'a')];
    throws(() => topologicalSort(cyclic), {
      name: 'CycleDetectedError',
      cycle: ['b', 'c', 'a', 'b'],
    });
  });

  it('validates retry policies and scheduling options', () => {
    for (const concurrency of [0, -1, 0.5, NaN, -Infinity]) {
      throws(() => new DagScheduler({ concurrency }), {
        name: 'InvalidConfigError', field: 'concurrency',
      });
    }
    throws(() => new DagScheduler({ failureMode: 'other' as 'fail-fast' }), {
      name: 'InvalidConfigError', field: 'failureMode',
    });

    const policies = [
      ...[-1, 1.5, Infinity, NaN].map((maxRetries) => ({ maxRetries })),
      ...[-1, Infinity, NaN].map((delayMs) => ({ maxRetries: 1, delayMs })),
    ];

    for (const retry of policies) {
      const invalid = { ...task('a'), retry };
      const expected = { name: 'InvalidConfigError', field: 'retry' };
      throws(() => validateGraph([invalid]), expected);
      throws(() => new DagScheduler().addTask(invalid), expected);
    }

    const valid = { ...task('a'), retry: { maxRetries: 0, delayMs: 0.5 } };
    new DagScheduler({ concurrency: Infinity }).addTask(valid).validate();
  });
});

describe('topological order', () => {
  it('uses JS string order for both initial and newly ready tasks', () => {
    const tasks = [task('z'), task('a', 'A', 'A'), task('Z', 'A'), task('A'), task('ä')];
    const expected = ['A', 'Z', 'a', 'z', 'ä'];

    deepEqual(topologicalSort(tasks), expected);
    deepEqual(topologicalSort([...tasks].reverse()), expected);
    deepEqual(topologicalSort([]), []);
  });
});

describe('DAG execution', () => {
  it('returns a successful empty summary', async () => {
    deepEqual(await new DagScheduler().run(), {
      succeeded: true, results: new Map(), order: [],
    });
  });

  it('runs a linear graph with only direct dependency results', async () => {
    const scheduler = new DagScheduler()
      .addTask({
        id: 'c',
        deps: ['b'],
        run: ({ results }) => {
          deepEqual([...results], [['b', 5]]);
          return 6;
        },
      })
      .addTask({
        id: 'b',
        deps: ['a', 'a'],
        run: ({ results, taskId, attempt }) => {
          equal(taskId, 'b');
          equal(attempt, 1);
          deepEqual([...results], [['a', 4]]);
          return 5;
        },
      })
      .addTask({
        id: 'a',
        run: ({ results }) => {
          equal(results.size, 0);
          return 4;
        },
      });

    const summary = await scheduler.run();
    equal(summary.succeeded, true);
    deepEqual(summary.order, ['a', 'b', 'c']);
    deepEqual(summary.results.get('c'), { id: 'c', status: 'succeeded', attempts: 1, value: 6 });
  });

  it('runs a diamond and passes an undefined dependency value as an entry', async () => {
    const scheduler = new DagScheduler()
      .addTask({
        id: 'join',
        deps: ['right', 'left'],
        run: ({ results }) => {
          deepEqual([...results], [['right', 'right'], ['left', undefined]]);
          return results.size;
        },
      })
      .addTask(task('unrelated'))
      .addTask({
        id: 'left',
        deps: ['root'],
        run: ({ results }) => {
          deepEqual([...results], [['root', 'root']]);
        },
      })
      .addTask(task('right', 'root'))
      .addTask(task('root'));

    const summary = await scheduler.run();
    equal(summary.succeeded, true);
    equal(summary.results.get('join')?.value, 2);
    equal(summary.order.at(-1), 'join');
  });

  it('runs a fan-out and waits for all branches at fan-in', async () => {
    const scheduler = new DagScheduler().addTask(task('root'));
    const branches = ['a', 'b', 'c', 'd'];
    const release = gate();
    const allStarted = gate();
    const started: string[] = [];

    for (const id of [...branches].reverse()) {
      scheduler.addTask({
        id,
        deps: ['root'],
        async run({ results }) {
          deepEqual([...results], [['root', 'root']]);
          started.push(id);
          if (started.length === branches.length) allStarted.open();

          await release.promise;
          return id;
        },
      });
    }
    scheduler.addTask({
      id: 'join',
      deps: branches,
      run: ({ results }) => {
        deepEqual([...results], branches.map((id) => [id, id]));
      },
    });

    const run = scheduler.run();
    await allStarted.promise;
    deepEqual(started, branches);

    release.open();
    const summary = await run;
    equal(summary.succeeded, true);
    deepEqual(summary.order, ['root', ...branches, 'join']);
  });

  it('dispatches the smallest ready ID within the active limit and records settlement order', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 });
    const releases = { Z: gate(), b: gate(), c: gate(), d: gate(), z: gate() };
    const starts: string[] = [];
    const seenThree = gate();
    const seenFour = gate();
    let active = 0;
    let peak = 0;

    for (const id of ['z', 'd', 'c', 'b', 'Z'] as const) {
      scheduler.addTask({
        id,
        deps: id === 'c' ? ['b'] : [],
        async run() {
          starts.push(id);
          active++;
          peak = Math.max(peak, active);
          if (starts.length === 3) seenThree.open();
          if (starts.length === 4) seenFour.open();

          await releases[id].promise;
          active--;
          return id;
        },
      });
    }

    const run = scheduler.run();
    deepEqual(starts, ['Z', 'b']);

    releases.b.open();
    await seenThree.promise;
    deepEqual(starts, ['Z', 'b', 'c']);

    releases.c.open();
    await seenFour.promise;
    deepEqual(starts, ['Z', 'b', 'c', 'd']);

    releases.d.open();
    releases.z.open();
    releases.Z.open();
    const summary = await run;
    equal(peak, 2);
    deepEqual(starts, ['Z', 'b', 'c', 'd', 'z']);
    deepEqual(summary.order, ['b', 'c', 'd', 'Z', 'z']);
  });
});

describe('retry', () => {
  it('waits for the delay and holds the concurrency slot through the retry', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 });
    const error = new Error('first attempt');
    const invocations: string[] = [];
    let failedAt = 0;
    let retryAt = 0;

    scheduler.addTask(task('b')).addTask({
      id: 'a',
      retry: { maxRetries: 1, delayMs: 15 },
      run({ attempt }) {
        invocations.push(`a${attempt}`);

        if (attempt === 1) {
          failedAt = performance.now();
          throw error;
        }

        retryAt = performance.now();
        return 'ok';
      },
    });
    scheduler.onEvent((event) => {
      if (event.type === 'task:start' && event.taskId === 'b') invocations.push('b');
    });

    const summary = await scheduler.run();
    deepEqual(invocations, ['a1', 'a2', 'b']);
    ok(retryAt - failedAt >= 15);
    deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, value: 'ok' });
    deepEqual(summary.order, ['a', 'b']);
  });

  it('fails with the final error after exhausting retries', async () => {
    const error = new Error('last attempt');
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 2 },
      async run({ attempt }) {
        throw attempt === 3 ? error : new Error('earlier attempt');
      },
    });

    const summary = await scheduler.run();
    equal(summary.succeeded, false);
    deepEqual(summary.order, ['a']);
    deepEqual(summary.results.get('a'), { id: 'a', status: 'failed', attempts: 3, error });
  });

  it('cancels promptly during a retry delay without invoking another attempt', { timeout: 1000 }, async () => {
    const controller = new AbortController();
    const retry = gate();
    const attempts: number[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs: 2000 },
        run({ attempt }) {
          attempts.push(attempt);
          throw new Error('retry me');
        },
      })
      .addTask(task('b'));
    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') retry.open();
    });

    const run = scheduler.run(controller.signal);
    await retry.promise;
    controller.abort();

    const summary = await run;
    deepEqual(attempts, [1]);
    deepEqual(summary.order, []);
    deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
    deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
  });
});

describe('failure modes', () => {
  it('aborts in-flight tasks, cancels pending tasks, and waits for cleanup in fail-fast mode', async () => {
    const fail = gate();
    const aborted = gate();
    const cleanup = gate();
    const events: RunEvent[] = [];
    const error = new Error('task failed');
    let finished = false;
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a',
        async run() {
          await fail.promise;
          throw error;
        },
      })
      .addTask({
        id: 'b',
        async run({ signal }) {
          signal.addEventListener('abort', aborted.open, { once: true });
          await aborted.promise;
          ok(signal.aborted);
          throw signal.reason;
        },
      })
      .addTask({
        id: 'c',
        async run({ signal }) {
          await cleanup.promise;
          ok(signal.aborted);
          return 'clean';
        },
      })
      .addTask(task('d'))
      .addTask(task('e', 'c'));
    scheduler.onEvent((event) => events.push(event));

    const run = scheduler.run().then((summary) => {
      finished = true;
      return summary;
    });
    fail.open();
    await aborted.promise;

    equal(finished, false);
    deepEqual(events.filter((event) => event.type === 'task:start').map((event) => event.taskId), [
      'a', 'b', 'c',
    ]);
    cleanup.open();

    const summary = await run;
    equal(summary.succeeded, false);
    deepEqual(summary.order, ['a', 'c']);
    deepEqual(summary.results.get('a'), { id: 'a', status: 'failed', attempts: 1, error });
    deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 1 });
    deepEqual(summary.results.get('c'), { id: 'c', status: 'succeeded', attempts: 1, value: 'clean' });
    deepEqual(summary.results.get('d'), { id: 'd', status: 'cancelled', attempts: 0 });
    deepEqual(summary.results.get('e'), { id: 'e', status: 'cancelled', attempts: 0 });
  });

  it('aborts before handling the next rejection when in-flight tasks reject together', async () => {
    const error = new Error('failed');
    const scheduler = new DagScheduler();

    for (const id of ['a', 'b']) {
      scheduler.addTask({ id, run: () => Promise.reject(error) });
    }

    const summary = await scheduler.run();
    deepEqual(summary.order, ['a']);
    equal(summary.results.get('a')?.status, 'failed');
    equal(summary.results.get('b')?.status, 'cancelled');
  });

  it('skips all descendants once and runs independent branches in continue-on-error mode', async () => {
    const error = new Error('branch failed');
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error', concurrency: 1 })
      .addTask({ id: 'a', run: () => { throw error; } })
      .addTask(task('b', 'a'))
      .addTask(task('c', 'a'))
      .addTask(task('d', 'b', 'c', 'x'))
      .addTask({
        id: 'x',
        run({ signal }) {
          equal(signal.aborted, false);
          return 'x';
        },
      })
      .addTask(task('y', 'x'));
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();
    equal(summary.succeeded, false);
    deepEqual(summary.order, ['a', 'x', 'y']);

    for (const id of ['b', 'c', 'd']) {
      deepEqual(summary.results.get(id), { id, status: 'skipped', attempts: 0 });
      deepEqual(events.filter((event) => event.taskId === id), [
        { type: 'task:complete', taskId: id, status: 'skipped', attempts: 0 },
      ]);
    }
  });
});

describe('external cancellation', () => {
  for (const source of ['constructor', 'run'] as const) {
    const other = source === 'constructor' ? 'run' : 'constructor';

    describe(`${source} signal`, () => {
      it('cancels every task when already aborted even if the other signal is live', async () => {
        const signals = { constructor: new AbortController(), run: new AbortController() };
        signals[source].abort();
        const scheduler = new DagScheduler({ signal: signals.constructor.signal })
          .addTask(task('a'))
          .addTask(task('b', 'a'));
        const events: RunEvent[] = [];
        scheduler.onEvent((event) => events.push(event));

        const summary = await scheduler.run(signals.run.signal);
        equal(summary.succeeded, false);
        equal(signals[other].signal.aborted, false);
        deepEqual(summary.order, []);
        deepEqual([...summary.results.values()], [
          { id: 'a', status: 'cancelled', attempts: 0 },
          { id: 'b', status: 'cancelled', attempts: 0 },
        ]);
        deepEqual(events, [
          { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
          { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
        ]);
      });

      it('signals both in-flight tasks and waits for the task that resolves', async () => {
        const signals = { constructor: new AbortController(), run: new AbortController() };
        const cleanup = gate();
        const pendingCancelled = gate();
        const reason = new Error('external');
        let seenReason: unknown;
        let finished = false;
        const scheduler = new DagScheduler({ concurrency: 2, signal: signals.constructor.signal })
          .addTask({
            id: 'a',
            run({ signal }) {
              return new Promise((_, reject) => {
                signal.addEventListener('abort', () => {
                  seenReason = signal.reason;
                  reject(signal.reason);
                }, { once: true });
              });
            },
          })
          .addTask({
            id: 'b',
            async run({ signal }) {
              await cleanup.promise;
              equal(signal.aborted, true);
              return 'done';
            },
          })
          .addTask(task('c', 'b'));
        scheduler.onEvent((event) => {
          if (event.taskId === 'c' && event.type === 'task:complete') pendingCancelled.open();
        });

        const run = scheduler.run(signals.run.signal).then((summary) => {
          finished = true;
          return summary;
        });
        signals[source].abort(reason);
        await pendingCancelled.promise;

        equal(finished, false);
        equal(seenReason, reason);
        equal(signals[other].signal.aborted, false);
        cleanup.open();

        const summary = await run;
        equal(summary.succeeded, false);
        deepEqual(summary.order, ['b']);
        equal(summary.results.get('a')?.status, 'cancelled');
        equal(summary.results.get('b')?.value, 'done');
        deepEqual(summary.results.get('c'), { id: 'c', status: 'cancelled', attempts: 0 });
      });
    });
  }
});

describe('events and reuse', () => {
  it('emits each event synchronously at its transition and supports idempotent unsubscribe', async () => {
    const scheduler = new DagScheduler();
    const error = new Error('first attempt');
    const events: (RunEvent | string)[] = [];
    const unsubscribed: RunEvent[] = [];
    const unsubscribe = scheduler.onEvent((event) => unsubscribed.push(event));

    scheduler.onEvent((event) => {
      events.push(event);
      if (event.type === 'task:retry') {
        unsubscribe();
        unsubscribe();
      }
    });
    scheduler.addTask({
      id: 'a',
      retry: { maxRetries: 1 },
      run({ attempt }) {
        events.push(`invoke ${attempt}`);
        if (attempt === 1) throw error;
        return 2;
      },
    });

    const summary = await scheduler.run();
    equal(summary.succeeded, true);
    deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      'invoke 1',
      { type: 'task:retry', taskId: 'a', attempt: 1, error },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      'invoke 2',
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);
    deepEqual(unsubscribed, events.filter((event) => typeof event !== 'string').slice(0, 2));
  });

  it('keeps attempt counts, dependencies, and signals independent across overlapping runs', async () => {
    const release = gate();
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        async run({ signal }) {
          await release.promise;
          signal.throwIfAborted();
          return 'a';
        },
      })
      .addTask({
        id: 'b',
        deps: ['a'],
        run({ results, attempt }) {
          equal(attempt, 1);
          deepEqual([...results], [['a', 'a']]);
          return 'b';
        },
      });
    const controller = new AbortController();

    const first = scheduler.run(controller.signal);
    const second = scheduler.run();
    controller.abort();
    release.open();

    const [cancelled, succeeded] = await Promise.all([first, second]);
    const third = await scheduler.run();
    equal(cancelled.succeeded, false);
    equal(cancelled.results.get('a')?.attempts, 1);
    equal(cancelled.results.get('b')?.attempts, 0);
    equal(succeeded.succeeded, true);
    deepEqual(succeeded.order, ['a', 'b']);
    deepEqual(third, succeeded);
    ok(third.results !== succeeded.results);
  });
});
