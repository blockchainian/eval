import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler } from '../src/index.ts';
import type {
  RunOptions,
  RunResult,
  SchedulerEvent,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
} from '../src/index.ts';

/** Node timers fire on a millisecond clock, so a measured gap may be up to 1 ms short. */
const TIMER_TOLERANCE_MS = 1;

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(error: unknown): void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });

  return { promise, resolve, reject };
}

/** A task whose single invocation stays pending until the test settles it. */
class ControlledTask {
  calls = 0;
  private readonly startedDeferred = createDeferred<TaskContext>();
  private readonly outcome = createDeferred<unknown>();
  /** Resolves with the task context once the task has been invoked. */
  readonly started: Promise<TaskContext> = this.startedDeferred.promise;

  readonly run = (context: TaskContext): Promise<unknown> => {
    this.calls += 1;
    this.startedDeferred.resolve(context);
    return this.outcome.promise;
  };

  resolve(value: unknown): void {
    this.outcome.resolve(value);
  }

  reject(error: unknown): void {
    this.outcome.reject(error);
  }
}

/** Lets every pending promise callback and zero-delay timer run. */
function flush(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function recordEvents(scheduler: DagScheduler): SchedulerEvent[] {
  const events: SchedulerEvent[] = [];
  scheduler.subscribe((event) => {
    events.push(event);
  });
  return events;
}

function getResult(run: RunResult, taskId: string): TaskResult {
  const result = run.results.get(taskId);
  assert.ok(result, `missing result for task "${taskId}"`);
  return result;
}

function assertCompletedOnce(events: readonly SchedulerEvent[], taskIds: readonly string[]): void {
  const completed = events.filter((event) => event.type === 'taskComplete').map((event) => event.taskId);
  assert.deepEqual([...completed].sort(), [...taskIds].sort());
}

function trackSettlement(promise: Promise<unknown>): { readonly settled: boolean } {
  const state = { settled: false };
  void promise.then(
    () => {
      state.settled = true;
    },
    () => {
      state.settled = true;
    },
  );
  return state;
}

describe('retries', () => {
  it('succeeds on a later attempt and reports each failed attempt', async () => {
    const firstError = new Error('sync failure');
    const secondError = new Error('async failure');
    const attempts: number[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 3 },
        run: ({ attempt }) => {
          attempts.push(attempt);
          if (attempt === 1) {
            throw firstError;
          }

          if (attempt === 2) {
            return Promise.reject(secondError);
          }

          return 'done';
        },
      },
    ]);
    const events = recordEvents(scheduler);

    const result = await scheduler.run();

    assert.equal(result.success, true);
    assert.deepEqual(getResult(result, 'a'), { taskId: 'a', status: 'succeeded', attempts: 3, output: 'done' });
    assert.deepEqual(attempts, [1, 2, 3]);
    assert.deepEqual(events, [
      { type: 'taskStart', taskId: 'a', attempt: 1 },
      { type: 'taskRetry', taskId: 'a', attempt: 1, error: firstError },
      { type: 'taskStart', taskId: 'a', attempt: 2 },
      { type: 'taskRetry', taskId: 'a', attempt: 2, error: secondError },
      { type: 'taskStart', taskId: 'a', attempt: 3 },
      { type: 'taskComplete', taskId: 'a', status: 'succeeded', attempts: 3 },
    ]);

    const retryErrors = events.flatMap((event) => (event.type === 'taskRetry' ? [event.error] : []));
    assert.equal(retryErrors[0], firstError);
    assert.equal(retryErrors[1], secondError);
  });

  it('fails with the last error once retries are exhausted', async () => {
    const errors: Error[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 2 },
        run: ({ attempt }) => {
          const error = new Error(`failure ${attempt}`);
          errors.push(error);
          return Promise.reject(error);
        },
      },
    ]);
    const events = recordEvents(scheduler);

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['a']);
    assert.equal(errors.length, 3);

    const outcome = getResult(result, 'a');
    assert.ok(outcome.status === 'failed');
    assert.equal(outcome.attempts, 3);
    assert.equal(outcome.error, errors[2]);

    const retries = events.filter((event) => event.type === 'taskRetry');
    assert.deepEqual(
      retries.map((event) => event.attempt),
      [1, 2],
    );
    assert.deepEqual(events.at(-1), { type: 'taskComplete', taskId: 'a', status: 'failed', attempts: 3 });
  });

  describe('treats both failure styles as failures', () => {
    const failureStyles: ReadonlyArray<{ readonly name: string; readonly fail: (error: Error) => unknown }> = [
      {
        name: 'synchronous throw',
        fail: (error) => {
          throw error;
        },
      },
      { name: 'rejection', fail: (error) => Promise.reject(error) },
    ];

    for (const { name, fail } of failureStyles) {
      it(`retries after a ${name}`, async () => {
        const error = new Error(name);
        const scheduler = new DagScheduler([
          {
            id: 'a',
            retry: { maxRetries: 1 },
            run: ({ attempt }) => (attempt === 1 ? fail(error) : 'recovered'),
          },
        ]);
        const events = recordEvents(scheduler);

        const result = await scheduler.run();

        assert.deepEqual(getResult(result, 'a'), {
          taskId: 'a',
          status: 'succeeded',
          attempts: 2,
          output: 'recovered',
        });
        assert.deepEqual(
          events.filter((event) => event.type === 'taskRetry'),
          [{ type: 'taskRetry', taskId: 'a', attempt: 1, error }],
        );
      });

      it(`fails on a ${name} when no retries remain`, async () => {
        const error = new Error(name);
        const scheduler = new DagScheduler([{ id: 'a', run: () => fail(error) }]);

        const result = await scheduler.run();

        const outcome = getResult(result, 'a');
        assert.ok(outcome.status === 'failed');
        assert.equal(outcome.attempts, 1);
        assert.equal(outcome.error, error);
      });
    }
  });

  it('waits at least the configured delay between attempts', async () => {
    const delayMs = 30;
    const startTimes: number[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 2, delayMs },
        run: ({ attempt }) => {
          startTimes.push(performance.now());
          if (attempt < 3) {
            throw new Error(`failure ${attempt}`);
          }

          return 'done';
        },
      },
    ]);

    const result = await scheduler.run();

    assert.equal(getResult(result, 'a').status, 'succeeded');
    assert.equal(startTimes.length, 3);
    for (let index = 1; index < startTimes.length; index += 1) {
      const gap = startTimes[index]! - startTimes[index - 1]!;
      assert.ok(gap >= delayMs - TIMER_TOLERANCE_MS, `gap ${gap} ms is shorter than ${delayMs} ms`);
    }
  });

  it('does not retry by default', async () => {
    let calls = 0;
    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: () => {
          calls += 1;
          throw new Error('failure');
        },
      },
    ]);
    const events = recordEvents(scheduler);

    const result = await scheduler.run();

    assert.equal(calls, 1);
    assert.equal(getResult(result, 'a').status, 'failed');
    assert.equal(getResult(result, 'a').attempts, 1);
    assert.equal(events.filter((event) => event.type === 'taskRetry').length, 0);
  });

  it('stops waiting immediately when cancelled during a retry delay', async () => {
    const delayMs = 2_000;
    const controller = new AbortController();
    const retried = createDeferred<void>();
    let calls = 0;
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 3, delayMs },
        run: () => {
          calls += 1;
          throw new Error('failure');
        },
      },
    ]);
    const events = recordEvents(scheduler);
    scheduler.subscribe((event) => {
      if (event.type === 'taskRetry') {
        retried.resolve();
      }
    });

    const running = scheduler.run({ signal: controller.signal });
    await retried.promise;
    const abortedAt = performance.now();
    controller.abort();
    const result = await running;
    const elapsed = performance.now() - abortedAt;

    assert.ok(elapsed < delayMs / 4, `run took ${elapsed} ms to settle after abort`);
    assert.equal(calls, 1);
    assert.deepEqual(getResult(result, 'a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, []);
    assertCompletedOnce(events, ['a']);

    await flush();
    assert.equal(calls, 1);
  });
});

