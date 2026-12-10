import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { RunResult, SchedulerConfig, SchedulerEvent, TaskContext } from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason: unknown) => void;
}

function defer<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  });
}

function countCompletions(events: readonly SchedulerEvent[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const event of events) {
    if (event.type === 'taskComplete') {
      counts.set(event.taskId, (counts.get(event.taskId) ?? 0) + 1);
    }
  }

  return counts;
}

describe('retries', () => {
  it('succeeds on a later attempt and reports attempts, attempt numbers and retry events', async () => {
    const seenAttempts: number[] = [];
    const firstError = new Error('first');
    const secondError = new Error('second');
    const scheduler = new DagScheduler({
      tasks: [
        {
          id: 'flaky',
          retry: { maxRetries: 3 },
          run: ({ attempt }) => {
            seenAttempts.push(attempt);
            if (attempt === 1) {
              throw firstError;
            }
            if (attempt === 2) {
              return Promise.reject(secondError);
            }
            return 'done';
          },
        },
      ],
    });
    const events: SchedulerEvent[] = [];
    scheduler.subscribe((event) => events.push(event));

    const result = await scheduler.run();

    assert.equal(result.success, true);
    assert.deepEqual(result.results.get('flaky'), { id: 'flaky', status: 'succeeded', attempts: 3, output: 'done' });
    assert.deepEqual(seenAttempts, [1, 2, 3]);
    assert.deepEqual(result.completionOrder, ['flaky']);
    assert.deepEqual(events, [
      { type: 'taskStart', taskId: 'flaky', attempt: 1 },
      { type: 'taskRetry', taskId: 'flaky', attempt: 1, error: firstError },
      { type: 'taskStart', taskId: 'flaky', attempt: 2 },
      { type: 'taskRetry', taskId: 'flaky', attempt: 2, error: secondError },
      { type: 'taskStart', taskId: 'flaky', attempt: 3 },
      { type: 'taskComplete', taskId: 'flaky', status: 'succeeded', attempts: 3 },
    ]);
  });

  it('retries a task that throws synchronously', async () => {
    let calls = 0;
    const scheduler = new DagScheduler({
      tasks: [
        {
          id: 'sync',
          retry: { maxRetries: 1 },
          run: () => {
            calls += 1;
            if (calls === 1) {
              throw new Error('sync failure');
            }
            return 'ok';
          },
        },
      ],
    });

    const result = await scheduler.run();

    assert.equal(calls, 2);
    assert.equal(result.results.get('sync')?.status, 'succeeded');
    assert.equal(result.results.get('sync')?.attempts, 2);
  });

  it('retries a task that rejects asynchronously', async () => {
    let calls = 0;
    const scheduler = new DagScheduler({
      tasks: [
        {
          id: 'async',
          retry: { maxRetries: 1 },
          run: async () => {
            calls += 1;
            await Promise.resolve();
            if (calls === 1) {
              throw new Error('async failure');
            }
            return 'ok';
          },
        },
      ],
    });

    const result = await scheduler.run();

    assert.equal(calls, 2);
    assert.equal(result.results.get('async')?.status, 'succeeded');
    assert.equal(result.results.get('async')?.attempts, 2);
  });

  it('fails with the last error after exhausting retries', async () => {
    let calls = 0;
    const errors: Error[] = [];
    const scheduler = new DagScheduler({
      tasks: [
        {
          id: 'broken',
          retry: { maxRetries: 2 },
          run: async () => {
            calls += 1;
            const error = new Error(`failure ${calls}`);
            errors.push(error);
            throw error;
          },
        },
      ],
    });
    const events: SchedulerEvent[] = [];
    scheduler.subscribe((event) => events.push(event));

    const result = await scheduler.run();

    assert.equal(calls, 3);
    assert.equal(result.success, false);
    assert.deepEqual(result.results.get('broken'), { id: 'broken', status: 'failed', attempts: 3, error: errors[2] });
    assert.deepEqual(result.completionOrder, ['broken']);
    assert.deepEqual(
      events.filter((event) => event.type === 'taskRetry'),
      [
        { type: 'taskRetry', taskId: 'broken', attempt: 1, error: errors[0] },
        { type: 'taskRetry', taskId: 'broken', attempt: 2, error: errors[1] },
      ],
    );
  });

  it('waits at least the retry delay between attempts', async () => {
    const delayMs = 10;
    const callTimes: number[] = [];
    const scheduler = new DagScheduler({
      tasks: [
        {
          id: 'delayed',
          retry: { maxRetries: 2, delayMs },
          run: () => {
            callTimes.push(performance.now());
            if (callTimes.length < 3) {
              throw new Error('again');
            }
            return 'ok';
          },
        },
      ],
    });

    const result = await scheduler.run();

    assert.equal(result.results.get('delayed')?.status, 'succeeded');
    assert.equal(callTimes.length, 3);
    for (let index = 1; index < callTimes.length; index += 1) {
      const gap = callTimes[index]! - callTimes[index - 1]!;
      // Node timers have millisecond granularity, so allow 1 ms of rounding.
      assert.ok(gap >= delayMs - 1, `gap ${gap}ms is shorter than the ${delayMs}ms delay`);
    }
  });

  it('defaults the retry delay to 0 when delayMs is omitted', async () => {
    const callTimes: number[] = [];
    const scheduler = new DagScheduler({
      tasks: [
        {
          id: 'quick',
          retry: { maxRetries: 1 },
          run: () => {
            callTimes.push(performance.now());
            if (callTimes.length === 1) {
              throw new Error('again');
            }
            return 'ok';
          },
        },
      ],
    });

    const result = await scheduler.run();

    assert.equal(result.results.get('quick')?.status, 'succeeded');
    assert.equal(callTimes.length, 2);
    assert.ok(callTimes[1]! - callTimes[0]! < 50, 'the retry should not wait for a delay');
  });

  it('ends the retry wait immediately when the run is cancelled during the delay', async () => {
    const controller = new AbortController();
    let calls = 0;
    const scheduler = new DagScheduler({
      tasks: [
        {
          id: 'waiting',
          retry: { maxRetries: 3, delayMs: 10_000 },
          run: () => {
            calls += 1;
            throw new Error('retry me');
          },
        },
      ],
    });
    const events: SchedulerEvent[] = [];
    scheduler.subscribe((event) => {
      events.push(event);
      if (event.type === 'taskRetry') {
        setTimeout(() => controller.abort(), 1);
      }
    });

    const startedAt = performance.now();
    const result = await scheduler.run({ signal: controller.signal });
    const elapsed = performance.now() - startedAt;

    assert.ok(elapsed < 1_000, `run took ${elapsed}ms despite cancellation`);
    assert.equal(calls, 1);
    assert.equal(result.success, false);
    assert.deepEqual(result.results.get('waiting'), { id: 'waiting', status: 'cancelled', attempts: 1 });
    assert.deepEqual(result.completionOrder, []);
    assert.deepEqual(events.at(-1), { type: 'taskComplete', taskId: 'waiting', status: 'cancelled', attempts: 1 });
  });
});

