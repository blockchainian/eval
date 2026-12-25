import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { LifecycleEvent, RunOptions, SchedulerOptions, TaskContext, TaskDefinition } from '../src/index.ts';

const LONG_DELAY_MS = 60_000;

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (error: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, resolve, reject };
}

/** Lets every pending promise reaction run. */
function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function rejectOnAbort({ signal }: TaskContext): Promise<never> {
  return new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}

describe('empty graph', () => {
  it('succeeds with no outcomes and an empty completion order', async () => {
    const summary = await new DagScheduler([]).run();

    assert.equal(summary.success, true);
    assert.equal(summary.outcomes.size, 0);
    assert.deepEqual(summary.completionOrder, []);
  });
});

describe('dependency outputs', () => {
  /** Runs tasks that output `<id>-output` and returns the dependency outputs each one received. */
  async function collectDependencyOutputs(
    dependenciesByTask: Record<string, string[]>,
  ): Promise<Record<string, Record<string, unknown>>> {
    const receivedOutputs: Record<string, Record<string, unknown>> = {};
    const tasks = Object.entries(dependenciesByTask).map(([id, dependencies]): TaskDefinition => ({
      id,
      dependencies,
      run: async ({ taskId, dependencyOutputs }) => {
        receivedOutputs[taskId] = { ...dependencyOutputs };
        return `${taskId}-output`;
      },
    }));

    const summary = await new DagScheduler(tasks).run();
    assert.equal(summary.success, true);

    return receivedOutputs;
  }

  it('excludes transitive dependencies in a linear graph', async () => {
    const receivedOutputs = await collectDependencyOutputs({ a: [], b: ['a'], c: ['b'] });

    assert.deepEqual(receivedOutputs, {
      a: {},
      b: { a: 'a-output' },
      c: { b: 'b-output' },
    });
  });

  it('passes both branches to the join of a diamond graph', async () => {
    const receivedOutputs = await collectDependencyOutputs({ a: [], b: ['a'], c: ['a'], d: ['b', 'c'] });

    assert.deepEqual(receivedOutputs, {
      a: {},
      b: { a: 'a-output' },
      c: { a: 'a-output' },
      d: { b: 'b-output', c: 'c-output' },
    });
  });

  it('collects every worker of a fan-out/fan-in graph and no unrelated task', async () => {
    const receivedOutputs = await collectDependencyOutputs({
      source: [],
      unrelated: [],
      worker1: ['source'],
      worker2: ['source'],
      worker3: ['source'],
      sink: ['worker1', 'worker2', 'worker3'],
    });

    assert.deepEqual(receivedOutputs['sink'], {
      worker1: 'worker1-output',
      worker2: 'worker2-output',
      worker3: 'worker3-output',
    });
  });

  it('treats repeated dependency IDs as one dependency', async () => {
    const receivedOutputs = await collectDependencyOutputs({ a: [], b: ['a', 'a'] });

    assert.deepEqual(receivedOutputs['b'], { a: 'a-output' });
  });

  it('gives tasks a read-only view', async () => {
    let isFrozen = false;
    const scheduler = new DagScheduler([
      { id: 'a', run: () => 1 },
      {
        id: 'b',
        dependencies: ['a'],
        run: ({ dependencyOutputs }) => {
          isFrozen = Object.isFrozen(dependencyOutputs);
        },
      },
    ]);

    await scheduler.run();

    assert.equal(isFrozen, true);
  });
});

