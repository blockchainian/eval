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
import type {
  FailureMode,
  RetryPolicy,
  RunEvent,
  RunSummary,
  TaskContext,
  TaskDefinition,
} from '../src/index.ts';

function defineTask(id: string, deps: readonly string[] = []): TaskDefinition<string> {
  return { id, deps, run: () => `${id}-value` };
}

function captureError(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  return assert.fail('Expected the action to throw');
}

function assertInvalidField(action: () => unknown, field: string): void {
  const error = captureError(action);
  assert.ok(error instanceof InvalidConfigError);
  assert.equal(error.field, field);
}

function wait(delayMs: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });
}

/** Stays pending until the run is aborted, then rejects with the abort reason. */
function rejectOnAbort(ctx: TaskContext): Promise<never> {
  return new Promise((_resolve, reject) => {
    ctx.signal.addEventListener('abort', () => reject(ctx.signal.reason), { once: true });
  });
}

function recordEvents(scheduler: DagScheduler): RunEvent[] {
  const events: RunEvent[] = [];
  scheduler.onEvent((event) => {
    events.push(event);
  });
  return events;
}

function listStartedIds(events: readonly RunEvent[]): string[] {
  return events.filter((event) => event.type === 'task:start').map((event) => event.taskId);
}

function listStatuses(summary: RunSummary): Record<string, string> {
  return Object.fromEntries([...summary.results].map(([id, result]) => [id, result.status]));
}

const invalidRetryPolicies: readonly RetryPolicy[] = [
  { maxRetries: -1 },
  { maxRetries: 1.5 },
  { maxRetries: NaN },
  { maxRetries: Infinity },
  { maxRetries: 1, delayMs: -1 },
  { maxRetries: 1, delayMs: NaN },
  { maxRetries: 1, delayMs: Infinity },
];

describe('errors', () => {
  it('names every error after its class and extends SchedulerError', () => {
    const errorsByName = {
      SchedulerError: new SchedulerError('message'),
      DuplicateTaskError: new DuplicateTaskError('a'),
      UnknownDependencyError: new UnknownDependencyError('a', 'b'),
      CycleDetectedError: new CycleDetectedError(['a', 'a']),
      InvalidConfigError: new InvalidConfigError('id', 'message'),
    };

    for (const [name, error] of Object.entries(errorsByName)) {
      assert.equal(error.name, name);
      assert.ok(error instanceof SchedulerError);
      assert.ok(error instanceof Error);
    }
  });
});

describe('validateGraph', () => {
  it('accepts a valid graph', () => {
    validateGraph([defineTask('b', ['a']), defineTask('a')]);
  });

  it('rejects empty and blank IDs', () => {
    for (const id of ['', '  ']) {
      assertInvalidField(() => validateGraph([defineTask(id)]), 'id');
    }
  });

  it('rejects duplicate IDs', () => {
    const error = captureError(() => validateGraph([defineTask('a'), defineTask('a')]));

    assert.ok(error instanceof DuplicateTaskError);
    assert.equal(error.taskId, 'a');
  });

  it('rejects invalid retry policies', () => {
    for (const retry of invalidRetryPolicies) {
      assertInvalidField(() => validateGraph([{ ...defineTask('a'), retry }]), 'retry');
    }
  });

  it('rejects unknown dependencies', () => {
    const error = captureError(() => validateGraph([defineTask('a', ['missing'])]));

    assert.ok(error instanceof UnknownDependencyError);
    assert.equal(error.taskId, 'a');
    assert.equal(error.dependencyId, 'missing');
  });

  it('reports a self-loop', () => {
    const error = captureError(() => validateGraph([defineTask('a', ['a'])]));

    assert.ok(error instanceof CycleDetectedError);
    assert.deepEqual(error.cycle, ['a', 'a']);
  });

  it('reports only the tasks on a multi-node cycle, following dependencies', () => {
    const tasks = [
      defineTask('leaf'),
      defineTask('entry', ['leaf', 'a']),
      defineTask('a', ['leaf', 'b']),
      defineTask('b', ['c']),
      defineTask('c', ['a']),
    ];

    const error = captureError(() => validateGraph(tasks));

    assert.ok(error instanceof CycleDetectedError);
    assert.deepEqual(error.cycle, ['a', 'b', 'c', 'a']);
  });

  it('handles very long dependency chains', () => {
    const tasks = Array.from({ length: 20_000 }, (_, index) =>
      defineTask(`${index}`, index === 0 ? [] : [`${index - 1}`]),
    ).reverse();

    validateGraph(tasks);
  });
});

