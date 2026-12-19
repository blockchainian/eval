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
import type { RunEvent, TaskDefinition } from '../src/index.ts';

function define(id: string, deps?: readonly string[]): TaskDefinition {
  return { id, deps, run: () => id };
}

function createGate() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}

function matchField(field: string) {
  return (error: unknown) =>
    error instanceof SchedulerError &&
    error instanceof InvalidConfigError &&
    error.name === 'InvalidConfigError' &&
    error.field === field;
}

describe('graph validation', () => {
  it('rejects invalid task IDs without trimming registered IDs', () => {
    for (const id of ['', ' \t\n', 17 as unknown as string]) {
      assert.throws(() => validateGraph([define(id)]), matchField('id'));
      assert.throws(() => new DagScheduler().addTask(define(id)), matchField('id'));
    }

    assert.deepEqual(topologicalSort([define(' a '), define('a', [' a '])]), [' a ', 'a']);
  });

  it('reports duplicate IDs before validating their retry policy', () => {
    const scheduler = new DagScheduler().addTask(define('a'));
    const duplicate = { ...define('a'), retry: { maxRetries: -1 } };
    const matches = (error: unknown) =>
      error instanceof DuplicateTaskError && error.name === 'DuplicateTaskError' && error.taskId === 'a';

    assert.throws(() => validateGraph([define('a'), duplicate]), matches);
    assert.throws(() => scheduler.addTask(duplicate), matches);
  });

  it('rejects an unknown dependency before executing anything, even when aborted', async () => {
    let invocations = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => ++invocations })
      .addTask(define('b', ['missing']));
    const matches = (error: unknown) =>
      error instanceof UnknownDependencyError &&
      error.name === 'UnknownDependencyError' &&
      error.taskId === 'b' &&
      error.dependencyId === 'missing';

    assert.throws(() => scheduler.validate(), matches);
    assert.throws(() => topologicalSort([define('b', ['missing'])]), matches);
    await assert.rejects(scheduler.run(AbortSignal.abort()), matches);
    assert.equal(invocations, 0);
  });

  it('reports a closed cycle for a self-dependency', () => {
    assert.throws(() => validateGraph([define('a', ['a'])]), {
      name: 'CycleDetectedError',
      cycle: ['a', 'a'],
    });
  });

  it('reports only the ordered cycle when a path leads into it', () => {
    const tasks = [
      define('outside', ['a']),
      define('a', ['b']),
      define('b', ['c']),
      define('c', ['a']),
    ];

    assert.throws(() => validateGraph(tasks), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      assert.equal(error.name, 'CycleDetectedError');
      assert.equal(error.cycle.length, 4);
      assert.equal(error.cycle[0], error.cycle.at(-1));
      assert.deepEqual(new Set(error.cycle), new Set(['a', 'b', 'c']));

      const dependencies = new Map(tasks.map(({ id, deps }) => [id, deps]));
      for (const [index, id] of error.cycle.slice(0, -1).entries()) {
        assert.ok(dependencies.get(id)?.some((dep) => dep === error.cycle[index + 1]));
      }
      return true;
    });
  });

  it('sorts newly ready tasks together with previously ready tasks by JS string order', () => {
    const tasks = [
      define('z'),
      define('a'),
      define('aa', ['A', 'A']),
      define('B', ['A']),
      define('A'),
    ];

    assert.deepEqual(topologicalSort(tasks), ['A', 'B', 'a', 'aa', 'z']);
    assert.deepEqual(topologicalSort([]), []);
  });
});

