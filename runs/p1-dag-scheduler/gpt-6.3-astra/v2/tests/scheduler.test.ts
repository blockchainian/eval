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

function task(id: string, ...deps: string[]): TaskDefinition {
  return { id, deps, run: () => id };
}

describe('Graph validation', () => {
  it('rejects blank IDs at registration and validation', () => {
    const blank = task('  ');
    const error = { name: InvalidConfigError.name, field: 'id' };
    assert.throws(() => new DagScheduler().addTask(blank), error);
    assert.throws(() => validateGraph([blank]), error);
  });

  it('reports the duplicate task ID', () => {
    const error = { name: DuplicateTaskError.name, taskId: 'a' };
    assert.throws(() => new DagScheduler().addTask(task('a')).addTask(task('a')), error);
    assert.throws(() => validateGraph([task('a'), task('a')]), error);
  });

  it('rejects unknown dependencies before running any task', async () => {
    let started = false;
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => { started = true; } })
      .addTask(task('b', 'missing'));

    const error = { name: UnknownDependencyError.name, taskId: 'b', dependencyId: 'missing' };
    assert.throws(() => scheduler.validate(), error);
    await assert.rejects(scheduler.run(), error);
    assert.equal(started, false);
  });

  it('reports a self-loop', () => {
    assert.throws(() => topologicalSort([task('a', 'a')]), {
      name: CycleDetectedError.name,
      cycle: ['a', 'a'],
    });
  });

  it('reports only the closed cycle in dependency order', () => {
    const tasks = [task('root', 'a'), task('a', 'c'), task('c', 'b'), task('b', 'a')];
    assert.throws(() => validateGraph(tasks), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      const { cycle } = error;
      const start = ['a', 'c', 'b'].indexOf(cycle[0]!);
      assert.ok(start >= 0);
      assert.deepEqual(cycle, ['a', 'c', 'b', 'a', 'c', 'b'].slice(start, start + 4));
      return true;
    });
  });

  it('rejects invalid retry limits and delays', () => {
    for (const retry of [
      { maxRetries: -1 }, { maxRetries: 0.5 }, { maxRetries: Infinity },
      { maxRetries: 1, delayMs: -1 }, { maxRetries: 1, delayMs: NaN },
    ]) {
      const invalid = { ...task('a'), retry };
      const error = { name: InvalidConfigError.name, field: 'retry' };
      assert.throws(() => new DagScheduler().addTask(invalid), error);
      assert.throws(() => validateGraph([invalid]), error);
    }
  });

  it('sorts newly ready tasks alongside earlier candidates by JS string order', () => {
    const tasks = [task('z'), task('a', 'b'), task('b'), task('Z')];
    assert.deepEqual(topologicalSort(tasks), ['Z', 'b', 'a', 'z']);
  });
});

describe('DagScheduler configuration', () => {
  it('requires a positive integer or Infinity for concurrency', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(() => new DagScheduler({ concurrency }), {
        name: InvalidConfigError.name, field: 'concurrency',
      });
    }
    new DagScheduler({ concurrency: Infinity });
  });

  it('rejects unknown failure modes', () => {
    assert.throws(() => new DagScheduler({ failureMode: 'unknown' as never }), {
      name: InvalidConfigError.name, field: 'failureMode',
    });
  });
});

