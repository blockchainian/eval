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

function task(id: string, deps?: readonly string[]): TaskDefinition<string> {
  return { id, deps, run: () => id };
}

function invalidField(field: string) {
  return (error: unknown) => error instanceof InvalidConfigError && error.field === field;
}

describe('Graph validation', () => {
  it('rejects empty, whitespace-only, and non-string IDs', () => {
    for (const id of ['', ' \t\n', 1 as unknown as string]) {
      assert.throws(() => validateGraph([task(id)]), invalidField('id'));
      assert.throws(() => new DagScheduler().addTask(task(id)), invalidField('id'));
    }

    validateGraph([task(' a '), task('a')]);
  });

  it('reports the duplicated ID and does not replace the registered task', async () => {
    const original = task('a');
    const duplicate = { id: 'a', run: () => 2 };
    const isDuplicate = (error: unknown) =>
      error instanceof DuplicateTaskError &&
      error instanceof SchedulerError &&
      error.name === 'DuplicateTaskError' &&
      error.taskId === 'a';

    assert.throws(() => validateGraph([original, duplicate]), isDuplicate);

    const scheduler = new DagScheduler().addTask(original);
    assert.throws(() => scheduler.addTask(duplicate), isDuplicate);
    assert.equal((await scheduler.run()).results.get('a')?.value, 'a');
  });

  it('validates dependencies before running even with a pre-aborted signal', async () => {
    let invoked = false;
    const scheduler = new DagScheduler()
      .addTask({ id: 'root', run: () => { invoked = true; } })
      .addTask(task('a', ['missing']));

    const isUnknown = (error: unknown) =>
      error instanceof UnknownDependencyError &&
      error.name === 'UnknownDependencyError' &&
      error.taskId === 'a' &&
      error.dependencyId === 'missing';

    assert.throws(() => scheduler.validate(), isUnknown);
    await assert.rejects(scheduler.run(AbortSignal.abort()), isUnknown);
    assert.equal(invoked, false);
  });

  it('reports self-loops and the ordered edges of a multi-node cycle', () => {
    assert.throws(
      () => validateGraph([task('a', ['a'])]),
      { name: 'CycleDetectedError', cycle: ['a', 'a'] },
    );

    const tasks = [task('root', ['a']), task('a', ['c']), task('b', ['a']), task('c', ['b'])];
    assert.throws(() => topologicalSort(tasks), (error) => {
      assert.ok(error instanceof CycleDetectedError);
      assert.deepEqual(error.cycle, ['a', 'c', 'b', 'a']);
      return true;
    });
  });

  it('rejects invalid retry policies during both registration and graph validation', () => {
    for (const retry of [
      { maxRetries: -1 },
      { maxRetries: 0.1 },
      { maxRetries: Infinity },
      { maxRetries: NaN },
      { maxRetries: 1, delayMs: -1 },
      { maxRetries: 1, delayMs: Infinity },
      { maxRetries: 1, delayMs: NaN },
    ]) {
      const definition = { ...task('a'), retry };
      assert.throws(() => validateGraph([definition]), invalidField('retry'));
      assert.throws(() => new DagScheduler().addTask(definition), invalidField('retry'));
    }

    validateGraph([{ ...task('a'), retry: { maxRetries: 0, delayMs: 0.5 } }]);
  });

  it('selects the smallest available ID after each topological removal', () => {
    const tasks = [
      task('z'), task('B', ['A', 'A']), task('a', ['B']),
      task('A'), task('ä'), task('0', ['A']),
    ];

    assert.deepEqual(topologicalSort(tasks), ['A', '0', 'B', 'a', 'z', 'ä']);
    assert.deepEqual(topologicalSort([...tasks].reverse()), topologicalSort(tasks));
    assert.deepEqual(topologicalSort([]), []);
  });
});

