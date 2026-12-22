import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  SchedulerError,
  topologicalSort,
  UnknownDependencyError,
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

function createTask(id: string, deps: readonly string[] = []): TaskDefinition<string> {
  return { id, deps, run: () => `${id}-value` };
}

function createFailingTask(id: string, deps: readonly string[] = []): TaskDefinition {
  return {
    id,
    deps,
    run: () => {
      throw new Error(`${id} failed`);
    },
  };
}

function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}

function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    const rejectWithReason = (): void => reject(signal.reason);

    if (signal.aborted) {
      rejectWithReason();
      return;
    }

    signal.addEventListener('abort', rejectWithReason);
  });
}

function recordEvents(scheduler: DagScheduler): RunEvent[] {
  const events: RunEvent[] = [];
  scheduler.onEvent((event) => events.push(event));
  return events;
}

function listStartedTasks(events: readonly RunEvent[]): string[] {
  return events.filter((event) => event.type === 'task:start').map((event) => event.taskId);
}

function assertStatus(
  summary: RunSummary,
  taskId: string,
  expectedStatus: string,
  expectedAttempts: number,
): void {
  const taskResult = summary.results.get(taskId);
  assert.equal(taskResult?.status, expectedStatus, `status of ${taskId}`);
  assert.equal(taskResult?.attempts, expectedAttempts, `attempts of ${taskId}`);
}

function hasField(field: string): (error: unknown) => boolean {
  return (error) =>
    error instanceof InvalidConfigError &&
    error instanceof SchedulerError &&
    error.name === 'InvalidConfigError' &&
    error.field === field;
}

const INVALID_RETRY_POLICIES: readonly RetryPolicy[] = [
  { maxRetries: -1 },
  { maxRetries: 1.5 },
  { maxRetries: Infinity },
  { maxRetries: NaN },
  { maxRetries: 1, delayMs: -1 },
  { maxRetries: 1, delayMs: Infinity },
  { maxRetries: 1, delayMs: NaN },
];

describe('validateGraph', () => {
  it('accepts a valid graph', () => {
    validateGraph([createTask('b', ['a']), createTask('a')]);
  });

  for (const invalidId of ['', '   ']) {
    it(`rejects the id ${JSON.stringify(invalidId)}`, () => {
      assert.throws(() => validateGraph([createTask(invalidId)]), hasField('id'));
    });
  }

  it('rejects duplicate ids', () => {
    assert.throws(
      () => validateGraph([createTask('a'), createTask('a')]),
      (error) =>
        error instanceof DuplicateTaskError &&
        error.name === 'DuplicateTaskError' &&
        error.taskId === 'a',
    );
  });

  for (const retry of INVALID_RETRY_POLICIES) {
    it(`rejects maxRetries=${retry.maxRetries} delayMs=${retry.delayMs}`, () => {
      assert.throws(() => validateGraph([{ ...createTask('a'), retry }]), hasField('retry'));
    });
  }

  it('rejects unknown dependencies', () => {
    assert.throws(
      () => validateGraph([createTask('a', ['missing'])]),
      (error) =>
        error instanceof UnknownDependencyError &&
        error.name === 'UnknownDependencyError' &&
        error.taskId === 'a' &&
        error.dependencyId === 'missing',
    );
  });

  describe('cycles', () => {
    function findReportedCycle(tasks: readonly TaskDefinition[]): readonly string[] {
      try {
        validateGraph(tasks);
      } catch (error) {
        assert.ok(error instanceof CycleDetectedError);
        assert.equal(error.name, 'CycleDetectedError');
        return error.cycle;
      }

      return assert.fail('Expected a cycle to be reported');
    }

    it('reports a self-loop', () => {
      const cycle = findReportedCycle([createTask('a', ['a'])]);

      assert.deepEqual(cycle, ['a', 'a']);
    });

    it('reports only the tasks that form a multi-node cycle', () => {
      const cycle = findReportedCycle([
        createTask('entry', ['a']),
        createTask('a', ['leaf', 'b']),
        createTask('b', ['c']),
        createTask('c', ['a']),
        createTask('leaf'),
      ]);

      assert.deepEqual(cycle, ['a', 'b', 'c', 'a']);
    });
  });

  it('handles very deep chains without overflowing the call stack', () => {
    const chain = Array.from({ length: 50_000 }, (_unused, index) =>
      createTask(`${index}`, index + 1 < 50_000 ? [`${index + 1}`] : []),
    );

    validateGraph(chain);
  });
});

