import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Graph execution and dependency outputs', () => {
  it('succeeds immediately for an empty task graph', async () => {
    const scheduler = new DagScheduler([]);
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(summary.results.size, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  it('executes linear graphs and exposes only direct dependency outputs as read-only', async () => {
    const observedKeys: Record<string, string[]> = {};
    const frozenChecks: Record<string, boolean> = {};

    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        run: (ctx) => {
          observedKeys.a = Object.keys(ctx.dependencies);
          frozenChecks.a = Object.isFrozen(ctx.dependencies);

          return 10;
        },
      },
      {
        id: 'b',
        dependencies: ['a'],
        run: async (ctx) => {
          observedKeys.b = Object.keys(ctx.dependencies);
          frozenChecks.b = Object.isFrozen(ctx.dependencies);

          return (ctx.dependencies.a as number) * 2;
        },
      },
      {
        id: 'c',
        dependencies: ['b'],
        run: (ctx) => {
          observedKeys.c = Object.keys(ctx.dependencies);
          frozenChecks.c = Object.isFrozen(ctx.dependencies);

          assert.equal('a' in ctx.dependencies, false);

          return (ctx.dependencies.b as number) + 5;
        },
      },
    ];

    const summary = await new DagScheduler(tasks).run();

    assert.equal(summary.success, true);
    assert.deepEqual(summary.completionOrder, ['a', 'b', 'c']);
    assert.equal(summary.results.get('c')?.output, 25);
    assert.deepEqual(observedKeys, { a: [], b: ['a'], c: ['b'] });
    assert.deepEqual(frozenChecks, { a: true, b: true, c: true });
  });

  it('executes diamond and fan-out/fan-in graphs and deduplicates repeated dependencies', async () => {
    let rootInvocations = 0;

    const tasks: TaskDefinition[] = [
      {
        id: 'root',
        run: () => {
          rootInvocations += 1;

          return 'seed';
        },
      },
      {
        id: 'unrelated',
        run: () => 'noise',
      },
      {
        id: 'left',
        dependencies: ['root', 'root'],
        run: async (ctx) => {
          await sleep(15);

          return `${ctx.dependencies.root as string}-L`;
        },
      },
      {
        id: 'right',
        dependencies: ['root'],
        run: async (ctx) => {
          await sleep(5);

          return `${ctx.dependencies.root as string}-R`;
        },
      },
      {
        id: 'join',
        dependencies: ['left', 'right', 'left'],
        run: (ctx) => {
          assert.deepEqual(Object.keys(ctx.dependencies).sort(), ['left', 'right']);
          assert.equal('root' in ctx.dependencies, false);
          assert.equal('unrelated' in ctx.dependencies, false);

          return `${ctx.dependencies.left as string}+${ctx.dependencies.right as string}`;
        },
      },
    ];

    const summary = await new DagScheduler(tasks).run();

    assert.equal(summary.success, true);
    assert.equal(rootInvocations, 1);
    assert.equal(summary.results.get('join')?.output, 'seed-L+seed-R');
    assert.equal(summary.completionOrder.indexOf('root') < summary.completionOrder.indexOf('left'), true);
    assert.equal(summary.completionOrder.indexOf('root') < summary.completionOrder.indexOf('right'), true);
    assert.equal(summary.completionOrder.indexOf('left') < summary.completionOrder.indexOf('join'), true);
    assert.equal(summary.completionOrder.indexOf('right') < summary.completionOrder.indexOf('join'), true);
  });
});

describe('Concurrency and deterministic dispatch', () => {
  it('enforces finite concurrency limits including during retry delays', async () => {
    let active = 0;
    let peakActive = 0;
    let flakeyInRetryWindow = false;
    let maxActiveDuringRetryWindow = 0;

    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 40 },
        run: async (ctx) => {
          if (ctx.attempt === 1) {
            active += 1;
            peakActive = Math.max(peakActive, active);
            flakeyInRetryWindow = true;
            await sleep(5);
            throw new Error('transient');
          }

          flakeyInRetryWindow = false;
          await sleep(5);
          active -= 1;

          return 'a-ok';
        },
      },
      {
        id: 'b',
        run: async () => {
          active += 1;
          peakActive = Math.max(peakActive, active);

          if (flakeyInRetryWindow) {
            maxActiveDuringRetryWindow = Math.max(maxActiveDuringRetryWindow, active);
          }

          await sleep(25);
          active -= 1;

          return 'b-ok';
        },
      },
      {
        id: 'c',
        run: async () => {
          active += 1;
          peakActive = Math.max(peakActive, active);

          if (flakeyInRetryWindow) {
            maxActiveDuringRetryWindow = Math.max(maxActiveDuringRetryWindow, active);
          }

          await sleep(25);
          active -= 1;

          return 'c-ok';
        },
      },
      {
        id: 'd',
        run: async () => {
          active += 1;
          peakActive = Math.max(peakActive, active);

          if (flakeyInRetryWindow) {
            maxActiveDuringRetryWindow = Math.max(maxActiveDuringRetryWindow, active);
          }

          await sleep(10);
          active -= 1;

          return 'd-ok';
        },
      },
    ];

    const summary = await new DagScheduler(tasks, { concurrency: 2 }).run();

    assert.equal(summary.success, true);
    assert.equal(peakActive, 2);
    assert.ok(maxActiveDuringRetryWindow <= 2);
  });

  it('dispatches ready tasks in lexicographical ID order', async () => {
    const startOrder: string[] = [];

    const tasks: TaskDefinition[] = ['d', 'b', 'a', 'c'].map((id) => ({
      id,
      run: async () => {
        startOrder.push(id);
        await sleep(5);

        return id;
      },
    }));

    const summary = await new DagScheduler(tasks, { concurrency: 1 }).run();

    assert.equal(summary.success, true);
    assert.deepEqual(startOrder, ['a', 'b', 'c', 'd']);
  });
});

describe('Reusability', () => {
  it('supports multiple independent runs without mutating original task definitions', async () => {
    let runCounter = 0;
    const originalDeps = ['a', 'a'];
    const originalRetry = { maxRetries: 1 };

    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        run: () => {
          runCounter += 1;

          return runCounter;
        },
      },
      {
        id: 'b',
        dependencies: originalDeps,
        retry: originalRetry,
        run: (ctx) => (ctx.dependencies.a as number) * 10,
      },
    ];

    const scheduler = new DagScheduler(tasks);
    const first = await scheduler.run();
    const second = await scheduler.run();

    assert.equal(first.success, true);
    assert.equal(second.success, true);
    assert.equal(first.results.get('a')?.output, 1);
    assert.equal(first.results.get('b')?.output, 10);
    assert.equal(second.results.get('a')?.output, 2);
    assert.equal(second.results.get('b')?.output, 20);
    assert.deepEqual(originalDeps, ['a', 'a']);
    assert.deepEqual(originalRetry, { maxRetries: 1 });
  });
});
