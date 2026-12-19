import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

describe('Task graph execution', () => {
  it('succeeds immediately for an empty graph', async () => {
    const scheduler = new DagScheduler([]);
    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  it('executes a linear chain and exposes direct-only read-only dependency outputs', async () => {
    const observedKeys: Record<string, string[]> = {};
    let mutationThrew = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'step-1',
        run: (ctx) => {
          observedKeys[ctx.taskId] = Object.keys(ctx.dependencies);
          assert.equal(ctx.attempt, 1);
          assert.equal(ctx.signal.aborted, false);
          return 10;
        },
      },
      {
        id: 'step-2',
        dependencies: ['step-1'],
        run: async (ctx) => {
          observedKeys[ctx.taskId] = Object.keys(ctx.dependencies);
          assert.deepEqual(ctx.dependencies, { 'step-1': 10 });
          try {
            (ctx.dependencies as Record<string, unknown>)['step-1'] = 999;
          } catch {
            mutationThrew = true;
          }
          return (ctx.dependencies['step-1'] as number) * 2;
        },
      },
      {
        id: 'step-3',
        dependencies: ['step-2'],
        run: (ctx) => {
          observedKeys[ctx.taskId] = Object.keys(ctx.dependencies);
          assert.equal('step-1' in ctx.dependencies, false);
          assert.deepEqual(ctx.dependencies, { 'step-2': 20 });
          return (ctx.dependencies['step-2'] as number) + 5;
        },
      },
    ];

    const summary = await new DagScheduler(tasks).run();

    assert.equal(summary.succeeded, true);
    assert.equal(mutationThrew, true);
    assert.deepEqual(observedKeys, {
      'step-1': [],
      'step-2': ['step-1'],
      'step-3': ['step-2'],
    });
    assert.deepEqual(summary.completionOrder, ['step-1', 'step-2', 'step-3']);
    assert.deepEqual(summary.results.get('step-3'), {
      taskId: 'step-3',
      status: 'succeeded',
      attempts: 1,
      output: 25,
    });
  });

  it('executes a diamond graph and deduplicates repeated dependencies', async () => {
    let joinCalls = 0;

    const tasks: TaskDefinition[] = [
      { id: 'root', run: () => 2 },
      {
        id: 'left',
        dependencies: ['root', 'root'],
        run: async (ctx) => (ctx.dependencies['root'] as number) + 3,
      },
      {
        id: 'right',
        dependencies: ['root'],
        run: async (ctx) => (ctx.dependencies['root'] as number) * 10,
      },
      {
        id: 'join',
        dependencies: ['left', 'right', 'left', 'right'],
        run: (ctx) => {
          joinCalls += 1;
          assert.deepEqual(Object.keys(ctx.dependencies).sort(), [
            'left',
            'right',
          ]);
          assert.equal('root' in ctx.dependencies, false);
          return (
            (ctx.dependencies['left'] as number) +
            (ctx.dependencies['right'] as number)
          );
        },
      },
    ];

    const summary = await new DagScheduler(tasks).run();

    assert.equal(summary.succeeded, true);
    assert.equal(joinCalls, 1);
    assert.equal(summary.results.get('join')?.output, 25);
    assert.equal(summary.completionOrder[0], 'root');
    assert.equal(summary.completionOrder[3], 'join');
  });

  it('executes a fan-out / fan-in graph with unrelated tasks excluded from dependencies', async () => {
    const tasks: TaskDefinition[] = [
      { id: 'unrelated', run: () => 'secret' },
      { id: 'seed', run: () => 'base' },
      {
        id: 'w1',
        dependencies: ['seed'],
        run: (ctx) => `${String(ctx.dependencies['seed'])}-1`,
      },
      {
        id: 'w2',
        dependencies: ['seed'],
        run: (ctx) => `${String(ctx.dependencies['seed'])}-2`,
      },
      {
        id: 'w3',
        dependencies: ['seed'],
        run: (ctx) => `${String(ctx.dependencies['seed'])}-3`,
      },
      {
        id: 'collect',
        dependencies: ['w1', 'w2', 'w3'],
        run: (ctx) => {
          assert.equal('seed' in ctx.dependencies, false);
          assert.equal('unrelated' in ctx.dependencies, false);
          return [
            ctx.dependencies['w1'],
            ctx.dependencies['w2'],
            ctx.dependencies['w3'],
          ];
        },
      },
    ];

    const summary = await new DagScheduler(tasks).run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.results.get('collect')?.output, [
      'base-1',
      'base-2',
      'base-3',
    ]);
  });

  it('supports independent repeated and concurrent runs without mutating original definitions', async () => {
    let counter = 0;
    const rawDeps = ['a'];
    const rawTasks: TaskDefinition[] = [
      {
        id: 'a',
        run: async () => {
          counter += 1;
          return counter;
        },
      },
      {
        id: 'b',
        dependencies: rawDeps,
        run: (ctx) => (ctx.dependencies['a'] as number) * 100,
      },
    ];

    const scheduler = new DagScheduler(rawTasks);

    rawDeps.push('nonexistent');
    rawTasks.push({ id: 'injected', run: () => 'bad' });

    const [run1, run2] = await Promise.all([scheduler.run(), scheduler.run()]);
    const run3 = await scheduler.run();

    assert.equal(run1.succeeded, true);
    assert.equal(run2.succeeded, true);
    assert.equal(run3.succeeded, true);

    assert.equal(run1.results.size, 2);
    assert.equal(run2.results.size, 2);
    assert.equal(run3.results.size, 2);

    const aValues = new Set([
      run1.results.get('a')?.output,
      run2.results.get('a')?.output,
      run3.results.get('a')?.output,
    ]);
    assert.equal(aValues.size, 3);
    assert.equal(
      run3.results.get('b')?.output,
      (run3.results.get('a')?.output as number) * 100
    );
  });
});
