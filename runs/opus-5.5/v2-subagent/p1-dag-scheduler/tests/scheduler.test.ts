import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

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
import type { RunEvent, TaskContext, TaskDefinition } from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (error: unknown) => void;
}

function deferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  });
}

const noop = (): void => {};

function task(id: string, deps?: string[], run: TaskDefinition['run'] = () => id): TaskDefinition {
  return deps ? { id, deps, run } : { id, run };
}

function recordEvents(scheduler: DagScheduler): RunEvent[] {
  const events: RunEvent[] = [];
  scheduler.onEvent((event) => events.push(event));
  return events;
}

function statuses(results: ReadonlyMap<string, { status: string }>): Record<string, string> {
  return Object.fromEntries([...results].map(([id, result]) => [id, result.status]));
}

describe('errors', () => {
  it('sets name and fields on every error class', () => {
    const cases: [Error, string][] = [
      [new SchedulerError('x'), 'SchedulerError'],
      [new DuplicateTaskError('a'), 'DuplicateTaskError'],
      [new UnknownDependencyError('a', 'b'), 'UnknownDependencyError'],
      [new CycleDetectedError(['a', 'a']), 'CycleDetectedError'],
      [new InvalidConfigError('id', 'bad'), 'InvalidConfigError'],
    ];

    for (const [error, name] of cases) {
      assert.equal(error.name, name);
      assert.ok(error instanceof SchedulerError);
      assert.ok(error instanceof Error);
    }

    assert.equal(new DuplicateTaskError('a').taskId, 'a');
    const unknown = new UnknownDependencyError('a', 'b');
    assert.equal(unknown.taskId, 'a');
    assert.equal(unknown.dependencyId, 'b');
    assert.deepEqual(new CycleDetectedError(['a', 'b', 'a']).cycle, ['a', 'b', 'a']);
    const invalid = new InvalidConfigError('retry', 'bad retry');
    assert.equal(invalid.field, 'retry');
    assert.equal(invalid.message, 'bad retry');
  });
});