describe('topologicalSort', () => {
  it('returns an empty order for an empty graph', () => {
    assert.deepEqual(topologicalSort([]), []);
  });

  it('picks the lexicographically smallest ready task at every step', () => {
    const tasks = [
      defineTask('z'),
      defineTask('a', ['z']),
      defineTask('c'),
      defineTask('b', ['c']),
      defineTask('B'),
      defineTask('task10'),
      defineTask('task2'),
    ];

    assert.deepEqual(topologicalSort(tasks), ['B', 'c', 'b', 'task10', 'task2', 'z', 'a']);
  });

  it('counts repeated dependencies once', () => {
    assert.deepEqual(topologicalSort([defineTask('a', ['b', 'b']), defineTask('b')]), ['b', 'a']);
  });

  it('validates the graph', () => {
    assert.throws(() => topologicalSort([defineTask('a', ['a'])]), CycleDetectedError);
  });
});

describe('DagScheduler configuration', () => {
  it('rejects invalid concurrency', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assertInvalidField(() => new DagScheduler({ concurrency }), 'concurrency');
    }
  });

  it('rejects an unknown failure mode', () => {
    const failureMode = 'ignore' as FailureMode;

    assertInvalidField(() => new DagScheduler({ failureMode }), 'failureMode');
  });

  it('rejects invalid tasks when they are added', () => {
    const scheduler = new DagScheduler().addTask(defineTask('a'));

    assertInvalidField(() => scheduler.addTask(defineTask(' ')), 'id');
    assert.throws(() => scheduler.addTask(defineTask('a')), DuplicateTaskError);
    for (const retry of invalidRetryPolicies) {
      assertInvalidField(() => scheduler.addTask({ ...defineTask('b'), retry }), 'retry');
    }
  });

  it('rejects run() without starting any task when the graph is invalid', async () => {
    const scheduler = new DagScheduler()
      .addTask(defineTask('a'))
      .addTask(defineTask('b', ['missing']));
    const events = recordEvents(scheduler);

    assert.throws(() => scheduler.validate(), UnknownDependencyError);
    await assert.rejects(scheduler.run(), UnknownDependencyError);
    assert.deepEqual(events, []);
  });

  it('is unaffected by changes to a task definition after it was added', async () => {
    const deps = ['a'];
    const scheduler = new DagScheduler()
      .addTask(defineTask('a'))
      .addTask({ id: 'b', deps, run: () => 'done' });

    deps.push('missing');
    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
  });
});

describe('DagScheduler dependency resolution', () => {
  it('resolves an empty graph', async () => {
    const summary = await new DagScheduler().run();

    assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
  });

  it('runs a linear chain and passes only direct dependencies', async () => {
    const seenResults = new Map<string, unknown>();
    const scheduler = new DagScheduler()
      .addTask({
        id: 'c',
        deps: ['b'],
        run: (ctx) => {
          seenResults.set('c', [...ctx.results]);
          return 3;
        },
      })
      .addTask({
        id: 'b',
        deps: ['a', 'a'],
        run: async (ctx) => {
          seenResults.set('b', [...ctx.results]);
          return 2;
        },
      })
      .addTask({ id: 'a', run: () => 1 });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.order, ['a', 'b', 'c']);
    assert.deepEqual(seenResults.get('b'), [['a', 1]]);
    assert.deepEqual(seenResults.get('c'), [['b', 2]]);
    assert.deepEqual(summary.results.get('c'), {
      id: 'c',
      status: 'succeeded',
      attempts: 1,
      value: 3,
    });
  });

  it('runs a diamond', async () => {
    let joinedResults: unknown;
    const scheduler = new DagScheduler()
      .addTask(defineTask('top'))
      .addTask(defineTask('left', ['top']))
      .addTask(defineTask('right', ['top']))
      .addTask({
        id: 'bottom',
        deps: ['left', 'right'],
        run: (ctx) => {
          joinedResults = new Map(ctx.results);
        },
      });

    const summary = await scheduler.run();

    assert.deepEqual(summary.order, ['top', 'left', 'right', 'bottom']);
    assert.deepEqual(
      joinedResults,
      new Map([
        ['left', 'left-value'],
        ['right', 'right-value'],
      ]),
    );
  });

  it('fans out and back in, waiting for the slowest dependency', async () => {
    const workerIds = ['w1', 'w2', 'w3', 'w4'];
    const scheduler = new DagScheduler().addTask({ id: 'source', run: () => 10 });
    for (const [index, id] of workerIds.entries()) {
      scheduler.addTask({
        id,
        deps: ['source'],
        run: async (ctx) => {
          await wait((workerIds.length - index) * 5);
          return (ctx.results.get('source') as number) + index;
        },
      });
    }
    scheduler.addTask({
      id: 'sum',
      deps: workerIds,
      run: (ctx) => [...ctx.results.values()].reduce<number>((sum, n) => sum + (n as number), 0),
    });

    const summary = await scheduler.run();

    assert.equal(summary.results.get('sum')?.value, 46);
    assert.equal(summary.order.at(-1), 'sum');
  });
});