describe('Dependency resolution', () => {
  it('succeeds with an empty graph', async () => {
    const summary = await new DagScheduler().run();
    assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
  });

  it('passes direct results through a chain and deduplicates edges', async () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'c', deps: ['b', 'b'], run: ctx => [...ctx.results] })
      .addTask({ id: 'b', deps: ['a'], run: ctx => Number(ctx.results.get('a')) + 1 })
      .addTask({ id: 'a', run: async () => 3 });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['a', 'b', 'c']);
    assert.deepEqual(summary.results.get('c')?.value, [['b', 4]]);
  });

  it('joins a diamond without leaking sibling or ancestor results', async () => {
    const scheduler = new DagScheduler().addTask(task('a'));
    for (const id of ['b', 'c']) {
      scheduler.addTask({ id, deps: ['a'], run: ctx => [...ctx.results] });
    }
    scheduler.addTask({ id: 'd', deps: ['b', 'c'], run: ctx => ctx.results });

    const summary = await scheduler.run();
    assert.deepEqual(summary.results.get('d')?.value, new Map([
      ['b', [['a', 'a']]], ['c', [['a', 'a']]],
    ]));
  });

  it('limits active work across a fan-out and waits for every branch before joining', async () => {
    const scheduler = new DagScheduler({ concurrency: 2 }).addTask(task('root'));
    const branchIds = ['b', 'c', 'd', 'e', 'f'];
    let activeCount = 0;
    let peakCount = 0;
    for (const id of branchIds) {
      scheduler.addTask({
        id, deps: ['root'],
        async run(ctx) {
          activeCount++;
          peakCount = Math.max(activeCount, peakCount);
          await Promise.resolve();
          activeCount--;
          return ctx.results.get('root');
        },
      });
    }
    scheduler.addTask({ id: 'join', deps: branchIds, run: ctx => ctx.results });

    const summary = await scheduler.run();
    assert.equal(peakCount, 2);
    assert.deepEqual(summary.results.get('join')?.value, new Map(branchIds.map(id => [id, 'root'])));
  });

  it('dispatches the smallest ready ID at every free slot', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask(task('z')).addTask(task('a', 'b')).addTask(task('b')).addTask(task('Z'));

    const summary = await scheduler.run();
    assert.deepEqual(summary.order, ['Z', 'b', 'a', 'z']);
  });
});

describe('Attempts and events', () => {
  it('emits each transition synchronously and supports idempotent unsubscribe', async () => {
    const failure = new Error('try again');
    const events: RunEvent[] = [];
    const starts: RunEvent[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 1 },
      run(ctx) {
        starts.push(events.at(-1)!);
        if (ctx.attempt === 1) {
          throw failure;
        }
        return ctx.taskId;
      },
    });
    const unsubscribe = scheduler.onEvent(event => events.push(event));

    const summary = await scheduler.run();
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, value: 'a' });
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error: failure },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);
    assert.deepEqual(starts, [events[0], events[2]]);

    unsubscribe();
    unsubscribe();
    await scheduler.run();
    assert.equal(events.length, 4);
  });

  it('reports the last error after exhausting retries', async () => {
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 2 },
      run: ctx => Promise.reject(ctx.attempt),
    });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'failed', attempts: 3, error: 3 });
  });

  it('reserves the slot for the duration of the retry delay', async () => {
    const startTimes: number[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a', retry: { maxRetries: 1, delayMs: 20 },
        run(ctx) {
          startTimes.push(performance.now());
          if (ctx.attempt === 1) {
            throw new Error('retry');
          }
        },
      })
      .addTask(task('b'));

    const summary = await scheduler.run();
    assert.deepEqual(summary.order, ['a', 'b']);
    assert.ok(startTimes[1]! - startTimes[0]! >= 18);
  });

  it('interrupts the delay without starting the next attempt', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 1, delayMs: 1000 },
      run: () => Promise.reject('retry'),
    });
    scheduler.onEvent(event => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 0);
      }
    });

    const startTime = performance.now();
    const summary = await scheduler.run(controller.signal);
    assert.ok(performance.now() - startTime < 900);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.order, []);
  });
});