describe('fail-fast mode', () => {
  /** a fails, b and c are in flight, d and e wait on a and b. */
  function createFailFastGraph(): {
    readonly scheduler: DagScheduler;
    readonly tasks: Readonly<Record<'a' | 'b' | 'c' | 'd' | 'e', ControlledTask>>;
  } {
    const tasks = {
      a: new ControlledTask(),
      b: new ControlledTask(),
      c: new ControlledTask(),
      d: new ControlledTask(),
      e: new ControlledTask(),
    };
    const scheduler = new DagScheduler([
      { id: 'a', run: tasks.a.run },
      { id: 'b', run: tasks.b.run },
      { id: 'c', run: tasks.c.run },
      { id: 'd', dependsOn: ['a'], run: tasks.d.run },
      { id: 'e', dependsOn: ['b'], run: tasks.e.run },
    ]);

    return { scheduler, tasks };
  }

  it('aborts the signal of in-flight tasks when a task fails', async () => {
    const { scheduler, tasks } = createFailFastGraph();

    const running = scheduler.run();
    const [contextB, contextC] = await Promise.all([tasks.b.started, tasks.c.started]);
    assert.equal(contextB.signal.aborted, false);
    assert.equal(contextC.signal.aborted, false);

    tasks.a.reject(new Error('failure'));
    await flush();

    assert.equal(contextB.signal.aborted, true);
    assert.equal(contextC.signal.aborted, true);

    tasks.b.resolve('b');
    tasks.c.resolve('c');
    await running;
  });

  it('settles in-flight and unstarted tasks by how they end', async () => {
    const { scheduler, tasks } = createFailFastGraph();
    const events = recordEvents(scheduler);
    const failure = new Error('failure');

    const running = scheduler.run();
    await Promise.all([tasks.b.started, tasks.c.started]);
    tasks.a.reject(failure);
    await flush();
    tasks.b.resolve('b output');
    tasks.c.reject(new Error('aborted'));
    const result = await running;

    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['a', 'b']);

    const outcomeA = getResult(result, 'a');
    assert.ok(outcomeA.status === 'failed');
    assert.equal(outcomeA.error, failure);
    assert.deepEqual(getResult(result, 'b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: 'b output' });
    assert.deepEqual(getResult(result, 'c'), { taskId: 'c', status: 'cancelled', attempts: 1 });
    assert.deepEqual(getResult(result, 'd'), { taskId: 'd', status: 'cancelled', attempts: 0 });
    assert.deepEqual(getResult(result, 'e'), { taskId: 'e', status: 'cancelled', attempts: 0 });

    assert.equal(tasks.d.calls, 0);
    assert.equal(tasks.e.calls, 0);
    assertCompletedOnce(events, ['a', 'b', 'c', 'd', 'e']);
  });

  it('resolves the run only after every in-flight task settles', async () => {
    const { scheduler, tasks } = createFailFastGraph();

    const running = scheduler.run();
    const state = trackSettlement(running);
    await Promise.all([tasks.b.started, tasks.c.started]);

    tasks.a.reject(new Error('failure'));
    await flush();
    assert.equal(state.settled, false);

    tasks.b.resolve('b');
    await flush();
    assert.equal(state.settled, false);

    tasks.c.resolve('c');
    await flush();
    assert.equal(state.settled, true);

    const result = await running;
    assert.deepEqual(result.completionOrder, ['a', 'b', 'c']);
  });

  it('cancels only after retries are exhausted', async () => {
    const sibling = new ControlledTask();
    const retried = createDeferred<void>();
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1 },
        run: async ({ attempt }) => {
          if (attempt === 1) {
            throw new Error('first failure');
          }

          await retried.promise;
          throw new Error('final failure');
        },
      },
      { id: 'b', run: sibling.run },
    ]);

    const running = scheduler.run();
    const contextB = await sibling.started;
    await flush();
    assert.equal(contextB.signal.aborted, false);

    retried.resolve();
    await flush();
    assert.equal(contextB.signal.aborted, true);

    sibling.resolve('b');
    const result = await running;
    assert.equal(getResult(result, 'a').status, 'failed');
    assert.equal(getResult(result, 'a').attempts, 2);
    assert.equal(getResult(result, 'b').status, 'succeeded');
  });
});