describe('concurrency', () => {
  it('starts every ready task at once by default and reports them in the order they finish', async () => {
    const gates = { a: createDeferred(), b: createDeferred(), c: createDeferred() };
    const startedTaskIds: string[] = [];
    const tasks = Object.entries(gates).map(([id, gate]): TaskDefinition => ({
      id,
      run: () => {
        startedTaskIds.push(id);
        return gate.promise;
      },
    }));

    const pendingSummary = new DagScheduler(tasks).run();
    assert.deepEqual(startedTaskIds, ['a', 'b', 'c']);

    gates.c.resolve();
    gates.a.resolve();
    gates.b.resolve();
    const summary = await pendingSummary;

    assert.deepEqual(summary.completionOrder, ['c', 'a', 'b']);
  });

  it('never exceeds the limit, counting tasks that wait between retries', async () => {
    const concurrency = 2;
    let activeCount = 0;
    let peakActiveCount = 0;
    const tasks = ['a', 'b', 'c', 'd', 'e'].map((id): TaskDefinition => ({
      id,
      retry: { maxRetries: 1, delayMs: 5 },
      run: async ({ attempt }) => {
        // A task stays active from its first attempt until its last one ends.
        if (attempt === 1) {
          activeCount += 1;
          peakActiveCount = Math.max(peakActiveCount, activeCount);
          throw new Error('first attempt fails');
        }

        activeCount -= 1;
      },
    }));

    const summary = await new DagScheduler(tasks, { concurrency }).run();

    assert.equal(summary.success, true);
    assert.equal(peakActiveCount, concurrency);
  });
});

describe('dispatch order', () => {
  async function collectStartOrder(dependenciesByTask: [id: string, dependencies: string[]][]): Promise<string[]> {
    const startOrder: string[] = [];
    const tasks = dependenciesByTask.map(([id, dependencies]): TaskDefinition => ({
      id,
      dependencies,
      run: () => {
        startOrder.push(id);
      },
    }));

    await new DagScheduler(tasks, { concurrency: 1 }).run();

    return startOrder;
  }

  it('starts ready tasks in standard string order', async () => {
    const startOrder = await collectStartOrder([
      ['b', []],
      ['2', []],
      ['a', []],
      ['B', []],
      ['10', []],
    ]);

    assert.deepEqual(startOrder, ['10', '2', 'B', 'a', 'b']);
  });

  it('starts a newly ready task before larger IDs that were already waiting', async () => {
    const startOrder = await collectStartOrder([
      ['z', []],
      ['a', []],
      ['b', ['a']],
    ]);

    assert.deepEqual(startOrder, ['a', 'b', 'z']);
  });
});

describe('retries', () => {
  it('succeeds on a later attempt', async () => {
    const attempts: number[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'flaky',
        retry: { maxRetries: 3 },
        run: ({ attempt }) => {
          attempts.push(attempt);

          if (attempt < 3) {
            throw new Error(`attempt ${attempt} fails`);
          }

          return 'done';
        },
      },
    ]);

    const summary = await scheduler.run();

    assert.deepEqual(attempts, [1, 2, 3]);
    assert.equal(summary.success, true);
    assert.deepEqual(summary.outcomes.get('flaky'), {
      taskId: 'flaky',
      status: 'succeeded',
      attempts: 3,
      output: 'done',
    });
  });

  it('fails with the last error once retries are exhausted', async () => {
    const errors = [new Error('first'), new Error('second'), new Error('third')];
    const scheduler = new DagScheduler([
      {
        id: 'broken',
        retry: { maxRetries: 2 },
        run: ({ attempt }) => Promise.reject(errors[attempt - 1]),
      },
    ]);

    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['broken']);

    const outcome = summary.outcomes.get('broken');
    assert.ok(outcome?.status === 'failed');
    assert.equal(outcome.attempts, 3);
    assert.equal(outcome.error, errors[2]);
  });

  it('waits the configured delay before the next attempt', async () => {
    const delayMs = 20;
    const timerToleranceMs = 2;
    const attemptTimes: number[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'flaky',
        retry: { maxRetries: 1, delayMs },
        run: ({ attempt }) => {
          attemptTimes.push(performance.now());

          if (attempt === 1) {
            throw new Error('first attempt fails');
          }
        },
      },
    ]);

    await scheduler.run();

    const [firstAttemptTime = NaN, secondAttemptTime = NaN] = attemptTimes;
    const elapsedMs = secondAttemptTime - firstAttemptTime;
    assert.ok(elapsedMs >= delayMs - timerToleranceMs, `retried after ${elapsedMs} ms`);
  });

  it('cancels the task promptly when the run is cancelled during the delay', async () => {
    const controller = new AbortController();
    let invocationCount = 0;
    const scheduler = new DagScheduler([
      {
        id: 'flaky',
        retry: { maxRetries: 1, delayMs: LONG_DELAY_MS },
        run: () => {
          invocationCount += 1;
          throw new Error('always fails');
        },
      },
    ]);

    const startTime = performance.now();
    const pendingSummary = scheduler.run({ signal: controller.signal });
    await flushMicrotasks();
    controller.abort();
    const summary = await pendingSummary;
    const elapsedMs = performance.now() - startTime;

    assert.ok(elapsedMs < LONG_DELAY_MS / 10, `ended after ${elapsedMs} ms`);
    assert.equal(invocationCount, 1);
    assert.deepEqual(summary.outcomes.get('flaky'), { taskId: 'flaky', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.completionOrder, []);
  });
});

