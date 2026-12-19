import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CycleDetectedError, DagScheduler, DuplicateTaskError, InvalidConfigError,
  SchedulerError, UnknownDependencyError, topologicalSort, validateGraph,
  type RunEvent, type RunSummary, type TaskDefinition,
} from '../src/index.ts';

function task(id: string, deps: string[] = []): TaskDefinition {
  return { id, deps, run: () => id };
}

function createGate() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open, promise };
}

function recordEvents(scheduler: DagScheduler) {
  const events: RunEvent[] = [];
  const unsubscribe = scheduler.onEvent(event => events.push(event));
  return { events, unsubscribe };
}

function checkCompletions(events: RunEvent[], summary: RunSummary) {
  const completed = events.filter(event => event.type === 'task:complete');
  assert.equal(completed.length, summary.results.size);

  for (const { id, attempts, status } of summary.results.values()) {
    assert.deepEqual(completed.filter(event => event.taskId === id), [
      { type: 'task:complete', taskId: id, status, attempts },
    ]);
  }
}

describe('validation', () => {
  it('rejects invalid concurrency and failure modes', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(() => new DagScheduler({ concurrency }), {
        name: 'InvalidConfigError', field: 'concurrency',
      });
    }
    assert.throws(() => new DagScheduler({ failureMode: 'ignore' as never }), {
      name: 'InvalidConfigError', field: 'failureMode',
    });
  });

  it('checks IDs and policies both at registration and in standalone graphs', () => {
    function checkInvalid(definition: TaskDefinition, field: string) {
      for (const validate of [
        () => validateGraph([definition]),
        () => new DagScheduler().addTask(definition),
      ]) {
        assert.throws(validate, (error: unknown) =>
          error instanceof InvalidConfigError && error instanceof SchedulerError &&
          error.name === 'InvalidConfigError' && error.field === field);
      }
    }

    for (const id of ['', ' \t', 1 as never]) {
      checkInvalid(task(id), 'id');
    }
    for (const maxRetries of [-1, 0.5, Infinity, NaN]) {
      checkInvalid({ ...task('a'), retry: { maxRetries } }, 'retry');
    }
    for (const delayMs of [-1, NaN, Infinity]) {
      checkInvalid({ ...task('a'), retry: { maxRetries: 0, delayMs } }, 'retry');
    }
    validateGraph([{ ...task('a'), retry: { maxRetries: 0, delayMs: 0.5 } }]);
  });

  it('reports duplicate IDs before checking dependencies', () => {
    const a = task('a', ['missing']);
    const scheduler = new DagScheduler().addTask(a);
    for (const validate of [() => validateGraph([a, a]), () => scheduler.addTask(a)]) {
      assert.throws(validate, (error: unknown) =>
        error instanceof DuplicateTaskError && error.name === 'DuplicateTaskError' &&
        error.taskId === 'a');
    }
  });

  it('rejects unknown dependencies before invoking any task, then accepts forward references', async () => {
    let calls = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'root', run: () => ++calls })
      .addTask(task('child', ['parent']));
    assert.throws(() => scheduler.validate(), UnknownDependencyError);
    await assert.rejects(scheduler.run(), {
      name: 'UnknownDependencyError', taskId: 'child', dependencyId: 'parent',
    });
    assert.equal(calls, 0);

    scheduler.addTask(task('parent'));
    assert.equal((await scheduler.run()).succeeded, true);
    assert.equal(calls, 1);
  });

  it('reports closed cycles without including downstream tasks', async () => {
    assert.throws(() => topologicalSort([task('a', ['a'])]), {
      name: 'CycleDetectedError', cycle: ['a', 'a'],
    });

    const tasks = [task('x', ['a']), task('a', ['b']), task('b', ['c']), task('c', ['a'])];
    assert.throws(() => validateGraph(tasks), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      const cycle = error.cycle;
      assert.equal(cycle.length, 4);
      assert.equal(cycle[0], cycle[3]);
      assert.deepEqual(cycle.slice(0, -1).sort(), ['a', 'b', 'c']);
      return true;
    });

    const scheduler = new DagScheduler();
    for (const definition of tasks) {
      scheduler.addTask(definition);
    }
    await assert.rejects(scheduler.run(), CycleDetectedError);
  });
});

