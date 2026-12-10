import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DagScheduler, GraphValidationError } from '../src/index.ts';
import type { FailureMode, LifecycleEvent, RetryPolicy, TaskContext, TaskDefinition } from '../src/index.ts';

function defer<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

const noop = () => undefined;

describe('graph validation', () => {
  it('rejects empty and whitespace-only task IDs', () => {
    for (const id of ['', '  \t\n']) {
      assert.throws(() => new DagScheduler([{ id, run: noop }]).validate(), {
        name: 'GraphValidationError', code: 'invalid-configuration', message: /task ID/,
      });
    }
  });

  it('identifies duplicate tasks and unknown dependencies', () => {
    assert.throws(() => new DagScheduler([{ id: 'a', run: noop }, { id: 'a', run: noop }]).validate(), {
      code: 'duplicate-task', message: /"a"/,
    });
    assert.throws(() => new DagScheduler([{ id: 'a', dependencies: ['missing'], run: noop }]).validate(), {
      code: 'unknown-dependency', message: /"a".*"missing"/,
    });
  });

  it('reports a self-cycle and the ordered path of a longer cycle', () => {
    assert.throws(() => new DagScheduler([{ id: 'a', dependencies: ['a'], run: noop }]).validate(), {
      code: 'cycle', cycle: ['a', 'a'],
    });

    const scheduler = new DagScheduler([
      { id: 'outside', dependencies: ['a'], run: noop },
      { id: 'a', dependencies: ['c'], run: noop },
      { id: 'c', dependencies: ['b'], run: noop },
      { id: 'b', dependencies: ['a'], run: noop },
    ]);
    assert.throws(() => scheduler.getTopologicalOrder(), { code: 'cycle', cycle: ['a', 'c', 'b', 'a'] });
  });

  it('identifies invalid concurrency, failure mode, retry count, and retry delay', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(() => new DagScheduler([], { concurrency }).validate(), {
        code: 'invalid-configuration', message: /concurrency/,
      });
    }

    assert.throws(() => new DagScheduler([], { failureMode: 'other' as FailureMode }).validate(), {
      code: 'invalid-configuration', message: /failureMode/,
    });

    for (const maxRetries of [-1, 0.5, Infinity, NaN, undefined]) {
      const retry = { maxRetries } as RetryPolicy;
      assert.throws(() => new DagScheduler([{ id: 'a', retry, run: noop }]).validate(), {
        code: 'invalid-configuration', message: /retry\.maxRetries.*"a"/,
      });
    }

    for (const delayMs of [-1, Infinity, NaN]) {
      const retry = { maxRetries: 1, delayMs };
      assert.throws(() => new DagScheduler([{ id: 'a', retry, run: noop }]).validate(), {
        code: 'invalid-configuration', message: /retry\.delayMs.*"a"/,
      });
    }
  });

  it('validates before invocation and cancellation', async () => {
    let invocations = 0;
    const scheduler = new DagScheduler([
      { id: 'a', run: () => invocations++ },
      { id: 'b', dependencies: ['missing'], run: noop },
    ]);
    const events: LifecycleEvent[] = [];
    scheduler.subscribe(event => events.push(event));

    for (const signal of [undefined, AbortSignal.abort()]) {
      await assert.rejects(scheduler.run({ signal }), error => {
        return error instanceof GraphValidationError && error.code === 'unknown-dependency';
      });
    }

    assert.equal(invocations, 0);
    assert.deepEqual(events, []);
  });
});

