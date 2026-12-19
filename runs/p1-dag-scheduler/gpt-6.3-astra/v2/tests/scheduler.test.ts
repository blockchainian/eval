import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CycleDetectedError, DagScheduler, DuplicateTaskError, InvalidConfigError,
  SchedulerError, UnknownDependencyError, topologicalSort, validateGraph,
  type FailureMode, type RunEvent, type TaskDefinition,
} from '../src/index.ts';

function task(id: string, deps: readonly string[] = []): TaskDefinition {
  return { id, deps, run: () => id };
}

function gate() {
  let open!: () => void;
  const promise = new Promise<void>(resolve => { open = resolve; });
  return { promise, open };
}

function invalid(field: string) {
  return (error: unknown) => error instanceof InvalidConfigError &&
    error.name === 'InvalidConfigError' && error.field === field;
}

describe('validation', () => {
  it('checks IDs, duplicates and retry policies at registration and graph validation', () => {
    const scheduler = new DagScheduler().addTask(task('a'));
    function check(definition: TaskDefinition, matches: (error: unknown) => boolean) {
      assert.throws(() => scheduler.addTask(definition), matches);
      assert.throws(() => validateGraph([task('a'), definition]), matches);
    }

    for (const id of ['', ' \t', 42 as unknown as string]) {
      check(task(id), invalid('id'));
    }
    check(task('a'), error => error instanceof DuplicateTaskError &&
      error.name === 'DuplicateTaskError' && error.taskId === 'a');

    for (const maxRetries of [-1, 0.5, Infinity, NaN]) {
      check({ ...task('b'), retry: { maxRetries } }, invalid('retry'));
    }
    for (const delayMs of [-1, Infinity, NaN]) {
      check({ ...task('b'), retry: { maxRetries: 0, delayMs } }, invalid('retry'));
    }
    assert.equal(scheduler.addTask({ ...task('b'), retry: { maxRetries: 0, delayMs: 0.5 } }), scheduler);
    scheduler.validate();
  });

  it('rejects invalid scheduler options', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(() => new DagScheduler({ concurrency }), invalid('concurrency'));
    }
    assert.throws(() => new DagScheduler({ failureMode: 'ignore' as FailureMode }), invalid('failureMode'));
  });

  it('checks missing dependencies before executing even the independent tasks', async () => {
    let calls = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'ready', run: () => ++calls })
      .addTask(task('child', ['parent']));
    const missing = (error: unknown) => error instanceof UnknownDependencyError &&
      error instanceof SchedulerError && error.name === 'UnknownDependencyError' &&
      error.taskId === 'child' && error.dependencyId === 'parent';

    assert.throws(() => scheduler.validate(), missing);
    await assert.rejects(scheduler.run(), missing);
    assert.equal(calls, 0);
    scheduler.addTask(task('parent')).validate();
  });

  it('reports closed cycles without the path leading to them', () => {
    for (const ids of [['a'], ['a', 'b', 'c']]) {
      const tasks = [task('outside', ['a']), ...ids.map((id, i) => task(id, [ids[(i + 1) % ids.length]!]))];
      assert.throws(() => topologicalSort(tasks), (error: unknown) => {
        assert.ok(error instanceof CycleDetectedError);
        assert.equal(error.name, 'CycleDetectedError');
        const start = ids.indexOf(error.cycle[0]!);
        assert.ok(start >= 0);
        assert.deepEqual(error.cycle, [...ids.slice(start), ...ids.slice(0, start + 1)]);
        return true;
      });
    }
  });
});

