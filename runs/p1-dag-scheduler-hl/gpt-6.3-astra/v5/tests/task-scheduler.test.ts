import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler, type Task, type TaskEvent } from '../src/index.ts';

function gate() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

describe('Retries and lifecycle events', () => {
  it('keeps a new subscription when the old unsubscribe is called again', async () => {
    const scheduler = new TaskScheduler([{ id: 'a', run: () => 1 }]);
    const events: string[] = [];
    const listener = (event: TaskEvent) => events.push(event.type);
    const unsubscribe = scheduler.subscribe(listener);
    unsubscribe();
    scheduler.subscribe(listener);
    unsubscribe();

    await scheduler.run();
    assert.deepEqual(events, ['start', 'complete']);
  });

  it('emits synchronous notifications around attempts and supports idempotent unsubscribe', async () => {
    const error = new Error('transient');
    const trace: (TaskEvent | string)[] = [];
    const scheduler = new TaskScheduler([{
      id: 'a', retry: { maxRetries: 1 },
      run({ taskId, attempt }) {
        trace.push(taskId + attempt);
        if (attempt === 1) {
          throw error;
        }
        return 42;
      },
    }]);
    const unsubscribe = scheduler.subscribe(event => trace.push(event));

    const result = await scheduler.run();
    assert.deepEqual(result.results.get('a'), {
      taskId: 'a', status: 'succeeded', attempts: 2, output: 42,
    });
    assert.deepEqual(trace, [
      { type: 'start', taskId: 'a', attempt: 1 }, 'a1',
      { type: 'retry', taskId: 'a', attempt: 1, error },
      { type: 'start', taskId: 'a', attempt: 2 }, 'a2',
      { type: 'complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);

    unsubscribe();
    unsubscribe();
    trace.length = 0;
    await scheduler.run();
    assert.deepEqual(trace, ['a1', 'a2']);
  });

  it('holds the slot throughout the retry delay', async () => {
    const starts: number[] = [];
    const scheduler = new TaskScheduler([
      {
        id: 'a', retry: { maxRetries: 1, delayMs: 20 },
        run({ attempt }) {
          starts.push(performance.now());
          if (attempt === 1) {
            throw new Error('retry');
          }
        },
      },
      { id: 'b', run: () => starts.push(performance.now()) },
    ], { concurrency: 1 });

    const result = await scheduler.run();
    assert.deepEqual(result.completionOrder, ['a', 'b']);
    assert.ok(starts[1]! - starts[0]! >= 18);
  });

  it('interrupts a pending retry delay without another invocation', async () => {
    const controller = new AbortController();
    const scheduler = new TaskScheduler([{
      id: 'a', retry: { maxRetries: 1, delayMs: 1000 },
      run() { throw new Error('retry'); },
    }]);
    scheduler.subscribe(event => {
      if (event.type === 'retry') {
        setTimeout(() => controller.abort(), 0);
      }
    });

    const start = performance.now();
    const result = await scheduler.run({ signal: controller.signal });
    assert.ok(performance.now() - start < 500);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(result.completionOrder, []);
  });
});

describe('Failure modes', () => {
  it('aborts in-flight work after exhaustion and waits for normal and rejecting tasks', async () => {
    const aborted = gate();
    const finish = gate();
    const error = new Error('final failure');
    const scheduler = new TaskScheduler([
      { id: 'a', run: async ({ signal }) => {
        signal.addEventListener('abort', aborted.release);
        await finish.promise;
        return 1;
      } },
      { id: 'b', run: async ({ signal }) => {
        await finish.promise;
        if (signal.aborted) {
          throw new Error('aborted');
        }
      } },
      { id: 'c', retry: { maxRetries: 2 }, run: async () => { throw error; } },
      { id: 'd', run: () => 4 },
    ], { concurrency: 3 });
    const completions: TaskEvent[] = [];
    scheduler.subscribe(event => {
      if (event.type === 'complete') {
        completions.push(event);
      }
    });

    let settled = false;
    const pending = scheduler.run();
    pending.then(() => { settled = true; });
    await aborted.promise;
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(settled, false);
    finish.release();

    const result = await pending;
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['c', 'a']);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: 1 });
    assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
    assert.deepEqual(result.results.get('c'), { taskId: 'c', status: 'failed', attempts: 3, error });
    assert.deepEqual(result.results.get('d'), { taskId: 'd', status: 'cancelled', attempts: 0 });
    assert.equal(completions.length, 4);
    for (const { taskId, status, attempts } of result.results.values()) {
      assert.ok(completions.some(event => event.type === 'complete' &&
        event.taskId === taskId && event.status === status && event.attempts === attempts));
    }
  });

  it('skips descendants and continues independent branches', async () => {
    const scheduler = new TaskScheduler([
      { id: 'a', run() { throw new Error('failed'); } },
      { id: 'b', dependencies: ['a'], run: () => 2 },
      { id: 'c', dependencies: ['b', 'd'], run: () => 3 },
      { id: 'd', run: ({ signal }) => signal.aborted },
      { id: 'e', dependencies: ['d'], run: () => 5 },
    ], { failureMode: 'continue-on-error', concurrency: 1 });

    const result = await scheduler.run();
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['a', 'd', 'e']);
    for (const taskId of ['b', 'c']) {
      assert.deepEqual(result.results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
    }
    assert.deepEqual(result.results.get('d'), { taskId: 'd', status: 'succeeded', attempts: 1, output: false });
    assert.equal(result.results.get('e')?.status, 'succeeded');
  });
});

