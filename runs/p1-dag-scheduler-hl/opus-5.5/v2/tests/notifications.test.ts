import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler, type SchedulerEvent, type TaskContext } from '../src/index.ts';
import { recordEvents } from './helpers.ts';

function failAlways(message: string): () => never {
  return () => {
    throw new Error(message);
  };
}

function listCompletions(events: readonly SchedulerEvent[]): SchedulerEvent[] {
  return events.filter((event) => event.type === 'taskComplete');
}

describe('taskStart', () => {
  it('is emitted before every invocation with a 1-based attempt', async () => {
    const seenAtInvocation: (SchedulerEvent | undefined)[] = [];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 2 },
        run: (context: TaskContext) => {
          seenAtInvocation.push(events.at(-1));

          if (context.attempt < 3) {
            throw new Error('again');
          }
        },
      },
    ]);
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(seenAtInvocation, [
      { type: 'taskStart', taskId: 'a', attempt: 1 },
      { type: 'taskStart', taskId: 'a', attempt: 2 },
      { type: 'taskStart', taskId: 'a', attempt: 3 },
    ]);
  });

  it('is never emitted when the run is cancelled before it starts', async () => {
    const scheduler = new DagScheduler([
      { id: 'a', run: () => 'a' },
      { id: 'b', dependsOn: ['a'], run: () => 'b' },
    ]);
    const events = recordEvents(scheduler);
    const controller = new AbortController();
    controller.abort();

    await scheduler.run({ signal: controller.signal });

    assert.equal(
      events.some((event) => event.type === 'taskStart'),
      false
    );
  });
});

describe('taskRetry', () => {
  it('reports the failed attempt number and its error', async () => {
    const errors = [new Error('first'), new Error('second')];
    const scheduler = new DagScheduler([
      {
        id: 'a',
        retry: { maxRetries: 2 },
        run: (context) => {
          const error = errors[context.attempt - 1];

          if (error !== undefined) {
            throw error;
          }

          return 'ok';
        },
      },
    ]);
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(
      events.filter((event) => event.type === 'taskRetry'),
      [
        { type: 'taskRetry', taskId: 'a', attempt: 1, error: errors[0] },
        { type: 'taskRetry', taskId: 'a', attempt: 2, error: errors[1] },
      ]
    );
  });

  it('is not emitted for the final failed attempt', async () => {
    const scheduler = new DagScheduler([{ id: 'a', retry: { maxRetries: 1 }, run: failAlways('nope') }]);
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(
      events.map((event) => event.type),
      ['taskStart', 'taskRetry', 'taskStart', 'taskComplete']
    );
  });
});

describe('taskComplete', () => {
  it('reports the final status and total attempts once per task', async () => {
    const scheduler = new DagScheduler([
      { id: 'ok', run: () => 'ok' },
      { id: 'bad', retry: { maxRetries: 2 }, run: failAlways('bad') },
    ], { failureMode: 'continue-on-error' });
    const events = recordEvents(scheduler);

    await scheduler.run();

    const completions = listCompletions(events);
    assert.equal(completions.length, 2);
    assert.deepEqual(
      completions.find((event) => event.taskId === 'ok'),
      { type: 'taskComplete', taskId: 'ok', status: 'succeeded', attempts: 1 }
    );
    assert.deepEqual(
      completions.find((event) => event.taskId === 'bad'),
      { type: 'taskComplete', taskId: 'bad', status: 'failed', attempts: 3 }
    );
  });

  it('is emitted once for each skipped dependent, in topological order after the failure', async () => {
    const scheduler = new DagScheduler(
      [
        { id: 'grandchild', dependsOn: ['child'], run: () => 'never' },
        { id: 'child', dependsOn: ['bad'], run: () => 'never' },
        { id: 'bad', run: failAlways('bad') },
        { id: 'free', run: () => 'free' },
      ],
      { failureMode: 'continue-on-error' }
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    const completions = listCompletions(events);
    assert.deepEqual(
      completions.map((event) => event.taskId).sort(),
      ['bad', 'child', 'free', 'grandchild']
    );
    assert.deepEqual(
      completions.filter((event) => event.taskId !== 'free'),
      [
        { type: 'taskComplete', taskId: 'bad', status: 'failed', attempts: 1 },
        { type: 'taskComplete', taskId: 'child', status: 'skipped', attempts: 0 },
        { type: 'taskComplete', taskId: 'grandchild', status: 'skipped', attempts: 0 },
      ]
    );
  });

  it('is emitted for cancelled tasks after the fail-fast failure', async () => {
    const scheduler = new DagScheduler(
      [
        { id: 'h', run: () => 'h' },
        { id: 'f', run: failAlways('f') },
        { id: 'g', run: () => 'g' },
      ],
      { concurrency: 1 }
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'taskStart', taskId: 'f', attempt: 1 },
      { type: 'taskComplete', taskId: 'f', status: 'failed', attempts: 1 },
      { type: 'taskComplete', taskId: 'g', status: 'cancelled', attempts: 0 },
      { type: 'taskComplete', taskId: 'h', status: 'cancelled', attempts: 0 },
    ]);
  });

  it('settles every task as cancelled in topological order when pre-cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    const scheduler = new DagScheduler(
      [
        { id: 'c', dependsOn: ['b'], run: () => 'c' },
        { id: 'b', run: () => 'b' },
        { id: 'a', dependsOn: ['b'], run: () => 'a' },
      ],
      { signal: controller.signal }
    );
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'taskComplete', taskId: 'b', status: 'cancelled', attempts: 0 },
      { type: 'taskComplete', taskId: 'a', status: 'cancelled', attempts: 0 },
      { type: 'taskComplete', taskId: 'c', status: 'cancelled', attempts: 0 },
    ]);
  });

  it('has been delivered for every task by the time run resolves', async () => {
    const scheduler = new DagScheduler([
      { id: 'a', run: () => 'a' },
      { id: 'b', dependsOn: ['a'], run: () => Promise.resolve('b') },
    ]);
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(
      listCompletions(events).map((event) => event.taskId),
      ['a', 'b']
    );
  });
});