describe('dependency resolution and dispatch', () => {
  it('returns an empty successful summary', async () => {
    assert.deepEqual(await new DagScheduler().run(), { succeeded: true, results: new Map(), order: [] });
    assert.deepEqual(topologicalSort([]), []);
  });

  it('chooses the smallest ready ID after each release in both sort and serial dispatch', async () => {
    const tasks = [task('z'), task('a', ['b', 'b']), task('b'), task('Z'), task('10'), task('2')];
    const expected = ['10', '2', 'Z', 'b', 'a', 'z'];
    assert.deepEqual(topologicalSort(tasks), expected);

    const scheduler = new DagScheduler({ concurrency: 1 });
    for (const definition of tasks) {
      scheduler.addTask(definition);
    }
    const { events } = recordEvents(scheduler);
    const summary = await scheduler.run();
    assert.deepEqual(events.filter(e => e.type === 'task:start').map(e => e.taskId), expected);
    assert.deepEqual(summary.order, expected);
    checkCompletions(events, summary);
  });

  for (const [shape, width] of [['chain', 1], ['diamond', 2], ['fan-out and fan-in', 8]] as const) {
    it('passes only direct dependency values through a ' + shape, async () => {
      const inputs = new Map<string, ReadonlyMap<string, unknown>>();
      const scheduler = new DagScheduler({ concurrency: Infinity }).addTask(task('other'))
        .addTask({ id: 'root', run: ({ results }) => {
          inputs.set('root', results);
          return 10;
        } });
      const branches = Array.from({ length: width }, (_, i) => 'branch-' + i);
      for (const [i, id] of branches.entries()) {
        scheduler.addTask({
          id, deps: ['root', 'root'],
          run: async ({ results }) => {
            inputs.set(id, results);
            return Number(results.get('root')) + i;
          },
        });
      }
      scheduler.addTask({
        id: 'join', deps: branches,
        run: ({ results }) => inputs.set('join', results),
      });

      const summary = await scheduler.run();
      assert.equal(summary.succeeded, true);
      assert.deepEqual(inputs.get('root'), new Map());
      for (const id of branches) {
        assert.deepEqual(inputs.get(id), new Map([['root', 10]]));
      }
      assert.deepEqual(inputs.get('join'), new Map(branches.map((id, i) => [id, 10 + i])));
    });
  }

  it('fills slots in ID order and records actual settlement order', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 });
    const release = createGate();
    const started: string[] = [];
    let active = 0;
    let peak = 0;
    for (const id of ['c', 'b', 'a']) {
      scheduler.addTask({
        id, run: async () => {
          started.push(id);
          peak = Math.max(peak, ++active);
          if (id === 'a') {
            await release.promise;
          } else {
            await Promise.resolve();
          }
          active--;
        },
      });
    }
    scheduler.onEvent(event => {
      if (event.type === 'task:complete' && event.taskId === 'c') {
        release.open();
      }
    });

    const summary = await scheduler.run();
    assert.equal(peak, 2);
    assert.deepEqual(started, ['a', 'b', 'c']);
    assert.deepEqual(summary.order, ['b', 'c', 'a']);
  });
});

describe('attempts and events', () => {
  it('retains the slot through retry delay and emits synchronous events', async () => {
    const error = new Error('retry');
    const scheduler = new DagScheduler({ concurrency: 1 });
    const { events } = recordEvents(scheduler);
    const times: number[] = [];
    scheduler.addTask({
      id: 'a', retry: { maxRetries: 1, delayMs: 25 },
      run: ({ attempt, taskId }) => {
        times.push(performance.now());
        assert.deepEqual(events.at(-1), { type: 'task:start', taskId, attempt });
        if (attempt === 1) {
          throw error;
        }
        return 42;
      },
    }).addTask(task('b'));

    const summary = await scheduler.run();
    assert.deepEqual(summary.results.get('a'), { id: 'a', attempts: 2, status: 'succeeded', value: 42 });
    assert.ok(times[1]! - times[0]! >= 23);
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', attempts: 2, status: 'succeeded' },
      { type: 'task:start', taskId: 'b', attempt: 1 },
      { type: 'task:complete', taskId: 'b', attempts: 1, status: 'succeeded' },
    ]);
  });

  it('unsubscribes idempotently without removing other listeners', async () => {
    const scheduler = new DagScheduler().addTask(task('a'));
    const first = recordEvents(scheduler);
    const second = recordEvents(scheduler);
    first.unsubscribe();
    first.unsubscribe();

    await scheduler.run();
    assert.deepEqual(first.events, []);
    assert.deepEqual(second.events.map(e => e.type), ['task:start', 'task:complete']);
  });

  it('keeps a new subscription when an old unsubscribe is called again', async () => {
    const scheduler = new DagScheduler().addTask(task('a'));
    const events: RunEvent[] = [];
    const listener = (event: RunEvent) => events.push(event);
    const unsubscribe = scheduler.onEvent(listener);
    unsubscribe();
    scheduler.onEvent(listener);
    unsubscribe();

    await scheduler.run();
    assert.deepEqual(events.map(event => event.type), ['task:start', 'task:complete']);
  });

  it('preserves the final rejection after exhausting retries', async () => {
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 2 }, run: ({ attempt }) => Promise.reject(attempt),
    });
    const { events } = recordEvents(scheduler);
    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results.get('a'), { id: 'a', attempts: 3, status: 'failed', error: 3 });
    assert.deepEqual(events.filter(e => e.type === 'task:retry').map(e => e.error), [1, 2]);
    checkCompletions(events, summary);
  });

  it('interrupts a retry timer without starting another attempt', async () => {
    const controller = new AbortController();
    let calls = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 1, delayMs: 1000 },
      run: () => {
        calls++;
        throw new Error();
      },
    });
    const { events } = recordEvents(scheduler);
    scheduler.onEvent(event => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 0);
      }
    });

    const start = performance.now();
    const summary = await scheduler.run(controller.signal);
    assert.ok(performance.now() - start < 900);
    assert.equal(calls, 1);
    assert.deepEqual(summary.order, []);
    assert.deepEqual(summary.results.get('a'), { id: 'a', attempts: 1, status: 'cancelled' });
    checkCompletions(events, summary);
  });
});

