import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { RetryPolicy, TaskContext, TaskDefinition } from '../src/index.ts';
import { createDeferred, describeOutcomes, flushEventLoop, recordEvents, rejectOnAbort } from './helpers.ts';

describe('graph execution', () => {
  it('succeeds immediately for an empty graph', async () => {
    const summary = await new DagScheduler([]).run();

    assert.equal(summary.success, true);
    assert.equal(summary.outcomes.size, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  describe('dependency outputs', () => {
    function createSchedulerRecordingOutputs(
      dependenciesByTaskId: Record<string, string[]>,
      outputsByTaskId: Record<string, unknown>,
    ): DagScheduler {
      const definitions = Object.entries(dependenciesByTaskId).map(
        ([id, dependencies]): TaskDefinition => ({
          id,
          dependencies,
          run: async ({ dependencyOutputs }) => {
            outputsByTaskId[id] = { ...dependencyOutputs };
            return `${id}-output`;
          },
        }),
      );
      return new DagScheduler(definitions);
    }

    it('exposes only the direct dependency in a linear graph', async () => {
      const outputsByTaskId: Record<string, unknown> = {};
      const scheduler = createSchedulerRecordingOutputs({ c: ['b'], b: ['a'], a: [] }, outputsByTaskId);

      const summary = await scheduler.run();

      assert.deepEqual(outputsByTaskId, { a: {}, b: { a: 'a-output' }, c: { b: 'b-output' } });
      assert.deepEqual(summary.completionOrder, ['a', 'b', 'c']);
      assert.deepEqual(summary.outcomes.get('c'), {
        taskId: 'c',
        status: 'succeeded',
        attempts: 1,
        output: 'c-output',
      });
    });

    it('exposes both branches at the join of a diamond graph', async () => {
      const outputsByTaskId: Record<string, unknown> = {};
      const scheduler = createSchedulerRecordingOutputs(
        { top: [], left: ['top'], right: ['top'], bottom: ['left', 'right'] },
        outputsByTaskId,
      );

      const summary = await scheduler.run();

      assert.equal(summary.success, true);
      assert.deepEqual(outputsByTaskId.bottom, { left: 'left-output', right: 'right-output' });
    });

    it('handles fan-out and fan-in with repeated dependencies', async () => {
      const outputsByTaskId: Record<string, unknown> = {};
      const scheduler = createSchedulerRecordingOutputs(
        { source: [], a: ['source', 'source'], b: ['source'], c: ['source'], sink: ['a', 'b', 'a', 'c'] },
        outputsByTaskId,
      );

      const summary = await scheduler.run();

      assert.deepEqual(summary.completionOrder, ['source', 'a', 'b', 'c', 'sink']);
      assert.deepEqual(outputsByTaskId.a, { source: 'source-output' });
      assert.deepEqual(outputsByTaskId.sink, { a: 'a-output', b: 'b-output', c: 'c-output' });
    });

    it('is read-only and supports IDs that match Object.prototype members', async () => {
      let dependencyOutputs: Record<string, unknown> = {};
      const scheduler = new DagScheduler([
        { id: '__proto__', run: () => 'proto-output' },
        {
          id: 'z',
          dependencies: ['__proto__'],
          run: (context) => {
            dependencyOutputs = context.dependencyOutputs;
          },
        },
      ]);

      await scheduler.run();

      assert.deepEqual(Object.entries(dependencyOutputs), [['__proto__', 'proto-output']]);
      assert.equal('constructor' in dependencyOutputs, false);
      assert.throws(() => {
        dependencyOutputs.added = true;
      }, TypeError);
    });
  });

  describe('reuse', () => {
    it('produces independent runs without mutating the definitions', async () => {
      let invocationCount = 0;
      const dependencies = Object.freeze(['a', 'a']);
      const definitions = Object.freeze([
        Object.freeze({ id: 'b', dependencies, run: ({ dependencyOutputs }: TaskContext) => dependencyOutputs.a }),
        Object.freeze({ id: 'a', run: () => ++invocationCount }),
      ]);
      const scheduler = new DagScheduler(definitions);

      const firstSummary = await scheduler.run();
      const secondSummary = await scheduler.run();

      assert.deepEqual(firstSummary.outcomes.get('b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: 1 });
      assert.deepEqual(secondSummary.outcomes.get('b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: 2 });
      assert.deepEqual(firstSummary.completionOrder, ['a', 'b']);
      assert.deepEqual(secondSummary.completionOrder, ['a', 'b']);
    });

    it('keeps overlapping runs independent', async () => {
      const controller = new AbortController();
      const gate = createDeferred();
      const scheduler = new DagScheduler([
        { id: 'a', run: () => gate.promise },
        { id: 'b', dependencies: ['a'], run: () => undefined },
      ]);

      const cancelledRun = scheduler.run({ signal: controller.signal });
      const unaffectedRun = scheduler.run();
      controller.abort();
      gate.resolve();
      const cancelledSummary = await cancelledRun;
      const unaffectedSummary = await unaffectedRun;

      assert.deepEqual(describeOutcomes(cancelledSummary), { a: ['succeeded', 1], b: ['cancelled', 0] });
      assert.equal(unaffectedSummary.success, true);
    });
  });
});

describe('concurrency', () => {
  it('is unbounded by default', async () => {
    const gate = createDeferred();
    const startedIds: string[] = [];
    const scheduler = new DagScheduler(
      ['c', 'a', 'b'].map((id) => ({
        id,
        run: ({ taskId }) => {
          startedIds.push(taskId);
          return gate.promise;
        },
      })),
    );

    const run = scheduler.run();
    await flushEventLoop();
    assert.deepEqual(startedIds, ['a', 'b', 'c']);

    gate.resolve();
    await run;
  });

  it('never exceeds the limit, counting tasks waiting to retry as active', async () => {
    const taskIds = ['a', 'b', 'c', 'd', 'e', 'f'];
    const scheduler = new DagScheduler(
      taskIds.map((id) => ({
        id,
        retry: { maxRetries: 1, delayMs: 5 },
        run: async ({ attempt }) => {
          if (attempt === 1) {
            throw new Error('first attempt fails');
          }
        },
      })),
      { concurrency: 2 },
    );
    const activeIds = new Set<string>();
    let peakActiveCount = 0;
    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        activeIds.add(event.taskId);
      } else if (event.type === 'complete') {
        activeIds.delete(event.taskId);
      }
      peakActiveCount = Math.max(peakActiveCount, activeIds.size);
    });

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(peakActiveCount, 2);
  });

  it('starts the smallest ready ID whenever capacity frees up', async () => {
    const startedIds: string[] = [];
    const recordStart = ({ taskId }: TaskContext): void => {
      startedIds.push(taskId);
    };
    const scheduler = new DagScheduler(
      [
        { id: 'd', run: recordStart },
        { id: 'c', run: recordStart },
        { id: 'a', dependencies: ['c'], run: recordStart },
        { id: 'b', dependencies: ['d'], run: recordStart },
      ],
      { concurrency: 1 },
    );

    await scheduler.run();

    assert.deepEqual(startedIds, ['c', 'a', 'd', 'b']);
  });

  it('handles many synchronously failing tasks without exhausting the stack', async () => {
    const definitions = Array.from({ length: 20_000 }, (_, index) => ({
      id: `${index}`,
      run: () => {
        throw new Error('failed');
      },
    }));
    const scheduler = new DagScheduler(definitions, { concurrency: 1, failureMode: 'continue-on-error' });

    const summary = await scheduler.run();

    assert.equal(summary.completionOrder.length, definitions.length);
  });
});

describe('retries', () => {
  function createFlakyTask(failureCount: number, retry?: RetryPolicy): TaskDefinition {
    return {
      id: 'flaky',
      retry,
      run: ({ attempt }) => {
        if (attempt <= failureCount) {
          throw new Error(`failure ${attempt}`);
        }
        return `success ${attempt}`;
      },
    };
  }

  it('does not retry by default', async () => {
    const summary = await new DagScheduler([createFlakyTask(1)]).run();

    assert.deepEqual(describeOutcomes(summary), { flaky: ['failed', 1] });
  });

  it('succeeds once an attempt succeeds', async () => {
    const summary = await new DagScheduler([createFlakyTask(2, { maxRetries: 5 })]).run();

    assert.deepEqual(summary.outcomes.get('flaky'), {
      taskId: 'flaky',
      status: 'succeeded',
      attempts: 3,
      output: 'success 3',
    });
  });

  it('fails with the last error after exhausting retries', async () => {
    const summary = await new DagScheduler([createFlakyTask(9, { maxRetries: 2 })]).run();

    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['flaky']);
    assert.deepEqual(summary.outcomes.get('flaky'), {
      taskId: 'flaky',
      status: 'failed',
      attempts: 3,
      error: new Error('failure 3'),
    });
  });

  it('treats a rejection with undefined as a failure', async () => {
    const summary = await new DagScheduler([{ id: 'a', run: () => Promise.reject(undefined) }]).run();

    assert.deepEqual(summary.outcomes.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error: undefined });
  });

  it('waits for the configured delay between attempts', async () => {
    const delayMs = 30;
    const attemptTimes: number[] = [];
    const scheduler = new DagScheduler([createFlakyTask(1, { maxRetries: 1, delayMs })]);
    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        attemptTimes.push(performance.now());
      }
    });

    await scheduler.run();

    const elapsedMs = attemptTimes[1]! - attemptTimes[0]!;
    // Timers may fire up to a millisecond early.
    assert.ok(elapsedMs >= delayMs - 1, `retried after ${elapsedMs} ms`);
  });

  it('cancels immediately during a delay, even one longer than a single timer supports', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler([createFlakyTask(9, { maxRetries: 9, delayMs: 2 ** 40 })]);
    const events = recordEvents(scheduler);

    const run = scheduler.run({ signal: controller.signal });
    await flushEventLoop();
    controller.abort();
    const summary = await run;

    assert.deepEqual(describeOutcomes(summary), { flaky: ['cancelled', 1] });
    assert.deepEqual(
      events.map((event) => event.type),
      ['start', 'retry', 'complete'],
    );
  });
});