describe('continue-on-error mode', () => {
  const options: SchedulerOptions = { failureMode: 'continue-on-error' };

  it('skips direct and transitive dependents while independent branches succeed', async () => {
    const calls: string[] = [];
    const independent = new ControlledTask();
    const record = (id: string, output: unknown) => (): unknown => {
      calls.push(id);
      return output;
    };
    const failure = new Error('failure');
    const scheduler = new DagScheduler(
      [
        {
          id: 'a',
          run: () => {
            calls.push('a');
            throw failure;
          },
        },
        { id: 'b', dependsOn: ['a'], run: record('b', 'b') },
        { id: 'c', dependsOn: ['b'], run: record('c', 'c') },
        { id: 'x', run: independent.run },
        { id: 'y', dependsOn: ['x'], run: record('y', 'y') },
        { id: 'z', dependsOn: ['x', 'c'], run: record('z', 'z') },
      ],
      options,
    );
    const events = recordEvents(scheduler);

    const running = scheduler.run();
    const contextX = await independent.started;
    await flush();
    assert.equal(contextX.signal.aborted, false);
    independent.resolve('x');
    const result = await running;

    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['a', 'x', 'y']);
    assert.deepEqual(calls, ['a', 'y']);

    const outcomeA = getResult(result, 'a');
    assert.ok(outcomeA.status === 'failed');
    assert.equal(outcomeA.error, failure);
    assert.deepEqual(getResult(result, 'b'), { taskId: 'b', status: 'skipped', attempts: 0 });
    assert.deepEqual(getResult(result, 'c'), { taskId: 'c', status: 'skipped', attempts: 0 });
    assert.deepEqual(getResult(result, 'z'), { taskId: 'z', status: 'skipped', attempts: 0 });
    assert.deepEqual(getResult(result, 'x'), { taskId: 'x', status: 'succeeded', attempts: 1, output: 'x' });
    assert.deepEqual(getResult(result, 'y'), { taskId: 'y', status: 'succeeded', attempts: 1, output: 'y' });
    assertCompletedOnce(events, ['a', 'b', 'c', 'x', 'y', 'z']);
  });

  it('handles several failures that share dependents', async () => {
    const first = new ControlledTask();
    const second = new ControlledTask();
    const scheduler = new DagScheduler(
      [
        { id: 'a', run: first.run },
        { id: 'b', run: second.run },
        { id: 'c', dependsOn: ['a', 'b'], run: () => 'c' },
        { id: 'd', dependsOn: ['b'], run: () => 'd' },
        { id: 'e', dependsOn: ['c', 'd'], run: () => 'e' },
        { id: 'f', run: () => 'f' },
      ],
      options,
    );
    const events = recordEvents(scheduler);

    const running = scheduler.run();
    await Promise.all([first.started, second.started]);
    first.reject(new Error('first failure'));
    await flush();
    second.reject(new Error('second failure'));
    const result = await running;

    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['f', 'a', 'b']);
    assert.equal(getResult(result, 'a').status, 'failed');
    assert.equal(getResult(result, 'b').status, 'failed');
    assert.deepEqual(getResult(result, 'c'), { taskId: 'c', status: 'skipped', attempts: 0 });
    assert.deepEqual(getResult(result, 'd'), { taskId: 'd', status: 'skipped', attempts: 0 });
    assert.deepEqual(getResult(result, 'e'), { taskId: 'e', status: 'skipped', attempts: 0 });
    assert.equal(getResult(result, 'f').status, 'succeeded');
    assertCompletedOnce(events, ['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('handles failures at successive links of a chain', async () => {
    const scheduler = new DagScheduler(
      [
        { id: 'a', run: () => 'a' },
        {
          id: 'b',
          dependsOn: ['a'],
          run: () => {
            throw new Error('b failure');
          },
        },
        { id: 'c', dependsOn: ['b'], run: () => 'c' },
        {
          id: 'd',
          dependsOn: ['a'],
          run: () => Promise.reject(new Error('d failure')),
        },
        { id: 'e', dependsOn: ['c', 'd'], run: () => 'e' },
      ],
      options,
    );
    const events = recordEvents(scheduler);

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.deepEqual([...result.completionOrder].sort(), ['a', 'b', 'd']);
    assert.equal(getResult(result, 'a').status, 'succeeded');
    assert.equal(getResult(result, 'b').status, 'failed');
    assert.equal(getResult(result, 'd').status, 'failed');
    assert.deepEqual(getResult(result, 'c'), { taskId: 'c', status: 'skipped', attempts: 0 });
    assert.deepEqual(getResult(result, 'e'), { taskId: 'e', status: 'skipped', attempts: 0 });
    assertCompletedOnce(events, ['a', 'b', 'c', 'd', 'e']);
  });
});