describe('graph ordering and outputs', () => {
  it('breaks topological ties by JavaScript string order, including newly ready tasks', () => {
    const scheduler = new DagScheduler([
      { id: 'ä', run: noop },
      { id: 'a', run: noop },
      { id: 'A', dependencies: ['Z', 'Z'], run: noop },
      { id: 'Z', run: noop },
    ], { concurrency: Infinity });

    assert.deepEqual(scheduler.getTopologicalOrder(), ['Z', 'A', 'a', 'ä']);
  });

  it('succeeds on an empty graph even when pre-aborted', async () => {
    const scheduler = new DagScheduler([]);
    assert.deepEqual(scheduler.getTopologicalOrder(), []);
    assert.deepEqual(await scheduler.run({ signal: AbortSignal.abort() }), {
      success: true, results: new Map(), completionOrder: [],
    });
  });

  it('passes only direct, read-only outputs in a linear graph', async () => {
    const scheduler = new DagScheduler([
      { id: 'end', dependencies: ['mid'], run: ({ taskId, attempt, signal, dependencyOutputs }) => {
        assert.equal(taskId, 'end');
        assert.equal(attempt, 1);
        assert.equal(signal.aborted, false);
        assert.deepEqual(Object.keys(dependencyOutputs), ['mid']);
        assert.equal(dependencyOutputs.mid, 6);
        assert.equal(Reflect.set(dependencyOutputs, 'mid', 99), false);
        return 7;
      } },
      { id: 'mid', dependencies: ['root'], run: async ({ dependencyOutputs }) => {
        assert.deepEqual(Object.keys(dependencyOutputs), ['root']);
        assert.equal(dependencyOutputs.root, 5);
        return 6;
      } },
      { id: 'root', run: ({ dependencyOutputs }) => {
        assert.deepEqual(Object.keys(dependencyOutputs), []);
        return 5;
      } },
    ]);

    const result = await scheduler.run();
    assert.equal(result.success, true);
    assert.deepEqual(result.completionOrder, ['root', 'mid', 'end']);
    assert.deepEqual(result.results.get('end'), { taskId: 'end', status: 'succeeded', attempts: 1, output: 7 });
  });

  it('deduplicates dependencies in a diamond and keeps explicit undefined outputs', async () => {
    const scheduler = new DagScheduler([
      { id: 'root', run: noop },
      { id: 'left', dependencies: ['root', 'root'], run: ({ dependencyOutputs }) => {
        assert.deepEqual(Object.keys(dependencyOutputs), ['root']);
        assert.equal(dependencyOutputs.root, undefined);
        return 'left output';
      } },
      { id: 'right', dependencies: ['root'], run: () => 'right output' },
      { id: 'join', dependencies: ['left', 'right', 'left'], run: ({ dependencyOutputs }) => {
        assert.deepEqual(Object.entries(dependencyOutputs), [['left', 'left output'], ['right', 'right output']]);
      } },
    ]);

    const result = await scheduler.run();
    assert.equal(result.success, true);
    assert.deepEqual(result.completionOrder, ['root', 'left', 'right', 'join']);
  });

  it('fans out by default and waits for every direct dependency at fan-in', async () => {
    const branches = ['a', 'b', '__proto__'];
    const started: string[] = [];
    const gates = new Map(branches.map(id => [id, defer<string>()]));
    const completions = new Map(branches.map(id => [id, defer()]));
    const scheduler = new DagScheduler([
      { id: 'root', run: () => 'root output' },
      ...branches.map((id): TaskDefinition => ({
        id, dependencies: ['root'], run: ({ dependencyOutputs }) => {
          assert.deepEqual(Object.entries(dependencyOutputs), [['root', 'root output']]);
          started.push(id);
          return gates.get(id)!.promise;
        },
      })),
      { id: 'join', dependencies: branches, run: ({ dependencyOutputs }) => {
        started.push('join');
        assert.deepEqual(Object.entries(dependencyOutputs), branches.map(id => [id, id]));
      } },
      { id: 'unrelated', run: noop },
    ]);
    scheduler.subscribe(event => {
      if (event.type === 'completion') {
        completions.get(event.taskId)?.resolve();
      }
    });

    const execution = scheduler.run();
    assert.deepEqual(started, ['__proto__', 'a', 'b']);
    for (const id of ['b', 'a']) {
      gates.get(id)!.resolve(id);
      await completions.get(id)!.promise;
      assert.equal(started.includes('join'), false);
    }

    gates.get('__proto__')!.resolve('__proto__');
    const result = await execution;
    assert.equal(result.success, true);
    assert.deepEqual(result.completionOrder, ['root', 'unrelated', 'b', 'a', '__proto__', 'join']);
  });
});

