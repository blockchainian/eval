import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
  topologicalSort,
  validateGraph,
  type RunEvent,
  type TaskDefinition,
} from '../src/index.ts';

function task(id: string, deps: string[] = []): TaskDefinition {
  return { id, deps, run: () => id };
}

function gate() {
  let open!: () => void;
  const promise = new Promise<void>(resolve => { open = resolve; });
  return { open, promise };
}

function recordEvents(scheduler: DagScheduler) {
  const events: RunEvent[] = [];
  scheduler.onEvent(event => events.push(event));
  return events;
}

describe('configuration and graph validation', () => {
  it('rejects invalid scheduler options', () => {
    for (const concurrency of [0, -1, NaN, 1.5, -Infinity]) {
      assert.throws(() => new DagScheduler({ concurrency }), {
        name: 'InvalidConfigError', field: 'concurrency',
      });
    }
    assert.throws(() => new DagScheduler({ failureMode: 'unknown' as never }), {
      name: 'InvalidConfigError', field: 'failureMode',
    });
  });

  it('checks task configuration at registration and in standalone graphs', () => {
    const invalidTasks = [
      task('   '),
      ...[{ maxRetries: -1 }, { maxRetries: 1.5 }, { maxRetries: Infinity },
        { maxRetries: 1, delayMs: -1 }, { maxRetries: 1, delayMs: NaN }]
        .map(retry => ({ ...task('a'), retry })),
    ];

    for (const definition of invalidTasks) {
      const expected = { name: InvalidConfigError.name, field: definition.id.trim() ? 'retry' : 'id' };
      assert.throws(() => validateGraph([definition]), expected);
      assert.throws(() => new DagScheduler().addTask(definition), expected);
    }
  });

  it('rejects duplicate IDs', () => {
    const scheduler = new DagScheduler().addTask(task('a'));
    assert.throws(() => scheduler.addTask(task('a')), DuplicateTaskError);
    assert.throws(() => validateGraph([task('a'), task('a')]), {
      name: 'DuplicateTaskError', taskId: 'a',
    });
  });

  it('rejects missing dependencies before any task starts', async () => {
    let calls = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'first', run: () => ++calls })
      .addTask(task('second', ['missing']));

    assert.throws(() => scheduler.validate(), UnknownDependencyError);
    await assert.rejects(scheduler.run(), {
      name: 'UnknownDependencyError', taskId: 'second', dependencyId: 'missing',
    });
    assert.equal(calls, 0);
  });

  it('reports a self-loop as a closed path', () => {
    assert.throws(() => validateGraph([task('a', ['a'])]), {
      name: 'CycleDetectedError', cycle: ['a', 'a'],
    });
  });

  it('reports only the cycle and excludes the path leading into it', () => {
    const graph = [task('root', ['a']), task('a', ['b']), task('b', ['c']), task('c', ['a'])];
    assert.throws(() => topologicalSort(graph), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      assert.equal(error.cycle.length, 4);
      assert.equal(error.cycle[0], error.cycle[3]);
      assert.ok('abcabc'.includes(error.cycle.join('')));
      return true;
    });
  });

  it('compares newly ready IDs with all waiting IDs using JS string order', () => {
    const graph = [task('z'), task('a', ['b', 'b']), task('b'), task('Z')];
    assert.deepEqual(topologicalSort(graph), ['Z', 'b', 'a', 'z']);
  });
});

describe('dispatch and dependency results', () => {
  it('succeeds on an empty graph', async () => {
    const summary = await new DagScheduler().run();
    assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
  });

  for (const [shape, width] of [['chain', 1], ['diamond', 2], ['fan-out and fan-in', 8]] as const) {
    it(`passes only direct dependency values through a ${shape}`, async () => {
      const scheduler = new DagScheduler({ concurrency: 1 }).addTask(task('other')).addTask(task('root'));
      const branches = Array.from({ length: width }, (_, index) => `branch-${index}`);
      for (const id of branches) {
        scheduler.addTask({ id, deps: ['root', 'root'], run: ({ results }) => [...results] });
      }
      scheduler.addTask({ id: 'join', deps: branches, run: ({ results }) => results });

      const summary = await scheduler.run();
      assert.equal(summary.succeeded, true);
      const expected = new Map(branches.map(id => [id, [['root', 'root']]]));
      assert.deepEqual(summary.results.get('join')?.value, expected);
    });
  }

  it('records a synchronous return before a subsequent synchronous throw', async () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => 1 })
      .addTask({ id: 'b', run: () => { throw new Error('failed'); } });

    const summary = await scheduler.run();
    assert.deepEqual(summary.order, ['a', 'b']);
  });

  it('fills slots in ID order and records actual settlement order', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 });
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    const releaseB = gate();
    const releaseC = gate();
    const bothStarted = gate();
    const lastStarted = gate();

    for (const id of ['z', 'c', 'b', 'a']) {
      scheduler.addTask({
        id, deps: id === 'a' ? ['c'] : [],
        async run() {
          starts.push(id);
          peak = Math.max(peak, ++active);
          if (id === 'b') {
            await releaseB.promise;
          } else if (id === 'c') {
            bothStarted.open();
            await releaseC.promise;
          } else if (id === 'z') {
            lastStarted.open();
          }
          active--;
        },
      });
    }

    const running = scheduler.run();
    await bothStarted.promise;
    assert.deepEqual(starts, ['b', 'c']);
    releaseC.open();
    await lastStarted.promise;
    releaseB.open();

    const summary = await running;
    assert.equal(peak, 2);
    assert.deepEqual(starts, ['b', 'c', 'a', 'z']);
    assert.deepEqual(summary.order, ['c', 'a', 'z', 'b']);
  });
});

