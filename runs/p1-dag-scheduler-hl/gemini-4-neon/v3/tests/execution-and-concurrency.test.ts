import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Execution and graph shapes', () => {
  it('succeeds immediately for an empty task graph', async () => {
    const scheduler = new DagScheduler([]);
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(summary.outcomes.size, 0);
    assert.deepEqual(summary.completionOrder, []);
  });

  it('executes a linear chain and exposes direct-only read-only dependency outputs', async () => {
    let seenByC: Record<string, unknown> | undefined;
    let mutationThrew = false;

    const tasks: TaskDefinition[] = [
      { id: 'a', run: () => 10 },
      {
        id: 'b',
        dependencies: ['a'],
        run: (ctx) => (ctx.dependencies.a as number) * 2,
      },
      {
        id: 'c',
        dependencies: ['b', 'b'],
        run: (ctx) => {
          seenByC = { ...ctx.dependencies };
          try {
            (ctx.dependencies as Record<string, unknown>).b = 999;
          } catch {
            mutationThrew = true;
          }
          return (ctx.dependencies.b as number) + 5;
        },
      },
      { id: 'unrelated', run: () => 'secret' },
    ];

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(seenByC, { b: 20 });
    assert.equal('a' in (seenByC ?? {}), false);
    assert.equal('unrelated' in (seenByC ?? {}), false);
    assert.equal(mutationThrew, true);

    assert.equal(summary.outcomes.get('a')?.output, 10);
    assert.equal(summary.outcomes.get('b')?.output, 20);
    assert.equal(summary.outcomes.get('c')?.output, 25);
    assert.equal(summary.outcomes.get('c')?.attempts, 1);
  });

  it('executes diamond and fan-out/fan-in graphs accurately', async () => {
    const tasks: TaskDefinition[] = [
      { id: 'root', run: async () => 2 },
      {
        id: 'left',
        dependencies: ['root'],
        run: async (ctx) => {
          await delay(10);
          return (ctx.dependencies.root as number) + 3;
        },
      },
      {
        id: 'middle',
        dependencies: ['root', 'root'],
        run: async (ctx) => {
          await delay(5);
          return (ctx.dependencies.root as number) * 4;
        },
      },
      {
        id: 'right',
        dependencies: ['root'],
        run: async (ctx) => (ctx.dependencies.root as number) + 10,
      },
      {
        id: 'join',
        dependencies: ['left', 'middle', 'right'],
        run: (ctx) => {
          assert.deepEqual(Object.keys(ctx.dependencies).sort(), [
            'left',
            'middle',
            'right',
          ]);
          return (
            (ctx.dependencies.left as number) +
            (ctx.dependencies.middle as number) +
            (ctx.dependencies.right as number)
          );
        },
      },
    ];

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(summary.outcomes.get('join')?.output, 5 + 8 + 12);
    assert.equal(summary.completionOrder[0], 'root');
    assert.equal(summary.completionOrder[summary.completionOrder.length - 1], 'join');
  });

  it('supports special JavaScript property names as task IDs', async () => {
    const tasks: TaskDefinition[] = [
      { id: '__proto__', run: () => 'proto-val' },
      { id: 'constructor', dependencies: ['__proto__'], run: (ctx) => ctx.dependencies['__proto__'] },
      { id: 'toString', dependencies: ['constructor'], run: (ctx) => ctx.dependencies.constructor },
    ];

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(summary.outcomes.get('toString')?.output, 'proto-val');
  });
});

describe('Concurrency limits and deterministic dispatch', () => {
  it('never exceeds the configured concurrency limit including during retry delays', async () => {
    let active = 0;
    let peakActive = 0;
    const flakyAttempts = new Map<string, number>();

    const makeTask = (id: string, shouldRetry: boolean): TaskDefinition => ({
      id,
      retry: shouldRetry ? { maxRetries: 1, delayMs: 25 } : undefined,
      run: async (ctx) => {
        if (ctx.attempt === 1) {
          active += 1;
          peakActive = Math.max(peakActive, active);
        }

        try {
          await delay(15);
          const count = (flakyAttempts.get(id) ?? 0) + 1;
          flakyAttempts.set(id, count);
          if (shouldRetry && count === 1) {
            throw new Error('transient');
          }
          return id;
        } finally {
          const isFinalAttempt = !shouldRetry || ctx.attempt > 1;
          if (isFinalAttempt) {
            active -= 1;
          }
        }
      },
    });

    const scheduler = new DagScheduler(
      [
        makeTask('t1', true),
        makeTask('t2', true),
        makeTask('t3', false),
        makeTask('t4', false),
        makeTask('t5', false),
      ],
      { concurrency: 2 },
    );

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(peakActive, 2);
  });

  it('dispatches ready tasks in lexicographical ID order', async () => {
    const startOrder: string[] = [];
    const tasks: TaskDefinition[] = [
      { id: 'z', run: async () => { startOrder.push('z'); await delay(5); } },
      { id: 'm', run: async () => { startOrder.push('m'); await delay(5); } },
      { id: 'a', run: async () => { startOrder.push('a'); await delay(5); } },
      { id: 'b', dependencies: ['a'], run: async () => { startOrder.push('b'); } },
    ];

    const scheduler = new DagScheduler(tasks, { concurrency: 1 });
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    // Initial ready: ['a', 'm', 'z'] -> 'a' runs, unlocks 'b' -> ready: ['b', 'm', 'z'] -> 'b', 'm', 'z'
    assert.deepEqual(startOrder, ['a', 'b', 'm', 'z']);
  });
});

describe('Reusability and scale', () => {
  it('supports multiple independent runs without mutating original task definitions', async () => {
    let counter = 0;
    const rawDeps = ['a'];
    const rawTasks: TaskDefinition[] = [
      { id: 'a', run: () => ++counter },
      {
        id: 'b',
        dependencies: rawDeps,
        run: (ctx) => (ctx.dependencies.a as number) * 10,
      },
    ];

    const scheduler = new DagScheduler(rawTasks);

    // Mutate caller inputs after construction
    rawDeps.push('nonexistent');
    rawTasks.push({ id: 'extra', run: () => 999 });

    const [first, second] = await Promise.all([scheduler.run(), scheduler.run()]);
    const third = await scheduler.run();

    assert.equal(first.success, true);
    assert.equal(second.success, true);
    assert.equal(third.success, true);

    assert.equal(first.outcomes.size, 2);
    assert.equal(second.outcomes.size, 2);
    assert.equal(third.outcomes.size, 2);

    const aValues = [
      first.outcomes.get('a')?.output,
      second.outcomes.get('a')?.output,
      third.outcomes.get('a')?.output,
    ];
    assert.deepEqual(aValues.sort(), [1, 2, 3]);
    assert.equal(third.outcomes.get('b')?.output, (third.outcomes.get('a')?.output as number) * 10);
  });

  it('executes a deep chain of synchronous tasks without stack overflow', async () => {
    const count = 2000;
    const tasks: TaskDefinition[] = [];
    for (let i = 0; i < count; i += 1) {
      const prevId = i > 0 ? `n-${String(i - 1).padStart(4, '0')}` : undefined;
      tasks.push({
        id: `n-${String(i).padStart(4, '0')}`,
        dependencies: prevId !== undefined ? [prevId] : undefined,
        run: (ctx) => (prevId !== undefined ? (ctx.dependencies[prevId] as number) + 1 : 1),
      });
    }

    const scheduler = new DagScheduler(tasks);
    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.equal(summary.outcomes.get(`n-${String(count - 1).padStart(4, '0')}`)?.output, count);
    assert.equal(summary.completionOrder.length, count);
  });
});