describe('graph', () => {
  describe('validateGraph', () => {
    it('accepts an empty graph and a valid DAG', () => {
      validateGraph([]);
      validateGraph([task('a'), task('b', ['a']), task('c', ['a', 'b'])]);
    });

    it('rejects empty and blank ids', () => {
      for (const id of ['', '   ']) {
        assert.throws(
          () => validateGraph([task(id)]),
          (error: unknown) => error instanceof InvalidConfigError && error.field === 'id',
        );
      }
    });

    it('rejects duplicate ids', () => {
      assert.throws(
        () => validateGraph([task('a'), task('a')]),
        (error: unknown) => error instanceof DuplicateTaskError && error.taskId === 'a',
      );
    });

    it('rejects unknown dependencies', () => {
      assert.throws(
        () => validateGraph([task('a'), task('b', ['a', 'missing'])]),
        (error: unknown) =>
          error instanceof UnknownDependencyError && error.taskId === 'b' && error.dependencyId === 'missing',
      );
    });

    it('rejects a self-loop with a two-element cycle', () => {
      assert.throws(
        () => validateGraph([task('a', ['a'])]),
        (error: unknown) => error instanceof CycleDetectedError && error.cycle.join() === 'a,a',
      );
    });

    it('reports the full path of a multi-node cycle', () => {
      assert.throws(
        () => validateGraph([task('a', ['b']), task('b', ['c']), task('c', ['a'])]),
        (error: unknown) => error instanceof CycleDetectedError && error.cycle.join() === 'a,b,c,a',
      );
    });

    it('reports only the cyclic part when the cycle is reached through other tasks', () => {
      assert.throws(
        () => validateGraph([task('x', ['a']), task('a', ['b']), task('b', ['a'])]),
        (error: unknown) => error instanceof CycleDetectedError && error.cycle.join() === 'a,b,a',
      );
    });

    it('rejects invalid retry policies', () => {
      const policies = [
        { maxRetries: -1 },
        { maxRetries: 1.5 },
        { maxRetries: Number.NaN },
        { maxRetries: Infinity },
        { maxRetries: 1, delayMs: -1 },
        { maxRetries: 1, delayMs: Number.NaN },
        { maxRetries: 1, delayMs: Infinity },
      ];

      for (const retry of policies) {
        assert.throws(
          () => validateGraph([{ id: 'a', retry, run: noop }]),
          (error: unknown) => error instanceof InvalidConfigError && error.field === 'retry',
          JSON.stringify(retry),
        );
      }
    });

    it('accepts valid retry policies', () => {
      validateGraph([
        { id: 'a', retry: { maxRetries: 0 }, run: noop },
        { id: 'b', retry: { maxRetries: 3, delayMs: 0 }, run: noop },
        { id: 'c', retry: { maxRetries: 2, delayMs: 12.5 }, run: noop },
      ]);
    });
  });

  describe('topologicalSort', () => {
    it('breaks ties by the lexicographically smallest id', () => {
      const order = topologicalSort([task('z'), task('y', ['z']), task('b'), task('a'), task('c', ['a'])]);

      assert.deepEqual(order, ['a', 'b', 'c', 'z', 'y']);
    });

    it('places every dependency before its dependents regardless of registration order', () => {
      const order = topologicalSort([task('d', ['b', 'c']), task('c', ['a']), task('b', ['a']), task('a')]);

      assert.deepEqual(order, ['a', 'b', 'c', 'd']);
    });

    it('uses plain string comparison, not locale order', () => {
      assert.deepEqual(topologicalSort([task('b'), task('a'), task('B'), task('A')]), ['A', 'B', 'a', 'b']);
    });

    it('validates the graph first', () => {
      assert.throws(() => topologicalSort([task('a', ['b']), task('b', ['a'])]), CycleDetectedError);
    });
  });
});