interface Observation {
  readonly result: RunResult;
  readonly calls: ReadonlyMap<string, number>;
  readonly signals: ReadonlyMap<string, AbortSignal>;
  readonly events: readonly SchedulerEvent[];
}

interface FailFastObservation extends Observation {
  readonly settledBeforeRelease: boolean;
}

const failFastError = new Error('boom');

async function runFailFastScenario(): Promise<FailFastObservation> {
  const failure = failFastError;
  const calls = new Map<string, number>();
  const signals = new Map<string, AbortSignal>();
  const events: SchedulerEvent[] = [];
  const holderStarted = defer();
  const abortableStarted = defer();
  const triggerFailure = defer();
  const releaseHolder = defer();
  const holderAborted = defer();

  function record(context: TaskContext): void {
    calls.set(context.taskId, (calls.get(context.taskId) ?? 0) + 1);
    signals.set(context.taskId, context.signal);
  }

  const scheduler = new DagScheduler({
    tasks: [
      {
        id: 'failing',
        run: async (context) => {
          record(context);
          await triggerFailure.promise;
          throw failure;
        },
      },
      {
        id: 'holder',
        run: async (context) => {
          record(context);
          context.signal.addEventListener('abort', () => holderAborted.resolve(), { once: true });
          holderStarted.resolve();
          await releaseHolder.promise;
          return 'held';
        },
      },
      {
        id: 'abortable',
        retry: { maxRetries: 3 },
        run: (context) => {
          record(context);
          abortableStarted.resolve();
          return rejectOnAbort(context.signal);
        },
      },
      {
        id: 'afterFailing',
        dependencies: ['failing'],
        run: (context) => {
          record(context);
        },
      },
      {
        id: 'afterHolder',
        dependencies: ['holder'],
        run: (context) => {
          record(context);
        },
      },
    ],
  });
  scheduler.subscribe((event) => events.push(event));

  let settled = false;
  const running = scheduler.run().then((value) => {
    settled = true;
    return value;
  });

  await Promise.all([holderStarted.promise, abortableStarted.promise]);
  triggerFailure.resolve();
  await holderAborted.promise;
  await new Promise((resolve) => setTimeout(resolve, 5));
  const settledBeforeRelease = settled;
  releaseHolder.resolve();
  const result = await running;

  return { result, calls, signals, events, settledBeforeRelease };
}