describe('External cancellation', () => {
  const sources = [
    { name: 'scheduler', configure: (signal: AbortSignal) => ({ options: { signal }, runOptions: {} }) },
    { name: 'run', configure: (signal: AbortSignal) => ({ options: {}, runOptions: { signal } }) },
  ];
  for (const { name, configure } of sources) {
    describe(name, () => {
      it('starts no tasks when already aborted', async () => {
        const { options, runOptions } = configure(AbortSignal.abort());
        const calls: string[] = [];
        const scheduler = new TaskScheduler([{ id: 'a', run: () => calls.push('a') }], options);

        const result = await scheduler.run(runOptions);
        assert.deepEqual(calls, []);
        assert.equal(result.success, false);
        assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'cancelled', attempts: 0 });
      });

      it('signals active tasks and cancels queued work', async () => {
        const controller = new AbortController();
        const { options, runOptions } = configure(controller.signal);
        const started = gate();
        const finish = gate();
        const tasks: Task[] = [
          { id: 'a', run: async ({ signal }) => {
            started.release();
            await finish.promise;
            return signal.aborted;
          } },
          { id: 'b', run: () => 2 },
        ];
        const scheduler = new TaskScheduler(tasks, { ...options, concurrency: 1 });

        const pending = scheduler.run(runOptions);
        await started.promise;
        controller.abort();
        finish.release();

        const result = await pending;
        assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: true });
        assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
        assert.deepEqual(result.completionOrder, ['a']);
      });
    });
  }
});

