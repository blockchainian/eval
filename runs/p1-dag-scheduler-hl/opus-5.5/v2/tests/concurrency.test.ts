import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';
import { createActivityTracker, createDeferred, flush, recordEvents, sleep, startedTasks } from './helpers.ts';
import type { Deferred } from './helpers.ts';

describe('concurrency limit', () => {
  const cases: ReadonlyArray<{ readonly limit: number | undefined; readonly peak: number }> = [
    { limit: 1, peak: 1 },
    { limit: 2, peak: 2 },
    { limit: 4, peak: 4 },
    { limit: undefined, peak: 6 },
    { limit: Number.POSITIVE_INFINITY, peak: 6 },
  ];

  for (const { limit, peak } of cases) {
    it(`peaks at ${peak} active tasks with limit ${String(limit)}`, async () => {
      const tracker = createActivityTracker();
      const tasks: TaskDefinition[] = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({
        id,
        run: async () => {
          tracker.enter();
          await sleep(3);
          tracker.exit();
        },
      }));

      const summary = await new Scheduler(tasks, limit === undefined ? {} : { concurrency: limit }).run();

      assert.equal(summary.success, true);
      assert.equal(tracker.peak, peak);
    });
  }

  it('holds the slot while a task waits between retries', async () => {
    let attemptsOfA = 0;
    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        retry: { maxRetries: 1, delayMs: 20 },
        run: () => {
          attemptsOfA += 1;
          if (attemptsOfA === 1) {
            throw new Error('first attempt fails');
          }
        },
      },
      { id: 'b', run: () => undefined },
    ];
    const scheduler = new Scheduler(tasks, { concurrency: 1 });
    const { events } = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.equal(summary.success, true);
    assert.deepEqual(
      events.map((event) => `${event.type}:${event.taskId}`),
      ['taskStart:a', 'taskRetry:a', 'taskStart:a', 'taskComplete:a', 'taskStart:b', 'taskComplete:b'],
    );
  });
});

describe('dispatch order', () => {
  it('starts ready tasks in ID order regardless of declaration order', async () => {
    const scheduler = new Scheduler(
      ['d', 'b', 'c', 'a'].map((id) => ({ id, run: () => undefined })),
      { concurrency: 1 },
    );
    const { events } = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(startedTasks(events), ['a#1', 'b#1', 'c#1', 'd#1']);
  });

  it('starts all ready tasks in ID order when unbounded', async () => {
    const started: string[] = [];
    const tasks = ['z', 'm', 'a'].map((id) => ({
      id,
      run: () => {
        started.push(id);
      },
    }));

    await new Scheduler(tasks).run();

    assert.deepEqual(started, ['a', 'm', 'z']);
  });

  it('fills freed slots with the smallest ready ID, including newly unblocked tasks', async () => {
    const gates = new Map<string, Deferred<void>>();
    const started: string[] = [];
    const graph: Record<string, readonly string[]> = { a: [], b: [], c: ['b'], d: [], e: [] };
    const tasks: TaskDefinition[] = Object.entries(graph).map(([id, dependsOn]) => {
      const gate = createDeferred();
      gates.set(id, gate);
      return {
        id,
        dependsOn,
        run: () => {
          started.push(id);
          return gate.promise;
        },
      };
    });
    const release = async (id: string): Promise<void> => {
      gates.get(id)?.resolve();
      await flush();
    };
    const run = new Scheduler(tasks, { concurrency: 2 }).run();

    await flush();
    assert.deepEqual(started, ['a', 'b']);

    await release('b');
    assert.deepEqual(started, ['a', 'b', 'c']);

    await release('a');
    assert.deepEqual(started, ['a', 'b', 'c', 'd']);

    await release('d');
    assert.deepEqual(started, ['a', 'b', 'c', 'd', 'e']);

    await release('c');
    await release('e');
    const summary = await run;
    assert.deepEqual(summary.completionOrder, ['b', 'a', 'd', 'c', 'e']);
  });
});
