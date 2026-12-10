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
import type { FailureMode, RetryPolicy, RunEvent, TaskDefinition } from '../src/index.ts';

function task(id: string, deps?: readonly string[]): TaskDefinition {
  return { id, deps, run: () => id };
}

function invalidField(field: string): (error: unknown) => boolean {
  return error => error instanceof InvalidConfigError
    && error.name === 'InvalidConfigError'
    && error.field === field;
}

describe('graph and configuration', () => {
  it('rejects empty, whitespace-only and non-string IDs', () => {
    for (const id of ['', ' \t', 1 as unknown as string]) {
      const definition = task(id);
      assert.throws(() => validateGraph([definition]), invalidField('id'));
      assert.throws(() => new DagScheduler().addTask(definition), invalidField('id'));
    }
  });

  it('reports duplicate IDs and checks for duplicates before retry settings', () => {
    const duplicate = (error: unknown): boolean => error instanceof DuplicateTaskError
      && error instanceof SchedulerError
      && error.name === 'DuplicateTaskError'
      && error.taskId === 'a';
    const first = task('a');
    const second = { ...first, retry: { maxRetries: -1 } };

    assert.throws(() => validateGraph([first, second]), duplicate);
    assert.throws(() => new DagScheduler().addTask(first).addTask(second), duplicate);
  });

  it('rejects unknown dependencies before executing any task', async () => {
    let invoked = false;
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => { invoked = true; } })
      .addTask(task('b', ['missing']));
    const unknown = (error: unknown): boolean => error instanceof UnknownDependencyError
      && error.name === 'UnknownDependencyError'
      && error.taskId === 'b'
      && error.dependencyId === 'missing';

    assert.throws(() => scheduler.validate(), unknown);
    await assert.rejects(scheduler.run(), unknown);
    assert.equal(invoked, false);
  });

  it('reports ordered cycles and excludes paths leading into them', () => {
    for (const [definitions, cycle] of [
      [[task('a', ['a'])], ['a', 'a']],
      [[task('root', ['b']), task('a', ['c']), task('b', ['a']), task('c', ['b'])], ['b', 'a', 'c', 'b']],
    ] as const) {
      assert.throws(() => topologicalSort(definitions), error => {
        assert.ok(error instanceof CycleDetectedError);
        assert.equal(error.name, 'CycleDetectedError');
        assert.deepEqual(error.cycle, cycle);
        return true;
      });
    }
  });

  it('validates constructor options', () => {
    for (const concurrency of [0, -1, 1.5, -Infinity, NaN]) {
      assert.throws(() => new DagScheduler({ concurrency }), invalidField('concurrency'));
    }

    assert.throws(
      () => new DagScheduler({ failureMode: 'other' as FailureMode }),
      invalidField('failureMode'),
    );
  });

  it('checks retry policies both on registration and during graph validation', () => {
    const policies: RetryPolicy[] = [
      ...[-1, 0.5, Infinity, NaN].map(maxRetries => ({ maxRetries })),
      ...[-1, Infinity, NaN].map(delayMs => ({ maxRetries: 1, delayMs })),
    ];

    for (const retry of policies) {
      const definition = { ...task('a'), retry };
      assert.throws(() => validateGraph([definition]), invalidField('retry'));
      assert.throws(() => new DagScheduler().addTask(definition), invalidField('retry'));
    }

    validateGraph([{ ...task('a'), retry: { maxRetries: 0, delayMs: 0.5 } }]);
  });

  it('sorts the current ready set with JS string ordering', () => {
    assert.deepEqual(
      topologicalSort([task('z'), task('a'), task('B', ['A', 'A']), task('A')]),
      ['A', 'B', 'a', 'z'],
    );
  });
});