describe('event ordering', () => {
  it('emits start, retry and completion synchronously in lifecycle order', async () => {
    const error = new Error('first try');
    const scheduler = new DagScheduler([
      {
        id: 'b',
        dependsOn: ['a'],
        run: () => 'b',
      },
      {
        id: 'a',
        retry: { maxRetries: 1 },
        run: (context) => {
          if (context.attempt === 1) {
            throw error;
          }

          return 'a';
        },
      },
    ]);
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'taskStart', taskId: 'a', attempt: 1 },
      { type: 'taskRetry', taskId: 'a', attempt: 1, error },
      { type: 'taskStart', taskId: 'a', attempt: 2 },
      { type: 'taskComplete', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'taskStart', taskId: 'b', attempt: 1 },
      { type: 'taskComplete', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('delivers a dependency completion before its dependent is invoked', async () => {
    let seenAtInvocation: SchedulerEvent[] = [];
    const scheduler = new DagScheduler([
      { id: 'a', run: () => 'a' },
      {
        id: 'b',
        dependsOn: ['a'],
        run: () => {
          seenAtInvocation = [...events];
        },
      },
    ]);
    const events = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(seenAtInvocation, [
      { type: 'taskStart', taskId: 'a', attempt: 1 },
      { type: 'taskComplete', taskId: 'a', status: 'succeeded', attempts: 1 },
      { type: 'taskStart', taskId: 'b', attempt: 1 },
    ]);
  });
});

describe('subscribe', () => {
  it('stops delivering events after unsubscribing', async () => {
    const scheduler = new DagScheduler([{ id: 'a', run: () => 'a' }]);
    const events: SchedulerEvent[] = [];
    const unsubscribe = scheduler.subscribe((event) => {
      events.push(event);
    });

    await scheduler.run();
    const countAfterFirstRun = events.length;
    unsubscribe();
    await scheduler.run();

    assert.equal(countAfterFirstRun, 2);
    assert.equal(events.length, 2);
  });

  it('takes effect mid-run for later events', async () => {
    const scheduler = new DagScheduler([
      { id: 'a', run: () => 'a' },
      { id: 'b', dependsOn: ['a'], run: () => 'b' },
    ]);
    const events: SchedulerEvent[] = [];
    const unsubscribe = scheduler.subscribe((event) => {
      events.push(event);

      if (event.type === 'taskComplete') {
        unsubscribe();
      }
    });

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'taskStart', taskId: 'a', attempt: 1 },
      { type: 'taskComplete', taskId: 'a', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('can be called repeatedly without affecting other subscribers', async () => {
    const scheduler = new DagScheduler([{ id: 'a', run: () => 'a' }]);
    const kept = recordEvents(scheduler);
    const dropped: SchedulerEvent[] = [];
    const unsubscribe = scheduler.subscribe((event) => {
      dropped.push(event);
    });

    unsubscribe();
    unsubscribe();
    await scheduler.run();

    assert.equal(dropped.length, 0);
    assert.deepEqual(kept, [
      { type: 'taskStart', taskId: 'a', attempt: 1 },
      { type: 'taskComplete', taskId: 'a', status: 'succeeded', attempts: 1 },
    ]);
  });

  it('delivers the same events to every subscriber independently', async () => {
    const scheduler = new DagScheduler([
      { id: 'a', run: () => 'a' },
      { id: 'b', run: () => 'b' },
    ]);
    const first = recordEvents(scheduler);
    const second = recordEvents(scheduler);

    await scheduler.run();

    assert.equal(first.length, 4);
    assert.deepEqual(first, second);
  });
});