describe('configuration', () => {
  it('accepts positive integer concurrency and Infinity only', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity, '2' as unknown as number]) {
      assert.throws(() => new DagScheduler({ concurrency }), matchField('concurrency'));
    }

    new DagScheduler({ concurrency: 1 });
    new DagScheduler({ concurrency: Infinity });
  });

  it('rejects unrecognized failure modes', () => {
    assert.throws(
      () => new DagScheduler({ failureMode: 'ignore' as 'fail-fast' }),
      matchField('failureMode'),
    );
  });

  it('rejects invalid retry counts and delays, accepting fractional delays', () => {
    const invalidPolicies = [
      ...[-1, 1.5, NaN, Infinity, '1' as unknown as number].map((maxRetries) => ({ maxRetries })),
      ...[-1, NaN, Infinity, '1' as unknown as number].map((delayMs) => ({ maxRetries: 1, delayMs })),
    ];

    for (const retry of invalidPolicies) {
      const task = { ...define('task'), retry };
      assert.throws(() => validateGraph([task]), matchField('retry'));
      assert.throws(() => new DagScheduler().addTask(task), matchField('retry'));
    }

    const task = { ...define('task'), retry: { maxRetries: 0, delayMs: 0.5 } };
    validateGraph([task]);
    new DagScheduler().addTask(task);
  });
});

describe('dependency execution', () => {
  it('succeeds for an empty graph even when the signal is aborted', async () => {
    const scheduler = new DagScheduler();
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => events.push(event));

    for (const signal of [undefined, AbortSignal.abort()]) {
      assert.deepEqual(await scheduler.run(signal), { succeeded: true, results: new Map(), order: [] });
    }
    assert.deepEqual(events, []);
  });

  it('passes only direct dependency values through a linear DAG', async () => {
    const scheduler = new DagScheduler()
      .addTask({
        id: 'third',
        deps: ['second'],
        run: ({ results }) => {
          assert.deepEqual(results, new Map([['second', 10]]));
          return 11;
        },
      })
      .addTask({
        id: 'second',
        deps: ['first'],
        run: async ({ results }) => {
          assert.deepEqual(results, new Map([['first', 5]]));
          return 10;
        },
      })
      .addTask({
        id: 'first',
        run: ({ attempt, results, signal, taskId }) => {
          assert.equal(taskId, 'first');
          assert.equal(attempt, 1);
          assert.equal(signal.aborted, false);
          assert.deepEqual(results, new Map());
          return 5;
        },
      });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['first', 'second', 'third']);
    assert.deepEqual(summary.results, new Map([
      ['first', { id: 'first', status: 'succeeded', attempts: 1, value: 5 }],
      ['second', { id: 'second', status: 'succeeded', attempts: 1, value: 10 }],
      ['third', { id: 'third', status: 'succeeded', attempts: 1, value: 11 }],
    ]));
  });

  it('waits for both sides of a diamond and deduplicates dependency IDs', async () => {
    const slow = createGate();
    const fastComplete = createGate();
    const forkValue = { count: 3 };
    const deps = ['left', 'right', 'left'];
    const scheduler = new DagScheduler().addTask({
      id: 'join',
      deps,
      run: ({ results }) => {
        assert.deepEqual(results, new Map<string, unknown>([['left', 4], ['right', undefined]]));
        return 'joined';
      },
    });

    for (const id of ['right', 'left']) {
      scheduler.addTask({
        id,
        deps: ['fork'],
        run: async ({ results }) => {
          assert.deepEqual([...results.keys()], ['fork']);
          assert.equal(results.get('fork'), forkValue);
          if (id === 'left') {
            await slow.wait;
            return 4;
          }
        },
      });
    }
    scheduler.addTask({ id: 'fork', run: () => forkValue });
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => {
      events.push(event);
      if (event.type === 'task:complete' && event.taskId === 'right') {
        fastComplete.release();
      }
    });

    const running = scheduler.run();
    await fastComplete.wait;
    assert.equal(events.some(({ taskId }) => taskId === 'join'), false);
    slow.release();

    const summary = await running;
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['fork', 'right', 'left', 'join']);
    assert.deepEqual(deps, ['left', 'right', 'left']);
  });

  it('limits active tasks during fan-out and dispatches ready IDs lexicographically', async () => {
    const releaseA = createGate();
    const releaseB = createGate();
    const startedB = createGate();
    const startedC = createGate();
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    const scheduler = new DagScheduler({ concurrency: 2 })
      .addTask(define('root'))
      .addTask(define('unrelated'))
      .addTask({
        id: 'join',
        deps: ['a', 'b', 'c', 'd'],
        run: ({ results }) => {
          assert.deepEqual(results, new Map(['a', 'b', 'c', 'd'].map((id) => [id, id])));
        },
      });

    for (const id of ['d', 'c', 'b', 'a']) {
      scheduler.addTask({
        id,
        deps: ['root'],
        run: async ({ results }) => {
          assert.deepEqual(results, new Map([['root', 'root']]));
          active += 1;
          peak = Math.max(peak, active);

          if (id === 'a') {
            await releaseA.wait;
          } else if (id === 'b') {
            startedB.release();
            await releaseB.wait;
          } else if (id === 'c') {
            startedC.release();
          }

          active -= 1;
          return id;
        },
      });
    }
    scheduler.onEvent((event) => {
      if (event.type === 'task:start') {
        starts.push(event.taskId);
      }
    });

    const running = scheduler.run();
    await startedB.wait;
    assert.deepEqual(starts.filter((id) => id.length === 1), ['a', 'b']);
    releaseB.release();

    await startedC.wait;
    assert.deepEqual(starts.filter((id) => id.length === 1), ['a', 'b', 'c']);
    releaseA.release();

    const summary = await running;
    assert.equal(summary.succeeded, true);
    assert.equal(peak, 2);
    assert.deepEqual(starts.filter((id) => id.length === 1), ['a', 'b', 'c', 'd']);
    assert.equal(starts.at(-1), 'join');
  });

  it('picks the smallest eligible ID when a task first becomes ready', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask(define('z'))
      .addTask(define('b', ['A']))
      .addTask(define('a'))
      .addTask(define('A'));

    assert.deepEqual((await scheduler.run()).order, ['A', 'a', 'b', 'z']);
  });
});