describe('topologicalSort', () => {
  it('puts dependencies first and breaks ties lexicographically', () => {
    const tasks = [
      createTask('z'),
      createTask('a', ['z']),
      createTask('m'),
      createTask('B'),
      createTask('c', ['m', 'B']),
      createTask('b', ['m']),
    ];

    assert.deepEqual(topologicalSort(tasks), ['B', 'm', 'b', 'c', 'z', 'a']);
    assert.deepEqual(topologicalSort([...tasks].reverse()), ['B', 'm', 'b', 'c', 'z', 'a']);
  });

  it('sorts many independent tasks', () => {
    const taskIds = Array.from({ length: 200 }, (_unused, index) => `${(index * 73) % 200}`);
    const sortedIds = topologicalSort(taskIds.map((taskId) => createTask(taskId)));

    assert.deepEqual(sortedIds, [...taskIds].sort());
  });

  it('tolerates repeated dependency ids', () => {
    assert.deepEqual(topologicalSort([createTask('b', ['a', 'a']), createTask('a')]), ['a', 'b']);
  });

  it('rejects invalid graphs', () => {
    assert.throws(() => topologicalSort([createTask('a', ['a'])]), CycleDetectedError);
  });
});

describe('DagScheduler', () => {
  describe('configuration', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      it(`rejects concurrency ${concurrency}`, () => {
        assert.throws(() => new DagScheduler({ concurrency }), hasField('concurrency'));
      });
    }

    it('rejects an unknown failure mode', () => {
      const failureMode = 'ignore' as FailureMode;

      assert.throws(() => new DagScheduler({ failureMode }), hasField('failureMode'));
    });
  });

  describe('addTask', () => {
    it('rejects empty and duplicate ids', () => {
      const scheduler = new DagScheduler().addTask(createTask('a'));

      assert.throws(() => scheduler.addTask(createTask(' ')), hasField('id'));
      assert.throws(() => scheduler.addTask(createTask('a')), DuplicateTaskError);
    });

    it('rejects invalid retry policies', () => {
      for (const retry of INVALID_RETRY_POLICIES) {
        const scheduler = new DagScheduler();
        assert.throws(() => scheduler.addTask({ ...createTask('a'), retry }), hasField('retry'));
      }
    });

    it('deduplicates dependencies without changing the caller definition', async () => {
      const dependentTask = createTask('b', ['a', 'a']);
      const scheduler = new DagScheduler().addTask(createTask('a')).addTask(dependentTask);

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.deepEqual(dependentTask.deps, ['a', 'a']);
    });
  });

  describe('graph execution', () => {
    it('resolves an empty graph', async () => {
      const summary = await new DagScheduler().run();

      assert.deepEqual(summary, { succeeded: true, results: new Map(), order: [] });
    });

    it('rejects an invalid graph without running any task', async () => {
      const scheduler = new DagScheduler()
        .addTask(createTask('a'))
        .addTask(createTask('b', ['missing']));
      const events = recordEvents(scheduler);

      assert.throws(() => scheduler.validate(), UnknownDependencyError);
      await assert.rejects(scheduler.run(), UnknownDependencyError);
      assert.deepEqual(events, []);
    });

    it('passes results along a linear chain', async () => {
      const scheduler = new DagScheduler()
        .addTask({ id: 'c', deps: ['b'], run: (ctx) => (ctx.results.get('b') as number) * 10 })
        .addTask({ id: 'b', deps: ['a'], run: async (ctx) => (ctx.results.get('a') as number) + 1 })
        .addTask({ id: 'a', run: () => 1 });

      const summary = await scheduler.run();

      assert.deepEqual(summary.order, ['a', 'b', 'c']);
      assert.deepEqual(summary.results.get('c'), {
        id: 'c',
        status: 'succeeded',
        attempts: 1,
        value: 20,
      });
    });

    it('passes only direct dependencies in a diamond', async () => {
      const resultsByTask = new Map<string, unknown>();
      const createRecordingTask = (id: string, deps: readonly string[]): TaskDefinition => ({
        id,
        deps,
        run: (ctx) => {
          resultsByTask.set(id, Object.fromEntries(ctx.results));
          return id;
        },
      });
      const scheduler = new DagScheduler()
        .addTask(createRecordingTask('root', []))
        .addTask(createRecordingTask('left', ['root']))
        .addTask(createRecordingTask('right', ['root']))
        .addTask(createRecordingTask('sink', ['left', 'right']));

      await scheduler.run();

      assert.deepEqual(resultsByTask.get('root'), {});
      assert.deepEqual(resultsByTask.get('left'), { root: 'root' });
      assert.deepEqual(resultsByTask.get('sink'), { left: 'left', right: 'right' });
    });

    it('fans out and back in', async () => {
      const workerIds = Array.from({ length: 20 }, (_unused, index) => `worker-${index}`);
      const scheduler = new DagScheduler({ concurrency: 4 })
        .addTask({ id: 'source', run: () => 2 })
        .addTask({
          id: 'sum',
          deps: workerIds,
          run: (ctx) => [...ctx.results.values()].reduce<number>((sum, n) => sum + Number(n), 0),
        });

      for (const workerId of workerIds) {
        scheduler.addTask({
          id: workerId,
          deps: ['source'],
          run: (ctx) => Number(ctx.results.get('source')) * 3,
        });
      }

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(summary.results.get('sum')?.value, 120);
      assert.equal(summary.order[0], 'source');
      assert.equal(summary.order[21], 'sum');
    });

    it('starts from fresh state on every run', async () => {
      let runCount = 0;
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: () => (runCount += 1) })
        .addTask({ id: 'b', deps: ['a'], run: (ctx) => ctx.results.get('a') });

      const firstSummary = await scheduler.run();
      const abortedSummary = await scheduler.run(AbortSignal.abort());
      const lastSummary = await scheduler.run();

      assert.equal(firstSummary.results.get('b')?.value, 1);
      assert.equal(abortedSummary.succeeded, false);
      assert.equal(lastSummary.results.get('b')?.value, 2);
      assert.deepEqual(lastSummary.order, ['a', 'b']);
    });

    it('keeps overlapping runs independent', async () => {
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({ id: 'a', run: () => sleep(1) })
        .addTask(createTask('b', ['a']));

      const summaries = await Promise.all([scheduler.run(), scheduler.run()]);

      for (const summary of summaries) {
        assert.deepEqual(summary.order, ['a', 'b']);
      }
    });
  });

  describe('concurrency', () => {
    it('reaches but never exceeds the limit', async () => {
      let activeCount = 0;
      let peakActiveCount = 0;
      const scheduler = new DagScheduler({ concurrency: 3 });

      for (let index = 0; index < 12; index += 1) {
        scheduler.addTask({
          id: `task-${index}`,
          run: async () => {
            activeCount += 1;
            peakActiveCount = Math.max(peakActiveCount, activeCount);
            await sleep(1);
            activeCount -= 1;
          },
        });
      }

      await scheduler.run();

      assert.equal(peakActiveCount, 3);
    });

    it('starts ready tasks in lexicographical order', async () => {
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask(createTask('d'))
        .addTask(createTask('c'))
        .addTask(createTask('a', ['c']))
        .addTask(createTask('b'));
      const events = recordEvents(scheduler);

      await scheduler.run();

      assert.deepEqual(listStartedTasks(events), ['b', 'c', 'a', 'd']);
    });

    it('keeps the slot occupied during a retry delay', async () => {
      const scheduler = new DagScheduler({ concurrency: 1 })
        .addTask({
          id: 'a',
          retry: { maxRetries: 1, delayMs: 5 },
          run: (ctx) => {
            if (ctx.attempt === 1) {
              throw new Error('try again');
            }
          },
        })
        .addTask(createTask('b'));
      const events = recordEvents(scheduler);

      await scheduler.run();

      assert.deepEqual(listStartedTasks(events), ['a', 'a', 'b']);
    });
  });

  describe('retries', () => {
    it('succeeds on a later attempt', async () => {
      const attemptNumbers: number[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'flaky',
        retry: { maxRetries: 5 },
        run: async (ctx) => {
          attemptNumbers.push(ctx.attempt);

          if (ctx.attempt < 3) {
            throw new Error('try again');
          }

          return 'done';
        },
      });

      const summary = await scheduler.run();

      assert.deepEqual(attemptNumbers, [1, 2, 3]);
      assertStatus(summary, 'flaky', 'succeeded', 3);
      assert.equal(summary.results.get('flaky')?.value, 'done');
    });

    it('fails with the last error once retries are exhausted', async () => {
      const scheduler = new DagScheduler().addTask({
        id: 'broken',
        retry: { maxRetries: 2 },
        run: (ctx) => Promise.reject(`error ${ctx.attempt}`),
      });

      const summary = await scheduler.run();

      assertStatus(summary, 'broken', 'failed', 3);
      assert.equal(summary.results.get('broken')?.error, 'error 3');
      assert.deepEqual(summary.order, ['broken']);
    });

    it('waits for the retry delay', async () => {
      const attemptTimes: number[] = [];
      const scheduler = new DagScheduler().addTask({
        id: 'a',
        retry: { maxRetries: 1, delayMs: 30 },
        run: () => {
          attemptTimes.push(performance.now());
          throw new Error('always');
        },
      });

      await scheduler.run();

      const elapsedMs = attemptTimes[1]! - attemptTimes[0]!;
      assert.ok(elapsedMs >= 28, `retried after ${elapsedMs}ms`);
    });

    // The second delay exceeds the setTimeout limit and would otherwise elapse immediately.
    for (const delayMs of [60_000, 2 ** 31]) {
      it(`cancels a ${delayMs}ms retry delay on abort`, async () => {
        const abortController = new AbortController();
        const scheduler = new DagScheduler().addTask({
          ...createFailingTask('a'),
          retry: { maxRetries: 3, delayMs },
        });
        const events = recordEvents(scheduler);
        setTimeout(() => abortController.abort(), 10);

        const summary = await scheduler.run(abortController.signal);

        assertStatus(summary, 'a', 'cancelled', 1);
        assert.deepEqual(summary.order, []);
        assert.deepEqual(
          events.map((event) => event.type),
          ['task:start', 'task:retry', 'task:complete'],
        );
      });
    }

    it('does not retry when a listener aborts on task:retry', async () => {
      const abortController = new AbortController();
      const scheduler = new DagScheduler().addTask({
        ...createFailingTask('a'),
        retry: { maxRetries: 3 },
      });
      scheduler.onEvent((event) => {
        if (event.type === 'task:retry') {
          abortController.abort();
        }
      });

      const summary = await scheduler.run(abortController.signal);

      assertStatus(summary, 'a', 'cancelled', 1);
    });
  });

  describe('fail-fast mode', () => {
    it('aborts in-flight tasks, cancels pending tasks and waits for cleanup', async () => {
      let hasCleanedUp = false;
      const scheduler = new DagScheduler({ concurrency: 3 })
        .addTask({
          id: 'a-fails',
          run: async () => {
            await sleep(1);
            throw new Error('boom');
          },
        })
        .addTask({
          id: 'b-rejects',
          retry: { maxRetries: 5 },
          run: async (ctx) => {
            try {
              await rejectOnAbort(ctx.signal);
            } finally {
              await sleep(5);
              hasCleanedUp = true;
            }
          },
        })
        .addTask({
          id: 'c-resolves',
          run: (ctx) => rejectOnAbort(ctx.signal).catch(() => 'partial'),
        })
        .addTask(createTask('d-queued'))
        .addTask(createTask('e-dependent', ['c-resolves']));
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      assert.equal(hasCleanedUp, true);
      assert.equal(summary.succeeded, false);
      assertStatus(summary, 'a-fails', 'failed', 1);
      assertStatus(summary, 'b-rejects', 'cancelled', 1);
      assertStatus(summary, 'c-resolves', 'succeeded', 1);
      assert.equal(summary.results.get('c-resolves')?.value, 'partial');
      assertStatus(summary, 'd-queued', 'cancelled', 0);
      assertStatus(summary, 'e-dependent', 'cancelled', 0);
      assert.deepEqual(summary.order, ['a-fails', 'c-resolves']);
      assert.deepEqual(listStartedTasks(events), ['a-fails', 'b-rejects', 'c-resolves']);
    });
  });

  describe('continue-on-error mode', () => {
    it('skips all dependents while independent branches finish', async () => {
      let wasAborted = false;
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask(createFailingTask('bad'))
        .addTask(createTask('direct', ['bad']))
        .addTask(createTask('transitive', ['direct', 'good']))
        .addTask({
          id: 'good',
          run: async (ctx) => {
            await sleep(2);
            wasAborted = ctx.signal.aborted;
          },
        })
        .addTask(createTask('good-child', ['good']));
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, false);
      assert.equal(wasAborted, false);
      assertStatus(summary, 'bad', 'failed', 1);
      assertStatus(summary, 'direct', 'skipped', 0);
      assertStatus(summary, 'transitive', 'skipped', 0);
      assertStatus(summary, 'good', 'succeeded', 1);
      assertStatus(summary, 'good-child', 'succeeded', 1);
      assert.deepEqual(summary.order, ['bad', 'good', 'good-child']);
      assert.equal(events.filter((event) => event.type === 'task:complete').length, 5);
    });

    it('skips a dependent shared by two failed tasks only once', async () => {
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask(createFailingTask('a'))
        .addTask(createFailingTask('b'))
        .addTask(createTask('shared', ['a', 'b']));
      const events = recordEvents(scheduler);

      await scheduler.run();

      const sharedEvents = events.filter((event) => event.taskId === 'shared');
      assert.deepEqual(sharedEvents, [
        { type: 'task:complete', taskId: 'shared', status: 'skipped', attempts: 0 },
      ]);
    });
  });

  describe('external cancellation', () => {
    type SignalSource = 'constructor' | 'run';

    function runWithSignal(
      signalSource: SignalSource,
      signal: AbortSignal,
      tasks: readonly TaskDefinition[],
    ): { events: RunEvent[]; summaryPromise: Promise<RunSummary> } {
      const isConstructorSignal = signalSource === 'constructor';
      // The other source gets a signal that never aborts, to verify that both are combined.
      const idleSignal = new AbortController().signal;
      const scheduler = new DagScheduler({ signal: isConstructorSignal ? signal : idleSignal });
      const events = recordEvents(scheduler);

      for (const task of tasks) {
        scheduler.addTask(task);
      }

      const summaryPromise = scheduler.run(isConstructorSignal ? idleSignal : signal);
      return { events, summaryPromise };
    }

    for (const signalSource of ['constructor', 'run'] as const) {
      describe(`through the ${signalSource} signal`, () => {
        it('runs nothing when already aborted', async () => {
          const { events, summaryPromise } = runWithSignal(signalSource, AbortSignal.abort(), [
            createTask('a'),
            createTask('b', ['a']),
          ]);

          const summary = await summaryPromise;

          assert.equal(summary.succeeded, false);
          assert.deepEqual(summary.order, []);
          assertStatus(summary, 'a', 'cancelled', 0);
          assertStatus(summary, 'b', 'cancelled', 0);
          assert.deepEqual(events, [
            { type: 'task:complete', taskId: 'a', status: 'cancelled', attempts: 0 },
            { type: 'task:complete', taskId: 'b', status: 'cancelled', attempts: 0 },
          ]);
        });

        it('settles in-flight and pending tasks when aborted mid-run', async () => {
          const abortController = new AbortController();
          const { summaryPromise } = runWithSignal(signalSource, abortController.signal, [
            { id: 'rejects', run: (ctx) => rejectOnAbort(ctx.signal) },
            { id: 'resolves', run: (ctx) => rejectOnAbort(ctx.signal).catch(() => 'saved') },
            createTask('pending', ['resolves']),
          ]);

          abortController.abort('stop');
          const summary = await summaryPromise;

          assertStatus(summary, 'rejects', 'cancelled', 1);
          assert.equal(summary.results.get('rejects')?.error, 'stop');
          assertStatus(summary, 'resolves', 'succeeded', 1);
          assertStatus(summary, 'pending', 'cancelled', 0);
          assert.deepEqual(summary.order, ['resolves']);
        });
      });
    }

    it('stops dispatching when a task aborts synchronously', async () => {
      const abortController = new AbortController();
      const scheduler = new DagScheduler()
        .addTask({ id: 'a', run: () => abortController.abort() })
        .addTask(createTask('b'));

      const summary = await scheduler.run(abortController.signal);

      assertStatus(summary, 'a', 'succeeded', 1);
      assertStatus(summary, 'b', 'cancelled', 0);
    });

    it('completes each task once when a listener aborts during completion', async () => {
      const abortController = new AbortController();
      const scheduler = new DagScheduler({ failureMode: 'continue-on-error' })
        .addTask(createFailingTask('a'))
        .addTask(createTask('b', ['a']))
        .addTask({ id: 'c', run: () => sleep(1) })
        .addTask(createTask('d', ['c']));
      const completedIds: string[] = [];
      scheduler.onEvent((event) => {
        if (event.type === 'task:complete') {
          completedIds.push(event.taskId);
          abortController.abort();
        }
      });

      const summary = await scheduler.run(abortController.signal);

      assert.deepEqual([...completedIds].sort(), ['a', 'b', 'c', 'd']);
      assertStatus(summary, 'b', 'skipped', 0);
      assertStatus(summary, 'd', 'cancelled', 0);
    });
  });

  describe('events', () => {
    it('emits the full event stream in order', async () => {
      const attemptError = new Error('first attempt');
      const scheduler = new DagScheduler()
        .addTask({
          id: 'a',
          retry: { maxRetries: 1 },
          run: (ctx: TaskContext) => {
            if (ctx.attempt === 1) {
              throw attemptError;
            }
          },
        })
        .addTask(createTask('b', ['a']));
      const events = recordEvents(scheduler);

      await scheduler.run();

      assert.deepEqual(events, [
        { type: 'task:start', taskId: 'a', attempt: 1 },
        { type: 'task:retry', taskId: 'a', attempt: 1, error: attemptError },
        { type: 'task:start', taskId: 'a', attempt: 2 },
        { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
        { type: 'task:start', taskId: 'b', attempt: 1 },
        { type: 'task:complete', taskId: 'b', status: 'succeeded', attempts: 1 },
      ]);
    });

    it('removes only its own registration when unsubscribed repeatedly', async () => {
      let callCount = 0;
      const countCall = (): void => {
        callCount += 1;
      };
      const scheduler = new DagScheduler().addTask(createTask('a'));
      const unsubscribeFirst = scheduler.onEvent(countCall);
      const unsubscribeSecond = scheduler.onEvent(countCall);

      unsubscribeFirst();
      unsubscribeFirst();
      await scheduler.run();
      assert.equal(callCount, 2);

      unsubscribeSecond();
      await scheduler.run();
      assert.equal(callCount, 2);
    });

    it('isolates the run and other listeners from a throwing listener', async () => {
      const scheduler = new DagScheduler().addTask(createTask('a')).addTask(createTask('b', ['a']));
      scheduler.onEvent(() => {
        throw new Error('listener bug');
      });
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      assert.equal(summary.succeeded, true);
      assert.equal(events.length, 4);
    });
  });
});
