import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Empty task graph', () => {
  it('succeeds immediately with empty outcomes and completion order', async () => {
    const scheduler = new DagScheduler([]);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.outcomes, {});
    assert.deepEqual(summary.completionOrder, []);
  });
});

describe('Graph topologies and dependency outputs', () => {
  it('passes only direct dependency outputs as a read-only view in a linear chain', async () => {
    let observedKeys: string[] = [];
    let observedTaskId = '';
    let isOutputsFrozen = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'step-1',
        run: () => 10,
      },
      {
        id: 'step-2',
        dependencies: ['step-1'],
        run: async (ctx) => {
          await delay(5);
          return Number(ctx.dependencyOutputs['step-1']) * 2;
        },
      },
      {
        id: 'step-3',
        dependencies: ['step-2'],
        run: (ctx) => {
          observedTaskId = ctx.taskId;
          observedKeys = Object.keys(ctx.dependencyOutputs);
          isOutputsFrozen = Object.isFrozen(ctx.dependencyOutputs);
          return Number(ctx.dependencyOutputs['step-2']) + 5;
        },
      },
    ];
    const scheduler = new DagScheduler(tasks);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(observedTaskId, 'step-3');
    assert.deepEqual(observedKeys, ['step-2']);
    assert.equal(isOutputsFrozen, true);
    assert.deepEqual(summary.completionOrder, ['step-1', 'step-2', 'step-3']);

    const finalOutcome = summary.outcomes['step-3'];
    assert.ok(finalOutcome);
    assert.equal(finalOutcome.status, 'succeeded');
    assert.equal(finalOutcome.attempts, 1);
    assert.equal(finalOutcome.output, 25);
  });

  it('executes a diamond graph and deduplicates repeated dependencies', async () => {
    const observedFinalDeps: Record<string, unknown> = {};

    const tasks: TaskDefinition[] = [
      {
        id: 'root',
        run: () => 'seed',
      },
      {
        id: 'left',
        dependencies: ['root', 'root'],
        run: (ctx) => `${String(ctx.dependencyOutputs['root'])}-L`,
      },
      {
        id: 'right',
        dependencies: ['root'],
        run: (ctx) => `${String(ctx.dependencyOutputs['root'])}-R`,
      },
      {
        id: 'join',
        dependencies: ['left', 'right', 'left'],
        run: (ctx) => {
          Object.assign(observedFinalDeps, ctx.dependencyOutputs);
          return `${String(ctx.dependencyOutputs['left'])}:${String(ctx.dependencyOutputs['right'])}`;
        },
      },
    ];
    const scheduler = new DagScheduler(tasks);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(observedFinalDeps, { left: 'seed-L', right: 'seed-R' });

    const joinOutcome = summary.outcomes['join'];
    assert.ok(joinOutcome);
    assert.equal(joinOutcome.output, 'seed-L:seed-R');
    assert.equal(summary.completionOrder[0], 'root');
    assert.equal(summary.completionOrder[3], 'join');
  });

  it('excludes unrelated task outputs in a fan-out / fan-in graph and records chronological completion', async () => {
    let fanInKeys: string[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'unrelated',
        run: () => 'ignore-me',
      },
      {
        id: 'source',
        run: () => 1,
      },
      {
        id: 'worker-slow',
        dependencies: ['source'],
        run: async (ctx) => {
          await delay(30);
          return Number(ctx.dependencyOutputs['source']) + 10;
        },
      },
      {
        id: 'worker-fast',
        dependencies: ['source'],
        run: async (ctx) => {
          await delay(5);
          return Number(ctx.dependencyOutputs['source']) + 20;
        },
      },
      {
        id: 'sink',
        dependencies: ['worker-slow', 'worker-fast'],
        run: (ctx) => {
          fanInKeys = Object.keys(ctx.dependencyOutputs).sort();
          return (
            Number(ctx.dependencyOutputs['worker-slow']) +
            Number(ctx.dependencyOutputs['worker-fast'])
          );
        },
      },
    ];
    const scheduler = new DagScheduler(tasks);

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(fanInKeys, ['worker-fast', 'worker-slow']);

    const sinkOutcome = summary.outcomes['sink'];
    assert.ok(sinkOutcome);
    assert.equal(sinkOutcome.output, 32);

    const fastIndex = summary.completionOrder.indexOf('worker-fast');
    const slowIndex = summary.completionOrder.indexOf('worker-slow');
    const sinkIndex = summary.completionOrder.indexOf('sink');
    assert.ok(fastIndex >= 0 && slowIndex > fastIndex && sinkIndex > slowIndex);
  });
});

describe('Concurrency limit and deterministic dispatch', () => {
  it('never exceeds the configured concurrency limit', async () => {
    let activeCount = 0;
    let peakActive = 0;

    const tasks: TaskDefinition[] = ['t1', 't2', 't3', 't4', 't5'].map(
      (id) => ({
        id,
        run: async () => {
          activeCount += 1;
          if (activeCount > peakActive) {
            peakActive = activeCount;
          }

          await delay(20);
          activeCount -= 1;
          return id;
        },
      })
    );
    const scheduler = new DagScheduler(tasks, { concurrency: 2 });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(peakActive, 2);
  });

  it('counts tasks waiting in a retry delay against the concurrency limit', async () => {
    let activeBStartedDuringARetry = false;
    let aInRetryDelay = false;

    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 30 },
        run: async (ctx) => {
          if (ctx.attempt === 1) {
            aInRetryDelay = true;
            throw new Error('transient');
          }

          aInRetryDelay = false;
          return 'a-ok';
        },
      },
      {
        id: 'b',
        run: () => {
          if (aInRetryDelay) {
            activeBStartedDuringARetry = true;
          }
          return 'b-ok';
        },
      },
    ];
    const scheduler = new DagScheduler(tasks, { concurrency: 1 });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.equal(activeBStartedDuringARetry, false);
    assert.deepEqual(summary.completionOrder, ['a', 'b']);
  });

  it('dispatches ready tasks in lexicographical ID order', async () => {
    const startOrder: string[] = [];

    const tasks: TaskDefinition[] = ['c', 'a', 'd', 'b'].map((id) => ({
      id,
      run: async () => {
        startOrder.push(id);
        await delay(10);
        return id;
      },
    }));
    const scheduler = new DagScheduler(tasks, { concurrency: 1 });

    const summary = await scheduler.run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(startOrder, ['a', 'b', 'c', 'd']);
  });
});

describe('Reusability', () => {
  it('runs the same scheduler independently without mutating task definitions', async () => {
    let counter = 0;
    const deps = ['a', 'a'];
    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        run: () => {
          counter += 1;
          return counter;
        },
      },
      {
        id: 'b',
        dependencies: deps,
        run: (ctx) => Number(ctx.dependencyOutputs['a']) * 10,
      },
    ];
    const scheduler = new DagScheduler(tasks);

    const firstRun = await scheduler.run();
    const secondRun = await scheduler.run();

    assert.equal(firstRun.succeeded, true);
    assert.equal(secondRun.succeeded, true);
    assert.equal(firstRun.outcomes['b']?.output, 10);
    assert.equal(secondRun.outcomes['b']?.output, 20);
    assert.deepEqual(deps, ['a', 'a']);
  });
});