describe('retries and events', () => {
  it('retries thrown and rejected failures and emits events synchronously around invocations', async () => {
    const thrown = new Error('sync failure');
    const rejected = new Error('async failure');
    const trace: (RunEvent | string)[] = [];
    const scheduler = new DagScheduler()
      .addTask({
        id: 'work',
        retry: { maxRetries: 2 },
        run: ({ attempt }) => {
          trace.push(`invoke:${attempt}`);
          if (attempt === 1) {
            throw thrown;
          }
          if (attempt === 2) {
            return Promise.reject(rejected);
          }
          return 'done';
        },
      })
      .addTask(define('dependent', ['work']));
    scheduler.onEvent((event) => trace.push(event));

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.results.get('work'), {
      id: 'work', status: 'succeeded', attempts: 3, value: 'done',
    });
    assert.deepEqual(summary.order, ['work', 'dependent']);
    assert.deepEqual(trace, [
      { type: 'task:start', taskId: 'work', attempt: 1 },
      'invoke:1',
      { type: 'task:retry', taskId: 'work', attempt: 1, error: thrown },
      { type: 'task:start', taskId: 'work', attempt: 2 },
      'invoke:2',
      { type: 'task:retry', taskId: 'work', attempt: 2, error: rejected },
      { type: 'task:start', taskId: 'work', attempt: 3 },
      'invoke:3',
      { type: 'task:complete', taskId: 'work', status: 'succeeded', attempts: 3 },
      { type: 'task:start', taskId: 'dependent', attempt: 1 },
      { type: 'task:complete', taskId: 'dependent', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('fails after exhausting retries and preserves the last thrown value', async () => {
    const lastError = { reason: 'last failure' };
    const scheduler = new DagScheduler().addTask({
      id: 'work',
      retry: { maxRetries: 1 },
      run: async ({ attempt }) => { throw attempt === 1 ? 'first failure' : lastError; },
    });
    const events: RunEvent[] = [];
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['work']);
    assert.deepEqual(summary.results.get('work'), {
      id: 'work', status: 'failed', attempts: 2, error: lastError,
    });
    assert.equal(summary.results.get('work')?.error, lastError);
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'work', attempt: 1 },
      { type: 'task:retry', taskId: 'work', attempt: 1, error: 'first failure' },
      { type: 'task:start', taskId: 'work', attempt: 2 },
      { type: 'task:complete', taskId: 'work', status: 'failed', attempts: 2 },
    ]);
  });

  it('holds its concurrency slot through the retry delay', async () => {
    const delayMs = 30;
    let failedAt = 0;
    let elapsedMs = 0;
    const starts: string[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask(define('b'))
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs },
        run: ({ attempt }) => {
          if (attempt === 1) {
            failedAt = performance.now();
            throw new Error('retry');
          }
          elapsedMs = performance.now() - failedAt;
        },
      });
    scheduler.onEvent((event) => {
      if (event.type === 'task:start') {
        starts.push(event.taskId);
      }
    });

    assert.equal((await scheduler.run()).succeeded, true);
    assert.deepEqual(starts, ['a', 'a', 'b']);
    assert.ok(elapsedMs >= delayMs - 2, `Retry started after ${elapsedMs} ms`);
  });

  it('interrupts a retry delay and reports the number of actual invocations', async () => {
    const controller = new AbortController();
    const retryEmitted = createGate();
    const error = new Error('retry');
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a',
        retry: { maxRetries: 3, delayMs: 250 },
        run: () => { throw error; },
      })
      .addTask(define('b'));
    scheduler.onEvent((event) => {
      events.push(event);
      if (event.type === 'task:retry') {
        retryEmitted.release();
      }
    });

    const running = scheduler.run(controller.signal);
    await retryEmitted.wait;
    controller.abort();

    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const summary = await Promise.race([
        running,
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('Retry delay was not interrupted')), 100);
        }),
      ]);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assert.equal(summary.results.get('a')?.status, 'cancelled');
      assert.equal(summary.results.get('a')?.attempts, 1);
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
      assert.deepEqual(events.filter(({ type }) => type !== 'task:complete'), [
        { type: 'task:start', taskId: 'a', attempt: 1 },
        { type: 'task:retry', taskId: 'a', attempt: 1, error },
      ]);
      assert.deepEqual(events.filter(({ type }) => type === 'task:complete').sort(
        (left, right) => left.taskId < right.taskId ? -1 : 1,
      ), [
        { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 1 },
        { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
      ]);
    } finally {
      clearTimeout(timeout);
    }
  });

  it('does not let a retry delay beyond the timer limit wrap to one millisecond', async () => {
    const controller = new AbortController();
    const retryEmitted = createGate();
    const scheduler = new DagScheduler().addTask({
      id: 'work',
      retry: { maxRetries: 1, delayMs: 2 ** 31 },
      run: () => { throw new Error('retry'); },
    });
    scheduler.onEvent((event) => {
      if (event.type === 'task:retry') {
        retryEmitted.release();
      }
    });

    const running = scheduler.run(controller.signal);
    await retryEmitted.wait;
    await new Promise<void>((resolve) => setTimeout(resolve, 10));
    controller.abort();

    const summary = await running;
    assert.equal(summary.results.get('work')?.status, 'cancelled');
    assert.equal(summary.results.get('work')?.attempts, 1);
  });

  it('unsubscribes idempotently without affecting another listener', async () => {
    const scheduler = new DagScheduler().addTask(define('work'));
    const all: RunEvent[] = [];
    const starts: RunEvent[] = [];
    scheduler.onEvent((event) => all.push(event));
    const unsubscribe = scheduler.onEvent((event) => {
      starts.push(event);
      unsubscribe();
    });

    await scheduler.run();
    unsubscribe();
    await scheduler.run();
    assert.deepEqual(starts, [{ type: 'task:start', taskId: 'work', attempt: 1 }]);
    assert.deepEqual(all.map(({ type }) => type), ['task:start', 'task:complete', 'task:start', 'task:complete']);
  });
});

