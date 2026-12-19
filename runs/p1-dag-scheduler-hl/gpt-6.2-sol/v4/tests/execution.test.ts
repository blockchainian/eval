import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TaskScheduler } from '../src/index.ts';
import type { Task, TaskEvent } from '../src/index.ts';

function latch() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => { open = resolve; });
  return { promise, open };
}

describe('dependency execution', () => {
  it('succeeds with an empty graph even when already aborted', async () => {
    assert.deepEqual(await new TaskScheduler([]).run({ signal: AbortSignal.abort() }), {
      success: true, results: new Map(), completionOrder: [],
    });
  });

  it('exposes only frozen, direct outputs along a linear chain', async () => {
    const rootOutput = { value: 7 };
    const scheduler = new TaskScheduler([
      { id: 'last', dependencies: ['middle'], run: ({ dependencyOutputs }) => {
        assert.deepEqual(Object.keys(dependencyOutputs), ['middle']);
        return dependencyOutputs.middle;
      } },
      { id: '__proto__', run: () => rootOutput },
      { id: 'middle', dependencies: ['__proto__'], run: async ({ dependencyOutputs, taskId, attempt }) => {
        assert.equal(taskId, 'middle');
        assert.equal(attempt, 1);
        assert.ok(Object.isFrozen(dependencyOutputs));
        assert.deepEqual(Object.keys(dependencyOutputs), ['__proto__']);
        assert.equal(dependencyOutputs['__proto__'], rootOutput);
        return undefined;
      } },
    ]);
    const result = await scheduler.run();
    assert.equal(result.success, true);
    assert.deepEqual(result.completionOrder, ['__proto__', 'middle', 'last']);
    assert.deepEqual(result.results.get('last'), {
      taskId: 'last', status: 'succeeded', attempts: 1, output: undefined,
    });
  });

  it('joins a diamond once after both arms, deduplicating dependencies', async () => {
    const left = latch();
    const right = latch();
    const scheduler = new TaskScheduler([
      { id: 'join', dependencies: ['left', 'right', 'left'], run: ({ dependencyOutputs }) => {
        assert.deepEqual({ ...dependencyOutputs }, { left: 2, right: 3 });
        return 5;
      } },
      { id: 'root', run: () => 1 },
      { id: 'left', dependencies: ['root', 'root'], run: async ({ dependencyOutputs }) => {
        assert.deepEqual({ ...dependencyOutputs }, { root: 1 });
        await left.promise;
        return 2;
      } },
      { id: 'right', dependencies: ['root'], run: async () => {
        await right.promise;
        return 3;
      } },
    ]);
    const starts: string[] = [];
    const rightCompleted = latch();
    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        starts.push(event.taskId);
      }
      if (event.type === 'completion' && event.taskId === 'right') {
        rightCompleted.open();
      }
    });
    const run = scheduler.run();
    assert.deepEqual(starts, ['root', 'left', 'right']);
    right.open();
    await rightCompleted.promise;
    assert.deepEqual(starts, ['root', 'left', 'right']);
    left.open();
    const result = await run;
    assert.deepEqual(result.completionOrder, ['root', 'right', 'left', 'join']);
    assert.deepEqual(result.results.get('join'), {
      taskId: 'join', status: 'succeeded', attempts: 1, output: 5,
    });
  });

  it('passes only the selected branch outputs in a wider fan-out and fan-in', async () => {
    const branches = ['a', 'b', 'c'].map((id): Task => ({
      id, dependencies: ['root'], run: ({ dependencyOutputs }) => {
        assert.deepEqual({ ...dependencyOutputs }, { root: 2 });
        return id;
      },
    }));
    const summary = await new TaskScheduler([
      ...branches, { id: 'root', run: () => 2 }, { id: 'unrelated', run: () => true },
      { id: 'join', dependencies: ['a', 'b', 'c'], run: ({ dependencyOutputs }) => {
        assert.deepEqual({ ...dependencyOutputs }, { a: 'a', b: 'b', c: 'c' });
        return Object.values(dependencyOutputs).join('');
      } },
    ]).run();
    assert.equal(summary.success, true);
    assert.deepEqual(summary.results.get('join'), {
      taskId: 'join', status: 'succeeded', attempts: 1, output: 'abc',
    });
  });
});