describe('Failure handling', () => {
  it('stops dispatch immediately on a synchronous failure with unlimited concurrency', async () => {
    const startedIds: string[] = [];
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: () => { throw new Error('failed'); } })
      .addTask({ id: 'b', run: () => startedIds.push('b') });

    const summary = await scheduler.run();
    assert.deepEqual(startedIds, []);
    assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
  });

  it('aborts active tasks, cancels pending work and waits for cleanup by default', async () => {
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a',
        async run(ctx) {
          await new Promise(resolve => ctx.signal.addEventListener('abort', resolve));
          await new Promise(resolve => setTimeout(resolve, 1));
          return 'cleaned';
        },
      })
      .addTask({
        id: 'b',
        run: ctx => new Promise((_, reject) => ctx.signal.addEventListener('abort', reject)),
      })
      .addTask({ id: 'c', run: () => Promise.reject('failure') })
      .addTask(task('d'))
      .addTask(task('e', 'a'));
    const completions: string[] = [];
    scheduler.onEvent(event => {
      if (event.type === 'task:complete') {
        completions.push(event.taskId);
      }
    });

    const summary = await scheduler.run();
    assert.deepEqual(summary.order, ['c', 'a']);
    assert.deepEqual(completions.sort(), ['a', 'b', 'c', 'd', 'e']);
    assert.equal(summary.results.get('a')?.value, 'cleaned');
    assert.equal(summary.results.get('b')?.status, 'cancelled');
    assert.equal(summary.results.get('c')?.status, 'failed');
    for (const id of ['d', 'e']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
    }
  });

  it('skips the failed branch once and completes independent work in continue-on-error mode', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({ id: 'a', run: () => { throw new Error('failed'); } })
      .addTask(task('b', 'a')).addTask(task('c', 'a')).addTask(task('d', 'b', 'c'))
      .addTask(task('e')).addTask(task('f', 'e'));
    const skippedIds: string[] = [];
    scheduler.onEvent(event => {
      if (event.type === 'task:complete' && event.status === 'skipped') {
        skippedIds.push(event.taskId);
      }
    });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(skippedIds.sort(), ['b', 'c', 'd']);
    for (const id of skippedIds) {
      assert.deepEqual(summary.results.get(id), { id, status: 'skipped', attempts: 0 });
    }
    assert.deepEqual([...summary.order].sort(), ['a', 'e', 'f']);
    assert.equal(summary.results.get('f')?.status, 'succeeded');
  });
});

describe('Cancellation and run isolation', () => {
  it('completes all tasks without invoking them when already aborted', async () => {
    const scheduler = new DagScheduler({ signal: AbortSignal.abort() })
      .addTask(task('a')).addTask(task('b', 'a'));
    const events: RunEvent[] = [];
    scheduler.onEvent(event => events.push(event));

    const summary = await scheduler.run(new AbortController().signal);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, []);
    assert.equal(summary.results.size, 2);
    assert.equal(events.length, 2);
    for (const id of ['a', 'b']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
      assert.ok(events.some(event => event.type === 'task:complete' && event.taskId === id
        && event.status === 'cancelled' && event.attempts === 0));
    }
  });

  for (const source of ['constructor', 'run'] as const) {
    it(`propagates mid-run cancellation from the ${source} signal`, async () => {
      const controllers = { constructor: new AbortController(), run: new AbortController() };
      const scheduler = new DagScheduler({ signal: controllers.constructor.signal })
        .addTask({
          id: 'a',
          run(ctx) {
            controllers[source].abort();
            return ctx.signal.aborted;
          },
        })
        .addTask(task('b'));

      const summary = await scheduler.run(controllers.run.signal);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.order, ['a']);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, value: true });
      assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
    });
  }

  it('starts a fresh run after a fail-fast abort', async () => {
    let invocationCount = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      run(ctx) {
        invocationCount++;
        if (invocationCount === 1) {
          throw new Error('first run');
        }
        return ctx.signal.aborted;
      },
    }).addTask(task('b', 'a'));

    const first = await scheduler.run();
    const second = await scheduler.run();
    assert.deepEqual(first.order, ['a']);
    assert.equal(first.results.get('b')?.status, 'cancelled');
    assert.equal(second.succeeded, true);
    assert.deepEqual(second.order, ['a', 'b']);
    assert.deepEqual(second.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, value: false });
  });
});
