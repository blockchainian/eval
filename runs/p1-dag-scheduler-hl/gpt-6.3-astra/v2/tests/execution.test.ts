import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, type SchedulerEvent, type Task } from '../src/index.ts';

describe('Task execution', () => {
  it('succeeds on an empty graph', async () => {
    const summary = await new Scheduler([]).run();

    assert.equal(summary.success, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  it('passes outputs along a chain independently on each run', async () => {
    let counter = 0;
    const tasks: Task[] = [
      { id: 'source', run: () => ++counter },
      { id: 'double', dependencies: ['source'], run: ({ outputs }) => Number(outputs.get('source')) * 2 },
      { id: 'sink', dependencies: ['double'], run: ({ outputs }) => [...outputs] },
    ];
    for (const task of tasks) {
      Object.freeze(task.dependencies);
      Object.freeze(task);
    }
    const scheduler = new Scheduler(Object.freeze(tasks));

    const first = await scheduler.run();
    const second = await scheduler.run();

    assert.deepEqual(first.results.get('sink')?.output, [['double', 2]]);
    assert.deepEqual(second.results.get('sink')?.output, [['double', 4]]);
    assert.deepEqual(second.completionOrder, ['source', 'double', 'sink']);
  });

  it('joins a diamond with only unique direct outputs and excludes unrelated results', async () => {
    const scheduler = new Scheduler([
      { id: 'extra', run: () => 99 },
      { id: 'root', run: () => 5 },
      { id: 'left', dependencies: ['root'], run: ({ taskId }) => taskId },
      { id: 'right', dependencies: ['root'], run: async () => undefined },
      {
        id: 'join',
        dependencies: ['right', 'left', 'left'],
        run: ({ outputs }) => new Map(outputs),
      },
    ], { concurrency: 1 });

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(summary.results.get('join')?.output, new Map([['left', 'left'], ['right', undefined]]));
    assert.deepEqual(summary.completionOrder, ['extra', 'root', 'left', 'right', 'join']);
  });

  it('fills available slots in ID order and waits for every branch before joining', async () => {
    let active = 0;
    let peak = 0;
    const starts: string[] = [];
    const branches = ['d', 'c', 'a', 'b'];
    const tasks: Task[] = branches.map(id => ({
      id,
      dependencies: ['root'],
      async run() {
        starts.push(id);
        peak = Math.max(peak, ++active);
        await Promise.resolve();
        active--;
        return id;
      },
    }));
    const scheduler = new Scheduler([
      { id: 'root', run: () => 1 },
      ...tasks,
      { id: 'join', dependencies: branches, run: ({ outputs }) => [...outputs.values()].sort() },
    ], { concurrency: 2 });

    const summary = await scheduler.run();

    assert.equal(peak, 2);
    assert.deepEqual(starts, ['a', 'b', 'c', 'd']);
    assert.deepEqual(summary.results.get('join')?.output, starts);
  });
});

describe('Retries and lifecycle events', () => {
  it('announces attempts synchronously, completes once and supports idempotent unsubscribe', async () => {
    const failure = new Error('temporary');
    const timeline: (SchedulerEvent | number)[] = [];
    const scheduler = new Scheduler([{
      id: 'fetch',
      retry: { maxRetries: 1 },
      run({ attempt }) {
        timeline.push(attempt);
        if (attempt === 1) {
          throw failure;
        }
        return 'result';
      },
    }]);
    const unsubscribe = scheduler.subscribe(event => timeline.push(event));

    const summary = await scheduler.run();
    unsubscribe();
    unsubscribe();
    await scheduler.run();

    assert.deepEqual(summary.results.get('fetch'), {
      taskId: 'fetch', status: 'succeeded', attempts: 2, output: 'result',
    });
    assert.deepEqual(timeline, [
      { type: 'start', taskId: 'fetch', attempt: 1 },
      1,
      { type: 'retry', taskId: 'fetch', attempt: 1, error: failure },
      { type: 'start', taskId: 'fetch', attempt: 2 },
      2,
      { type: 'complete', taskId: 'fetch', status: 'succeeded', attempts: 2 },
      1, 2,
    ]);
  });

  it('holds a slot across the retry delay and dispatches newly ready work first', async () => {
    const starts: string[] = [];
    const times: number[] = [];
    const scheduler = new Scheduler([
      { id: 'z', run: () => starts.push('z') },
      { id: 'a', dependencies: ['b'], run: () => starts.push('a') },
      {
        id: 'b',
        retry: { maxRetries: 1, delayMs: 20 },
        run({ attempt }) {
          starts.push('b');
          times.push(performance.now());
          if (attempt === 1) {
            throw new Error('retry');
          }
        },
      },
    ], { concurrency: 1 });

    await scheduler.run();

    assert.deepEqual(starts, ['b', 'b', 'a', 'z']);
    assert.ok(times[1]! - times[0]! >= 18);
  });

  it('reports the final rejection after exhausting retries', async () => {
    const attempts: number[] = [];
    const scheduler = new Scheduler([{
      id: 'fetch',
      retry: { maxRetries: 2 },
      async run({ attempt }) {
        attempts.push(attempt);
        throw new Error(`failed ${attempt}`);
      },
    }]);

    const summary = await scheduler.run();

    assert.deepEqual(attempts, [1, 2, 3]);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.results.get('fetch'), {
      taskId: 'fetch', status: 'failed', attempts: 3, error: new Error('failed 3'),
    });
    assert.deepEqual(summary.completionOrder, ['fetch']);
  });
});