describe('dispatch and retries', () => {
  it('refills capacity with the smallest ready task and limits active tasks', async () => {
    const gates = new Map(['Z', 'a', 'A', 'ä'].map(id => [id, defer()]));
    const started = new Map([...gates.keys()].map(id => [id, defer()]));
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    const scheduler = new DagScheduler([...gates].reverse().map(([id, gate]) => ({
      id, dependencies: id === 'A' ? ['Z'] : [], run: async () => {
        starts.push(id);
        peak = Math.max(peak, ++active);
        started.get(id)!.resolve();
        await gate.promise;
        active--;
      },
    })), { concurrency: 2 });

    const execution = scheduler.run();
    assert.deepEqual(starts, ['Z', 'a']);
    gates.get('Z')!.resolve();
    await started.get('A')!.promise;
    gates.get('A')!.resolve();
    await started.get('ä')!.promise;
    gates.get('ä')!.resolve();
    gates.get('a')!.resolve();

    assert.equal((await execution).success, true);
    assert.deepEqual(starts, ['Z', 'a', 'A', 'ä']);
    assert.equal(peak, 2);
  });

  it('holds capacity during retry delay and respects a fractional delay', async () => {
    const error = new Error('first attempt');
    const secondAttempt = defer();
    const releaseB = defer();
    const delayMs = 12.5;
    const starts: string[] = [];
    let retryAt = 0;
    let nextAttemptAt = 0;
    const scheduler = new DagScheduler([
      { id: 'c', run: () => starts.push('c') },
      { id: 'b', run: () => {
        starts.push('b');
        return releaseB.promise;
      } },
      { id: 'a', retry: { maxRetries: 1, delayMs }, run: ({ attempt }) => {
        starts.push(`a:${attempt}`);
        if (attempt === 1) {
          throw error;
        }

        nextAttemptAt = performance.now();
        secondAttempt.resolve();
        return 'recovered';
      } },
    ], { concurrency: 2 });
    scheduler.subscribe(event => {
      if (event.type === 'retry') {
        retryAt = performance.now();
      }
    });

    const execution = scheduler.run();
    assert.deepEqual(starts, ['a:1', 'b']);
    await secondAttempt.promise;
    releaseB.resolve();

    const result = await execution;
    assert.equal(result.success, true);
    assert.deepEqual(starts, ['a:1', 'b', 'a:2', 'c']);
    assert.ok(nextAttemptAt - retryAt >= delayMs);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 2, output: 'recovered' });
  });

  it('reports the final rejection after exhausting retries with an omitted delay', async () => {
    const errors = [new Error('initial'), new Error('retry'), new Error('last')];
    const attempts: number[] = [];
    const scheduler = new DagScheduler([
      { id: 'a', retry: { maxRetries: 2 }, run: async ({ attempt }) => {
        attempts.push(attempt);
        throw errors[attempt - 1];
      } },
    ]);

    const result = await scheduler.run();
    assert.equal(result.success, false);
    assert.deepEqual(attempts, [1, 2, 3]);
    assert.deepEqual(result.completionOrder, ['a']);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'failed', attempts: 3, error: errors[2] });
  });

  it('interrupts a pending retry delay and never invokes the next attempt', async () => {
    const controller = new AbortController();
    const retrying = defer();
    const attempts: number[] = [];
    const scheduler = new DagScheduler([
      { id: 'a', retry: { maxRetries: 1, delayMs: 500 }, run: ({ attempt }) => {
        attempts.push(attempt);
        throw new Error('retry');
      } },
    ]);
    scheduler.subscribe(event => {
      if (event.type === 'retry') {
        retrying.resolve();
      }
    });

    const execution = scheduler.run({ signal: controller.signal });
    await retrying.promise;
    controller.abort();
    const nextTurn = new Promise<'timeout'>(resolve => setTimeout(() => resolve('timeout'), 0));
    const result = await Promise.race([execution, nextTurn]);

    assert.ok(result !== 'timeout', 'the retry delay should end immediately on abort');
    assert.deepEqual(attempts, [1]);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(result.completionOrder, []);
  });
});