describe('dependency execution', () => {
  it('returns a successful empty run', async () => {
    assert.deepEqual(await new DagScheduler().run(), {
      succeeded: true, results: new Map(), order: [],
    });
  });

  it('passes only direct dependency values in a linear graph', async () => {
    const scheduler = new DagScheduler()
      .addTask({
        id: 'c', deps: ['b'],
        run: ({ results }) => {
          assert.deepEqual([...results], [['b', 4]]);
          return 8;
        },
      })
      .addTask({
        id: 'b', deps: ['a', 'a'],
        run: ({ results }) => {
          assert.deepEqual([...results], [['a', 2]]);
          return 4;
        },
      })
      .addTask({
        id: 'a',
        run: ({ results }) => {
          assert.equal(results.size, 0);
          return 2;
        },
      });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['a', 'b', 'c']);
    assert.deepEqual(summary.results.get('c'), {
      id: 'c', status: 'succeeded', attempts: 1, value: 8,
    });
  });

  it('joins both arms of a diamond without exposing the root', async () => {
    const scheduler = new DagScheduler()
      .addTask(task('root'))
      .addTask(task('right', ['root']))
      .addTask(task('left', ['root']))
      .addTask({ id: 'join', deps: ['right', 'left'], run: ({ results }) => [...results] });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.results.get('join')?.value, [['right', 'right'], ['left', 'left']]);
  });

  it('fans out to every child and waits for them all before joining', async () => {
    const scheduler = new DagScheduler().addTask(task('root'));
    const release = Promise.withResolvers<void>();

    for (const id of ['a', 'b', 'c', 'd']) {
      scheduler.addTask({
        id, deps: ['root'],
        run: async ({ results }) => {
          assert.deepEqual([...results], [['root', 'root']]);
          if (id === 'a') await release.promise;
          return id === 'b' ? undefined : id;
        },
      });
    }

    scheduler.addTask({ id: 'join', deps: ['a', 'b', 'c', 'd'], run: ({ results }) => [...results] });
    scheduler.onEvent(event => {
      if (event.type === 'task:complete' && event.taskId === 'd') release.resolve();
    });

    const summary = await scheduler.run();
    assert.deepEqual(summary.order, ['root', 'b', 'c', 'd', 'a', 'join']);
    assert.deepEqual(summary.results.get('join')?.value, [['a', 'a'], ['b', undefined], ['c', 'c'], ['d', 'd']]);
  });
});

describe('dispatch', () => {
  it('enforces the concurrency limit and orders settlement separately from starts', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 });
    const started = new Map<string, ReturnType<typeof Promise.withResolvers<void>>>();
    const releases = new Map<string, ReturnType<typeof Promise.withResolvers<void>>>();
    const startOrder: string[] = [];
    let active = 0;
    let peak = 0;

    for (const id of ['d', 'c', 'b', 'a']) {
      const start = Promise.withResolvers<void>();
      const release = Promise.withResolvers<void>();
      started.set(id, start);
      releases.set(id, release);

      scheduler.addTask({
        id,
        run: async () => {
          startOrder.push(id);
          active += 1;
          peak = Math.max(peak, active);
          start.resolve();
          await release.promise;
          active -= 1;
        },
      });
    }

    const run = scheduler.run();
    await started.get('b')!.promise;
    assert.deepEqual(startOrder, ['a', 'b']);

    releases.get('b')!.resolve();
    await started.get('c')!.promise;
    releases.get('c')!.resolve();
    await started.get('d')!.promise;
    releases.get('d')!.resolve();
    releases.get('a')!.resolve();

    assert.equal(peak, 2);
    assert.deepEqual(startOrder, ['a', 'b', 'c', 'd']);
    assert.deepEqual((await run).order, ['b', 'c', 'd', 'a']);
  });

  it('picks newly ready tasks ahead of larger IDs already queued', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask(task('z'))
      .addTask(task('b', ['A']))
      .addTask(task('a'))
      .addTask(task('A'));

    assert.deepEqual((await scheduler.run()).order, ['A', 'a', 'b', 'z']);
  });
});