describe('failure and cancellation', () => {
  it('cancels later ready tasks after a synchronous failure with unlimited concurrency', async () => {
    const failure = new Error('synchronous failure');
    const starts: string[] = [];
    const scheduler = new DagScheduler()
      .addTask({ id: 'b', run: () => starts.push('b') })
      .addTask({
        id: 'a',
        run: () => {
          starts.push('a');
          throw failure;
        },
      });

    const summary = await scheduler.run();
    assert.deepEqual(starts, ['a']);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results, new Map([
      ['a', { id: 'a', status: 'failed', attempts: 1, error: failure }],
      ['b', { id: 'b', status: 'cancelled', attempts: 0 }],
    ]));
  });

  it('fails fast, cancels pending tasks and waits for both kinds of in-flight settlement', async () => {
    const fail = createGate();
    const finishCleanup = createGate();
    const allStarted = createGate();
    const aborted = createGate();
    const failure = new Error('terminal failure');
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a',
        run: async () => {
          await fail.wait;
          throw failure;
        },
      })
      .addTask({
        id: 'b',
        run: ({ signal }) => new Promise((_, reject) => {
          signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
        }),
      })
      .addTask({
        id: 'c',
        run: async ({ signal }) => {
          signal.addEventListener('abort', aborted.release, { once: true });
          allStarted.release();
          await finishCleanup.wait;
          assert.equal(signal.aborted, true);
          return 'cleaned';
        },
      })
      .addTask({ id: 'd', run: () => assert.fail('Queued task ran') })
      .addTask({ id: 'e', deps: ['a'], run: () => assert.fail('Dependent task ran') });
    scheduler.onEvent((event) => events.push(event));
    let settled = false;

    const running = scheduler.run().then((summary) => {
      settled = true;
      return summary;
    });
    await allStarted.wait;
    fail.release();
    await aborted.wait;

    assert.equal(settled, false);
    finishCleanup.release();
    const summary = await running;

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a', 'c']);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'failed', attempts: 1, error: failure });
    assert.equal(summary.results.get('b')?.status, 'cancelled');
    assert.equal(summary.results.get('b')?.attempts, 1);
    assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'succeeded', attempts: 1, value: 'cleaned' });
    for (const id of ['d', 'e']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
      assert.deepEqual(events.filter(({ taskId }) => taskId === id), [
        { type: 'task:complete', taskId: id, status: 'cancelled', attempts: 0 },
      ]);
    }
  });

  it('skips every descendant of a failure and continues independent branches', async () => {
    const error = new Error('failed branch');
    const events: RunEvent[] = [];
    const scheduler = new DagScheduler({ concurrency: 1, failureMode: 'continue-on-error' })
      .addTask({ id: 'a', run: () => { throw error; } })
      .addTask({ id: 'b', deps: ['a'], run: () => assert.fail('Direct dependent ran') })
      .addTask({ id: 'c', deps: ['a', 'independent'], run: () => assert.fail('Partial dependent ran') })
      .addTask({ id: 'd', deps: ['b', 'c'], run: () => assert.fail('Transitive dependent ran') })
      .addTask({
        id: 'independent',
        run: ({ signal }) => {
          assert.equal(signal.aborted, false);
          return 7;
        },
      })
      .addTask({
        id: 'independent-leaf',
        deps: ['independent'],
        run: ({ results }) => {
          assert.deepEqual(results, new Map([['independent', 7]]));
          return 8;
        },
      });
    scheduler.onEvent((event) => events.push(event));

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a', 'independent', 'independent-leaf']);
    assert.equal(summary.results.get('a')?.error, error);
    assert.equal(summary.results.get('independent-leaf')?.value, 8);
    for (const id of ['b', 'c', 'd']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'skipped', attempts: 0 });
      assert.deepEqual(events.filter(({ taskId }) => taskId === id), [
        { type: 'task:complete', taskId: id, status: 'skipped', attempts: 0 },
      ]);
    }
  });

  for (const source of ['constructor', 'run']) {
    it(`cancels before the first invocation from the ${source} signal`, async () => {
      const controller = new AbortController();
      const other = new AbortController();
      controller.abort();
      const scheduler = new DagScheduler({ signal: source === 'constructor' ? controller.signal : other.signal })
        .addTask({ id: 'a', run: () => assert.fail('Task ran before cancellation') })
        .addTask({ id: 'b', deps: ['a'], run: () => assert.fail('Dependent ran before cancellation') });
      const events: RunEvent[] = [];
      scheduler.onEvent((event) => events.push(event));

      const summary = await scheduler.run(source === 'run' ? controller.signal : other.signal);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assert.deepEqual(summary.results, new Map([
        ['a', { id: 'a', status: 'cancelled', attempts: 0 }],
        ['b', { id: 'b', status: 'cancelled', attempts: 0 }],
      ]));
      assert.equal(events.length, 2);
      for (const id of ['a', 'b']) {
        assert.deepEqual(events.filter(({ taskId }) => taskId === id), [
          { type: 'task:complete', taskId: id, status: 'cancelled', attempts: 0 },
        ]);
      }
    });

    it(`propagates mid-run abort from the ${source} signal`, async () => {
      const controller = new AbortController();
      const other = new AbortController();
      const started = createGate();
      const finish = createGate();
      const signals: AbortSignal[] = [];
      const scheduler = new DagScheduler({
        concurrency: 2,
        failureMode: 'continue-on-error',
        signal: source === 'constructor' ? controller.signal : other.signal,
      })
        .addTask({
          id: 'a',
          retry: { maxRetries: 1 },
          run: ({ signal }) => new Promise((_, reject) => {
            signals.push(signal);
            signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
          }),
        })
        .addTask({
          id: 'b',
          run: async ({ signal }) => {
            signals.push(signal);
            started.release();
            await finish.wait;
            return 'finished';
          },
        })
        .addTask(define('queued'));

      const running = scheduler.run(source === 'run' ? controller.signal : other.signal);
      await started.wait;
      assert.deepEqual(signals.map(({ aborted }) => aborted), [false, false]);
      controller.abort();
      assert.deepEqual(signals.map(({ aborted }) => aborted), [true, true]);
      finish.release();

      const summary = await running;
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, ['b']);
      assert.equal(summary.results.get('a')?.status, 'cancelled');
      assert.equal(summary.results.get('a')?.attempts, 1);
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'succeeded', attempts: 1, value: 'finished' });
      assert.deepEqual(summary.results.get('queued'), { id: 'queued', status: 'cancelled', attempts: 0 });
    });
  }
});