describe('Scheduler configuration', () => {
  it('rejects invalid concurrency and failure modes', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity, '2' as unknown as number]) {
      assert.throws(() => new DagScheduler({ concurrency }), invalidField('concurrency'));
    }

    assert.throws(
      () => new DagScheduler({ failureMode: 'unknown' as FailureMode }),
      invalidField('failureMode'),
    );
    new DagScheduler({ concurrency: Infinity });
  });
});

describe('Dependency execution', () => {
  it('succeeds immediately with an empty graph', async () => {
    assert.deepEqual(
      await new DagScheduler().run(AbortSignal.abort()),
      { succeeded: true, results: new Map(), order: [] },
    );
  });

  it('passes only direct dependency results along a linear graph', async () => {
    const scheduler = new DagScheduler()
      .addTask({
        id: 'end',
        deps: ['middle', 'middle'],
        run: ({ results }) => [...results],
      })
      .addTask({
        id: 'middle',
        deps: ['start'],
        run: ({ results }) => [...results],
      })
      .addTask({
        id: 'start',
        run: ({ results }) => [...results],
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['start', 'middle', 'end']);
    assert.deepEqual(summary.results.get('end'), {
      id: 'end', status: 'succeeded', attempts: 1, value: [['middle', [['start', []]]]],
    });
  });

  it('joins both sides of a diamond without passing the root to the join', async () => {
    const scheduler = new DagScheduler()
      .addTask(task('root'))
      .addTask({ id: 'left', deps: ['root'], run: ({ results }) => [...results] })
      .addTask({ id: 'right', deps: ['root'], run: async ({ results }) => [...results] })
      .addTask({
        id: 'join',
        deps: ['right', 'left'],
        run: ({ results }) => results,
      });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.results.get('join')?.value, new Map([
      ['right', [['root', 'root']]],
      ['left', [['root', 'root']]],
    ]));
  });

  it('waits for all fan-out branches before starting the fan-in', async () => {
    const ids = ['a', 'b', 'c', 'd'];
    const gates = new Map(ids.map((id) => [id, Promise.withResolvers<string | undefined>()]));
    const started = Promise.withResolvers<void>();
    const scheduler = new DagScheduler().addTask(task('root'));
    let running = 0;
    let joined = false;

    for (const id of ids) {
      scheduler.addTask({
        id,
        deps: ['root'],
        run: ({ results }) => {
          assert.deepEqual(results, new Map([['root', 'root']]));

          running += 1;
          if (running === ids.length) {
            started.resolve();
          }

          return gates.get(id)!.promise;
        },
      });
    }

    scheduler.addTask({
      id: 'join',
      deps: ids,
      run: ({ results }) => {
        joined = true;
        return results;
      },
    });

    const run = scheduler.run();
    await started.promise;

    for (const id of ['c', 'd', 'b']) {
      gates.get(id)!.resolve(id);
    }
    assert.equal(joined, false);
    gates.get('a')!.resolve(undefined);

    const summary = await run;
    assert.deepEqual(summary.order, ['root', 'c', 'd', 'b', 'a', 'join']);
    assert.deepEqual(summary.results.get('join')?.value, new Map<string, unknown>([
      ['a', undefined], ['b', 'b'], ['c', 'c'], ['d', 'd'],
    ]));
  });
});

describe('Dispatch', () => {
  it('limits peak activity and chooses the smallest ready ID for each free slot', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const gates = new Map(ids.map((id) => [id, Promise.withResolvers<void>()]));
    const starts = new Map(ids.map((id) => [id, Promise.withResolvers<void>()]));
    const started: string[] = [];
    let active = 0;
    let peak = 0;

    const scheduler = new DagScheduler({ concurrency: 2 });
    for (const id of [...ids].reverse()) {
      scheduler.addTask({
        id,
        deps: id === 'a' ? ['c'] : [],
        run: async () => {
          active += 1;
          peak = Math.max(peak, active);
          started.push(id);
          starts.get(id)!.resolve();

          await gates.get(id)!.promise;
          active -= 1;
        },
      });
    }

    const run = scheduler.run();
    assert.deepEqual(started, ['b', 'c']);

    gates.get('c')!.resolve();
    await starts.get('a')!.promise;
    assert.deepEqual(started, ['b', 'c', 'a']);

    for (const id of ['a', 'b', 'd', 'e']) {
      gates.get(id)!.resolve();
    }

    const summary = await run;
    assert.deepEqual(started, ['b', 'c', 'a', 'd', 'e']);
    assert.deepEqual(summary.order, ['c', 'a', 'b', 'd', 'e']);
    assert.equal(peak, 2);
  });
});