describe('retries and events', () => {
  it('emits synchronous start, retry and completion events and supports unsubscribe', async () => {
    const failure = new Error('first attempt');
    const events: RunEvent[] = [];
    const observed: RunEvent[] = [];
    let checkStarts = true;
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 1 },
      run: ({ attempt, taskId }) => {
        if (checkStarts) {
          assert.deepEqual(events.at(-1), { type: 'task:start', taskId, attempt });
        }

        if (attempt === 1) throw failure;
        return 42;
      },
    });

    const unsubscribe = scheduler.onEvent(event => events.push(event));
    const unsubscribeSecond = scheduler.onEvent(event => {
      observed.push(event);
      unsubscribeSecond();
    });

    const summary = await scheduler.run();
    assert.deepEqual(summary.results.get('a'), {
      id: 'a', status: 'succeeded', attempts: 2, value: 42,
    });
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error: failure },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);
    assert.deepEqual(observed, [events[0]]);

    unsubscribe();
    unsubscribe();
    checkStarts = false;
    assert.equal((await scheduler.run()).succeeded, true);
    assert.equal(events.length, 4);
  });

  it('preserves the last error after exhausting retries', async () => {
    const errors = [new Error('first'), new Error('second'), new Error('last')];
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 2 },
      run: async ({ attempt }) => { throw errors[attempt - 1]; },
    });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results.get('a'), {
      id: 'a', status: 'failed', attempts: 3, error: errors[2],
    });
  });

  it('waits between retries and holds its concurrency slot during the delay', async () => {
    const attempts: number[] = [];
    const starts: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a', retry: { maxRetries: 1, delayMs: 30 },
        run: ({ attempt }) => {
          attempts.push(performance.now());
          if (attempt === 1) throw new Error('retry');
        },
      })
      .addTask(task('b'));

    scheduler.onEvent(event => {
      if (event.type === 'task:start') starts.push(event.taskId);
    });

    assert.equal((await scheduler.run()).succeeded, true);
    const [first, second] = attempts;
    assert.ok(first !== undefined && second !== undefined);
    assert.ok(second - first >= 25);
    assert.deepEqual(starts, ['a', 'a', 'b']);
  });

  it('cancels promptly in a retry delay without starting another attempt', async () => {
    const controller = new AbortController();
    const retry = Promise.withResolvers<void>();
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 2, delayMs: 60_000 },
      run: () => { throw new Error('retry'); },
    });
    scheduler.onEvent(event => {
      events.push(event);
      if (event.type === 'task:retry') retry.resolve();
    });

    const run = scheduler.run(controller.signal);
    await retry.promise;
    controller.abort();

    const summary = await run;
    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 1);
    assert.deepEqual(summary.order, []);
    assert.deepEqual(events.map(event => event.type), ['task:start', 'task:retry', 'task:complete']);
  });
});

