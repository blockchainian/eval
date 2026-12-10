import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler } from '../src/index.ts';
import type { Task } from '../src/index.ts';
import { gate } from './gates.ts';

describe('dependency outputs', () => {
  it('succeeds with an empty graph, including when pre-aborted', async () => {
    const scheduler = new TaskScheduler([]);
    const expected = { success: true, results: new Map(), completionOrder: [] };

    assert.deepEqual(await scheduler.run(), expected);
    assert.deepEqual(await scheduler.run({ signal: AbortSignal.abort() }), expected);
  });

  it('passes direct outputs only along a linear graph', async () => {
    const scheduler = new TaskScheduler([
      {
        id: 'c',
        dependencies: ['b'],
        run: ({ dependencyOutputs }) => {
          assert.deepEqual(Object.keys(dependencyOutputs), ['b']);
          return dependencyOutputs.b;
        },
      },
      {
        id: 'b',
        dependencies: ['a', 'a'],
        run: async ({ taskId, attempt, dependencyOutputs }) => {
          assert.equal(taskId, 'b');
          assert.equal(attempt, 1);
          assert.deepEqual(Object.keys(dependencyOutputs), ['a']);
          assert.equal(Object.isFrozen(dependencyOutputs), true);
          return Number(dependencyOutputs.a) * 2;
        },
      },
      { id: 'a', run: () => 21 },
    ]);

    const summary = await scheduler.run();
    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['a', 'b', 'c']);
    assert.deepEqual(summary.results.get('c'), { taskId: 'c', status: 'succeeded', attempts: 1, output: 42 });
  });

  it('passes both sides of a diamond and excludes the shared upstream task', async () => {
    const scheduler = new TaskScheduler([
      { id: 'root', run: () => 2 },
      { id: 'left', dependencies: ['root'], run: ({ dependencyOutputs }) => Number(dependencyOutputs.root) + 1 },
      { id: 'right', dependencies: ['root'], run: ({ dependencyOutputs }) => Number(dependencyOutputs.root) * 3 },
      { id: 'unrelated', run: () => 99 },
      { id: 'merge', dependencies: ['right', 'left'], run: ({ dependencyOutputs }) => ({ ...dependencyOutputs }) },
    ]);

    const summary = await scheduler.run();
    assert.equal(summary.success, true);
    assert.deepEqual(summary.results.get('merge'), {
      taskId: 'merge', status: 'succeeded', attempts: 1, output: { left: 3, right: 6 },
    });
  });

  it('waits for all fan-out tasks before fan-in and preserves undefined outputs', async () => {
    const last = gate();
    const early = gate();
    const tasks: Task[] = [
      { id: 'root', run: () => 'root output' },
      ...['__proto__', 'b', 'c'].map((id): Task => ({
        id,
        dependencies: ['root'],
        run: async ({ dependencyOutputs }) => {
          assert.equal(dependencyOutputs.root, 'root output');
          if (id === 'c') {
            await last.promise;
            return undefined;
          }
          return id;
        },
      })),
      {
        id: 'join',
        dependencies: ['__proto__', 'b', 'c', 'c'],
        run: ({ dependencyOutputs }) => {
          assert.deepEqual(Object.keys(dependencyOutputs), ['__proto__', 'b', 'c']);
          assert.equal(dependencyOutputs['__proto__'], '__proto__');
          assert.equal(dependencyOutputs.c, undefined);
        },
      },
    ];
    const starts: string[] = [];
    const scheduler = new TaskScheduler(tasks);
    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        starts.push(event.taskId);
      }
      if (event.type === 'completion' && event.taskId === 'b') {
        early.release();
      }
    });

    const run = scheduler.run();
    await early.promise;
    assert.deepEqual(starts, ['root', '__proto__', 'b', 'c']);

    last.release();
    const summary = await run;
    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['root', '__proto__', 'b', 'c', 'join']);
  });
});

describe('dispatch', () => {
  it('records synchronous completion before dispatching the next ready task', async () => {
    const scheduler = new TaskScheduler([
      { id: 'z', run: () => { throw new Error('failed'); } },
      { id: 'b', dependencies: ['a'], run: () => 2 },
      { id: 'a', run: () => ({ value: 1 }) },
    ]);
    const starts: string[] = [];
    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        starts.push(event.taskId);
      }
    });

    const summary = await scheduler.run();
    assert.deepEqual(starts, ['a', 'b', 'z']);
    assert.deepEqual(summary.completionOrder, ['a', 'b', 'z']);
  });

  it('fills available slots in lexical order and refills as dependencies finish', async () => {
    const first = gate();
    const second = gate();
    const fourStarted = gate();
    const starts: string[] = [];
    let active = 0;
    let peak = 0;

    const tasks: Task[] = ['z', 'b', 'a', 'A'].map((id) => ({
      id,
      dependencies: id === 'A' ? ['a'] : [],
      run: async () => {
        starts.push(id);
        active++;
        peak = Math.max(peak, active);
        if (id === 'a') {
          await first.promise;
        }
        if (id === 'b') {
          await second.promise;
        }
        if (id === 'z') {
          fourStarted.release();
        }
        active--;
      },
    }));

    const run = new TaskScheduler(tasks, { concurrency: 2 }).run();
    assert.deepEqual(starts, ['a', 'b']);

    first.release();
    await fourStarted.promise;
    assert.deepEqual(starts, ['a', 'b', 'A', 'z']);
    assert.equal(peak, 2);

    second.release();
    assert.deepEqual((await run).completionOrder, ['a', 'A', 'z', 'b']);
  });
});

describe('reuse', () => {
  it('keeps overlapping and subsequent runs independent without changing definitions', async () => {
    const release = gate();
    const tasks = Object.freeze([
      Object.freeze({ id: 'a', run: async () => { await release.promise; return 7; } }),
      Object.freeze({ id: 'b', dependencies: Object.freeze(['a', 'a']), run: () => 8 }),
    ] as const);
    const scheduler = new TaskScheduler(tasks);
    const controller = new AbortController();

    const cancelled = scheduler.run({ signal: controller.signal });
    const other = scheduler.run();
    controller.abort();
    release.release();

    const first = await cancelled;
    const second = await other;
    const third = await scheduler.run();
    assert.equal(first.results.get('a')?.status, 'succeeded');
    assert.deepEqual(first.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
    assert.equal(second.success, true);
    assert.deepEqual(second, third);
    assert.deepEqual(tasks[1]?.dependencies, ['a', 'a']);
  });
});