describe('Retries and events', () => {
  it('holds its slot during the delay and emits start, retry and complete in order', async () => {
    const error = new Error('try again');
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 });
    const delayMs = 15;
    let failedAt = 0;
    let retriedAt = 0;

    scheduler.addTask({
      id: 'a',
      retry: { maxRetries: 1, delayMs },
      run: ({ attempt, taskId }) => {
        assert.equal(taskId, 'a');
        if (attempt === 1) {
          throw error;
        }

        retriedAt = performance.now();
        return 42;
      },
    }).addTask(task('b'));

    scheduler.onEvent((event) => {
      events.push(event);
      if (event.type === 'task:retry') {
        failedAt = performance.now();
      }
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.ok(retriedAt - failedAt >= delayMs);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, value: 42 });
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'task:start', taskId: 'b', attempt: 1 },
      { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('reports the final error after exhausting retries', async () => {
    const errors = [new Error('first'), new Error('last')];
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 1 },
      run: ({ attempt }) => Promise.reject(errors[attempt - 1]),
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results.get('a'), {
      id: 'a', status: 'failed', attempts: 2, error: errors[1],
    });
  });

  it('cancels a retry delay without starting another attempt', async () => {
    const controller = new AbortController();
    const waiting = Promise.withResolvers<void>();
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 2, delayMs: 2 ** 31 },
      run: () => { throw new Error('failed'); },
    });

    const events: RunEvent[] = [];
    scheduler.onEvent((event) => {
      events.push(event);
      if (event.type === 'task:retry') {
        waiting.resolve();
      }
    });

    const run = scheduler.run(controller.signal);
    await waiting.promise;
    controller.abort();
    const summary = await run;

    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.order, []);
    assert.deepEqual(events.map(({ type }) => type), ['task:start', 'task:retry', 'task:complete']);
  });

  it('unsubscribes idempotently and emits the start event before invoking the task', async () => {
    const timeline: string[] = [];
    const scheduler = new DagScheduler().addTask({ id: 'a', run: () => timeline.push('run') });
    const unsubscribe = scheduler.onEvent(({ type }) => timeline.push(type));
    const removed = scheduler.onEvent(() => timeline.push('removed'));
    removed();
    removed();

    await scheduler.run();
    unsubscribe();
    await scheduler.run();

    assert.deepEqual(timeline, ['task:start', 'run', 'task:complete', 'run']);
  });
});