describe('external cancellation', () => {
  interface CancellationSource {
    readonly name: string;
    /** Builds a scheduler and a run function wired to `signal` through this source. */
    readonly create: (
      tasks: readonly TaskDefinition[],
      signal: AbortSignal,
    ) => { readonly scheduler: DagScheduler; readonly run: () => Promise<RunResult> };
  }

  const sources: readonly CancellationSource[] = [
    {
      name: 'scheduler signal',
      create: (tasks, signal) => {
        const scheduler = new DagScheduler(tasks, { signal });
        return { scheduler, run: () => scheduler.run() };
      },
    },
    {
      name: 'run signal',
      create: (tasks, signal) => {
        const scheduler = new DagScheduler(tasks);
        const runOptions: RunOptions = { signal };
        return { scheduler, run: () => scheduler.run(runOptions) };
      },
    },
  ];

  for (const source of sources) {
    describe(`via ${source.name}`, () => {
      it('invokes no task when aborted before the run starts', async () => {
        const controller = new AbortController();
        controller.abort();
        let calls = 0;
        const count = (): string => {
          calls += 1;
          return 'output';
        };
        const { scheduler, run } = source.create(
          [
            { id: 'a', run: count },
            { id: 'b', dependsOn: ['a'], run: count },
            { id: 'c', run: count },
          ],
          controller.signal,
        );
        const events = recordEvents(scheduler);

        const result = await run();

        assert.equal(calls, 0);
        assert.equal(result.success, false);
        assert.deepEqual(result.completionOrder, []);
        for (const id of ['a', 'b', 'c']) {
          assert.deepEqual(getResult(result, id), { taskId: id, status: 'cancelled', attempts: 0 });
        }
        assert.ok(events.every((event) => event.type === 'taskComplete'));
        assertCompletedOnce(events, ['a', 'b', 'c']);
      });

      it('cancels the run when aborted mid-run', async () => {
        const controller = new AbortController();
        const resolving = new ControlledTask();
        const rejecting = new ControlledTask();
        const unstarted = new ControlledTask();
        const { scheduler, run } = source.create(
          [
            { id: 'a', run: resolving.run },
            { id: 'b', run: rejecting.run },
            { id: 'c', dependsOn: ['a'], run: unstarted.run },
          ],
          controller.signal,
        );
        const events = recordEvents(scheduler);

        const running = run();
        const [contextA, contextB] = await Promise.all([resolving.started, rejecting.started]);
        controller.abort();

        assert.equal(contextA.signal.aborted, true);
        assert.equal(contextB.signal.aborted, true);

        resolving.resolve('a output');
        rejecting.reject(new Error('aborted'));
        const result = await running;

        assert.equal(result.success, false);
        assert.deepEqual(result.completionOrder, ['a']);
        assert.deepEqual(getResult(result, 'a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: 'a output' });
        assert.deepEqual(getResult(result, 'b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
        assert.deepEqual(getResult(result, 'c'), { taskId: 'c', status: 'cancelled', attempts: 0 });
        assert.equal(unstarted.calls, 0);
        assertCompletedOnce(events, ['a', 'b', 'c']);
      });
    });
  }

  it('cancels every run of the scheduler through the scheduler signal', async () => {
    const controller = new AbortController();
    controller.abort();
    const scheduler = new DagScheduler([{ id: 'a', run: () => 'a' }], { signal: controller.signal });

    const first = await scheduler.run();
    const second = await scheduler.run();

    assert.equal(getResult(first, 'a').status, 'cancelled');
    assert.equal(getResult(second, 'a').status, 'cancelled');
  });

  describe('run signal scope', () => {
    it('leaves the next run unaffected', async () => {
      const controller = new AbortController();
      controller.abort();
      let calls = 0;
      const scheduler = new DagScheduler([
        {
          id: 'a',
          run: () => {
            calls += 1;
            return 'a';
          },
        },
      ]);

      const cancelled = await scheduler.run({ signal: controller.signal });
      const next = await scheduler.run();

      assert.deepEqual(getResult(cancelled, 'a'), { taskId: 'a', status: 'cancelled', attempts: 0 });
      assert.equal(next.success, true);
      assert.deepEqual(getResult(next, 'a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: 'a' });
      assert.equal(calls, 1);
    });

    it('leaves a concurrent run unaffected', async () => {
      const controller = new AbortController();
      const gate = createDeferred<void>();
      const contexts: TaskContext[] = [];
      const bothStarted = createDeferred<void>();
      const scheduler = new DagScheduler([
        {
          id: 'a',
          run: (context) => {
            contexts.push(context);
            if (contexts.length === 2) {
              bothStarted.resolve();
            }

            return new Promise((resolve, reject) => {
              context.signal.addEventListener('abort', () => {
                reject(new Error('aborted'));
              });
              void gate.promise.then(() => {
                resolve('a');
              });
            });
          },
        },
      ]);

      const cancelledRun = scheduler.run({ signal: controller.signal });
      const normalRun = scheduler.run();
      await bothStarted.promise;
      controller.abort();

      assert.equal(contexts[0]!.signal.aborted, true);
      assert.equal(contexts[1]!.signal.aborted, false);

      gate.resolve();
      const [cancelled, normal] = await Promise.all([cancelledRun, normalRun]);

      assert.deepEqual(getResult(cancelled, 'a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
      assert.equal(normal.success, true);
      assert.deepEqual(getResult(normal, 'a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: 'a' });
    });
  });
});