describe('DagScheduler concurrency', () => {
  it('fills but never exceeds the concurrency limit', async () => {
    const scheduler = new DagScheduler({ concurrency: 3 });
    let activeCount = 0;
    let peakActiveCount = 0;
    for (let index = 0; index < 10; index += 1) {
      scheduler.addTask({
        id: `task${index}`,
        run: async () => {
          activeCount += 1;
          peakActiveCount = Math.max(peakActiveCount, activeCount);
          await wait(1 + (index % 3));
          activeCount -= 1;
        },
      });
    }

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(peakActiveCount, 3);
  });

  it('starts ready tasks in lexicographical order', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask(defineTask('d'))
      .addTask(defineTask('c'))
      .addTask(defineTask('b', ['c']))
      .addTask(defineTask('a', ['d']));
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStartedIds(events), ['c', 'b', 'd', 'a']);
  });

  it('keeps the slot occupied during a retry delay', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs: 10 },
        run: (ctx) => {
          if (ctx.attempt === 1) {
            throw new Error('flaky');
          }
        },
      })
      .addTask(defineTask('b'));
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStartedIds(events), ['a', 'a', 'b']);
  });
});

describe('DagScheduler retries', () => {
  it('succeeds on a later attempt', async () => {
    const flakyError = new Error('flaky');
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 3 },
      run: async (ctx) => {
        if (ctx.attempt < 3) {
          throw flakyError;
        }
        return 'ok';
      },
    });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.deepEqual(summary.results.get('a'), {
      id: 'a',
      status: 'succeeded',
      attempts: 3,
      value: 'ok',
    });
    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:retry', taskId: 'a', attempt: 1, error: flakyError },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      { type: 'task:retry', taskId: 'a', attempt: 2, error: flakyError },
      { type: 'task:start', taskId: 'a', attempt: 3 },
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 3 },
    ]);
  });

  it('fails with the last error once retries are exhausted', async () => {
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 2 },
      run: (ctx) => {
        throw `failure ${ctx.attempt}`;
      },
    });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a']);
    assert.deepEqual(summary.results.get('a'), {
      id: 'a',
      status: 'failed',
      attempts: 3,
      error: 'failure 3',
    });
  });

  it('waits for the retry delay between attempts', async () => {
    const attemptTimes: number[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 1, delayMs: 30 },
      run: (ctx) => {
        attemptTimes.push(performance.now());
        if (ctx.attempt === 1) {
          throw new Error('flaky');
        }
      },
    });

    await scheduler.run();

    const [firstTime = 0, secondTime = 0] = attemptTimes;
    // Timers may fire up to a millisecond early relative to performance.now().
    assert.ok(secondTime - firstTime >= 29);
  });

  it('cancels immediately when aborted during the retry delay', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler().addTask({
      id: 'a',
      retry: { maxRetries: 5, delayMs: 60_000 },
      run: () => {
        setTimeout(() => controller.abort(), 1);
        throw new Error('flaky');
      },
    });
    const events = recordEvents(scheduler);
    const startTime = performance.now();

    const summary = await scheduler.run(controller.signal);

    assert.ok(performance.now() - startTime < 5_000);
    assert.equal(summary.results.get('a')?.status, 'cancelled');
    assert.equal(summary.results.get('a')?.attempts, 1);
    assert.deepEqual(summary.order, []);
    assert.deepEqual(events.map((event) => event.type), [
      'task:start',
      'task:retry',
      'task:complete',
    ]);
  });
});

