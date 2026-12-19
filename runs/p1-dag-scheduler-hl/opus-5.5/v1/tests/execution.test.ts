import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler } from '../src/index.ts';
import type { SchedulerEvent, TaskContext, TaskDefinition } from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
}

function defer<T = void>(): Deferred<T> {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });

  return { promise, resolve: (value) => resolve(value) };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Lets pending promise callbacks and zero-delay timers run. */
function flush(): Promise<void> {
  return sleep(0);
}

function record(scheduler: DagScheduler): SchedulerEvent[] {
  const events: SchedulerEvent[] = [];
  scheduler.subscribe((event) => {
    events.push(event);
  });

  return events;
}

function startedIds(events: readonly SchedulerEvent[]): string[] {
  return events.filter((event) => event.type === 'taskStart').map((event) => event.taskId);
}

/** Counts tasks between their first start and their completion, and returns the peak. */
function peakActive(events: readonly SchedulerEvent[]): number {
  const active = new Set<string>();
  let peak = 0;

  for (const event of events) {
    if (event.type === 'taskStart') {
      active.add(event.taskId);
    } else if (event.type === 'taskComplete') {
      active.delete(event.taskId);
    }

    peak = Math.max(peak, active.size);
  }

  return peak;
}

/** Builds a task that records the dependencies it sees and returns `output`. */
function capturing(
  id: string,
  dependsOn: readonly string[],
  seen: Map<string, Record<string, unknown>>,
): TaskDefinition {
  return {
    id,
    dependsOn,
    run: ({ dependencies }) => {
      seen.set(id, { ...dependencies });
      return `${id}-out`;
    },
  };
}