describe('failure modes', () => {
  it('cancels the remaining ready tasks immediately after a synchronous failure', async () => {
    const error = new Error('synchronous failure');
    const scheduler = new DagScheduler([
      { id: 'a', run: () => { throw error; } },
      { id: 'b', run: () => assert.fail('unstarted task ran') },
    ]);

    const result = await scheduler.run();
    assert.deepEqual(result.completionOrder, ['a']);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error });
    assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
  });

  it('fails fast and waits for both resolving and rejecting in-flight tasks', async () => {
    const failure = defer();
    const release = defer<string>();
    const observedAbort: string[] = [];
    const error = new Error('fail fast');
    const scheduler = new DagScheduler([
      { id: 'a', run: () => failure.promise },
      { id: 'b', run: ({ signal }) => {
        signal.addEventListener('abort', () => observedAbort.push('b'), { once: true });
        return release.promise;
      } },
      { id: 'c', retry: { maxRetries: 2 }, run: ({ signal }) => new Promise((_, reject) => {
        signal.addEventListener('abort', () => {
          observedAbort.push('c');
          reject(new Error('interrupted'));
        }, { once: true });
      }) },
      { id: 'd', run: () => assert.fail('unstarted task ran') },
    ], { concurrency: 3 });
    const events: LifecycleEvent[] = [];
    scheduler.subscribe(event => events.push(event));

    const execution = scheduler.run();
    failure.reject(error);
    const nextTurn = new Promise<'waiting'>(resolve => setTimeout(() => resolve('waiting'), 0));
    const status = await Promise.race([execution, nextTurn]);
    release.resolve('finished');
    const result = await execution;

    assert.equal(status, 'waiting');
    assert.deepEqual(observedAbort, ['b', 'c']);
    assert.equal(result.success, false);
    assert.deepEqual(result.results, new Map([
      ['a', { taskId: 'a', status: 'failed', attempts: 1, error }],
      ['b', { taskId: 'b', status: 'succeeded', attempts: 1, output: 'finished' }],
      ['c', { taskId: 'c', status: 'cancelled', attempts: 1 }],
      ['d', { taskId: 'd', status: 'cancelled', attempts: 0 }],
    ]));
    assert.deepEqual(result.completionOrder, ['a', 'b']);
    assert.equal(events.filter(event => event.type === 'retry').length, 0);
  });

  it('skips direct and transitive dependents and completes independent work', async () => {
    const error = new Error('failed branch');
    const scheduler = new DagScheduler([
      { id: 'bad', run: () => { throw error; } },
      { id: 'child-a', dependencies: ['bad'], run: () => assert.fail('skipped task ran') },
      { id: 'child-b', dependencies: ['bad'], run: () => assert.fail('skipped task ran') },
      { id: 'join', dependencies: ['child-a', 'child-b', 'good'], run: () => assert.fail('skipped task ran') },
      { id: 'good', run: ({ signal }) => {
        assert.equal(signal.aborted, false);
        return 'good output';
      } },
      { id: 'leaf', dependencies: ['good'], run: ({ dependencyOutputs }) => dependencyOutputs.good },
    ], { failureMode: 'continue-on-error' });
    const events: LifecycleEvent[] = [];
    scheduler.subscribe(event => events.push(event));

    const result = await scheduler.run();
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['bad', 'good', 'leaf']);
    for (const taskId of ['child-a', 'child-b', 'join']) {
      assert.deepEqual(result.results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
      assert.deepEqual(events.filter(event => event.taskId === taskId), [
        { type: 'completion', taskId, status: 'skipped', attempts: 0 },
      ]);
    }
    assert.deepEqual(result.results.get('leaf'), { taskId: 'leaf', status: 'succeeded', attempts: 1, output: 'good output' });
  });
});

describe('external cancellation', () => {
  for (const source of ['scheduler', 'run']) {
    it(`cancels before dispatch from the ${source} signal`, async () => {
      const signal = AbortSignal.abort();
      const scheduler = new DagScheduler([
        { id: 'a', run: () => assert.fail('pre-aborted task ran') },
        { id: 'b', dependencies: ['a'], run: () => assert.fail('pre-aborted task ran') },
      ], { signal: source === 'scheduler' ? signal : undefined });
      const events: LifecycleEvent[] = [];
      scheduler.subscribe(event => events.push(event));

      const result = await scheduler.run({ signal: source === 'run' ? signal : undefined });
      assert.equal(result.success, false);
      assert.deepEqual(result.completionOrder, []);
      assert.deepEqual([...result.results.values()], [
        { taskId: 'a', status: 'cancelled', attempts: 0 },
        { taskId: 'b', status: 'cancelled', attempts: 0 },
      ]);
      assert.deepEqual(events, [
        { type: 'completion', taskId: 'a', status: 'cancelled', attempts: 0 },
        { type: 'completion', taskId: 'b', status: 'cancelled', attempts: 0 },
      ]);
    });

    it(`cancels active and queued work from the ${source} signal`, async () => {
      const configured = new AbortController();
      const perRun = new AbortController();
      const release = defer<string>();
      const observedAbort: unknown[] = [];
      const scheduler = new DagScheduler([
        { id: 'a', run: ({ signal }) => {
          signal.addEventListener('abort', () => observedAbort.push(signal.reason), { once: true });
          return release.promise;
        } },
        { id: 'b', run: ({ signal }) => new Promise((_, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        }) },
        { id: 'c', run: () => assert.fail('unstarted task ran') },
      ], { concurrency: 2, signal: configured.signal });

      const execution = scheduler.run({ signal: perRun.signal });
      const reason = new Error(source);
      (source === 'scheduler' ? configured : perRun).abort(reason);
      assert.deepEqual(observedAbort, [reason]);
      release.resolve('finished');

      const result = await execution;
      assert.equal(result.success, false);
      assert.deepEqual(result.completionOrder, ['a']);
      assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: 'finished' });
      assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
      assert.deepEqual(result.results.get('c'), { taskId: 'c', status: 'cancelled', attempts: 0 });
    });
  }
});