describe('DagScheduler fail-fast mode', () => {
  it('aborts in-flight tasks, cancels unstarted ones and waits for cleanup', async () => {
    let cleanedUp = false;
    const failure = new Error('boom');
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a-fails',
        run: async () => {
          await wait(1);
          throw failure;
        },
      })
      .addTask({
        id: 'b-rejects',
        retry: { maxRetries: 3 },
        run: async (ctx) => {
          try {
            await rejectOnAbort(ctx);
          } finally {
            await wait(5);
            cleanedUp = true;
          }
        },
      })
      .addTask({
        id: 'c-resolves',
        run: async (ctx) => {
          await rejectOnAbort(ctx).catch(() => undefined);
          return 'partial';
        },
      })
      .addTask(defineTask('d-queued'))
      .addTask(defineTask('e-dependent', ['c-resolves']));
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(cleanedUp, true);
    assert.equal(summary.succeeded, false);
    assert.deepEqual(listStatuses(summary), {
      'a-fails': 'failed',
      'b-rejects': 'cancelled',
      'c-resolves': 'succeeded',
      'd-queued': 'cancelled',
      'e-dependent': 'cancelled',
    });
    assert.equal(summary.results.get('a-fails')?.error, failure);
    assert.equal(summary.results.get('b-rejects')?.attempts, 1);
    assert.equal(summary.results.get('c-resolves')?.value, 'partial');
    assert.equal(summary.results.get('d-queued')?.attempts, 0);
    assert.deepEqual(summary.order, ['a-fails', 'c-resolves']);
    assert.deepEqual(listStartedIds(events), ['a-fails', 'b-rejects', 'c-resolves']);
  });

  it('marks only the first of several simultaneous rejections as failed', async () => {
    const throwError = (): never => {
      throw new Error('boom');
    };
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: throwError })
      .addTask({ id: 'b', run: throwError });

    const summary = await scheduler.run();

    assert.deepEqual(listStatuses(summary), { a: 'failed', b: 'cancelled' });
  });
});

describe('DagScheduler continue-on-error mode', () => {
  it('skips all dependents of a failed task while independent branches finish', async () => {
    let independentSawAbort = true;
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({
        id: 'broken',
        run: () => {
          throw new Error('boom');
        },
      })
      .addTask(defineTask('direct', ['broken']))
      .addTask(defineTask('transitive', ['direct']))
      .addTask(defineTask('mixed', ['independent', 'transitive']))
      .addTask({
        id: 'independent',
        run: async (ctx) => {
          await wait(2);
          independentSawAbort = ctx.signal.aborted;
        },
      })
      .addTask(defineTask('independent-child', ['independent']));
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, false);
    assert.equal(independentSawAbort, false);
    assert.deepEqual(listStatuses(summary), {
      broken: 'failed',
      direct: 'skipped',
      transitive: 'skipped',
      mixed: 'skipped',
      independent: 'succeeded',
      'independent-child': 'succeeded',
    });
    assert.deepEqual(summary.order, ['broken', 'independent', 'independent-child']);

    const skippedEvents = events.filter(
      (event) => event.type === 'task:complete' && event.status === 'skipped',
    );
    assert.deepEqual(skippedEvents.map((event) => event.taskId), ['direct', 'transitive', 'mixed']);
  });

  it('skips a dependent shared by two failed tasks only once', async () => {
    const throwError = (): never => {
      throw new Error('boom');
    };
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
      .addTask({ id: 'a', run: throwError })
      .addTask({ id: 'b', run: throwError })
      .addTask(defineTask('c', ['a', 'b']));
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.deepEqual(listStatuses(summary), { a: 'failed', b: 'failed', c: 'skipped' });
    assert.equal(events.filter((event) => event.taskId === 'c').length, 1);
  });
});