describe('fail-fast', () => {
  it('signals in-flight tasks and settles them by how they end', async () => {
    const failure = createDeferred<never>();
    const scheduler = new DagScheduler([
      { id: 'fails', run: () => failure.promise },
      { id: 'rejects', retry: { maxRetries: 3 }, run: rejectOnAbort },
      { id: 'resolves', run: (context) => rejectOnAbort(context).catch(() => 'cleaned up') },
    ]);

    const pendingSummary = scheduler.run();
    failure.reject('boom');
    const summary = await pendingSummary;

    assert.equal(summary.success, false);
    assert.deepEqual(Object.fromEntries(summary.outcomes), {
      fails: { taskId: 'fails', status: 'failed', attempts: 1, error: 'boom' },
      rejects: { taskId: 'rejects', status: 'cancelled', attempts: 1 },
      resolves: { taskId: 'resolves', status: 'succeeded', attempts: 1, output: 'cleaned up' },
    });
    assert.deepEqual(summary.completionOrder, ['fails', 'resolves']);
  });

  it('cancels queued tasks and dependents without invoking them', async () => {
    const invokedTaskIds: string[] = [];
    const recordInvocation = ({ taskId }: TaskContext): void => {
      invokedTaskIds.push(taskId);
    };
    const scheduler = new DagScheduler(
      [
        {
          id: 'a-fails',
          run: (context) => {
            recordInvocation(context);
            throw new Error('boom');
          },
        },
        { id: 'dependent', dependencies: ['a-fails'], run: recordInvocation },
        { id: 'queued', run: recordInvocation },
      ],
      { concurrency: 1 },
    );

    const summary = await scheduler.run();

    assert.deepEqual(invokedTaskIds, ['a-fails']);
    assert.deepEqual(summary.outcomes.get('dependent'), { taskId: 'dependent', status: 'cancelled', attempts: 0 });
    assert.deepEqual(summary.outcomes.get('queued'), { taskId: 'queued', status: 'cancelled', attempts: 0 });
  });

  it('waits for in-flight tasks before the run completes', async () => {
    const failure = createDeferred<never>();
    const inFlight = createDeferred();
    let isRunSettled = false;
    const scheduler = new DagScheduler([
      { id: 'fails', run: () => failure.promise },
      { id: 'in-flight', run: () => inFlight.promise },
    ]);

    const pendingSummary = scheduler.run().finally(() => {
      isRunSettled = true;
    });
    failure.reject(new Error('boom'));
    await flushMicrotasks();
    const wasSettledWhileInFlight = isRunSettled;
    inFlight.resolve();
    await pendingSummary;

    assert.equal(wasSettledWhileInFlight, false);
  });
});

describe('continue-on-error', () => {
  it('skips direct and transitive dependents while independent branches finish', async () => {
    const scheduler = new DagScheduler(
      [
        { id: 'fails', run: () => Promise.reject('boom') },
        { id: 'direct', dependencies: ['fails', 'independent'], run: () => 'unreachable' },
        { id: 'transitive', dependencies: ['direct'], run: () => 'unreachable' },
        { id: 'independent', run: async () => 1 },
        { id: 'independent-child', dependencies: ['independent'], run: ({ signal }) => signal.aborted },
      ],
      { failureMode: 'continue-on-error' },
    );

    const summary = await scheduler.run();

    assert.equal(summary.success, false);
    assert.deepEqual(Object.fromEntries(summary.outcomes), {
      fails: { taskId: 'fails', status: 'failed', attempts: 1, error: 'boom' },
      direct: { taskId: 'direct', status: 'skipped', attempts: 0 },
      transitive: { taskId: 'transitive', status: 'skipped', attempts: 0 },
      independent: { taskId: 'independent', status: 'succeeded', attempts: 1, output: 1 },
      'independent-child': { taskId: 'independent-child', status: 'succeeded', attempts: 1, output: false },
    });
  });
});