describe('fail-fast mode', () => {
  let scenario: Promise<FailFastObservation> | undefined;
  const observe = (): Promise<FailFastObservation> => (scenario ??= runFailFastScenario());
  const failure = failFastError;

  it('aborts the signal of in-flight tasks with the failure as the reason', async () => {
    const { signals } = await observe();

    assert.equal(signals.get('holder')?.aborted, true);
    assert.equal(signals.get('abortable')?.aborted, true);
    assert.equal(signals.get('holder')?.reason, failure);
  });

  it('records the failing task as failed with its error', async () => {
    const { result } = await observe();

    assert.deepEqual(result.results.get('failing'), { id: 'failing', status: 'failed', attempts: 1, error: failure });
  });

  it('marks an in-flight task that resolves normally as succeeded', async () => {
    const { result } = await observe();

    assert.deepEqual(result.results.get('holder'), { id: 'holder', status: 'succeeded', attempts: 1, output: 'held' });
  });

  it('marks an in-flight task that rejects after cancellation as cancelled without retrying it', async () => {
    const { result, calls, events } = await observe();

    assert.deepEqual(result.results.get('abortable'), { id: 'abortable', status: 'cancelled', attempts: 1 });
    assert.equal(calls.get('abortable'), 1);
    assert.equal(
      events.some((event) => event.type === 'taskRetry'),
      false,
    );
  });

  it('cancels unstarted tasks with zero attempts and never invokes them', async () => {
    const { result, calls } = await observe();

    assert.deepEqual(result.results.get('afterFailing'), { id: 'afterFailing', status: 'cancelled', attempts: 0 });
    assert.deepEqual(result.results.get('afterHolder'), { id: 'afterHolder', status: 'cancelled', attempts: 0 });
    assert.equal(calls.has('afterFailing'), false);
    assert.equal(calls.has('afterHolder'), false);
  });

  it('waits for in-flight tasks to finish before resolving', async () => {
    const { settledBeforeRelease } = await observe();

    assert.equal(settledBeforeRelease, false);
  });

  it('reports overall failure', async () => {
    const { result } = await observe();

    assert.equal(result.success, false);
  });

  it('lists only succeeded and failed tasks in completion order', async () => {
    const { result } = await observe();

    assert.deepEqual(result.completionOrder, ['failing', 'holder']);
  });

  it('emits exactly one completion event per task', async () => {
    const { events } = await observe();

    assert.deepEqual(
      countCompletions(events),
      new Map([
        ['failing', 1],
        ['holder', 1],
        ['abortable', 1],
        ['afterFailing', 1],
        ['afterHolder', 1],
      ]),
    );
  });

  it('uses fail-fast when no failure mode is configured', async () => {
    const config: SchedulerConfig = {
      tasks: [
        { id: 'a', run: () => Promise.reject(new Error('fail')) },
        { id: 'b', dependencies: ['a'], run: () => 'never' },
      ],
    };

    const outcome = await new DagScheduler(config).run();

    assert.equal(outcome.results.get('b')?.status, 'cancelled');
  });
});

const continueError = new Error('branch failed');

async function runContinueScenario(): Promise<Observation> {
  const failure = continueError;
  const calls = new Map<string, number>();
  const signals = new Map<string, AbortSignal>();
  const events: SchedulerEvent[] = [];
  const failingDone = defer();

  function record(context: TaskContext): void {
    calls.set(context.taskId, (calls.get(context.taskId) ?? 0) + 1);
    signals.set(context.taskId, context.signal);
  }

  const scheduler = new DagScheduler({
    failureMode: 'continue-on-error',
    tasks: [
      {
        id: 'failing',
        run: (context) => {
          record(context);
          throw failure;
        },
      },
      {
        id: 'direct',
        dependencies: ['failing'],
        run: (context) => {
          record(context);
        },
      },
      {
        id: 'transitive',
        dependencies: ['direct'],
        run: (context) => {
          record(context);
        },
      },
      {
        id: 'mixed',
        dependencies: ['independent', 'failing'],
        run: (context) => {
          record(context);
        },
      },
      {
        id: 'independent',
        run: async (context) => {
          record(context);
          await failingDone.promise;
          return 'independent';
        },
      },
      {
        id: 'downstream',
        dependencies: ['independent'],
        run: (context) => {
          record(context);
          return 'downstream';
        },
      },
      {
        id: 'unrelated',
        run: (context) => {
          record(context);
          return 'unrelated';
        },
      },
    ],
  });
  scheduler.subscribe((event) => {
    events.push(event);
    if (event.type === 'taskComplete' && event.taskId === 'failing') {
      failingDone.resolve();
    }
  });

  const result = await scheduler.run();

  return { result, calls, signals, events };
}