describe('failure modes and cancellation', () => {
  it('skips all descendants once and continues independent work', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({ id: 'a', run: () => { throw new Error(); } })
      .addTask(task('b', ['a'])).addTask(task('c', ['a']))
      .addTask(task('join', ['b', 'c', 'z']))
      .addTask(task('y')).addTask({ id: 'z', deps: ['y'], run: ({ signal }) => signal.aborted });
    const { events } = recordEvents(scheduler);
    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(summary.results.get('a')?.status, 'failed');
    for (const id of ['b', 'c', 'join']) {
      assert.deepEqual(summary.results.get(id), { id, attempts: 0, status: 'skipped' });
    }
    assert.equal(summary.results.get('z')?.value, false);
    assert.deepEqual([...summary.order].sort(), ['a', 'y', 'z']);
    checkCompletions(events, summary);
  });

  for (const source of ['constructor', 'run'] as const) {
    it('cancels before dispatch via ' + source, async () => {
      const options = new AbortController();
      const run = new AbortController();
      (source === 'constructor' ? options : run).abort();
      const scheduler = new DagScheduler({ signal: options.signal })
        .addTask(task('a')).addTask(task('b', ['a']));
      const { events } = recordEvents(scheduler);
      const summary = await scheduler.run(run.signal);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      for (const id of ['a', 'b']) {
        assert.deepEqual(summary.results.get(id), { id, attempts: 0, status: 'cancelled' });
      }
      assert.equal(events.length, 2);
      checkCompletions(events, summary);
    });
  }

  for (const source of ['fail-fast', 'constructor', 'run'] as const) {
    it('waits for in-flight cleanup after abort via ' + source, async () => {
      const options = new AbortController();
      const run = new AbortController();
      const scheduler = new DagScheduler({ signal: options.signal, concurrency: 3 });
      const started: string[] = [];
      let cleaned = false;
      for (const id of ['a', 'b']) {
        scheduler.addTask({
          id, retry: { maxRetries: 1 },
          run: async ({ signal }) => {
            started.push(id);
            await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve()));
            assert.equal(signal.aborted, true);
            if (id === 'a') {
              throw new Error('aborted');
            }
            await new Promise(resolve => setTimeout(resolve, 0));
            cleaned = true;
            return 7;
          },
        });
      }
      scheduler.addTask({
        id: 'c', run: async () => {
          if (source === 'fail-fast') {
            throw new Error('failed');
          }
          (source === 'constructor' ? options : run).abort();
          throw new Error('aborted');
        },
      }).addTask(task('pending')).addTask(task('child', ['c']));

      const { events } = recordEvents(scheduler);
      const summary = await scheduler.run(run.signal);
      assert.equal(cleaned, true);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(started, ['a', 'b']);
      assert.deepEqual(summary.order, source === 'fail-fast' ? ['c', 'b'] : ['b']);
      assert.equal(summary.results.get('c')?.status, source === 'fail-fast' ? 'failed' : 'cancelled');
      assert.equal(summary.results.get('a')?.status, 'cancelled');
      assert.equal(summary.results.get('a')?.attempts, 1);
      assert.equal(summary.results.get('b')?.value, 7);
      for (const id of ['pending', 'child']) {
        assert.deepEqual(summary.results.get(id), { id, attempts: 0, status: 'cancelled' });
      }
      checkCompletions(events, summary);
    });
  }

  it('resets results, attempts and internal abort state on reuse', async () => {
    let calls = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'a', run: ({ signal, attempt }) => {
        if (++calls === 1) {
          throw new Error();
        }
        return [signal.aborted, attempt];
      },
    }).addTask(task('b', ['a']));
    const first = await scheduler.run();
    const second = await scheduler.run();
    assert.equal(first.results.get('b')?.status, 'cancelled');
    assert.deepEqual(first.order, ['a']);
    assert.equal(second.succeeded, true);
    assert.deepEqual(second.results.get('a')?.value, [false, 1]);
    assert.deepEqual(second.order, ['a', 'b']);
  });
});