describe('dispatch', () => {
  it('respects capacity and compares newly ready tasks with queued tasks', async () => {
    const ids = ['z', 'c', 'b', 'a', 'A'];
    const gates = new Map(ids.map((id) => [id, latch()]));
    const started = new Map(ids.map((id) => [id, latch()]));
    const starts: string[] = [];
    let active = 0;
    let peak = 0;
    const scheduler = new TaskScheduler(ids.map((id) => ({
      id, dependencies: id === 'A' ? ['b'] : [],
      run: async () => {
        starts.push(id);
        peak = Math.max(peak, ++active);
        started.get(id)!.open();
        await gates.get(id)!.promise;
        active--;
      },
    })), { concurrency: 2 });

    const run = scheduler.run();
    assert.deepEqual(starts, ['a', 'b']);
    gates.get('b')!.open();
    await started.get('A')!.promise;
    assert.deepEqual(starts, ['a', 'b', 'A']);
    gates.get('A')!.open();
    await started.get('c')!.promise;
    gates.get('c')!.open();
    await started.get('z')!.promise;
    gates.get('z')!.open();
    gates.get('a')!.open();
    assert.equal((await run).success, true);
    assert.deepEqual(starts, ['a', 'b', 'A', 'c', 'z']);
    assert.equal(peak, 2);
  });

  it('counts synchronous completions immediately and adopts promise-like outputs', async () => {
    const summary = await new TaskScheduler([
      { id: 'a', run: () => 1 },
      { id: 'b', run: () => { throw new Error('failed'); } },
      { id: 'c', run: () => ({ then: (resolve: (value: number) => void) => resolve(3) }) },
    ], { failureMode: 'continue-on-error' }).run();
    assert.deepEqual(summary.completionOrder, ['a', 'b', 'c']);
    assert.deepEqual(summary.results.get('c'), {
      taskId: 'c', status: 'succeeded', attempts: 1, output: 3,
    });
  });
});

describe('retries and lifecycle', () => {
  it('keeps a slot through a retry delay and emits events synchronously around each invocation', async () => {
    const error = new Error('first attempt');
    const delayMs = 20;
    let retryAt = 0;
    let nextAttemptAt = 0;
    const trace: (string | TaskEvent)[] = [];
    const scheduler = new TaskScheduler([
      { id: 'a', retry: { maxRetries: 1, delayMs }, run: ({ attempt }) => {
        trace.push(`invoke a:${attempt}`);
        if (attempt === 1) {
          throw error;
        }
        nextAttemptAt = performance.now();
        return 'recovered';
      } },
      { id: 'b', run: () => { trace.push('invoke b'); } },
    ], { concurrency: 1 });
    const unsubscribe = scheduler.subscribe((event) => {
      trace.push(event);
      if (event.type === 'retry') {
        retryAt = performance.now();
      }
    });
    const run = scheduler.run();
    const firstEvents = [
      { type: 'start', taskId: 'a', attempt: 1 }, 'invoke a:1',
      { type: 'retry', taskId: 'a', attempt: 1, error },
    ];
    assert.deepEqual(trace, firstEvents);
    const result = await run;
    assert.ok(nextAttemptAt - retryAt >= delayMs);
    assert.deepEqual(trace, [
      ...firstEvents,
      { type: 'start', taskId: 'a', attempt: 2 }, 'invoke a:2',
      { type: 'completion', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'start', taskId: 'b', attempt: 1 }, 'invoke b',
      { type: 'completion', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
    assert.deepEqual(result.results.get('a'), {
      taskId: 'a', status: 'succeeded', attempts: 2, output: 'recovered',
    });

    unsubscribe();
    unsubscribe();
    const previousEvents = trace.length;
    assert.equal((await scheduler.run()).success, true);
    assert.deepEqual(trace.slice(previousEvents), ['invoke a:1', 'invoke a:2', 'invoke b']);
  });

  it('uses the final rejection after exhausting retries and reports one completion', async () => {
    const errors = [new Error('one'), new Error('two'), new Error('three')];
    const scheduler = new TaskScheduler([{
      id: 'work', retry: { maxRetries: 2 }, run: async ({ attempt }) => {
        throw errors[attempt - 1];
      },
    }]);
    const events: TaskEvent[] = [];
    scheduler.subscribe((event) => events.push(event));
    const result = await scheduler.run();
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['work']);
    assert.deepEqual(result.results.get('work'), {
      taskId: 'work', status: 'failed', attempts: 3, error: errors[2],
    });
    assert.deepEqual(events, [
      { type: 'start', taskId: 'work', attempt: 1 },
      { type: 'retry', taskId: 'work', attempt: 1, error: errors[0] },
      { type: 'start', taskId: 'work', attempt: 2 },
      { type: 'retry', taskId: 'work', attempt: 2, error: errors[1] },
      { type: 'start', taskId: 'work', attempt: 3 },
      { type: 'completion', taskId: 'work', status: 'failed', attempts: 3 },
    ]);
  });
});