describe('dependencies and dispatch', () => {
  it('returns an empty successful summary', async () => {
    assert.deepEqual(await new DagScheduler().run(), { succeeded: true, order: [], results: new Map() });
  });

  it('compares newly ready IDs with queued IDs in JS string order', async () => {
    const tasks = [task('z'), task('a', ['Z', 'Z']), task('b'), task('Z')];
    const expected = ['Z', 'a', 'b', 'z'];
    assert.deepEqual(topologicalSort(tasks), expected);

    const scheduler = new DagScheduler({ concurrency: 1 });
    const starts: string[] = [];
    scheduler.onEvent(event => {
      if (event.type === 'task:start') {
        starts.push(event.taskId);
      }
    });
    for (const definition of tasks) {
      scheduler.addTask(definition);
    }
    assert.deepEqual((await scheduler.run()).order, expected);
    assert.deepEqual(starts, expected);
  });

  for (const [name, branches] of [
    ['chain', ['a']], ['diamond', ['a', 'b']], ['fan-out and fan-in', ['a', 'b', 'c', 'd']],
  ] as const) {
    it(`passes only direct dependency values through a ${name}`, async () => {
      const scheduler = new DagScheduler({ concurrency: Infinity }).addTask(task('other'));
      scheduler.addTask({
        id: 'end', deps: branches,
        run: ({ results }) => new Map(results),
      });
      for (const id of branches) {
        scheduler.addTask({
          id, deps: ['root', 'root'],
          run: async ({ taskId, results }) => {
            assert.deepEqual(results, new Map([['root', 7]]));
            return taskId + results.get('root');
          },
        });
      }
      scheduler.addTask({ id: 'root', run: ({ results }) => 7 + results.size });

      const summary = await scheduler.run();
      assert.ok(summary.succeeded);
      assert.equal(summary.results.size, branches.length + 3);
      assert.deepEqual(summary.results.get('end')?.value, new Map(branches.map(id => [id, id + '7'])));
    });
  }

  it('fills available slots and records settlement order independently of start order', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 });
    const first = gate();
    scheduler.onEvent(event => {
      if (event.type === 'task:complete' && event.taskId === 'd') {
        first.open();
      }
    });
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    for (const id of ['d', 'c', 'b', 'a']) {
      scheduler.addTask({ id, run: async () => {
        starts.push(id);
        peak = Math.max(peak, ++active);
        if (id === 'a') {
          await first.promise;
        }
        active--;
      } });
    }

    assert.deepEqual((await scheduler.run()).order, ['b', 'c', 'd', 'a']);
    assert.deepEqual(starts, ['a', 'b', 'c', 'd']);
    assert.equal(peak, 2);
  });
});

describe('attempts and events', () => {
  it('does not remove a later subscription when an old unsubscribe is called again', async () => {
    const scheduler = new DagScheduler().addTask(task('a'));
    const events: RunEvent[] = [];
    const record = (event: RunEvent) => events.push(event);
    const unsubscribe = scheduler.onEvent(record);
    unsubscribe();
    scheduler.onEvent(record);
    unsubscribe();

    await scheduler.run();
    assert.deepEqual(events.map(event => event.type), ['task:start', 'task:complete']);
  });

  it('isolates simultaneous runs when one is cancelled', async () => {
    const controller = new AbortController();
    const release = gate();
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: async ({ signal }) => {
        await release.promise;
        signal.throwIfAborted();
        return 42;
      } })
      .addTask(task('b', ['a']));

    const cancelled = scheduler.run(controller.signal);
    const independent = scheduler.run();
    controller.abort();
    release.open();

    const [first, second] = await Promise.all([cancelled, independent]);
    assert.deepEqual(first.order, []);
    assert.deepEqual(first.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(first.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
    assert.ok(second.succeeded);
    assert.deepEqual(second.order, ['a', 'b']);
    assert.equal(second.results.get('a')?.value, 42);
  });

  it('keeps the slot through the delay and delivers events synchronously until unsubscribed', async () => {
    const error = new Error('temporary');
    const events: (RunEvent | number)[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 });
    const unsubscribe = scheduler.onEvent(event => events.push(event));
    const times: number[] = [];
    scheduler.addTask({
      id: 'a', retry: { maxRetries: 1, delayMs: 25 },
      run: ({ attempt }) => {
        times.push(performance.now());
        events.push(attempt);
        if (attempt === 1) {
          throw error;
        }
        return 42;
      },
    }).addTask(task('b'));

    const summary = await scheduler.run();
    assert.ok(summary.succeeded);
    assert.ok(times[1]! - times[0]! >= 23);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, value: 42 });
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 }, 1,
      { type: 'task:retry', taskId: 'a', attempt: 1, error },
      { type: 'task:start', taskId: 'a', attempt: 2 }, 2,
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'task:start', taskId: 'b', attempt: 1 },
      { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);

    unsubscribe();
    unsubscribe();
    events.length = 0;
    await scheduler.run();
    assert.deepEqual(events, [1, 2]);
  });

  it('reports the final rejection and resets attempts, results and signal on reuse', async () => {
    const signals = new Set<AbortSignal>();
    let fail = true;
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 2 },
      run: async ({ attempt, signal }) => {
        signals.add(signal);
        if (fail) {
          throw attempt;
        }
        return attempt;
      },
    });

    const failed = await scheduler.run();
    fail = false;
    const passed = await scheduler.run();
    assert.equal(failed.succeeded, false);
    assert.deepEqual(failed.results.get('a'), { id: 'a', status: 'failed', attempts: 3, error: 3 });
    assert.deepEqual(failed.order, ['a']);
    assert.ok(passed.succeeded);
    assert.deepEqual(passed.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, value: 1 });
    assert.deepEqual(passed.order, ['a']);
    assert.deepEqual([...signals].map(signal => signal.aborted), [true, false]);
  });

  it('interrupts retry sleep without invoking another attempt', async () => {
    const controller = new AbortController();
    let calls = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 1, delayMs: 2 ** 31 },
      run: () => { throw ++calls; },
    });
    scheduler.onEvent(event => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 10);
      }
    });

    const start = performance.now();
    const summary = await scheduler.run(controller.signal);
    assert.ok(performance.now() - start < 1500);
    assert.equal(calls, 1);
    assert.deepEqual(summary.order, []);
    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 1);
  });
});