describe('reusable scheduler', () => {
  it('starts again with fresh results, attempts and abort state', async () => {
    let invocations = 0;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run: ({ attempt, signal }) => {
          assert.equal(attempt, 1);
          assert.equal(signal.aborted, false);
          invocations += 1;
          if (invocations === 1) {
            throw new Error('first run fails');
          }
          return invocations;
        },
      })
      .addTask({ id: 'b', deps: ['a'], run: ({ results }) => results.get('a') });

    const first = await scheduler.run();
    const second = await scheduler.run();
    const third = await scheduler.run();

    assert.equal(first.succeeded, false);
    assert.equal(first.results.get('b')?.status, 'cancelled');
    assert.equal(second.succeeded, true);
    assert.equal(second.results.get('b')?.value, 2);
    assert.equal(third.results.get('b')?.value, 3);
    assert.notEqual(second.results, third.results);
    assert.notEqual(second.order, third.order);
  });

  it('keeps concurrent runs independent when only one run is aborted', async () => {
    const controller = new AbortController();
    const bothStarted = createGate();
    const finish = createGate();
    const signals: AbortSignal[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'work',
      run: async ({ attempt, signal }) => {
        assert.equal(attempt, 1);
        signals.push(signal);
        if (signals.length === 2) {
          bothStarted.release();
        }
        await finish.wait;
        if (signal.aborted) {
          throw signal.reason;
        }
        return 'done';
      },
    });

    const first = scheduler.run(controller.signal);
    const second = scheduler.run();
    await bothStarted.wait;
    controller.abort();
    finish.release();

    const summaries = await Promise.all([first, second]);
    assert.deepEqual(summaries.map((summary) => summary.results.get('work')?.status), ['cancelled', 'succeeded']);
    assert.deepEqual(summaries.map((summary) => summary.order), [[], ['work']]);
  });
});