describe('retries and events', () => {
  it('retains the slot through the delay and emits each attempt in order', async () => {
    const error = new Error('transient');
    const scheduler = new DagScheduler({ concurrency: 1 });
    const events = recordEvents(scheduler);
    const delayMs = 20;
    const times: number[] = [];
    scheduler.addTask({
      id: 'a', retry: { maxRetries: 1, delayMs },
      run({ attempt }) {
        times.push(performance.now());
        if (attempt === 1) {
          throw error;
        }
        return 42;
      },
    }).addTask(task('b'));

    const summary = await scheduler.run();
    assert.ok(times[1]! - times[0]! >= delayMs - 1);
    assert.deepEqual(summary.results.get('a'), { id: 'a', attempts: 2, status: 'succeeded', value: 42 });
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', attempts: 2, status: 'succeeded' },
      { type: 'task:start', taskId: 'b', attempt: 1 },
      { type: 'task:complete', taskId: 'b', attempts: 1, status: 'succeeded' },
    ]);
  });

  it('keeps the last rejection after exhausting retries', async () => {
    const attempts: number[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 2 },
      async run({ attempt }) {
        attempts.push(attempt);
        throw new Error(`attempt ${attempt}`);
      },
    });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(attempts, [1, 2, 3]);
    assert.deepEqual(summary.results.get('a'), {
      id: 'a', attempts: 3, status: 'failed', error: new Error('attempt 3'),
    });
  });

  it('cancels during backoff without invoking another attempt', async () => {
    const controller = new AbortController();
    let calls = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 1, delayMs: 1000 },
      run() {
        calls++;
        throw new Error('retry');
      },
    });
    scheduler.onEvent(event => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 0);
      }
    });

    const start = performance.now();
    const summary = await scheduler.run(controller.signal);
    assert.ok(performance.now() - start < 900);
    assert.equal(calls, 1);
    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 1);
    assert.deepEqual(summary.order, []);
  });

  it('unsubscribes each registration independently and idempotently', async () => {
    const scheduler = new DagScheduler().addTask(task('a'));
    const events: string[] = [];
    const listener = (event: RunEvent) => events.push(event.type);
    const unsubscribe = scheduler.onEvent(listener);
    scheduler.onEvent(listener);
    unsubscribe();
    unsubscribe();

    await scheduler.run();
    assert.deepEqual(events, ['task:start', 'task:complete']);
  });
});

describe('failure modes', () => {
  it('aborts peers on failure and waits for both cleanup outcomes', async () => {
    const aborted = gate();
    const cleanup = gate();
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a',
        async run({ signal }) {
          signal.addEventListener('abort', aborted.open);
          await cleanup.promise;
          return 'done';
        },
      })
      .addTask({
        id: 'b',
        async run({ signal }) {
          await aborted.promise;
          signal.throwIfAborted();
        },
      })
      .addTask({ id: 'c', run: async () => { throw new Error('failed'); } })
      .addTask(task('d'));
    const events = recordEvents(scheduler);

    let finished = false;
    const running = scheduler.run().then(summary => {
      finished = true;
      return summary;
    });
    await aborted.promise;
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(finished, false);
    cleanup.open();

    const summary = await running;
    assert.deepEqual(summary.order, ['c', 'a']);
    assert.equal(summary.results.get('a')?.value, 'done');
    assert.equal(summary.results.get('b')?.status, 'cancelled');
    assert.equal(summary.results.get('c')?.status, 'failed');
    assert.deepEqual(summary.results.get('d'), { id: 'd', status: 'cancelled', attempts: 0 });
    assert.deepEqual(events.filter(event => event.taskId === 'd'), [
      { type: 'task:complete', taskId: 'd', status: 'cancelled', attempts: 0 },
    ]);
  });

  it('skips shared descendants once and runs independent branches', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error', concurrency: 1 })
      .addTask({ id: 'a', run: () => { throw new Error('failed'); } })
      .addTask(task('b', ['a']))
      .addTask(task('c', ['a']))
      .addTask(task('d', ['b', 'c']))
      .addTask(task('e'))
      .addTask(task('f', ['e']));
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a', 'e', 'f']);
    assert.equal(summary.results.get('f')?.status, 'succeeded');
    for (const id of ['b', 'c', 'd']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'skipped', attempts: 0 });
      assert.deepEqual(events.filter(event => event.taskId === id), [
        { type: 'task:complete', taskId: id, status: 'skipped', attempts: 0 },
      ]);
    }
  });
});

