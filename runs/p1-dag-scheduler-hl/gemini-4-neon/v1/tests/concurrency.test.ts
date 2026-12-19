import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Concurrency limit and deterministic dispatch', () => {
  it('never exceeds the configured concurrency limit', async () => {
    let active = 0;
    let peak = 0;

    const tasks: TaskDefinition[] = ['t1', 't2', 't3', 't4', 't5', 't6'].map(
      (id) => ({
        id,
        run: async () => {
          active += 1;
          if (active > peak) {
            peak = active;
          }
          await delay(20);
          active -= 1;
          return id;
        },
      })
    );

    const summary = await new DagScheduler(tasks, { concurrency: 2 }).run();

    assert.equal(summary.succeeded, true);
    assert.equal(peak, 2);
  });

  it('keeps a concurrency slot occupied during retry delays', async () => {
    let activeTasks = 0;
    let peakActive = 0;
    const events: string[] = [];

    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 40 },
        run: async (ctx) => {
          if (ctx.attempt === 1) {
            activeTasks += 1;
            peakActive = Math.max(peakActive, activeTasks);
            events.push('a:attempt-1');
            throw new Error('transient');
          }

          events.push('a:attempt-2');
          activeTasks -= 1;
          return 'ok';
        },
      },
      {
        id: 'b',
        run: async () => {
          activeTasks += 1;
          peakActive = Math.max(peakActive, activeTasks);
          events.push('b:start');
          await delay(10);
          activeTasks -= 1;
          return 'b-done';
        },
      },
    ];

    const summary = await new DagScheduler(tasks, { concurrency: 1 }).run();

    assert.equal(summary.succeeded, true);
    assert.equal(peakActive, 1);
    assert.deepEqual(events, ['a:attempt-1', 'a:attempt-2', 'b:start']);
  });

  it('dispatches ready tasks in deterministic lexicographical ID order', async () => {
    const startOrder: string[] = [];

    const tasks: TaskDefinition[] = [
      { id: 'd', run: async () => { startOrder.push('d'); await delay(5); } },
      { id: 'b', run: async () => { startOrder.push('b'); await delay(5); } },
      { id: 'a', run: async () => { startOrder.push('a'); await delay(5); } },
      { id: 'c', run: async () => { startOrder.push('c'); await delay(5); } },
      {
        id: 'z',
        dependencies: ['a'],
        run: async () => {
          startOrder.push('z');
          await delay(5);
        },
      },
      {
        id: 'aa',
        dependencies: ['a'],
        run: async () => {
          startOrder.push('aa');
          await delay(5);
        },
      },
    ];

    const summary = await new DagScheduler(tasks, { concurrency: 1 }).run();

    assert.equal(summary.succeeded, true);
    assert.deepEqual(startOrder, ['a', 'aa', 'b', 'c', 'd', 'z']);
  });
});