describe('TaskScheduler execution', () => {
  it('succeeds with an empty graph', async () => {
    const result = await new TaskScheduler([]).run();
    assert.equal(result.success, true);
    assert.equal(result.results.size, 0);
    assert.deepEqual(result.completionOrder, []);
  });

  it('passes only the preceding output along a chain', async () => {
    const scheduler = new TaskScheduler([
      { id: 'c', dependencies: ['b'], run: ({ outputs }) => ({
        entries: [...outputs], hasSetter: 'set' in outputs,
      }) },
      { id: 'b', dependencies: ['a'], run: async ({ outputs }) => Number(outputs.get('a')) + 1 },
      { id: 'a', run: ({ outputs }) => outputs.size },
    ]);

    const result = await scheduler.run();
    assert.equal(result.success, true);
    assert.deepEqual(result.completionOrder, ['a', 'b', 'c']);
    assert.deepEqual(result.results.get('c'), {
      taskId: 'c', status: 'succeeded', attempts: 1,
      output: { entries: [['b', 1]], hasSetter: false },
    });
  });

  it('joins a diamond once and excludes unrelated and transitive outputs', async () => {
    const scheduler = new TaskScheduler([
      { id: 'other', run: () => 0 },
      { id: 'root', run: () => 1 },
      { id: 'left', dependencies: ['root'], run: ({ outputs }) => outputs.get('root') },
      { id: 'right', dependencies: ['root', 'root'], run: ({ outputs }) => outputs.size + 1 },
      { id: 'join', dependencies: ['left', 'right', 'left'], run: ({ outputs }) => new Map(outputs) },
    ]);

    const result = await scheduler.run();
    assert.deepEqual(result.results.get('join'), {
      taskId: 'join', status: 'succeeded', attempts: 1,
      output: new Map([['left', 1], ['right', 2]]),
    });
  });

  it('starts every ready branch by default and waits for the last one before joining', async () => {
    const branches = ['a', 'b', 'c', 'd'];
    const gates = branches.map(() => gate());
    const started: string[] = [];
    const scheduler = new TaskScheduler([
      ...branches.map((id, idx) => ({
        id, run: async () => {
          started.push(id);
          await gates[idx]!.promise;
          return id;
        },
      })),
      { id: 'join', dependencies: branches, run: ({ outputs }) => new Set(outputs.values()) },
    ]);

    const pending = scheduler.run();
    await Promise.resolve();
    assert.deepEqual(started, branches);
    for (const branch of gates.reverse()) {
      branch.release();
    }

    const result = await pending;
    assert.deepEqual(result.completionOrder, ['d', 'c', 'b', 'a', 'join']);
    assert.deepEqual(result.results.get('join'), {
      taskId: 'join', status: 'succeeded', attempts: 1, output: new Set(branches),
    });
  });

  it('uses the smallest ready ID for each available slot', async () => {
    const started: string[] = [];
    const run = ({ taskId }: { taskId: string }) => started.push(taskId);
    const scheduler = new TaskScheduler([
      { id: 'z', run }, { id: 'a', dependencies: ['b'], run }, { id: 'b', run },
    ], { concurrency: 1 });

    await scheduler.run();
    assert.deepEqual(started, ['b', 'a', 'z']);
  });

  it('bounds active work across multiple waves of tasks', async () => {
    let activeCount = 0;
    let peakCount = 0;
    const tasks = Array.from({ length: 8 }, (_, idx) => ({
      id: String(idx),
      async run() {
        activeCount++;
        peakCount = Math.max(activeCount, peakCount);
        await Promise.resolve();
        activeCount--;
      },
    }));

    const result = await new TaskScheduler(tasks, { concurrency: 3 }).run();
    assert.equal(result.success, true);
    assert.equal(peakCount, 3);
  });

  it('isolates repeated runs and leaves frozen definitions intact', async () => {
    let count = 0;
    const tasks = Object.freeze([
      Object.freeze({ id: 'a', run: () => ++count }),
      Object.freeze({ id: 'b', dependencies: Object.freeze(['a', 'a']), run: () => 0 }),
    ]);
    const scheduler = new TaskScheduler(tasks);

    const first = await scheduler.run();
    const second = await scheduler.run();
    assert.deepEqual(first.results.get('a'), {
      taskId: 'a', status: 'succeeded', attempts: 1, output: 1,
    });
    assert.deepEqual(second.results.get('a'), {
      taskId: 'a', status: 'succeeded', attempts: 1, output: 2,
    });
    assert.deepEqual(second.completionOrder, ['a', 'b']);
    assert.notEqual(first.completionOrder, second.completionOrder);
  });
});