describe('external cancellation', () => {
  interface CancellationSource {
    readonly name: string;
    readonly createOptions: (signal: AbortSignal) => { scheduler: SchedulerOptions; run: RunOptions };
  }

  const cancellationSources: CancellationSource[] = [
    { name: 'scheduler-level signal', createOptions: (signal) => ({ scheduler: { signal }, run: {} }) },
    { name: 'per-run signal', createOptions: (signal) => ({ scheduler: {}, run: { signal } }) },
  ];

  for (const { name, createOptions } of cancellationSources) {
    describe(name, () => {
      it('invokes no task when already aborted', async () => {
        const options = createOptions(AbortSignal.abort());
        let invocationCount = 0;
        const run = (): void => {
          invocationCount += 1;
        };
        const scheduler = new DagScheduler(
          [
            { id: 'a', run },
            { id: 'b', dependencies: ['a'], run },
          ],
          options.scheduler,
        );

        const summary = await scheduler.run(options.run);

        assert.equal(invocationCount, 0);
        assert.equal(summary.success, false);
        assert.deepEqual(Object.fromEntries(summary.outcomes), {
          a: { taskId: 'a', status: 'cancelled', attempts: 0 },
          b: { taskId: 'b', status: 'cancelled', attempts: 0 },
        });
      });

      it('notifies in-flight tasks and cancels unstarted ones when aborted mid-run', async () => {
        const controller = new AbortController();
        const options = createOptions(controller.signal);
        const scheduler = new DagScheduler(
          [
            { id: 'rejects', run: rejectOnAbort },
            { id: 'resolves', run: (context) => rejectOnAbort(context).catch(() => 'cleaned up') },
            { id: 'unstarted', dependencies: ['resolves'], run: () => 'unreachable' },
          ],
          options.scheduler,
        );

        const pendingSummary = scheduler.run(options.run);
        controller.abort();
        const summary = await pendingSummary;

        assert.equal(summary.success, false);
        assert.deepEqual(Object.fromEntries(summary.outcomes), {
          rejects: { taskId: 'rejects', status: 'cancelled', attempts: 1 },
          resolves: { taskId: 'resolves', status: 'succeeded', attempts: 1, output: 'cleaned up' },
          unstarted: { taskId: 'unstarted', status: 'cancelled', attempts: 0 },
        });
      });
    });
  }
});