describe('failure modes', () => {
  describe('fail-fast', () => {
    it('signals in-flight tasks, waits for them, and cancels unstarted tasks', async () => {
      const failure = new Error('failed');
      const slowTask = createDeferred<string>();
      let slowTaskSignal: AbortSignal | undefined;
      const scheduler = new DagScheduler(
        [
          { id: 'fails', run: () => Promise.reject(failure) },
          { id: 'rejects', retry: { maxRetries: 3 }, run: ({ signal }) => rejectOnAbort(signal) },
          {
            id: 'resolves',
            run: ({ signal }) => {
              slowTaskSignal = signal;
              return slowTask.promise;
            },
          },
          { id: 'dependent', dependencies: ['resolves'], run: () => undefined },
          { id: 'unstarted', run: () => undefined },
        ],
        { concurrency: 3 },
      );
      let isRunFinished = false;

      const run = scheduler.run().finally(() => {
        isRunFinished = true;
      });
      await flushEventLoop();

      assert.equal(slowTaskSignal?.aborted, true);
      assert.equal(slowTaskSignal?.reason, failure);
      assert.equal(isRunFinished, false);

      slowTask.resolve('finished');
      const summary = await run;

      assert.equal(summary.success, false);
      assert.deepEqual(describeOutcomes(summary), {
        fails: ['failed', 1],
        rejects: ['cancelled', 1],
        resolves: ['succeeded', 1],
        dependent: ['cancelled', 0],
        unstarted: ['cancelled', 0],
      });
      assert.deepEqual(summary.completionOrder, ['fails', 'resolves']);
    });

    it('starts nothing more after a synchronous failure', async () => {
      const scheduler = new DagScheduler([
        {
          id: 'a',
          run: () => {
            throw new Error('failed');
          },
        },
        { id: 'b', run: () => undefined },
      ]);

      const summary = await scheduler.run();

      assert.deepEqual(describeOutcomes(summary), { a: ['failed', 1], b: ['cancelled', 0] });
    });
  });

  describe('continue-on-error', () => {
    it('skips direct and transitive dependents while independent branches finish', async () => {
      const signalStates: boolean[] = [];
      const recordSignalState = async ({ signal }: TaskContext): Promise<void> => {
        await flushEventLoop();
        signalStates.push(signal.aborted);
      };
      const scheduler = new DagScheduler(
        [
          { id: 'fails', run: () => Promise.reject(new Error('failed')) },
          { id: 'direct', dependencies: ['fails', 'independent'], run: () => undefined },
          { id: 'transitive', dependencies: ['direct', 'fails'], run: () => undefined },
          { id: 'independent', run: recordSignalState },
          { id: 'independent-dependent', dependencies: ['independent'], run: recordSignalState },
        ],
        { failureMode: 'continue-on-error' },
      );
      const events = recordEvents(scheduler);

      const summary = await scheduler.run();

      assert.equal(summary.success, false);
      assert.deepEqual(describeOutcomes(summary), {
        fails: ['failed', 1],
        direct: ['skipped', 0],
        transitive: ['skipped', 0],
        independent: ['succeeded', 1],
        'independent-dependent': ['succeeded', 1],
      });
      assert.deepEqual(summary.completionOrder, ['fails', 'independent', 'independent-dependent']);
      assert.deepEqual(signalStates, [false, false]);
      assert.equal(events.filter((event) => event.type === 'complete').length, 5);
    });
  });
});