describe('Failure modes', () => {
  it('aborts active tasks, cancels pending work, and waits for active cleanup in fail-fast mode', async () => {
    const fail = Promise.withResolvers<void>();
    const cleanup = Promise.withResolvers<string>();
    const aborted = Promise.withResolvers<void>();
    const events: RunEvent[] = [];
    const error = new Error('failed');
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({ id: 'a', run: () => fail.promise })
      .addTask({
        id: 'b',
        run: ({ signal }) => new Promise((_, reject) => {
          signal.addEventListener('abort', () => {
            aborted.resolve();
            reject(signal.reason);
          }, { once: true });
        }),
      })
      .addTask({ id: 'c', run: () => cleanup.promise })
      .addTask(task('d'))
      .addTask(task('e', ['a']));

    scheduler.onEvent((event) => events.push(event));

    let finished = false;
    const run = scheduler.run().then((summary) => {
      finished = true;
      return summary;
    });
    fail.reject(error);
    await aborted.promise;

    assert.equal(finished, false);
    assert.deepEqual(
      events.filter((event) => event.type === 'task:start').map(({ taskId }) => taskId),
      ['a', 'b', 'c'],
    );
    cleanup.resolve('clean');
    const summary = await run;

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a', 'c']);
    assert.deepEqual(summary.results, new Map([
      ['a', { id: 'a', status: 'failed', attempts: 1, error }],
      ['b', { id: 'b', status: 'cancelled', attempts: 1 }],
      ['c', { id: 'c', status: 'succeeded', attempts: 1, value: 'clean' }],
      ['d', { id: 'd', status: 'cancelled', attempts: 0 }],
      ['e', { id: 'e', status: 'cancelled', attempts: 0 }],
    ]));
    assert.deepEqual(
      events.filter((event) => event.type === 'task:complete').map(({ taskId }) => taskId).sort(),
      ['a', 'b', 'c', 'd', 'e'],
    );
  });

  it('skips direct and transitive dependents and completes independent work', async () => {
    const skipped: string[] = [];
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error', concurrency: 1 })
      .addTask(task('leaf', ['left', 'right']))
      .addTask(task('left', ['fail']))
      .addTask(task('right', ['fail', 'other']))
      .addTask({ id: 'fail', run: () => { throw new Error('failed'); } })
      .addTask({ id: 'other', run: ({ signal }) => signal.aborted })
      .addTask(task('other-leaf', ['other']));

    scheduler.onEvent((event) => {
      if (event.type === 'task:complete' && event.status === 'skipped') {
        assert.equal(event.attempts, 0);
        skipped.push(event.taskId);
      }
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['fail', 'other', 'other-leaf']);
    assert.equal(summary.results.get('other')?.value, false);
    assert.deepEqual(skipped.sort(), ['leaf', 'left', 'right']);
  });
});

describe('External cancellation', () => {
  for (const source of ['constructor', 'run'] as const) {
    it(`cancels unstarted tasks when the ${source} signal is already aborted`, async () => {
      const signal = AbortSignal.abort();
      const events: RunEvent[] = [];
      const scheduler = new DagScheduler({ signal: source === 'constructor' ? signal : undefined })
        .addTask(task('a'))
        .addTask(task('b', ['a']));
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run(source === 'run' ? signal : undefined);

      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      for (const id of ['a', 'b']) {
        assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
      }
      assert.deepEqual(events, [
        { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
        { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
      ]);
    });

    it(`cancels active and pending work when the ${source} signal fires mid-run`, async () => {
      const constructorController = new AbortController();
      const runController = new AbortController();
      const reason = new Error('stopped');
      const scheduler = new DagScheduler({ signal: constructorController.signal, concurrency: 2 })
        .addTask({
          id: 'a',
          run: ({ signal }) => new Promise((resolve) => {
            signal.addEventListener('abort', () => resolve(signal.reason), { once: true });
          }),
        })
        .addTask({
          id: 'b',
          run: ({ signal }) => new Promise((_, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true });
          }),
        })
        .addTask(task('c'));

      const run = scheduler.run(runController.signal);
      const controller = source === 'constructor' ? constructorController : runController;
      controller.abort(reason);
      const summary = await run;

      assert.deepEqual(summary.order, ['a']);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, value: reason });
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 1 });
      assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'cancelled', attempts: 0 });
    });
  }
});

describe('Scheduler reuse', () => {
  it('keeps sequential and overlapping runs independent', async () => {
    let calls = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'root', run: () => ++calls })
      .addTask({ id: 'child', deps: ['root'], run: ({ results }) => results.get('root') });

    const cancelled = await scheduler.run(AbortSignal.abort());
    const first = await scheduler.run();
    const [second, third] = await Promise.all([scheduler.run(), scheduler.run()]);

    assert.equal(cancelled.succeeded, false);
    for (const [index, summary] of [first, second, third].entries()) {
      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['root', 'child']);
      assert.deepEqual(summary.results.get('child'), {
        id: 'child', status: 'succeeded', attempts: 1, value: index + 1,
      });
      assert.equal(summary.results === cancelled.results, false);
    }
  });
});