describe('failure and cancellation', () => {
  it('aborts in-flight tasks in fail-fast and waits for their cleanup', async () => {
    const trigger = Promise.withResolvers<void>();
    const aborted = Promise.withResolvers<void>();
    const cleanup = Promise.withResolvers<void>();
    const failure = new Error('failed');
    let inFlightSignal: AbortSignal | undefined;
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({ id: 'a', run: async () => { await trigger.promise; throw failure; } })
      .addTask({
        id: 'b',
        run: async ({ signal }) => {
          inFlightSignal = signal;
          signal.addEventListener('abort', () => aborted.resolve(), { once: true });
          await cleanup.promise;
          throw new Error('stopped');
        },
      })
      .addTask({ id: 'c', run: async () => { await cleanup.promise; return 'finished'; } })
      .addTask(task('d'))
      .addTask(task('e', ['a']));
    const events: RunEvent[] = [];
    scheduler.onEvent(event => events.push(event));

    let finished = false;
    const run = scheduler.run().then(summary => {
      finished = true;
      return summary;
    });

    trigger.resolve();
    await aborted.promise;
    assert.equal(inFlightSignal?.aborted, true);
    assert.equal(finished, false);
    cleanup.resolve();

    const summary = await run;
    assert.deepEqual(summary.order, ['a', 'c']);
    assert.equal(summary.results.get('a')?.error, failure);
    assert.equal(summary.results.get('b')?.status, 'cancelled');
    assert.equal(summary.results.get('b')?.attempts, 1);
    assert.equal(summary.results.get('c')?.value, 'finished');
    assert.deepEqual(events.filter(event => event.type === 'task:start').map(event => event.taskId), ['a', 'b', 'c']);

    for (const id of ['d', 'e']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
    }
  });

  it('cancels pending tasks as soon as a synchronous failure exhausts its retries', async () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => { throw new Error('failed'); } })
      .addTask(task('b'));

    const summary = await scheduler.run();
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
  });

  it('skips transitive dependents and completes independent branches', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({ id: 'a', run: () => { throw new Error('failed'); } })
      .addTask(task('b', ['a']))
      .addTask(task('c', ['a', 'b', 'd']))
      .addTask(task('d'))
      .addTask(task('e', ['d']));
    const events: RunEvent[] = [];
    scheduler.onEvent(event => events.push(event));

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a', 'd', 'e']);

    for (const id of ['b', 'c']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'skipped', attempts: 0 });
      assert.deepEqual(events.filter(event => event.taskId === id), [
        { type: 'task:complete', taskId: id, status: 'skipped', attempts: 0 },
      ]);
    }
  });

  for (const source of ['constructor', 'run'] as const) {
    describe(source + ' signal', () => {
      it('cancels every task before an aborted run starts', async () => {
        const controller = new AbortController();
        const other = new AbortController();
        const scheduler = new DagScheduler({
          signal: source === 'constructor' ? controller.signal : other.signal,
        }).addTask(task('a')).addTask(task('b', ['a']));
        const events: RunEvent[] = [];
        scheduler.onEvent(event => events.push(event));

        controller.abort();
        const summary = await scheduler.run(source === 'run' ? controller.signal : other.signal);

        assert.equal(summary.succeeded, false);
        assert.deepEqual(summary.order, []);
        assert.deepEqual([...summary.results.values()], [
          { id: 'a', status: 'cancelled', attempts: 0 },
          { id: 'b', status: 'cancelled', attempts: 0 },
        ]);
        assert.deepEqual(events, [
          { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
          { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
        ]);
      });

      it('forwards a mid-run abort and preserves a normally resolved value', async () => {
        const controller = new AbortController();
        const other = new AbortController();
        const release = Promise.withResolvers<void>();
        let contextSignal: AbortSignal | undefined;
        const scheduler = new DagScheduler({
          signal: source === 'constructor' ? controller.signal : other.signal,
        })
          .addTask({
            id: 'a',
            run: async ({ signal }) => {
              contextSignal = signal;
              await release.promise;
              return 7;
            },
          })
          .addTask({
            id: 'b',
            run: ({ signal }) => new Promise((_, reject) => {
              signal.addEventListener('abort', () => reject(signal.reason), { once: true });
            }),
          })
          .addTask(task('c', ['a']));

        const run = scheduler.run(source === 'run' ? controller.signal : other.signal);
        controller.abort();
        assert.equal(contextSignal?.aborted, true);
        release.resolve();

        const summary = await run;
        assert.deepEqual(summary.order, ['a']);
        assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, value: 7 });
        assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 1 });
        assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'cancelled', attempts: 0 });
      });
    });
  }
});

describe('scheduler reuse', () => {
  it('keeps overlapping and later runs independent', async () => {
    const controller = new AbortController();
    let count = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'a', run: ({ attempt }) => [++count, attempt],
    });

    controller.abort();
    const [cancelled, first, second] = await Promise.all([
      scheduler.run(controller.signal), scheduler.run(), scheduler.run(),
    ]);
    const third = await scheduler.run();

    assert.equal(cancelled.results.get('a')?.status, 'cancelled');
    assert.deepEqual(first.results.get('a')?.value, [1, 1]);
    assert.deepEqual(second.results.get('a')?.value, [2, 1]);
    assert.deepEqual(third.results.get('a')?.value, [3, 1]);
  });
});