describe('execution', () => {
  describe('empty graph', () => {
    it('succeeds with no results, no completion order and no events', async () => {
      const scheduler = new DagScheduler([]);
      const events = record(scheduler);

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.equal(result.results.size, 0);
      assert.deepEqual([...result.completionOrder], []);
      assert.deepEqual(events, []);
    });
  });

  describe('dependency outputs', () => {
    it('passes only the direct dependency output along a linear chain', async () => {
      const seen = new Map<string, Record<string, unknown>>();
      const scheduler = new DagScheduler([
        capturing('c', ['b'], seen),
        capturing('b', ['a'], seen),
        capturing('a', [], seen),
      ]);

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(seen.get('a'), {});
      assert.deepEqual(seen.get('b'), { a: 'a-out' });
      assert.deepEqual(seen.get('c'), { b: 'b-out' });
    });

    it('passes both branch outputs but not the root output to the diamond sink', async () => {
      const seen = new Map<string, Record<string, unknown>>();
      const scheduler = new DagScheduler([
        capturing('a', [], seen),
        capturing('b', ['a'], seen),
        capturing('c', ['a'], seen),
        capturing('d', ['b', 'c'], seen),
      ]);

      await scheduler.run();

      assert.deepEqual(seen.get('b'), { a: 'a-out' });
      assert.deepEqual(seen.get('c'), { a: 'a-out' });
      assert.deepEqual(seen.get('d'), { b: 'b-out', c: 'c-out' });
    });

    it('excludes transitive and unrelated outputs in a fan-out/fan-in graph', async () => {
      const seen = new Map<string, Record<string, unknown>>();
      const scheduler = new DagScheduler([
        capturing('root', [], seen),
        capturing('x1', ['root'], seen),
        capturing('x2', ['root'], seen),
        capturing('x3', ['root'], seen),
        capturing('sink', ['x1', 'x2', 'x3'], seen),
        capturing('unrelated', [], seen),
      ]);

      await scheduler.run();

      for (const id of ['x1', 'x2', 'x3']) {
        assert.deepEqual(seen.get(id), { root: 'root-out' });
      }
      assert.deepEqual(seen.get('sink'), { x1: 'x1-out', x2: 'x2-out', x3: 'x3-out' });
      assert.deepEqual(seen.get('unrelated'), {});
    });

    it('freezes the dependencies view', async () => {
      const frozen = new Map<string, boolean>();
      const check = ({ taskId, dependencies }: TaskContext): void => {
        frozen.set(taskId, Object.isFrozen(dependencies));
      };
      const scheduler = new DagScheduler([
        { id: 'a', run: check },
        { id: 'b', dependsOn: ['a'], run: check },
      ]);

      await scheduler.run();

      assert.deepEqual(Object.fromEntries(frozen), { a: true, b: true });
    });

    it('treats repeated dependency IDs as one dependency', async () => {
      const seen = new Map<string, Record<string, unknown>>();
      let calls = 0;
      const scheduler = new DagScheduler([
        capturing('a', [], seen),
        {
          id: 'b',
          dependsOn: ['a', 'a', 'a'],
          run: ({ dependencies }) => {
            calls += 1;
            seen.set('b', { ...dependencies });
          },
        },
      ]);

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.equal(calls, 1);
      assert.deepEqual(Object.keys(seen.get('b') ?? {}), ['a']);
      assert.deepEqual(seen.get('b'), { a: 'a-out' });
    });
  });

  describe('dependency gating', () => {
    it('starts a task only after every dependency has succeeded', async () => {
      const gates = { b: defer(), c: defer() };
      const started: string[] = [];
      const scheduler = new DagScheduler([
        { id: 'a', run: () => { started.push('a'); } },
        { id: 'b', dependsOn: ['a'], run: () => { started.push('b'); return gates.b.promise; } },
        { id: 'c', dependsOn: ['a'], run: () => { started.push('c'); return gates.c.promise; } },
        { id: 'd', dependsOn: ['b', 'c'], run: () => { started.push('d'); } },
      ]);

      const running = scheduler.run();
      await flush();

      assert.deepEqual(started, ['a', 'b', 'c']);

      gates.b.resolve();
      await flush();

      assert.deepEqual(started, ['a', 'b', 'c']);

      gates.c.resolve();
      const result = await running;

      assert.deepEqual(started, ['a', 'b', 'c', 'd']);
      assert.equal(result.success, true);
    });
  });

  describe('task context', () => {
    it('provides the task ID, attempt 1 and an unaborted run signal', async () => {
      const contexts: TaskContext[] = [];
      const scheduler = new DagScheduler([
        { id: 'a', run: (context) => { contexts.push(context); } },
        { id: 'b', dependsOn: ['a'], run: (context) => { contexts.push(context); } },
      ]);

      await scheduler.run();

      assert.deepEqual(contexts.map(({ taskId, attempt }) => ({ taskId, attempt })), [
        { taskId: 'a', attempt: 1 },
        { taskId: 'b', attempt: 1 },
      ]);
      for (const { signal } of contexts) {
        assert.ok(signal instanceof AbortSignal);
        assert.equal(signal.aborted, false);
      }
    });
  });

  describe('task functions', () => {
    it('runs synchronous and asynchronous tasks and passes their outputs on', async () => {
      const seen = new Map<string, Record<string, unknown>>();
      const scheduler = new DagScheduler([
        { id: 'sync', run: () => 1 },
        {
          id: 'async',
          run: async () => {
            await flush();
            return 2;
          },
        },
        capturing('sink', ['sync', 'async'], seen),
      ]);

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(seen.get('sink'), { sync: 1, async: 2 });
    });
  });

  describe('run result', () => {
    it('reports every task as succeeded with its output and attempt count, in topological order', async () => {
      const scheduler = new DagScheduler([
        { id: 'b', dependsOn: ['a'], run: () => ({ value: 'b' }) },
        { id: 'a', run: () => 'a-out' },
        { id: 'c', run: () => undefined },
      ]);

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual([...result.results.keys()], ['a', 'b', 'c']);
      assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: 'a-out' });
      assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: { value: 'b' } });
      assert.deepEqual(result.results.get('c'), { taskId: 'c', status: 'succeeded', attempts: 1, output: undefined });
    });

    it('lists tasks in the order they completed, not the order they started', async () => {
      const gates = { a: defer(), b: defer(), c: defer() };
      const scheduler = new DagScheduler([
        { id: 'a', run: () => gates.a.promise },
        { id: 'b', run: () => gates.b.promise },
        { id: 'c', run: () => gates.c.promise },
      ]);

      const running = scheduler.run();
      await flush();

      gates.c.resolve();
      await flush();
      gates.a.resolve();
      await flush();
      gates.b.resolve();
      const result = await running;

      assert.deepEqual([...result.completionOrder], ['c', 'a', 'b']);
    });
  });

  describe('concurrency limit', () => {
    it('never runs more tasks at once than the limit', async () => {
      const ids = ['a', 'b', 'c', 'd', 'e'];
      const scheduler = new DagScheduler(
        ids.map((id) => ({ id, run: () => sleep(5) })),
        { concurrency: 2 },
      );
      const events = record(scheduler);

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.equal(peakActive(events), 2);
    });

    it('keeps a task counted against the limit while it waits to retry', async () => {
      const scheduler = new DagScheduler(
        [
          {
            id: 'a',
            retry: { maxRetries: 1, delayMs: 20 },
            run: ({ attempt }) => {
              if (attempt === 1) {
                throw new Error('first attempt fails');
              }
            },
          },
          { id: 'b', run: () => {} },
        ],
        { concurrency: 1 },
      );
      const events = record(scheduler);

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(
        events.map((event) => `${event.type}:${event.taskId}`),
        ['taskStart:a', 'taskRetry:a', 'taskStart:a', 'taskComplete:a', 'taskStart:b', 'taskComplete:b'],
      );
    });

    it('stays within the limit across retry delays with several tasks', async () => {
      const failOnce = ({ attempt }: TaskContext): Promise<void> => {
        if (attempt === 1) {
          return Promise.reject(new Error('first attempt fails'));
        }

        return sleep(5);
      };
      const scheduler = new DagScheduler(
        [
          { id: 'a', retry: { maxRetries: 1, delayMs: 15 }, run: failOnce },
          { id: 'b', retry: { maxRetries: 1, delayMs: 15 }, run: failOnce },
          { id: 'c', run: () => sleep(5) },
          { id: 'd', run: () => sleep(5) },
        ],
        { concurrency: 2 },
      );
      const events = record(scheduler);

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.equal(peakActive(events), 2);
      assert.deepEqual(startedIds(events), ['a', 'b', 'a', 'b', 'c', 'd']);
    });

    it('starts every ready task at once by default', async () => {
      const gate = defer();
      const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
      const started: string[] = [];
      const scheduler = new DagScheduler(
        ids.map((id) => ({
          id,
          run: () => {
            started.push(id);
            return gate.promise;
          },
        })),
      );

      const running = scheduler.run();
      await flush();

      assert.deepEqual(started, ids);

      gate.resolve();
      const result = await running;

      assert.equal(result.success, true);
    });
  });

  describe('dispatch order', () => {
    it('starts ready tasks in lexicographic ID order', async () => {
      const scheduler = new DagScheduler(['d', 'b', 'a', 'c'].map((id) => ({ id, run: () => {} })));
      const events = record(scheduler);

      await scheduler.run();

      assert.deepEqual(startedIds(events), ['a', 'b', 'c', 'd']);
    });

    it('uses standard string comparison rather than numeric or case-insensitive order', async () => {
      const scheduler = new DagScheduler(['a', 'B', '9', '10'].map((id) => ({ id, run: () => {} })), {
        concurrency: 1,
      });
      const events = record(scheduler);

      await scheduler.run();

      assert.deepEqual(startedIds(events), ['10', '9', 'B', 'a']);
    });

    it('starts one task at a time in lexicographic order when the limit is 1', async () => {
      const scheduler = new DagScheduler(['d', 'b', 'a', 'c'].map((id) => ({ id, run: () => flush() })), {
        concurrency: 1,
      });
      const events = record(scheduler);

      await scheduler.run();

      assert.deepEqual(
        events.map((event) => `${event.type}:${event.taskId}`),
        [
          'taskStart:a', 'taskComplete:a',
          'taskStart:b', 'taskComplete:b',
          'taskStart:c', 'taskComplete:c',
          'taskStart:d', 'taskComplete:d',
        ],
      );
    });

    it('merges newly ready dependents into lexicographic order with waiting tasks', async () => {
      const scheduler = new DagScheduler(
        [
          { id: 'z', dependsOn: ['r'], run: () => {} },
          { id: 'm', dependsOn: ['r'], run: () => {} },
          { id: 'y', run: () => {} },
          { id: 'b', dependsOn: ['r'], run: () => {} },
          { id: 'r', run: () => {} },
        ],
        { concurrency: 1 },
      );
      const events = record(scheduler);

      await scheduler.run();

      assert.deepEqual(startedIds(events), ['r', 'b', 'm', 'y', 'z']);
    });
  });

  describe('lifecycle events', () => {
    it('emits taskStart before each invocation with the attempt number', async () => {
      const calls = new Map<string, number>();
      const callsAtStart: string[] = [];
      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 1 },
          run: ({ attempt }) => {
            calls.set('a', (calls.get('a') ?? 0) + 1);
            if (attempt === 1) {
              throw new Error('first attempt fails');
            }
          },
        },
        {
          id: 'b',
          run: () => {
            calls.set('b', (calls.get('b') ?? 0) + 1);
          },
        },
      ]);
      scheduler.subscribe((event) => {
        if (event.type === 'taskStart') {
          callsAtStart.push(`${event.taskId}#${event.attempt}:${calls.get(event.taskId) ?? 0}`);
        }
      });

      await scheduler.run();

      assert.deepEqual(callsAtStart.sort(), ['a#1:0', 'a#2:1', 'b#1:0']);
    });

    it('delivers taskStart synchronously before the task function runs', async () => {
      const events: SchedulerEvent[] = [];
      const seenAtInvocation: SchedulerEvent[][] = [];
      const scheduler = new DagScheduler([
        {
          id: 'a',
          run: () => {
            seenAtInvocation.push([...events]);
          },
        },
      ]);
      scheduler.subscribe((event) => {
        events.push(event);
      });

      await scheduler.run();

      assert.deepEqual(seenAtInvocation, [[{ type: 'taskStart', taskId: 'a', attempt: 1 }]]);
    });

    it('emits taskComplete exactly once per task with its status and attempts', async () => {
      const scheduler = new DagScheduler([
        { id: 'a', run: () => {} },
        { id: 'b', dependsOn: ['a'], run: () => flush() },
        { id: 'c', dependsOn: ['a'], run: () => {} },
        { id: 'd', dependsOn: ['b', 'c'], run: () => {} },
      ]);
      const events = record(scheduler);

      await scheduler.run();

      const completions = events.filter((event) => event.type === 'taskComplete');
      assert.deepEqual(
        [...completions].sort((left, right) => left.taskId.localeCompare(right.taskId)),
        ['a', 'b', 'c', 'd'].map((taskId) => ({ type: 'taskComplete', taskId, status: 'succeeded', attempts: 1 })),
      );
    });

    it('reports failed and skipped statuses on taskComplete', async () => {
      const scheduler = new DagScheduler(
        [
          {
            id: 'a',
            run: () => {
              throw new Error('boom');
            },
          },
          { id: 'b', dependsOn: ['a'], run: () => {} },
        ],
        { failureMode: 'continue-on-error' },
      );
      const events = record(scheduler);

      await scheduler.run();

      assert.deepEqual(
        events.filter((event) => event.type === 'taskComplete'),
        [
          { type: 'taskComplete', taskId: 'a', status: 'failed', attempts: 1 },
          { type: 'taskComplete', taskId: 'b', status: 'skipped', attempts: 0 },
        ],
      );
    });

    it('emits a dependency taskComplete before its dependent taskStart', async () => {
      const scheduler = new DagScheduler([
        { id: 'a', run: () => flush() },
        { id: 'b', dependsOn: ['a'], run: () => {} },
      ]);
      const events = record(scheduler);

      await scheduler.run();

      assert.deepEqual(
        events.map((event) => `${event.type}:${event.taskId}`),
        ['taskStart:a', 'taskComplete:a', 'taskStart:b', 'taskComplete:b'],
      );
    });
  });

  describe('subscriptions', () => {
    it('stops delivering events after unsubscribing', async () => {
      const scheduler = new DagScheduler([{ id: 'a', run: () => {} }]);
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

    it('ignores repeated unsubscribe calls', async () => {
      const scheduler = new DagScheduler([{ id: 'a', run: () => {} }]);
      const kept = record(scheduler);
      const unsubscribe = scheduler.subscribe(() => {});

      unsubscribe();
      unsubscribe();
      await scheduler.run();

      assert.equal(kept.length, 2);
    });

    it('treats subscribing the same listener twice as two independent subscriptions', async () => {
      const scheduler = new DagScheduler([{ id: 'a', run: () => {} }]);
      const events: SchedulerEvent[] = [];
      const listener = (event: SchedulerEvent): void => {
        events.push(event);
      };
      const unsubscribeFirst = scheduler.subscribe(listener);
      scheduler.subscribe(listener);

      await scheduler.run();

      assert.equal(events.length, 4);

      unsubscribeFirst();
      unsubscribeFirst();
      events.length = 0;
      await scheduler.run();

      assert.equal(events.length, 2);
    });
  });

  describe('reusability', () => {
    it('produces independent results on every run', async () => {
      let invocation = 0;
      const scheduler = new DagScheduler([
        {
          id: 'a',
          run: () => {
            invocation += 1;
            return invocation;
          },
        },
        { id: 'b', dependsOn: ['a'], run: ({ dependencies }) => dependencies['a'] },
      ]);

      const first = await scheduler.run();
      const second = await scheduler.run();

      assert.notEqual(first.results, second.results);
      assert.notEqual(first.completionOrder, second.completionOrder);
      assert.deepEqual(first.results.get('b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: 1 });
      assert.deepEqual(second.results.get('b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: 2 });
      assert.deepEqual([...first.completionOrder], ['a', 'b']);
      assert.deepEqual([...second.completionOrder], ['a', 'b']);
    });

    it('restarts attempt numbering at 1 on every run', async () => {
      const scheduler = new DagScheduler([
        {
          id: 'a',
          retry: { maxRetries: 1 },
          run: ({ attempt }) => {
            if (attempt === 1) {
              throw new Error('first attempt fails');
            }
          },
        },
      ]);
      const events = record(scheduler);

      const first = await scheduler.run();
      const firstStarts = events.filter((event) => event.type === 'taskStart').map((event) => event.attempt);
      events.length = 0;
      const second = await scheduler.run();
      const secondStarts = events.filter((event) => event.type === 'taskStart').map((event) => event.attempt);

      assert.deepEqual(firstStarts, [1, 2]);
      assert.deepEqual(secondStarts, [1, 2]);
      assert.equal(first.results.get('a')?.attempts, 2);
      assert.equal(second.results.get('a')?.attempts, 2);
    });

    it('ignores changes to the original definitions made after construction', async () => {
      const dependsOn: string[] = ['a'];
      const retry = { maxRetries: 0 };
      const definitions: TaskDefinition[] = [
        { id: 'a', retry, run: () => 'a-out' },
        { id: 'b', dependsOn, run: () => 'b-out' },
      ];
      const scheduler = new DagScheduler(definitions);

      definitions.push({ id: 'c', run: () => 'c-out' });
      definitions.reverse();
      dependsOn.push('missing');
      retry.maxRetries = -1;
      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual([...result.results.keys()], ['a', 'b']);
      assert.deepEqual(scheduler.validate(), ['a', 'b']);
    });

    it('does not mutate the original definitions when running', async () => {
      const dependsOn = ['a', 'a'];
      const retry = { maxRetries: 1 };
      const definitions: TaskDefinition[] = [
        { id: 'b', dependsOn, run: () => {} },
        { id: 'a', retry, run: () => {} },
      ];
      const snapshot = JSON.stringify(definitions);
      const scheduler = new DagScheduler(definitions);

      await scheduler.run();
      await scheduler.run();

      assert.equal(JSON.stringify(definitions), snapshot);
      assert.equal(definitions[0]?.dependsOn, dependsOn);
      assert.deepEqual(dependsOn, ['a', 'a']);
      assert.deepEqual(retry, { maxRetries: 1 });
      assert.equal(Object.isFrozen(dependsOn), false);
      assert.equal(Object.isFrozen(definitions[0]), false);
    });
  });
});