describe('continue-on-error mode', () => {
  let scenario: Promise<Observation> | undefined;
  const observe = (): Promise<Observation> => (scenario ??= runContinueScenario());
  const failure = continueError;

  it('records the failing task as failed', async () => {
    const { result } = await observe();

    assert.deepEqual(result.results.get('failing'), { id: 'failing', status: 'failed', attempts: 1, error: failure });
  });

  it('skips direct and transitive dependents with zero attempts and never invokes them', async () => {
    const { result, calls } = await observe();

    for (const id of ['direct', 'transitive', 'mixed']) {
      assert.deepEqual(result.results.get(id), { id, status: 'skipped', attempts: 0 });
      assert.equal(calls.has(id), false, `${id} should never be invoked`);
    }
  });

  it('runs unrelated branches to success without cancelling them', async () => {
    const { result, signals } = await observe();

    assert.deepEqual(result.results.get('independent'), {
      id: 'independent',
      status: 'succeeded',
      attempts: 1,
      output: 'independent',
    });
    assert.deepEqual(result.results.get('downstream'), {
      id: 'downstream',
      status: 'succeeded',
      attempts: 1,
      output: 'downstream',
    });
    assert.deepEqual(result.results.get('unrelated'), {
      id: 'unrelated',
      status: 'succeeded',
      attempts: 1,
      output: 'unrelated',
    });
    assert.equal(signals.get('independent')?.aborted, false);
  });

  it('reports overall failure', async () => {
    const { result } = await observe();

    assert.equal(result.success, false);
  });

  it('lists only succeeded and failed tasks in completion order', async () => {
    const { result } = await observe();

    assert.deepEqual([...result.completionOrder].sort(), ['downstream', 'failing', 'independent', 'unrelated']);
    assert.ok(result.completionOrder.indexOf('failing') < result.completionOrder.indexOf('independent'));
    assert.ok(result.completionOrder.indexOf('independent') < result.completionOrder.indexOf('downstream'));
  });

  it('emits exactly one completion event per task, including skipped ones', async () => {
    const { events } = await observe();

    assert.deepEqual(
      countCompletions(events),
      new Map([
        ['failing', 1],
        ['direct', 1],
        ['transitive', 1],
        ['mixed', 1],
        ['independent', 1],
        ['downstream', 1],
        ['unrelated', 1],
      ]),
    );
    for (const id of ['direct', 'transitive', 'mixed']) {
      assert.ok(
        events.some(
          (event) =>
            event.type === 'taskComplete' && event.taskId === id && event.status === 'skipped' && event.attempts === 0,
        ),
        `${id} should complete as skipped`,
      );
    }
  });
});