describe('lifecycle and reuse', () => {
  it('notifies synchronously for each attempt and terminal result, and unsubscribes idempotently', async () => {
    const history: (LifecycleEvent | string)[] = [];
    const error = new Error('try again');
    const scheduler = new DagScheduler([
      { id: 'a', retry: { maxRetries: 1 }, run: ({ attempt }) => {
        history.push(`invoke ${attempt}`);
        if (attempt === 1) {
          throw error;
        }
      } },
      { id: 'b', dependencies: ['a'], run: () => history.push('invoke b') },
    ]);
    const unsubscribe = scheduler.subscribe(event => history.push(event));
    const unsubscribed: LifecycleEvent[] = [];
    const unsubscribeOther = scheduler.subscribe(event => unsubscribed.push(event));
    unsubscribeOther();
    unsubscribeOther();

    const result = await scheduler.run();
    assert.equal(result.success, true);
    assert.deepEqual(history, [
      { type: 'start', taskId: 'a', attempt: 1 },
      'invoke 1',
      { type: 'retry', taskId: 'a', attempt: 1, error },
      { type: 'start', taskId: 'a', attempt: 2 },
      'invoke 2',
      { type: 'completion', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'start', taskId: 'b', attempt: 1 },
      'invoke b',
      { type: 'completion', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
    assert.deepEqual(unsubscribed, []);

    unsubscribe();
    unsubscribe();
    history.length = 0;
    assert.equal((await scheduler.run()).success, true);
    assert.deepEqual(history, ['invoke 1', 'invoke 2', 'invoke b']);
  });

  it('keeps overlapping and later runs independent with frozen task definitions', async () => {
    const gates = [defer<number>(), defer<number>(), defer<number>()];
    const signals: AbortSignal[] = [];
    const tasks: readonly TaskDefinition[] = Object.freeze([
      Object.freeze({
        id: 'a',
        retry: Object.freeze({ maxRetries: 1 }),
        run: ({ signal, attempt }: TaskContext) => {
          assert.equal(attempt, 1);

          const gate = gates[signals.length]!;
          signals.push(signal);
          return gate.promise;
        },
      }),
      Object.freeze({
        id: 'b',
        dependencies: Object.freeze(['a', 'a']),
        run: ({ dependencyOutputs }: TaskContext) => dependencyOutputs.a,
      }),
    ]);
    const scheduler = new DagScheduler(tasks, Object.freeze({ concurrency: 1 }));
    const controller = new AbortController();

    const first = scheduler.run({ signal: controller.signal });
    const second = scheduler.run();
    controller.abort();
    assert.equal(signals[0]?.aborted, true);
    assert.equal(signals[1]?.aborted, false);
    gates[0]!.reject(new Error('first run aborted'));
    gates[1]!.resolve(2);

    const [cancelled, succeeded] = await Promise.all([first, second]);
    assert.equal(cancelled.success, false);
    assert.deepEqual(cancelled.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
    assert.equal(succeeded.success, true);
    assert.deepEqual(succeeded.results.get('b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: 2 });

    const third = scheduler.run();
    gates[2]!.resolve(3);
    assert.deepEqual((await third).results.get('b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: 3 });
    assert.equal(new Set(signals).size, 3);
    assert.deepEqual(tasks[1]?.dependencies, ['a', 'a']);
  });
});
