import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler, type Task, type TaskEvent } from '../src/index.ts';

describe('Task outputs', () => {
  it('succeeds with empty results for an empty graph', async () => {
    const run = await new TaskScheduler([]).run();
    assert.equal(run.success, true);
    assert.equal(run.results.size, 0);
    assert.deepEqual(run.completionOrder, []);
  });

  it('passes only the immediate output along a chain and deduplicates edges', async () => {
    const scheduler = new TaskScheduler([
      { id: 'first', run: () => 1 },
      { id: 'second', dependencies: ['first', 'first'], run: async ctx => ctx.outputs.get('first') },
      {
        id: 'last',
        dependencies: ['second'],
        run({ outputs }) {
          assert.equal('set' in outputs, false);
          return [...outputs];
        },
      },
    ]);

    const run = await scheduler.run();
    assert.equal(run.success, true);
    assert.deepEqual(run.completionOrder, ['first', 'second', 'last']);
    assert.deepEqual(run.results.get('last'), {
      taskId: 'last', attempts: 1, status: 'succeeded', output: [['second', 1]],
    });
  });

  it('isolates sibling inputs in a diamond and joins all branches', async () => {
    const branchIds = ['left', 'right'];
    const branches: Task[] = branchIds.map(id => ({
      id,
      dependencies: ['root'],
      run: ctx => [ctx.taskId, ...ctx.outputs],
    }));
    const scheduler = new TaskScheduler([
      { id: 'root', run: () => undefined },
      ...branches,
      { id: 'join', dependencies: branchIds, run: ctx => new Map(ctx.outputs) },
    ]);

    const run = await scheduler.run();
    const join = run.results.get('join');
    assert.ok(join?.status === 'succeeded');
    assert.deepEqual(join.output, new Map([
      ['left', ['left', ['root', undefined]]],
      ['right', ['right', ['root', undefined]]],
    ]));
  });

  it('keeps concurrent runs of frozen task definitions independent', async () => {
    let count = 0;
    const tasks = Object.freeze([
      Object.freeze({ id: 'source', run: () => ++count }),
      Object.freeze<Task>({
        id: 'copy', dependencies: Object.freeze(['source']), run: ctx => ctx.outputs.get('source'),
      }),
    ]);
    const scheduler = new TaskScheduler(tasks);

    const runs = await Promise.all([scheduler.run(), scheduler.run()]);
    const outputs = runs.map(run => {
      const copy = run.results.get('copy');
      assert.ok(copy?.status === 'succeeded');
      assert.equal(copy.attempts, 1);
      return copy.output;
    });
    assert.deepEqual(outputs, [1, 2]);
  });
});

describe('Task concurrency', () => {
  it('limits a fan-out and waits for every branch before fan-in', async () => {
    let activeCount = 0;
    let peakCount = 0;
    const branchIds = ['a', 'b', 'c', 'd', 'e'];
    const branches: Task[] = branchIds.map(id => ({
      id,
      dependencies: ['root'],
      async run() {
        activeCount++;
        peakCount = Math.max(peakCount, activeCount);
        await Promise.resolve();
        activeCount--;
        return id;
      },
    }));
    const scheduler = new TaskScheduler([
      { id: 'root', run: () => true },
      ...branches,
      { id: 'join', dependencies: branchIds, run: ctx => [...ctx.outputs.values()].sort() },
    ], { concurrency: 2 });

    const run = await scheduler.run();
    assert.equal(peakCount, 2);
    const join = run.results.get('join');
    assert.ok(join?.status === 'succeeded');
    assert.deepEqual(join.output, branchIds);
  });

  it('holds the slot for the retry delay', async () => {
    const invocations: string[] = [];
    const attemptTimes: number[] = [];
    const scheduler = new TaskScheduler([
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 20 },
        run({ attempt }) {
          invocations.push('a');
          attemptTimes.push(performance.now());
          if (attempt === 1) {
            throw new Error('retry');
          }
        },
      },
      { id: 'b', run: () => invocations.push('b') },
    ], { concurrency: 1 });

    await scheduler.run();
    assert.deepEqual(invocations, ['a', 'a', 'b']);
    assert.ok(attemptTimes[1]! - attemptTimes[0]! >= 18);
  });
});

describe('Retries and notifications', () => {
  it('notifies synchronously around attempts and supports idempotent unsubscribe', async () => {
    const events: (TaskEvent | string)[] = [];
    const error = new Error('transient');
    const scheduler = new TaskScheduler([{
      id: 'a',
      retry: { maxRetries: 1 },
      async run({ attempt }) {
        events.push('invoke');
        if (attempt === 1) {
          throw error;
        }
        return 42;
      },
    }]);
    const unsubscribe = scheduler.subscribe(event => events.push(event));

    const run = await scheduler.run();
    assert.deepEqual(run.results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 2, output: 42 });
    assert.deepEqual(events, [
      { type: 'start', taskId: 'a', attempt: 1 },
      'invoke',
      { type: 'retry', taskId: 'a', attempt: 1, error },
      { type: 'start', taskId: 'a', attempt: 2 },
      'invoke',
      { type: 'complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);

    unsubscribe();
    unsubscribe();
    events.length = 0;
    await scheduler.run();
    assert.deepEqual(events, ['invoke', 'invoke']);
  });

  it('keeps the last failure after exhausting retries', async () => {
    const scheduler = new TaskScheduler([{
      id: 'a',
      retry: { maxRetries: 2 },
      run({ attempt }) {
        throw new Error(`failure ${attempt}`);
      },
    }]);

    const run = await scheduler.run();
    const result = run.results.get('a');
    assert.ok(result?.status === 'failed');
    assert.equal(result.attempts, 3);
    assert.ok(result.error instanceof Error);
    assert.equal(result.error.message, 'failure 3');
    assert.deepEqual(run.completionOrder, ['a']);
  });
});