describe('external cancellation', () => {
  const sources = ['config', 'run'] as const;

  for (const source of sources) {
    describe(`${source}-level signal`, () => {
      function start(
        tasks: SchedulerConfig['tasks'],
        controller: AbortController,
      ): { scheduler: DagScheduler; run: () => Promise<RunResult> } {
        if (source === 'config') {
          const scheduler = new DagScheduler({ tasks, signal: controller.signal });
          return { scheduler, run: () => scheduler.run() };
        }

        const scheduler = new DagScheduler({ tasks });
        return { scheduler, run: () => scheduler.run({ signal: controller.signal }) };
      }

      it('invokes no task and cancels every task when already aborted', async () => {
        const controller = new AbortController();
        controller.abort();
        let calls = 0;
        const { scheduler, run } = start(
          [
            { id: 'a', run: () => { calls += 1; } },
            { id: 'b', dependencies: ['a'], run: () => { calls += 1; } },
            { id: 'c', run: () => { calls += 1; } },
          ],
          controller,
        );
        const events: SchedulerEvent[] = [];
        scheduler.subscribe((event) => events.push(event));

        const result = await run();

        assert.equal(calls, 0);
        assert.equal(result.success, false);
        assert.deepEqual(result.completionOrder, []);
        assert.deepEqual(
          [...result.results.values()],
          [
            { id: 'a', status: 'cancelled', attempts: 0 },
            { id: 'b', status: 'cancelled', attempts: 0 },
            { id: 'c', status: 'cancelled', attempts: 0 },
          ],
        );
        assert.equal(
          events.some((event) => event.type === 'taskStart'),
          false,
        );
        assert.deepEqual(
          countCompletions(events),
          new Map([
            ['a', 1],
            ['b', 1],
            ['c', 1],
          ]),
        );
      });

      it('signals in-flight tasks, cancels unstarted ones and waits for in-flight tasks when aborted mid-run', async () => {
        const controller = new AbortController();
        const reason = new Error('stop');
        const holderStarted = defer();
        const abortableStarted = defer();
        const holderAborted = defer();
        const releaseHolder = defer();
        const calls = new Map<string, number>();
        const signals = new Map<string, AbortSignal>();

        function record(context: TaskContext): void {
          calls.set(context.taskId, (calls.get(context.taskId) ?? 0) + 1);
          signals.set(context.taskId, context.signal);
        }

        const { run } = start(
          [
            {
              id: 'holder',
              run: async (context) => {
                record(context);
                context.signal.addEventListener('abort', () => holderAborted.resolve(), { once: true });
                holderStarted.resolve();
                await releaseHolder.promise;
                return 'held';
              },
            },
            {
              id: 'abortable',
              retry: { maxRetries: 2 },
              run: (context) => {
                record(context);
                abortableStarted.resolve();
                return rejectOnAbort(context.signal);
              },
            },
            {
              id: 'pending',
              dependencies: ['holder'],
              run: (context) => {
                record(context);
              },
            },
          ],
          controller,
        );

        let settled = false;
        const running = run().then((value) => {
          settled = true;
          return value;
        });

        await Promise.all([holderStarted.promise, abortableStarted.promise]);
        controller.abort(reason);
        await holderAborted.promise;
        await new Promise((resolve) => setTimeout(resolve, 5));
        const settledBeforeRelease = settled;
        releaseHolder.resolve();
        const result = await running;

        assert.equal(settledBeforeRelease, false);
        assert.equal(signals.get('holder')?.aborted, true);
        assert.equal(signals.get('abortable')?.aborted, true);
        assert.equal(signals.get('holder')?.reason, reason);
        assert.deepEqual(result.results.get('holder'), { id: 'holder', status: 'succeeded', attempts: 1, output: 'held' });
        assert.deepEqual(result.results.get('abortable'), { id: 'abortable', status: 'cancelled', attempts: 1 });
        assert.equal(calls.get('abortable'), 1);
        assert.deepEqual(result.results.get('pending'), { id: 'pending', status: 'cancelled', attempts: 0 });
        assert.equal(calls.has('pending'), false);
        assert.equal(result.success, false);
        assert.deepEqual(result.completionOrder, ['holder']);
      });
    });
  }

  describe('signal scope', () => {
    it('cancels every later run once the config-level signal is aborted', async () => {
      const controller = new AbortController();
      let calls = 0;
      const scheduler = new DagScheduler({
        tasks: [{ id: 'a', run: () => { calls += 1; return calls; } }],
        signal: controller.signal,
      });

      const beforeAbort = await scheduler.run();
      controller.abort();
      const firstAfterAbort = await scheduler.run();
      const secondAfterAbort = await scheduler.run({ signal: new AbortController().signal });

      assert.equal(beforeAbort.success, true);
      assert.deepEqual(firstAfterAbort.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
      assert.deepEqual(secondAfterAbort.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
      assert.equal(calls, 1);
    });

    it('cancels only the run that received the aborted run-level signal', async () => {
      let calls = 0;
      const scheduler = new DagScheduler({
        tasks: [{ id: 'a', run: () => { calls += 1; return calls; } }],
      });
      const controller = new AbortController();
      controller.abort();

      const cancelled = await scheduler.run({ signal: controller.signal });
      const withoutSignal = await scheduler.run();
      const withFreshSignal = await scheduler.run({ signal: new AbortController().signal });

      assert.deepEqual(cancelled.results.get('a'), { id: 'a', status: 'cancelled', attempts: 0 });
      assert.deepEqual(withoutSignal.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, output: 1 });
      assert.deepEqual(withFreshSignal.results.get('a'), { id: 'a', status: 'succeeded', attempts: 1, output: 2 });
      assert.equal(calls, 2);
    });
  });
});
