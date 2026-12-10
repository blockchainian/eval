import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler, type SchedulerEvent, type TaskDefinition } from '../src/index.ts';
import { listStarts, recordEvents, sleep } from './helpers.ts';

interface ActivityTracker {
  readonly peak: () => number;
  readonly work: (ms: number) => () => Promise<void>;
}

/** Counts task functions currently executing and remembers the highest count. */
function trackActivity(): ActivityTracker {
  let active = 0;
  let peak = 0;

  return {
    peak: () => peak,
    work: (ms) => async () => {
      active += 1;
      peak = Math.max(peak, active);

      await sleep(ms);

      active -= 1;
    },
  };
}

/**
 * Peak number of tasks between their first `taskStart` and their
 * `taskComplete`, which includes time spent waiting between retries.
 */
function measurePeakOccupancy(events: readonly SchedulerEvent[]): number {
  let occupied = 0;
  let peak = 0;

  for (const event of events) {
    if (event.type === 'taskStart' && event.attempt === 1) {
      occupied += 1;
      peak = Math.max(peak, occupied);
    } else if (event.type === 'taskComplete' && event.attempts > 0) {
      occupied -= 1;
    }
  }

  return peak;
}

function createFlakyTask(id: string, delayMs: number): TaskDefinition {
  return {
    id,
    retry: { maxRetries: 1, delayMs },
    run: async (context) => {
      await sleep(2);

      if (context.attempt === 1) {
        throw new Error(`${id} first attempt`);
      }
    },
  };
}

describe('finite concurrency limit', () => {
  it('never runs more tasks than the limit', async () => {
    const tracker = trackActivity();
    const tasks = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, run: tracker.work(10) }));

    const result = await new DagScheduler(tasks, { concurrency: 2 }).run();

    assert.equal(result.success, true);
    assert.equal(tracker.peak(), 2);
  });

  it('runs tasks one at a time with a limit of 1', async () => {
    const tracker = trackActivity();
    const tasks = ['a', 'b', 'c'].map((id) => ({ id, run: tracker.work(5) }));

    const result = await new DagScheduler(tasks, { concurrency: 1 }).run();

    assert.equal(result.success, true);
    assert.equal(tracker.peak(), 1);
  });

  it('respects the limit as dependencies unlock new tasks', async () => {
    const tracker = trackActivity();
    const run = tracker.work(5);
    const tasks: TaskDefinition[] = [
      { id: 'root', run },
      ...['x1', 'x2', 'x3', 'x4', 'x5'].map((id) => ({ id, dependsOn: ['root'], run })),
      { id: 'sink', dependsOn: ['x1', 'x2', 'x3', 'x4', 'x5'], run },
    ];

    const result = await new DagScheduler(tasks, { concurrency: 3 }).run();

    assert.equal(result.success, true);
    assert.equal(tracker.peak(), 3);
  });

  it('keeps the slot occupied while a task waits to retry', async () => {
    const scheduler = new DagScheduler(
      [createFlakyTask('a', 30), { id: 'b', run: () => 'b' }],
      { concurrency: 1 }
    );
    const events = recordEvents(scheduler);

    const result = await scheduler.run();

    assert.equal(result.success, true);
    assert.deepEqual(
      events.map((event) => `${event.type}:${event.taskId}`),
      [
        'taskStart:a',
        'taskRetry:a',
        'taskStart:a',
        'taskComplete:a',
        'taskStart:b',
        'taskComplete:b',
      ]
    );
  });

  it('does not admit extra tasks during retry delays', async () => {
    const scheduler = new DagScheduler(
      [
        createFlakyTask('a', 25),
        createFlakyTask('b', 25),
        ...['c', 'd', 'e'].map((id) => ({ id, run: () => sleep(5) })),
      ],
      { concurrency: 2 }
    );
    const events = recordEvents(scheduler);

    const result = await scheduler.run();

    assert.equal(result.success, true);
    assert.equal(measurePeakOccupancy(events), 2);

    const firstCStart = events.findIndex((event) => event.type === 'taskStart' && event.taskId === 'c');
    const firstCompletion = events.findIndex((event) => event.type === 'taskComplete');
    assert.ok(firstCompletion < firstCStart, 'c started while a and b were waiting to retry');
  });
});

describe('unbounded concurrency', () => {
  it('starts every ready task at once by default', async () => {
    const tracker = trackActivity();
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const scheduler = new DagScheduler(ids.map((id) => ({ id, run: tracker.work(15) })));
    const events = recordEvents(scheduler);

    const result = await scheduler.run();

    assert.equal(result.success, true);
    assert.equal(tracker.peak(), ids.length);
    assert.deepEqual(
      events.slice(0, ids.length).map((event) => event.type),
      ids.map(() => 'taskStart')
    );
  });

  it('accepts an explicit Infinity limit', async () => {
    const tracker = trackActivity();
    const ids = ['a', 'b', 'c', 'd'];

    const result = await new DagScheduler(
      ids.map((id) => ({ id, run: tracker.work(10) })),
      { concurrency: Infinity }
    ).run();

    assert.equal(result.success, true);
    assert.equal(tracker.peak(), ids.length);
  });

  it('starts all newly unlocked dependents together', async () => {
    const tracker = trackActivity();
    const run = tracker.work(10);

    const result = await new DagScheduler([
      { id: 'root', run: () => 'root' },
      { id: 'x', dependsOn: ['root'], run },
      { id: 'y', dependsOn: ['root'], run },
      { id: 'z', dependsOn: ['root'], run },
    ]).run();

    assert.equal(result.success, true);
    assert.equal(tracker.peak(), 3);
  });
});

describe('dispatch order', () => {
  it('starts ready tasks in lexicographic order regardless of definition order', async () => {
    const scheduler = new DagScheduler(
      ['d', 'b', 'e', 'a', 'c'].map((id) => ({ id, run: () => id })),
      { concurrency: 1 }
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStarts(events), ['a', 'b', 'c', 'd', 'e']);
  });

  it('uses standard JavaScript string comparison', async () => {
    const scheduler = new DagScheduler(['b', 'B', 'a', '9', '10', 'A'].map((id) => ({ id, run: () => id })));
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStarts(events), ['10', '9', 'A', 'B', 'a', 'b']);
  });

  it('orders newly unlocked tasks together with tasks already waiting', async () => {
    const scheduler = new DagScheduler(
      [
        { id: 'z', run: () => 'z' },
        { id: 'b', dependsOn: ['m'], run: () => 'b' },
        { id: 'm', run: () => 'm' },
        { id: 'a', dependsOn: ['m'], run: () => 'a' },
      ],
      { concurrency: 1 }
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(listStarts(events), ['m', 'a', 'b', 'z']);
  });

  it('invokes task functions in lexicographic order when unbounded', async () => {
    const calls: string[] = [];

    await new DagScheduler(
      ['delta', 'alpha', 'charlie', 'bravo'].map((id) => ({
        id,
        run: () => {
          calls.push(id);
        },
      }))
    ).run();

    assert.deepEqual(calls, ['alpha', 'bravo', 'charlie', 'delta']);
  });
});