describe('external cancellation', () => {
  for (const signalLevel of ['scheduler', 'run'] as const) {
    describe(`through the ${signalLevel} signal`, () => {
      function startRun(definitions: TaskDefinition[], signal: AbortSignal) {
        const isSchedulerLevel = signalLevel === 'scheduler';
        // The other level always gets a signal that is never aborted.
        const unusedSignal = new AbortController().signal;
        const scheduler = new DagScheduler(definitions, { signal: isSchedulerLevel ? signal : unusedSignal });
        return scheduler.run({ signal: isSchedulerLevel ? unusedSignal : signal });
      }

      it('invokes no task when already cancelled', async () => {
        let invocationCount = 0;
        const countInvocation = (): void => {
          invocationCount += 1;
        };

        const summary = await startRun(
          [
            { id: 'a', run: countInvocation },
            { id: 'b', dependencies: ['a'], run: countInvocation },
          ],
          AbortSignal.abort(),
        );

        assert.equal(invocationCount, 0);
        assert.equal(summary.success, false);
        assert.deepEqual(describeOutcomes(summary), { a: ['cancelled', 0], b: ['cancelled', 0] });
        assert.deepEqual(summary.completionOrder, []);
      });

      it('notifies in-flight tasks and waits for them when cancelled mid-run', async () => {
        const controller = new AbortController();
        const slowTask = createDeferred();

        const run = startRun(
          [
            { id: 'rejects', run: ({ signal }) => rejectOnAbort(signal) },
            { id: 'resolves', run: () => slowTask.promise },
            { id: 'unstarted', dependencies: ['resolves'], run: () => undefined },
          ],
          controller.signal,
        );
        await flushEventLoop();
        controller.abort();
        await flushEventLoop();
        slowTask.resolve();
        const summary = await run;

        assert.deepEqual(describeOutcomes(summary), {
          rejects: ['cancelled', 1],
          resolves: ['succeeded', 1],
          unstarted: ['cancelled', 0],
        });
        assert.deepEqual(summary.completionOrder, ['resolves']);
      });
    });
  }

  it('stops dispatching when a task cancels the run synchronously', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler([
      { id: 'a', run: () => controller.abort() },
      { id: 'b', run: () => undefined },
    ]);

    const summary = await scheduler.run({ signal: controller.signal });

    assert.deepEqual(describeOutcomes(summary), { a: ['succeeded', 1], b: ['cancelled', 0] });
  });
});