describe('lifecycle notifications', () => {
  it('reports starts, retries and completions in the order they occur', async () => {
    const events: LifecycleEvent[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1 },
        run: ({ attempt }) => {
          if (attempt === 1) {
            throw 'first attempt fails';
          }
        },
      },
      { id: 'b', dependencies: ['a'], run: () => undefined },
    ]);
    scheduler.subscribe((event) => events.push(event));

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'retry', taskId: 'a', attempt: 1, error: 'first attempt fails' },
      { type: 'start', taskId: 'a', attempt: 2 },
      { type: 'complete', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'start', taskId: 'b', attempt: 1 },
      { type: 'complete', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('completes each task exactly once, whatever its terminal status', async () => {
    const controller = new AbortController();
    const completions: string[] = [];
    const scheduler = new DagScheduler(
      [
        { id: 'cancelled', run: rejectOnAbort },
        { id: 'failed', run: () => Promise.reject(new Error('boom')) },
        { id: 'skipped', dependencies: ['failed', 'succeeded'], run: () => undefined },
        { id: 'succeeded', run: () => undefined },
        { id: 'unstarted', dependencies: ['cancelled'], run: () => undefined },
      ],
      { failureMode: 'continue-on-error' },
    );
    scheduler.subscribe((event) => {
      if (event.type === 'complete') {
        completions.push(`${event.taskId}: ${event.status} after ${event.attempts}`);
      }
    });

    const pendingSummary = scheduler.run({ signal: controller.signal });
    await flushMicrotasks();
    controller.abort();
    await pendingSummary;

    assert.deepEqual(completions.sort(), [
      'cancelled: cancelled after 1',
      'failed: failed after 1',
      'skipped: skipped after 0',
      'succeeded: succeeded after 1',
      'unstarted: cancelled after 0',
    ]);
  });

  it('ends only its own subscription, however often unsubscribe is called', async () => {
    let deliveryCount = 0;
    const countDelivery = (): void => {
      deliveryCount += 1;
    };
    const scheduler = new DagScheduler([{ id: 'a', run: () => undefined }]);
    const unsubscribeFirst = scheduler.subscribe(countDelivery);
    const unsubscribeSecond = scheduler.subscribe(countDelivery);

    unsubscribeFirst();
    unsubscribeFirst();
    await scheduler.run();
    const deliveryCountWithOneSubscription = deliveryCount;

    unsubscribeSecond();
    await scheduler.run();

    // One start and one completion reach the remaining subscription.
    assert.equal(deliveryCountWithOneSubscription, 2);
    assert.equal(deliveryCount, 2);
  });

  it('ignores a listener that throws', async () => {
    const eventTypes: string[] = [];
    const scheduler = new DagScheduler([{ id: 'a', run: () => undefined }]);
    scheduler.subscribe(() => {
      throw new Error('faulty listener');
    });
    scheduler.subscribe((event) => eventTypes.push(event.type));

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(eventTypes, ['start', 'complete']);
  });

  it('does not invoke a task whose start notification cancels the run', async () => {
    const controller = new AbortController();
    let invocationCount = 0;
    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: () => {
          invocationCount += 1;
        },
      },
    ]);
    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        controller.abort();
      }
    });

    const summary = await scheduler.run({ signal: controller.signal });

    assert.equal(invocationCount, 0);
    assert.deepEqual(summary.outcomes.get('a'), { taskId: 'a', status: 'cancelled', attempts: 0 });
  });
});

describe('reusability', () => {
  it('starts afresh after a failed run and leaves the definitions unchanged', async () => {
    let runCount = 0;
    const run = (): number => {
      runCount += 1;

      if (runCount === 1) {
        throw new Error('first run fails');
      }

      return runCount;
    };
    const task: TaskDefinition = { id: 'a', dependencies: [], retry: { maxRetries: 0 }, run };
    const scheduler = new DagScheduler([task]);

    const firstSummary = await scheduler.run();
    const secondSummary = await scheduler.run();

    assert.equal(firstSummary.outcomes.get('a')?.status, 'failed');
    assert.deepEqual(secondSummary.outcomes.get('a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: 2 });
    assert.deepEqual(task, { id: 'a', dependencies: [], retry: { maxRetries: 0 }, run });
  });

  it('keeps overlapping runs independent', async () => {
    const controller = new AbortController();
    const gate = createDeferred();
    const scheduler = new DagScheduler([
      { id: 'a', run: () => gate.promise },
      { id: 'b', dependencies: ['a'], run: () => undefined },
    ]);

    const pendingCancelledSummary = scheduler.run({ signal: controller.signal });
    const pendingCompleteSummary = scheduler.run();
    controller.abort();
    gate.resolve();
    const cancelledSummary = await pendingCancelledSummary;
    const completeSummary = await pendingCompleteSummary;

    assert.deepEqual(cancelledSummary.completionOrder, ['a']);
    assert.deepEqual(completeSummary.completionOrder, ['a', 'b']);
  });
});

describe('scale', () => {
  it('completes a chain of 20,000 synchronous tasks', async () => {
    const taskCount = 20_000;
    const tasks = Array.from({ length: taskCount }, (_, index): TaskDefinition => ({
      id: `task-${index}`,
      dependencies: index === 0 ? [] : [`task-${index - 1}`],
      run: () => index,
    }));

    const summary = await new DagScheduler(tasks).run();

    assert.equal(summary.success, true);
    assert.equal(summary.completionOrder.length, taskCount);
  });
});