describe('failure and cancellation', () => {
  it('skips all blocked descendants exactly once and completes the independent branch', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({ id: 'a', run: () => { throw new Error('failure'); } })
      .addTask(task('b', ['a'])).addTask(task('c', ['a']))
      .addTask(task('d', ['b', 'c', 'e']))
      .addTask(task('e')).addTask(task('f', ['e']));
    const skipped: string[] = [];
    scheduler.onEvent(event => {
      if (event.type === 'task:complete' && event.status === 'skipped') {
        skipped.push(event.taskId);
      }
    });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(skipped.sort(), ['b', 'c', 'd']);
    for (const id of skipped) {
      assert.deepEqual(summary.results.get(id), { id, status: 'skipped', attempts: 0 });
    }
    assert.equal(summary.results.get('a')?.status, 'failed');
    assert.equal(summary.results.get('e')?.status, 'succeeded');
    assert.equal(summary.results.get('f')?.status, 'succeeded');
    assert.deepEqual([...summary.order].sort(), ['a', 'e', 'f']);
  });

  for (const source of ['constructor', 'run']) {
    it(`cancels everything before dispatch for an aborted ${source} signal`, async () => {
      const options = new AbortController();
      const external = new AbortController();
      (source === 'run' ? external : options).abort();
      let calls = 0;
      const scheduler = new DagScheduler({ signal: options.signal })
        .addTask({ id: 'a', run: () => ++calls }).addTask(task('b', ['a']));
      const events: RunEvent[] = [];
      scheduler.onEvent(event => events.push(event));

      const summary = await scheduler.run(external.signal);
      assert.equal(calls, 0);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, []);
      assert.equal(events.length, 2);
      for (const id of ['a', 'b']) {
        assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
        assert.deepEqual(events.find(event => event.taskId === id),
          { type: 'task:complete', taskId: id, status: 'cancelled', attempts: 0 });
      }
    });
  }

  for (const source of ['fail-fast', 'constructor', 'run']) {
    it(`waits for cleanup and distinguishes late success from rejection on ${source} abort`, async () => {
      const options = new AbortController();
      const external = new AbortController();
      const failure = source === 'fail-fast';
      const scheduler = new DagScheduler({ signal: options.signal, concurrency: failure ? 3 : 2 });
      const aborted = gate();
      const cleanup = gate();
      const started = gate();
      const completions: string[] = [];
      scheduler.onEvent(event => {
        if (event.type === 'task:complete') {
          completions.push(event.taskId);
        }
      });
      scheduler.addTask({ id: 'a', run: async ({ signal }) => {
        signal.addEventListener('abort', aborted.open);
        await cleanup.promise;
        return signal.aborted;
      } }).addTask({ id: 'b', run: async ({ signal }) => {
        started.open();
        await aborted.promise;
        signal.throwIfAborted();
      } });
      if (failure) {
        scheduler.addTask({ id: 'c', run: async () => { throw new Error('stop'); } });
      }
      scheduler.addTask(task('queued')).addTask(task('dependent', ['a']));

      let finished = false;
      const run = scheduler.run(external.signal).then(summary => {
        finished = true;
        return summary;
      });
      await started.promise;
      if (!failure) {
        (source === 'run' ? external : options).abort();
      }
      await aborted.promise;
      await new Promise(resolve => setTimeout(resolve, 0));
      assert.equal(finished, false);
      cleanup.open();

      const summary = await run;
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, failure ? ['c', 'a'] : ['a']);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, value: true });
      assert.equal(summary.results.get('b')?.status, 'cancelled');
      assert.equal(summary.results.get('b')?.attempts, 1);
      if (failure) {
        assert.equal(summary.results.get('c')?.status, 'failed');
      }
      for (const id of ['queued', 'dependent']) {
        assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
      }
      assert.deepEqual(completions.sort(), [...summary.results.keys()].sort());
    });
  }
});