describe('DagScheduler external cancellation', () => {
  // Both ways of supplying a signal must behave the same.
  const signalSources = [
    {
      source: 'constructor signal',
      start: (signal: AbortSignal, tasks: readonly TaskDefinition[]) => {
        const scheduler = new DagScheduler({ signal, concurrency: 2 });
        tasks.forEach((task) => scheduler.addTask(task));
        return { events: recordEvents(scheduler), summaryPromise: scheduler.run() };
      },
    },
    {
      source: 'run signal',
      start: (signal: AbortSignal, tasks: readonly TaskDefinition[]) => {
        const scheduler = new DagScheduler({
          signal: new AbortController().signal,
          concurrency: 2,
        });
        tasks.forEach((task) => scheduler.addTask(task));
        return { events: recordEvents(scheduler), summaryPromise: scheduler.run(signal) };
      },
    },
  ];

  for (const { source, start } of signalSources) {
    describe(source, () => {
      it('cancels every task when already aborted', async () => {
        const tasks = [defineTask('a'), defineTask('b', ['a'])];

        const { events, summaryPromise } = start(AbortSignal.abort(), tasks);
        const summary = await summaryPromise;

        assert.equal(summary.succeeded, false);
        assert.deepEqual(summary.order, []);
        assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
        assert.deepEqual(events, [
          { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
          { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
        ]);
      });

      it('settles in-flight and unstarted tasks when aborted mid-run', async () => {
        const controller = new AbortController();
        const tasks: TaskDefinition[] = [
          { id: 'a-rejects', retry: { maxRetries: 2 }, run: rejectOnAbort },
          {
            id: 'b-resolves',
            run: async (ctx) => {
              await rejectOnAbort(ctx).catch(() => undefined);
              return 'finished';
            },
          },
          defineTask('c-queued'),
          defineTask('d-dependent', ['b-resolves']),
        ];

        const { events, summaryPromise } = start(controller.signal, tasks);
        await wait(1);
        controller.abort();
        const summary = await summaryPromise;

        assert.deepEqual(listStatuses(summary), {
          'a-rejects': 'cancelled',
          'b-resolves': 'succeeded',
          'c-queued': 'cancelled',
          'd-dependent': 'cancelled',
        });
        assert.equal(summary.results.get('a-rejects')?.attempts, 1);
        assert.equal(summary.results.get('b-resolves')?.value, 'finished');
        assert.deepEqual(summary.order, ['b-resolves']);
        assert.deepEqual(listStartedIds(events), ['a-rejects', 'b-resolves']);
      });
    });
  }

  it('stops starting tasks when an event listener aborts the run', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler({ signal: controller.signal })
      .addTask(defineTask('a'))
      .addTask(defineTask('b'));
    scheduler.onEvent((event) => {
      if (event.type === 'task:start') {
        controller.abort();
      }
    });

    const summary = await scheduler.run();

    assert.deepEqual(listStatuses(summary), { a: 'succeeded', b: 'cancelled' });
  });
});

describe('DagScheduler events', () => {
  it('emits start and complete events in execution order', async () => {
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run: () => {
          throw new Error('boom');
        },
      })
      .addTask(defineTask('b', ['a']));
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      { type: 'task:complete', taskId: 'a', status: 'failed', attempts: 1 },
      { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
    ]);
  });

  it('removes only its own registration on unsubscribe, however often it is called', async () => {
    const scheduler = new DagScheduler().addTask(defineTask('a'));
    let callCount = 0;
    const countCall = (): void => {
      callCount += 1;
    };
    const unsubscribe = scheduler.onEvent(countCall);
    scheduler.onEvent(countCall);

    unsubscribe();
    unsubscribe();
    await scheduler.run();

    assert.equal(callCount, 2);
  });

  it('is not disturbed by a throwing listener', async () => {
    const scheduler = new DagScheduler().addTask(defineTask('a'));
    scheduler.onEvent(() => {
      throw new Error('broken listener');
    });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(events.length, 2);
  });
});

describe('DagScheduler reuse', () => {
  it('starts every run with fresh state', async () => {
    let shouldFail = true;
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run: () => {
          if (shouldFail) {
            throw new Error('boom');
          }
          return 'ok';
        },
      })
      .addTask(defineTask('b', ['a']));

    const failedSummary = await scheduler.run();
    shouldFail = false;
    const succeededSummary = await scheduler.run();

    assert.deepEqual(listStatuses(failedSummary), { a: 'failed', b: 'cancelled' });
    assert.deepEqual(listStatuses(succeededSummary), { a: 'succeeded', b: 'succeeded' });
    assert.deepEqual(succeededSummary.order, ['a', 'b']);
  });

  it('keeps concurrent runs independent', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler().addTask({ id: 'a', run: () => wait(3) });

    const abortedRun = scheduler.run(AbortSignal.abort());
    const normalRun = scheduler.run(controller.signal);

    assert.deepEqual(listStatuses(await abortedRun), { a: 'cancelled' });
    assert.deepEqual(listStatuses(await normalRun), { a: 'succeeded' });
  });
});