describe('external cancellation and reuse', () => {
  it('counts only invocations when a start listener aborts', async () => {
    const controller = new AbortController();
    let calls = 0;
    const scheduler = new DagScheduler().addTask({ id: 'a', run: () => ++calls });
    scheduler.onEvent(event => {
      if (event.type === 'task:start') {
        controller.abort();
      }
    });

    const summary = await scheduler.run(controller.signal);
    assert.equal(calls, 0);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
  });

  it('stops skipping descendants when a completion listener aborts', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({ id: 'a', run: () => { throw new Error('failed'); } })
      .addTask(task('b', ['a']))
      .addTask(task('c', ['b']));
    scheduler.onEvent(event => {
      if (event.type === 'task:complete' && event.status === 'skipped') {
        controller.abort();
      }
    });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run(controller.signal);
    assert.equal(summary.results.get('b')?.status, 'skipped');
    assert.equal(summary.results.get('c')?.status, 'cancelled');
    assert.deepEqual(events.filter(event => event.type === 'task:complete').map(event => event.taskId),
      ['a', 'b', 'c']);
  });

  it('completes every task without invocation when already aborted', async () => {
    let calls = 0;
    const scheduler = new DagScheduler({ signal: AbortSignal.abort() })
      .addTask({ id: 'a', run: () => ++calls })
      .addTask(task('b', ['a']));
    const events = recordEvents(scheduler);

    const summary = await scheduler.run(new AbortController().signal);
    assert.equal(calls, 0);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, []);
    assert.equal(events.length, 2);
    for (const id of ['a', 'b']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
      assert.ok(events.some(event => event.type === 'task:complete' && event.taskId === id
        && event.attempts === 0 && event.status === 'cancelled'));
    }
  });

  for (const source of ['constructor', 'run'] as const) {
    it(`accepts mid-run cancellation from the ${source} signal when both are supplied`, async () => {
      const controllers = { constructor: new AbortController(), run: new AbortController() };
      const started = gate();
      const release = gate();
      const scheduler = new DagScheduler({ signal: controllers.constructor.signal, concurrency: 2 })
        .addTask({
          id: 'a',
          async run({ signal }) {
            await release.promise;
            return signal.aborted;
          },
        })
        .addTask({
          id: 'b',
          async run() {
            started.open();
            await release.promise;
            throw new Error('interrupted');
          },
        })
        .addTask(task('c'));

      const running = scheduler.run(controllers.run.signal);
      await started.promise;
      controllers[source].abort();
      release.open();

      const summary = await running;
      assert.deepEqual(summary.order, ['a']);
      assert.deepEqual(summary.results.get('a'), { id: 'a', attempts: 1, status: 'succeeded', value: true });
      assert.equal(summary.results.get('b')?.status, 'cancelled');
      assert.equal(summary.results.get('b')?.attempts, 1);
      assert.deepEqual(summary.results.get('c'), { id: 'c', attempts: 0, status: 'cancelled' });
    });
  }

  it('uses fresh state after a fail-fast run', async () => {
    let calls = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      run({ signal, attempt }) {
        if (++calls === 1) {
          throw new Error('failed');
        }
        signal.throwIfAborted();
        return attempt;
      },
    }).addTask(task('b', ['a']));

    const first = await scheduler.run();
    const second = await scheduler.run();
    assert.deepEqual(first.order, ['a']);
    assert.equal(first.results.get('b')?.status, 'cancelled');
    assert.equal(second.succeeded, true);
    assert.deepEqual(second.order, ['a', 'b']);
    assert.equal(second.results.get('a')?.value, 1);
  });
});