describe('DagScheduler', () => {
  describe('constructor', () => {
    it('rejects invalid concurrency', () => {
      for (const concurrency of [0, -1, 1.5, Number.NaN, -Infinity, '2' as unknown as number]) {
        assert.throws(
          () => new DagScheduler({ concurrency }),
          (error: unknown) => error instanceof InvalidConfigError && error.field === 'concurrency',
          String(concurrency),
        );
      }
    });

    it('accepts Infinity and positive integers', () => {
      new DagScheduler({ concurrency: Infinity });
      new DagScheduler({ concurrency: 1 });
      new DagScheduler({ concurrency: 8 });
      new DagScheduler();
    });

    it('rejects an unknown failure mode', () => {
      assert.throws(
        () => new DagScheduler({ failureMode: 'explode' as never }),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'failureMode',
      );
    });
  });

  describe('addTask', () => {
    it('returns this for chaining', () => {
      const scheduler = new DagScheduler();

      assert.equal(scheduler.addTask(task('a')).addTask(task('b')), scheduler);
    });

    it('rejects blank ids, duplicates and invalid retry policies', () => {
      const scheduler = new DagScheduler().addTask(task('a'));

      assert.throws(
        () => scheduler.addTask(task(' ')),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'id',
      );
      assert.throws(
        () => scheduler.addTask(task('a')),
        (error: unknown) => error instanceof DuplicateTaskError && error.taskId === 'a',
      );
      assert.throws(
        () => scheduler.addTask({ id: 'b', retry: { maxRetries: -1 }, run: noop }),
        (error: unknown) => error instanceof InvalidConfigError && error.field === 'retry',
      );
    });

    it('allows unknown dependencies until validation', () => {
      const scheduler = new DagScheduler().addTask(task('b', ['a']));

      assert.throws(() => scheduler.validate(), UnknownDependencyError);
      scheduler.addTask(task('a'));
      scheduler.validate();
    });

    it('deduplicates deps without mutating the definition', async () => {
      const deps = ['a', 'a'];
      const seen: TaskContext[] = [];
      const scheduler = new DagScheduler()
        .addTask(task('a', undefined, () => 1))
        .addTask({ id: 'b', deps, run: (ctx) => void seen.push(ctx) });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual([...(seen[0]?.results ?? [])], [['a', 1]]);
      assert.deepEqual(deps, ['a', 'a']);
    });
  });

  describe('run validation', () => {
    it('rejects without running any task when the graph is invalid', async () => {
      let runs = 0;
      const unknown = new DagScheduler().addTask(task('a', ['missing'], () => runs++));
      const cyclic = new DagScheduler()
        .addTask(task('a', ['b'], () => runs++))
        .addTask(task('b', ['a'], () => runs++))
        .addTask(task('c', undefined, () => runs++));

      await assert.rejects(unknown.run(), UnknownDependencyError);
      await assert.rejects(cyclic.run(), CycleDetectedError);
      assert.equal(runs, 0);
    });
  });

  describe('empty graph', () => {
    it('resolves to an empty successful summary', async () => {
      const summary = await new DagScheduler().run();

      assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
    });
  });

  describe('dependency resolution', () => {
    it('runs a linear chain in order and passes only the direct dependency', async () => {
      const seen = new Map<string, unknown[]>();
      const scheduler = new DagScheduler();
      for (const [id, deps] of [['a', []], ['b', ['a']], ['c', ['b']]] as const) {
        scheduler.addTask({
          id,
          deps,
          run: async (ctx) => {
            seen.set(id, [...ctx.results]);
            await sleep(1);
            return id.toUpperCase();
          },
        });
      }

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['a', 'b', 'c']);
      assert.deepEqual(seen.get('a'), []);
      assert.deepEqual(seen.get('b'), [['a', 'A']]);
      assert.deepEqual(seen.get('c'), [['b', 'B']]);
      assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'succeeded', attempts: 1, value: 'C' });
    });

    it('runs a diamond and joins both branches', async () => {
      const seen = new Map<string, unknown[]>();
      const record = (id: string, value: unknown) => (ctx: TaskContext) => {
        seen.set(id, [...ctx.results].sort());
        return value;
      };
      const scheduler = new DagScheduler()
        .addTask({ id: 'top', run: record('top', 1) })
        .addTask({ id: 'left', deps: ['top'], run: record('left', 2) })
        .addTask({ id: 'right', deps: ['top'], run: async (ctx) => record('right', 3)(ctx) })
        .addTask({ id: 'bottom', deps: ['left', 'right'], run: record('bottom', 4) });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(summary.order[0], 'top');
      assert.equal(summary.order[3], 'bottom');
      assert.deepEqual(seen.get('left'), [['top', 1]]);
      assert.deepEqual(seen.get('right'), [['top', 1]]);
      assert.deepEqual(seen.get('bottom'), [
        ['left', 2],
        ['right', 3],
      ]);
    });

    it('fans out and back in without leaking transitive results', async () => {
      const seen = new Map<string, string[]>();
      const scheduler = new DagScheduler().addTask(task('root', undefined, () => 0));
      for (const id of ['w1', 'w2', 'w3']) {
        scheduler.addTask({
          id,
          deps: ['root'],
          run: (ctx) => {
            seen.set(id, [...ctx.results.keys()]);
            return id;
          },
        });
      }
      scheduler.addTask({
        id: 'sink',
        deps: ['w1', 'w2', 'w3'],
        run: (ctx) => {
          seen.set('sink', [...ctx.results.keys()].sort());
          return [...ctx.results.values()].join('+');
        },
      });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(summary.order, ['root', 'w1', 'w2', 'w3', 'sink']);
      assert.deepEqual(seen.get('w2'), ['root']);
      assert.deepEqual(seen.get('sink'), ['w1', 'w2', 'w3']);
      assert.equal(summary.results.get('sink')?.value, 'w1+w2+w3');
    });

    it('never starts a task before all of its deps succeeded', async () => {
      const finished = new Set<string>();
      const scheduler = new DagScheduler();
      const deps: Record<string, string[]> = { a: [], b: [], c: ['a'], d: ['a', 'b'], e: ['c', 'd'] };
      for (const [id, list] of Object.entries(deps)) {
        scheduler.addTask({
          id,
          deps: list,
          run: async () => {
            for (const dep of list) {
              assert.ok(finished.has(dep), `${id} started before ${dep}`);
            }
            await sleep(id.charCodeAt(0) % 3);
            finished.add(id);
          },
        });
      }

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(finished.size, 5);
    });
  });

  describe('concurrency', () => {
    it('never exceeds the concurrency limit', async () => {
      let active = 0;
      let peak = 0;
      const scheduler = new DagScheduler({ concurrency: 2 });
      for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) {
        scheduler.addTask({
          id,
          run: async () => {
            active++;
            peak = Math.max(peak, active);
            await sleep(2);
            active--;
          },
        });
      }

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(peak, 2);
    });

    it('runs every ready task at once with unlimited concurrency', async () => {
      let active = 0;
      let peak = 0;
      const scheduler = new DagScheduler();
      for (const id of ['a', 'b', 'c', 'd']) {
        scheduler.addTask({
          id,
          run: async () => {
            active++;
            peak = Math.max(peak, active);
            await sleep(1);
            active--;
          },
        });
      }

      await scheduler.run();

      assert.equal(peak, 4);
    });

    it('keeps the slot occupied during retry delays', async () => {
      const events = [] as string[];
      let failed = false;
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({
          id: 'a',
          retry: { maxRetries: 1, delayMs: 15 },
          run: () => {
            events.push('a');
            if (!failed) {
              failed = true;
              throw new Error('flaky');
            }
          },
        })
        .addTask(task('b', undefined, () => void events.push('b')));

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(events, ['a', 'a', 'b']);
    });
  });

  describe('dispatch order', () => {
    it('starts ready tasks in lexicographic order', async () => {
      const scheduler = new DagScheduler({ concurrency: 1 });
      const events = recordEvents(scheduler);
      for (const id of ['c', 'a', 'b']) {
        scheduler.addTask(task(id));
      }

      const summary = await scheduler.run();

      const starts = events.filter((event) => event.type === 'task:start').map((event) => event.taskId);
      assert.deepEqual(starts, ['a', 'b', 'c']);
      assert.deepEqual(summary.order, ['a', 'b', 'c']);
    });

    it('merges newly ready tasks with waiting ones by id', async () => {
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask(task('d'))
        .addTask(task('a'))
        .addTask(task('b', ['a']));
      const events = recordEvents(scheduler);

      await scheduler.run();

      const starts = events.filter((event) => event.type === 'task:start').map((event) => event.taskId);
      assert.deepEqual(starts, ['a', 'b', 'd']);
    });

    it('produces identical event streams across runs', async () => {
      const build = (): RunEvent[] => {
        const scheduler = new DagScheduler({ concurrency: 2 })
          .addTask(task('e', ['b', 'c']))
          .addTask(task('c', ['a']))
          .addTask(task('b', ['a']))
          .addTask(task('d'))
          .addTask(task('a'));
        const events = recordEvents(scheduler);
        void scheduler.run();
        return events;
      };
      const first = build();
      const second = build();

      await sleep(5);

      assert.deepEqual(first, second);
      assert.equal(first.length, 10);
    });
  });

  describe('retries', () => {
    it('succeeds on a later attempt and reports attempts', async () => {
      const attempts: number[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        retry: { maxRetries: 3 },
        run: (ctx) => {
          attempts.push(ctx.attempt);
          if (ctx.attempt < 3) {
            throw new Error(`fail ${ctx.attempt}`);
          }
          return 'ok';
        },
      });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(attempts, [1, 2, 3]);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 3, value: 'ok' });
    });

    it('fails after exhausting retries', async () => {
      const boom = new Error('boom');
      let calls = 0;
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        retry: { maxRetries: 2 },
        run: async () => {
          calls++;
          throw boom;
        },
      });

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.equal(calls, 3);
      assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'failed', attempts: 3, error: boom });
      assert.deepEqual(summary.order, ['a']);
    });

    it('does not retry without a retry policy', async () => {
      let calls = 0;
      const scheduler = new DagScheduler().addTask(
        task('a', undefined, () => {
          calls++;
          throw new Error('x');
        }),
      );

      const summary = await scheduler.run();

      assert.equal(calls, 1);
      assert.equal(summary.results.get('a')?.attempts, 1);
    });

    it('waits delayMs between attempts', async () => {
      const startedAt: number[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs: 30 },
        run: (ctx) => {
          startedAt.push(Date.now());
          if (ctx.attempt === 1) {
            throw new Error('first');
          }
        },
      });

      await scheduler.run();

      assert.equal(startedAt.length, 2);
      assert.ok((startedAt[1] ?? 0) - (startedAt[0] ?? 0) >= 25, 'retry started too early');
    });

    it('cancels cleanly when aborted during the retry delay', async () => {
      const controller = new AbortController();
      const firstError = new Error('first');
      let calls = 0;
      const scheduler = new DagScheduler({ signal: controller.signal })
        .addTask({
          id: 'a',
          retry: { maxRetries: 5, delayMs: 60_000 },
          run: () => {
            calls++;
            throw firstError;
          },
        })
        .addTask(task('b', ['a']));
      const events = recordEvents(scheduler);
      scheduler.onEvent((event) => {
        if (event.type === 'task:retry') {
          setTimeout(() => controller.abort(), 1);
        }
      });

      const startedAt = Date.now();
      const summary = await scheduler.run();

      assert.ok(Date.now() - startedAt < 1_000, 'abort did not cut the delay short');
      assert.equal(calls, 1);
      assert.deepEqual(statuses(summary.results), { a: 'cancelled', b: 'cancelled' });
      assert.equal(summary.results.get('a')?.attempts, 1);
      assert.equal(summary.results.get('b')?.attempts, 0);
      assert.deepEqual(summary.order, []);
      assert.deepEqual(events, [
        { type: 'task:start', taskId: 'a', attempt: 1 },
        { type: 'task:retry', taskId: 'a', attempt: 1, error: firstError },
        { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
        { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 1 },
      ]);
    });

    it('creates a fresh context per attempt with the same signal and results', async () => {
      const contexts: TaskContext[] = [];
      const scheduler = new DagScheduler().addTask(task('dep', undefined, () => 7)).addTask({
        id: 'a',
        deps: ['dep'],
        retry: { maxRetries: 1 },
        run: (ctx) => {
          contexts.push(ctx);
          if (ctx.attempt === 1) {
            throw new Error('again');
          }
        },
      });

      await scheduler.run();

      assert.deepEqual(
        contexts.map((ctx) => [ctx.taskId, ctx.attempt, ctx.results.get('dep')]),
        [
          ['a', 1, 7],
          ['a', 2, 7],
        ],
      );
      assert.equal(contexts[0]?.signal, contexts[1]?.signal);
    });
  });

  describe('fail-fast mode', () => {
    it('aborts in-flight tasks, cancels pending ones and waits for cleanup', async () => {
      const boom = new Error('boom');
      const failGate = deferred();
      const signals = new Map<string, AbortSignal>();
      let slowFinished = false;
      const scheduler = new DagScheduler()
        .addTask({
          id: 'fail',
          run: async () => {
            await failGate.promise;
            throw boom;
          },
        })
        .addTask({
          id: 'listener',
          run: (ctx) => {
            signals.set('listener', ctx.signal);
            failGate.resolve();
            return rejectOnAbort(ctx.signal);
          },
        })
        .addTask({
          id: 'slow',
          run: async (ctx) => {
            signals.set('slow', ctx.signal);
            await new Promise<void>((resolve) => ctx.signal.addEventListener('abort', () => resolve()));
            await sleep(10);
            slowFinished = true;
            return 'finished anyway';
          },
        })
        .addTask(task('after-fail', ['fail']))
        .addTask(task('after-slow', ['slow']));
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      assert.ok(slowFinished, 'run resolved before the in-flight task settled');
      assert.equal(signals.get('listener')?.aborted, true);
      assert.equal(signals.get('slow')?.aborted, true);
      assert.equal(summary.succeeded, false);
      assert.deepEqual(statuses(summary.results), {
        fail: 'failed',
        listener: 'cancelled',
        slow: 'succeeded',
        'after-fail': 'cancelled',
        'after-slow': 'cancelled',
      });
      assert.equal(summary.results.get('slow')?.value, 'finished anyway');
      assert.equal(summary.results.get('after-slow')?.attempts, 0);
      assert.equal(summary.results.get('listener')?.attempts, 1);
      assert.deepEqual(summary.order, ['fail', 'slow']);

      const completes = events.filter((event) => event.type === 'task:complete').map((event) => event.taskId);
      assert.deepEqual(completes, ['fail', 'after-fail', 'after-slow', 'listener', 'slow']);
    });

    it('does not start queued tasks after a failure', async () => {
      const started: string[] = [];
      const scheduler = new DagScheduler({ concurrency: 1 });
      for (const id of ['a', 'b', 'c']) {
        scheduler.addTask(
          task(id, undefined, () => {
            started.push(id);
            if (id === 'a') {
              throw new Error('a failed');
            }
          }),
        );
      }

      const summary = await scheduler.run();

      assert.deepEqual(started, ['a']);
      assert.deepEqual(statuses(summary.results), { a: 'failed', b: 'cancelled', c: 'cancelled' });
    });

    it('does not retry an in-flight task that rejects after the abort', async () => {
      let calls = 0;
      const scheduler = new DagScheduler()
        .addTask(task('a', undefined, async () => {
          await sleep(1);
          throw new Error('a failed');
        }))
        .addTask({
          id: 'b',
          retry: { maxRetries: 3 },
          run: (ctx) => {
            calls++;
            return rejectOnAbort(ctx.signal);
          },
        });

      const summary = await scheduler.run();

      assert.equal(calls, 1);
      assert.deepEqual(statuses(summary.results), { a: 'failed', b: 'cancelled' });
    });
  });

  describe('continue-on-error mode', () => {
    it('skips direct and transitive dependents while independent branches finish', async () => {
      const boom = new Error('boom');
      const signals: AbortSignal[] = [];
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask(task('a', undefined, () => Promise.reject(boom)))
        .addTask(task('b', ['a']))
        .addTask(task('c', ['b']))
        .addTask(task('d', ['c', 'x']))
        .addTask({
          id: 'x',
          run: async (ctx) => {
            signals.push(ctx.signal);
            await sleep(5);
            return 'x';
          },
        })
        .addTask(task('y', ['x']));
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.deepEqual(statuses(summary.results), {
        a: 'failed',
        b: 'skipped',
        c: 'skipped',
        d: 'skipped',
        x: 'succeeded',
        y: 'succeeded',
      });
      assert.deepEqual(summary.results.get('c'), { id: 'c', status: 'skipped', attempts: 0 });
      assert.equal(signals[0]?.aborted, false);
      assert.deepEqual(summary.order, ['a', 'x', 'y']);

      const skipped = events.filter((event) => event.type === 'task:complete' && event.status === 'skipped');
      assert.deepEqual(
        skipped.map((event) => event.taskId),
        ['b', 'c', 'd'],
      );
    });

    it('handles several independent failures', async () => {
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask(task('a', undefined, () => {
          throw new Error('a');
        }))
        .addTask(task('b', undefined, async () => {
          await sleep(1);
          throw new Error('b');
        }))
        .addTask(task('c', ['a', 'b']))
        .addTask(task('d'));

      const summary = await scheduler.run();

      assert.deepEqual(statuses(summary.results), { a: 'failed', b: 'failed', c: 'skipped', d: 'succeeded' });
      assert.deepEqual(summary.order, ['a', 'd', 'b']);
    });
  });

  describe('external cancellation', () => {
    for (const source of ['constructor', 'run'] as const) {
      describe(`via ${source} signal`, () => {
        const setup = (signal: AbortSignal): { scheduler: DagScheduler; run: () => Promise<unknown> } => {
          const scheduler = source === 'constructor' ? new DagScheduler({ signal }) : new DagScheduler();
          return { scheduler, run: () => (source === 'constructor' ? scheduler.run() : scheduler.run(signal)) };
        };

        it('cancels every task without running any when already aborted', async () => {
          let calls = 0;
          const { scheduler } = setup(AbortSignal.abort());
          scheduler.addTask(task('b', undefined, () => calls++)).addTask(task('a', ['b'], () => calls++));
          const events = recordEvents(scheduler);
          const signal = AbortSignal.abort();

          const summary = source === 'constructor' ? await scheduler.run() : await scheduler.run(signal);

          assert.equal(calls, 0);
          assert.equal(summary.succeeded, false);
          assert.deepEqual(summary.order, []);
          assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
          assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'cancelled', attempts: 0 });
          assert.deepEqual(events, [
            { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
            { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
          ]);
        });

        it('aborts in-flight tasks and cancels pending ones mid-run', async () => {
          const controller = new AbortController();
          const { scheduler, run } = setup(controller.signal);
          const started = deferred();
          scheduler
            .addTask({
              id: 'reject',
              run: (ctx) => {
                started.resolve();
                return rejectOnAbort(ctx.signal);
              },
            })
            .addTask({
              id: 'resolve',
              run: async (ctx) => {
                await new Promise<void>((resolve) => ctx.signal.addEventListener('abort', () => resolve()));
                return 'done';
              },
            })
            .addTask(task('pending', ['reject']));

          const summaryPromise = run();
          await started.promise;
          controller.abort();
          const summary = (await summaryPromise) as Awaited<ReturnType<DagScheduler['run']>>;

          assert.equal(summary.succeeded, false);
          assert.deepEqual(statuses(summary.results), {
            reject: 'cancelled',
            resolve: 'succeeded',
            pending: 'cancelled',
          });
          assert.equal(summary.results.get('reject')?.attempts, 1);
          assert.equal(summary.results.get('pending')?.attempts, 0);
          assert.deepEqual(summary.order, ['resolve']);
        });
      });
    }

    it('aborts when either signal fires', async () => {
      const ctorController = new AbortController();
      const runController = new AbortController();
      const scheduler = new DagScheduler({ signal: ctorController.signal }).addTask({
        id: 'a',
        run: (ctx) => {
          setTimeout(() => runController.abort(), 1);
          return rejectOnAbort(ctx.signal);
        },
      });

      const summary = await scheduler.run(runController.signal);

      assert.equal(summary.results.get('a')?.status, 'cancelled');
      assert.equal(ctorController.signal.aborted, false);
    });

    it('stops dispatching when a task aborts synchronously', async () => {
      const controller = new AbortController();
      const scheduler = new DagScheduler({ signal: controller.signal })
        .addTask(task('a', undefined, () => {
          controller.abort();
          return 'a';
        }))
        .addTask(task('b'));

      const summary = await scheduler.run();

      assert.deepEqual(statuses(summary.results), { a: 'succeeded', b: 'cancelled' });
    });
  });

  describe('events', () => {
    it('emits start, retry and complete in order', async () => {
      const flaky = new Error('flaky');
      const scheduler = new DagScheduler()
        .addTask({
          id: 'a',
          retry: { maxRetries: 1 },
          run: (ctx) => {
            if (ctx.attempt === 1) {
              throw flaky;
            }
            return 1;
          },
        })
        .addTask(task('b', ['a']));
      const events = recordEvents(scheduler);

      await scheduler.run();

      assert.deepEqual(events, [
        { type: 'task:start', taskId: 'a', attempt: 1 },
        { type: 'task:retry', taskId: 'a', attempt: 1, error: flaky },
        { type: 'task:start', taskId: 'a', attempt: 2 },
        { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
        { type: 'task:start', taskId: 'b', attempt: 1 },
        { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 1 },
      ]);
    });

    it('emits task:start synchronously right before run()', async () => {
      const log: string[] = [];
      const scheduler = new DagScheduler().addTask(task('a', undefined, () => void log.push('run')));
      scheduler.onEvent((event) => log.push(event.type));

      await scheduler.run();

      assert.deepEqual(log, ['task:start', 'run', 'task:complete']);
    });

    it('emits exactly one task:complete per task', async () => {
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask(task('a', undefined, () => {
          throw new Error('x');
        }))
        .addTask(task('b', ['a']))
        .addTask(task('c'));
      const events = recordEvents(scheduler);

      await scheduler.run();

      const completes = events.filter((event) => event.type === 'task:complete').map((event) => event.taskId);
      assert.deepEqual([...completes].sort(), ['a', 'b', 'c']);
    });

    it('stops delivering after unsubscribe, and unsubscribe is idempotent', async () => {
      const scheduler = new DagScheduler().addTask(task('a'));
      const received: RunEvent[] = [];
      const kept: RunEvent[] = [];
      const unsubscribe = scheduler.onEvent((event) => received.push(event));
      scheduler.onEvent((event) => kept.push(event));

      await scheduler.run();
      unsubscribe();
      unsubscribe();
      await scheduler.run();

      assert.equal(received.length, 2);
      assert.equal(kept.length, 4);
    });

    it('delivers to the same listener registered twice until each is removed', async () => {
      const scheduler = new DagScheduler().addTask(task('a'));
      let calls = 0;
      const listener = (): void => {
        calls++;
      };
      const first = scheduler.onEvent(listener);
      scheduler.onEvent(listener);

      first();
      first();
      await scheduler.run();

      assert.equal(calls, 2);
    });
  });

  describe('reuse', () => {
    it('runs independently each time', async () => {
      let invocation = 0;
      const scheduler = new DagScheduler()
        .addTask({
          id: 'a',
          retry: { maxRetries: 1 },
          run: (ctx) => {
            invocation++;
            if (invocation === 1) {
              throw new Error('only the first run fails once');
            }
            return ctx.attempt;
          },
        })
        .addTask({ id: 'b', deps: ['a'], run: (ctx) => ctx.results.get('a') });

      const first = await scheduler.run();
      const second = await scheduler.run();

      assert.deepEqual(first.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, value: 2 });
      assert.deepEqual(second.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, value: 1 });
      assert.equal(second.results.get('b')?.value, 1);
      assert.notEqual(first.results, second.results);
      assert.deepEqual(second.order, ['a', 'b']);
    });

    it('is unaffected by an abort in a previous run', async () => {
      const controller = new AbortController();
      const scheduler = new DagScheduler().addTask(task('a'));

      controller.abort();
      const aborted = await scheduler.run(controller.signal);
      const fresh = await scheduler.run();

      assert.equal(aborted.results.get('a')?.status, 'cancelled');
      assert.equal(fresh.results.get('a')?.status, 'succeeded');
    });
  });
});
