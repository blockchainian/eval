import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler } from '../src/index.ts';
import type { RunResult, SchedulerEvent, TaskContext, TaskDefinition } from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason: unknown) => void;
}

function createDeferred<T = unknown>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

/** Lets every pending microtask run, so the scheduler reaches a quiet state. */
function waitForIdle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function summarizeResults(result: RunResult): Array<[string, string, number, unknown]> {
  return [...result.results.values()].map((task) => [task.id, task.status, task.attempts, task.output]);
}

function pickStarts(events: readonly SchedulerEvent[]): string[] {
  return events.filter((event) => event.type === 'taskStart').map((event) => `${event.taskId}#${event.attempt}`);
}

describe('DagScheduler execution', () => {
  describe('empty graph', () => {
    it('succeeds immediately with no results and no completion order', async () => {
      const scheduler = new DagScheduler({ tasks: [] });

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.equal(result.results.size, 0);
      assert.deepEqual([...result.completionOrder], []);
    });
  });

  describe('graph shapes', () => {
    it('runs a linear chain and passes only the direct dependency output', async () => {
      const contexts = new Map<string, TaskContext>();
      const scheduler = new DagScheduler({
        tasks: [
          {
            id: 'c',
            dependencies: ['b'],
            run: (context) => {
              contexts.set('c', context);
              return (context.dependencyOutputs.b as number) * 10;
            },
          },
          {
            id: 'a',
            run: (context) => {
              contexts.set('a', context);
              return 1;
            },
          },
          {
            id: 'b',
            dependencies: ['a'],
            run: async (context) => {
              contexts.set('b', context);
              await Promise.resolve();
              return (context.dependencyOutputs.a as number) + 1;
            },
          },
        ],
      });

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(summarizeResults(result), [
        ['a', 'succeeded', 1, 1],
        ['b', 'succeeded', 1, 2],
        ['c', 'succeeded', 1, 20],
      ]);
      assert.deepEqual([...result.completionOrder], ['a', 'b', 'c']);

      assert.deepEqual({ ...contexts.get('a')?.dependencyOutputs }, {});
      assert.deepEqual({ ...contexts.get('b')?.dependencyOutputs }, { a: 1 });
      assert.deepEqual({ ...contexts.get('c')?.dependencyOutputs }, { b: 2 });

      for (const [id, context] of contexts) {
        assert.equal(context.taskId, id);
        assert.equal(context.attempt, 1);
        assert.ok(context.signal instanceof AbortSignal);
        assert.equal(context.signal.aborted, false);
        assert.ok(Object.isFrozen(context.dependencyOutputs), `${id} dependencyOutputs must be frozen`);
      }
    });

    it('runs a diamond and gives the join task both branches but not the root', async () => {
      const left = createDeferred<string>();
      const right = createDeferred<string>();
      const contexts = new Map<string, TaskContext>();
      const scheduler = new DagScheduler({
        tasks: [
          {
            id: 'root',
            run: (context) => {
              contexts.set('root', context);
              return 'R';
            },
          },
          {
            id: 'left',
            dependencies: ['root'],
            run: (context) => {
              contexts.set('left', context);
              return left.promise;
            },
          },
          {
            id: 'right',
            dependencies: ['root'],
            run: (context) => {
              contexts.set('right', context);
              return right.promise;
            },
          },
          {
            id: 'join',
            dependencies: ['left', 'right'],
            run: (context) => {
              contexts.set('join', context);
              return `${String(context.dependencyOutputs.left)}+${String(context.dependencyOutputs.right)}`;
            },
          },
        ],
      });

      const running = scheduler.run();
      await waitForIdle();

      assert.deepEqual([...contexts.keys()].sort(), ['left', 'right', 'root']);

      right.resolve('Rt');
      await waitForIdle();

      assert.equal(contexts.has('join'), false, 'join must wait for every dependency');

      left.resolve('Lt');
      const result = await running;

      assert.equal(result.success, true);
      assert.deepEqual(summarizeResults(result), [
        ['root', 'succeeded', 1, 'R'],
        ['left', 'succeeded', 1, 'Lt'],
        ['right', 'succeeded', 1, 'Rt'],
        ['join', 'succeeded', 1, 'Lt+Rt'],
      ]);
      assert.deepEqual([...result.completionOrder], ['root', 'right', 'left', 'join']);

      assert.deepEqual({ ...contexts.get('left')?.dependencyOutputs }, { root: 'R' });
      assert.deepEqual({ ...contexts.get('right')?.dependencyOutputs }, { root: 'R' });
      assert.deepEqual({ ...contexts.get('join')?.dependencyOutputs }, { left: 'Lt', right: 'Rt' });
      assert.ok(Object.isFrozen(contexts.get('join')?.dependencyOutputs));
    });

    it('runs a fan-out/fan-in graph and hides transitive and unrelated outputs', async () => {
      const contexts = new Map<string, TaskContext>();
      const record = (id: string, output: unknown) => (context: TaskContext) => {
        contexts.set(id, context);
        return output;
      };
      const scheduler = new DagScheduler({
        tasks: [
          { id: 'source', run: record('source', 0) },
          { id: 'x', dependencies: ['source'], run: record('x', 'X') },
          {
            id: 'y',
            dependencies: ['source'],
            run: async (context) => {
              contexts.set('y', context);
              return 'Y';
            },
          },
          { id: 'z', dependencies: ['source'], run: record('z', 'Z') },
          { id: 'sink', dependencies: ['x', 'y', 'z'], run: record('sink', 'done') },
          { id: 'unrelated', run: record('unrelated', 'U') },
        ],
      });

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(summarizeResults(result), [
        ['source', 'succeeded', 1, 0],
        ['unrelated', 'succeeded', 1, 'U'],
        ['x', 'succeeded', 1, 'X'],
        ['y', 'succeeded', 1, 'Y'],
        ['z', 'succeeded', 1, 'Z'],
        ['sink', 'succeeded', 1, 'done'],
      ]);
      assert.equal(result.completionOrder.length, 6);
      assert.equal(result.completionOrder[5], 'sink');

      for (const branch of ['x', 'y', 'z']) {
        assert.deepEqual({ ...contexts.get(branch)?.dependencyOutputs }, { source: 0 });
      }
      assert.deepEqual({ ...contexts.get('sink')?.dependencyOutputs }, { x: 'X', y: 'Y', z: 'Z' });
      assert.deepEqual({ ...contexts.get('unrelated')?.dependencyOutputs }, {});
    });

    it('treats repeated dependency IDs as one dependency', async () => {
      const contexts: TaskContext[] = [];
      const scheduler = new DagScheduler({
        tasks: [
          { id: 'a', run: () => 'A' },
          {
            id: 'b',
            dependencies: ['a', 'a', 'a'],
            run: (context) => {
              contexts.push(context);
              return Object.keys(context.dependencyOutputs);
            },
          },
        ],
      });

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.equal(contexts.length, 1);
      assert.deepEqual({ ...contexts[0]?.dependencyOutputs }, { a: 'A' });
      assert.deepEqual(summarizeResults(result), [
        ['a', 'succeeded', 1, 'A'],
        ['b', 'succeeded', 1, ['a']],
      ]);
      assert.deepEqual([...result.completionOrder], ['a', 'b']);
    });

    it('does not start a dependent before its dependency settles', async () => {
      const gate = createDeferred<number>();
      const started: string[] = [];
      const scheduler = new DagScheduler({
        tasks: [
          {
            id: 'a',
            run: () => {
              started.push('a');
              return gate.promise;
            },
          },
          {
            id: 'b',
            dependencies: ['a'],
            run: () => {
              started.push('b');
            },
          },
        ],
      });

      const running = scheduler.run();
      await waitForIdle();

      assert.deepEqual(started, ['a']);

      gate.resolve(7);
      const result = await running;

      assert.deepEqual(started, ['a', 'b']);
      assert.deepEqual(summarizeResults(result), [
        ['a', 'succeeded', 1, 7],
        ['b', 'succeeded', 1, undefined],
      ]);
    });
  });

  describe('concurrency limit', () => {
    it('never exceeds the limit and fills every free slot', async () => {
      const gates = new Map<string, Deferred<string>>();
      const ids = ['a', 'b', 'c', 'd', 'e'];
      const active = new Set<string>();
      let peak = 0;
      const scheduler = new DagScheduler({
        concurrency: 2,
        tasks: ids.map((id) => ({
          id,
          run: async () => {
            const gate = createDeferred<string>();
            gates.set(id, gate);
            active.add(id);
            peak = Math.max(peak, active.size);

            const output = await gate.promise;

            active.delete(id);
            return output;
          },
        })),
      });

      const running = scheduler.run();
      await waitForIdle();

      assert.deepEqual([...active], ['a', 'b']);

      gates.get('b')?.resolve('B');
      await waitForIdle();

      assert.deepEqual([...active].sort(), ['a', 'c']);

      gates.get('a')?.resolve('A');
      gates.get('c')?.resolve('C');
      await waitForIdle();

      assert.deepEqual([...active].sort(), ['d', 'e']);

      gates.get('e')?.resolve('E');
      gates.get('d')?.resolve('D');
      const result = await running;

      assert.equal(peak, 2);
      assert.equal(result.success, true);
      assert.deepEqual([...result.completionOrder], ['b', 'a', 'c', 'e', 'd']);
    });

    it('keeps the slot occupied while a task waits between retries', async () => {
      const events: SchedulerEvent[] = [];
      const blocker = createDeferred<string>();
      const secondAttemptStarted = createDeferred<string[]>();
      const scheduler = new DagScheduler({
        concurrency: 2,
        tasks: [
          {
            id: 'a',
            retry: { maxRetries: 1, delayMs: 5 },
            run: (context) => {
              if (context.attempt === 1) {
                throw new Error('first attempt fails');
              }

              secondAttemptStarted.resolve(pickStarts(events));
              return 'A';
            },
          },
          { id: 'b', run: () => blocker.promise },
          { id: 'c', run: () => 'C' },
        ],
      });
      scheduler.subscribe((event) => events.push(event));

      const running = scheduler.run();
      const startsBeforeRetry = await secondAttemptStarted.promise;

      assert.deepEqual(startsBeforeRetry, ['a#1', 'b#1', 'a#2']);

      blocker.resolve('B');
      const result = await running;

      const active = new Set<string>();
      let peak = 0;
      for (const event of events) {
        if (event.type === 'taskStart') {
          active.add(event.taskId);
          peak = Math.max(peak, active.size);
        }

        if (event.type === 'taskComplete') {
          active.delete(event.taskId);
        }
      }

      assert.equal(peak, 2);
      assert.equal(result.success, true);
      assert.deepEqual(summarizeResults(result), [
        ['a', 'succeeded', 2, 'A'],
        ['b', 'succeeded', 1, 'B'],
        ['c', 'succeeded', 1, 'C'],
      ]);
    });

    it('lets no other task take the only slot during a retry delay', async () => {
      const events: SchedulerEvent[] = [];
      const scheduler = new DagScheduler({
        concurrency: 1,
        tasks: [
          {
            id: 'a',
            retry: { maxRetries: 1, delayMs: 5 },
            run: (context) => {
              if (context.attempt === 1) {
                return Promise.reject(new Error('flaky'));
              }

              return 'A';
            },
          },
          { id: 'b', run: () => 'B' },
        ],
      });
      scheduler.subscribe((event) => events.push(event));

      const result = await scheduler.run();

      assert.deepEqual(
        events.map((event) => `${event.type}:${event.taskId}`),
        ['taskStart:a', 'taskRetry:a', 'taskStart:a', 'taskComplete:a', 'taskStart:b', 'taskComplete:b'],
      );
      assert.equal(result.success, true);
    });

    it('starts every ready task at once by default', async () => {
      const gate = createDeferred<void>();
      const started: string[] = [];
      const scheduler = new DagScheduler({
        tasks: ['d', 'c', 'b', 'a', 'e', 'f', 'g', 'h'].map((id) => ({
          id,
          run: async () => {
            started.push(id);
            await gate.promise;
          },
        })),
      });

      const running = scheduler.run();
      await waitForIdle();

      assert.deepEqual(started, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);

      gate.resolve();
      const result = await running;

      assert.equal(result.success, true);
    });
  });

  describe('deterministic dispatch', () => {
    it('starts independent ready tasks in lexicographic order regardless of definition order', async () => {
      const events: SchedulerEvent[] = [];
      const calls: string[] = [];
      const scheduler = new DagScheduler({
        tasks: ['delta', 'Bravo', 'alpha', 'charlie', 'a10', 'a2'].map((id) => ({
          id,
          run: () => {
            calls.push(id);
          },
        })),
      });
      scheduler.subscribe((event) => events.push(event));

      await scheduler.run();

      const expected = ['Bravo', 'a10', 'a2', 'alpha', 'charlie', 'delta'];
      assert.deepEqual(calls, expected);
      assert.deepEqual(pickStarts(events), expected.map((id) => `${id}#1`));
    });

    it('starts dependents that become ready together in lexicographic order', async () => {
      const calls: string[] = [];
      const record = (id: string) => () => {
        calls.push(id);
      };
      const scheduler = new DagScheduler({
        tasks: [
          { id: 'zeta', dependencies: ['root'], run: record('zeta') },
          { id: 'mu', dependencies: ['root'], run: record('mu') },
          { id: 'alpha', dependencies: ['root'], run: record('alpha') },
          { id: 'root', run: record('root') },
        ],
      });

      await scheduler.run();

      assert.deepEqual(calls, ['root', 'alpha', 'mu', 'zeta']);
    });

    it('refills freed slots with the lexicographically smallest ready task', async () => {
      const gates = new Map<string, Deferred<void>>();
      const events: SchedulerEvent[] = [];
      const scheduler = new DagScheduler({
        concurrency: 1,
        tasks: [
          { id: 'c', run: () => gates.get('c')?.promise },
          { id: 'b', dependencies: ['a'], run: () => gates.get('b')?.promise },
          { id: 'a', run: () => gates.get('a')?.promise },
          { id: 'd', run: () => gates.get('d')?.promise },
        ],
      });
      for (const id of ['a', 'b', 'c', 'd']) {
        gates.set(id, createDeferred<void>());
      }
      scheduler.subscribe((event) => events.push(event));

      const running = scheduler.run();
      await waitForIdle();

      assert.deepEqual(pickStarts(events), ['a#1']);

      gates.get('a')?.resolve();
      await waitForIdle();

      assert.deepEqual(pickStarts(events), ['a#1', 'b#1'], 'newly ready b must beat c, which waited longer');

      gates.get('b')?.resolve();
      await waitForIdle();

      assert.deepEqual(pickStarts(events), ['a#1', 'b#1', 'c#1']);

      gates.get('c')?.resolve();
      gates.get('d')?.resolve();
      const result = await running;

      assert.deepEqual(pickStarts(events), ['a#1', 'b#1', 'c#1', 'd#1']);
      assert.deepEqual([...result.completionOrder], ['a', 'b', 'c', 'd']);
    });
  });

  describe('lifecycle events', () => {
    it('emits start, retry and complete with the documented fields in order', async () => {
      const events: SchedulerEvent[] = [];
      const failure = new Error('transient');
      const lastEventAtCall: Array<SchedulerEvent | undefined> = [];
      const scheduler = new DagScheduler({
        tasks: [
          {
            id: 'a',
            retry: { maxRetries: 2 },
            run: (context) => {
              lastEventAtCall.push(events.at(-1));
              if (context.attempt === 1) {
                throw failure;
              }

              return 'A';
            },
          },
          {
            id: 'b',
            dependencies: ['a'],
            run: async () => {
              lastEventAtCall.push(events.at(-1));
              return 'B';
            },
          },
        ],
      });
      scheduler.subscribe((event) => events.push(event));

      const result = await scheduler.run();

      assert.deepEqual(events, [
        { type: 'taskStart', taskId: 'a', attempt: 1 },
        { type: 'taskRetry', taskId: 'a', attempt: 1, error: failure },
        { type: 'taskStart', taskId: 'a', attempt: 2 },
        { type: 'taskComplete', taskId: 'a', status: 'succeeded', attempts: 2 },
        { type: 'taskStart', taskId: 'b', attempt: 1 },
        { type: 'taskComplete', taskId: 'b', status: 'succeeded', attempts: 1 },
      ]);
      const retryEvent = events[1];
      assert.ok(retryEvent?.type === 'taskRetry');
      assert.equal(retryEvent.error, failure);

      assert.deepEqual(lastEventAtCall, [
        { type: 'taskStart', taskId: 'a', attempt: 1 },
        { type: 'taskStart', taskId: 'a', attempt: 2 },
        { type: 'taskStart', taskId: 'b', attempt: 1 },
      ]);
      assert.deepEqual(summarizeResults(result), [
        ['a', 'succeeded', 2, 'A'],
        ['b', 'succeeded', 1, 'B'],
      ]);
    });

    it('emits exactly one complete per task with its terminal status in continue-on-error mode', async () => {
      const events: SchedulerEvent[] = [];
      const scheduler = new DagScheduler({
        failureMode: 'continue-on-error',
        tasks: [
          {
            id: 'bad',
            retry: { maxRetries: 1 },
            run: () => {
              throw new Error('always');
            },
          },
          { id: 'child', dependencies: ['bad'], run: () => 'never' },
          { id: 'grandchild', dependencies: ['child'], run: () => 'never' },
          { id: 'good', run: async () => 'G' },
        ],
      });
      scheduler.subscribe((event) => events.push(event));

      const result = await scheduler.run();

      const completes = events.filter((event) => event.type === 'taskComplete');
      assert.deepEqual(completes.map((event) => event.taskId).sort(), ['bad', 'child', 'good', 'grandchild']);
      for (const event of completes) {
        const task = result.results.get(event.taskId);
        assert.equal(event.status, task?.status);
        assert.equal(event.attempts, task?.attempts);
      }
      assert.equal(result.results.get('bad')?.status, 'failed');
      assert.equal(result.results.get('bad')?.attempts, 2);
      assert.equal(result.results.get('grandchild')?.status, 'skipped');
    });

    it('emits exactly one complete per task when fail-fast cancels the rest', async () => {
      const events: SchedulerEvent[] = [];
      const scheduler = new DagScheduler({
        concurrency: 1,
        tasks: [
          {
            id: 'a',
            run: () => {
              throw new Error('boom');
            },
          },
          { id: 'b', run: () => 'B' },
          { id: 'c', dependencies: ['b'], run: () => 'C' },
        ],
      });
      scheduler.subscribe((event) => events.push(event));

      const result = await scheduler.run();

      const completes = events.filter((event) => event.type === 'taskComplete');
      assert.deepEqual(completes, [
        { type: 'taskComplete', taskId: 'a', status: 'failed', attempts: 1 },
        { type: 'taskComplete', taskId: 'b', status: 'cancelled', attempts: 0 },
        { type: 'taskComplete', taskId: 'c', status: 'cancelled', attempts: 0 },
      ]);
      assert.equal(result.success, false);
    });

    it('stops delivering events after unsubscribing mid-run', async () => {
      const gate = createDeferred<void>();
      const received: SchedulerEvent[] = [];
      const scheduler = new DagScheduler({
        tasks: [
          { id: 'a', run: () => gate.promise },
          { id: 'b', dependencies: ['a'], run: () => 'B' },
        ],
      });
      const unsubscribe = scheduler.subscribe((event) => received.push(event));

      const running = scheduler.run();
      await waitForIdle();
      unsubscribe();
      gate.resolve();
      const result = await running;

      assert.deepEqual(received, [{ type: 'taskStart', taskId: 'a', attempt: 1 }]);
      assert.equal(result.success, true);
    });

    it('allows unsubscribing twice without affecting other subscribers', async () => {
      const first: SchedulerEvent[] = [];
      const second: SchedulerEvent[] = [];
      const scheduler = new DagScheduler({ tasks: [{ id: 'a', run: () => 'A' }] });
      const unsubscribeFirst = scheduler.subscribe((event) => first.push(event));
      scheduler.subscribe((event) => second.push(event));

      unsubscribeFirst();
      unsubscribeFirst();
      await scheduler.run();

      assert.deepEqual(first, []);
      assert.deepEqual(second, [
        { type: 'taskStart', taskId: 'a', attempt: 1 },
        { type: 'taskComplete', taskId: 'a', status: 'succeeded', attempts: 1 },
      ]);
    });

    it('delivers every event to every subscriber', async () => {
      const first: SchedulerEvent[] = [];
      const second: SchedulerEvent[] = [];
      const scheduler = new DagScheduler({
        tasks: [
          { id: 'a', run: () => 'A' },
          { id: 'b', dependencies: ['a'], run: async () => 'B' },
        ],
      });
      scheduler.subscribe((event) => first.push(event));
      scheduler.subscribe((event) => second.push(event));

      await scheduler.run();

      assert.equal(first.length, 4);
      assert.deepEqual(second, first);
    });

    it('keeps running when a subscriber throws', async () => {
      const received: SchedulerEvent[] = [];
      const scheduler = new DagScheduler({
        tasks: [
          { id: 'a', run: () => 'A' },
          { id: 'b', dependencies: ['a'], run: () => 'B' },
        ],
      });
      scheduler.subscribe(() => {
        throw new Error('listener failure');
      });
      scheduler.subscribe((event) => received.push(event));

      const result = await scheduler.run();

      assert.equal(result.success, true);
      assert.deepEqual(summarizeResults(result), [
        ['a', 'succeeded', 1, 'A'],
        ['b', 'succeeded', 1, 'B'],
      ]);
      assert.equal(received.length, 4);
    });
  });

  describe('reuse', () => {
    it('runs the same scheduler repeatedly with independent results', async () => {
      const events: SchedulerEvent[] = [];
      let invocations = 0;
      const scheduler = new DagScheduler({
        tasks: [
          {
            id: 'a',
            retry: { maxRetries: 1 },
            run: (context) => {
              invocations += 1;
              if (context.attempt === 1) {
                throw new Error('first attempt of each run fails');
              }

              return `a-${invocations}`;
            },
          },
          {
            id: 'b',
            dependencies: ['a'],
            run: (context) => `b-from-${String(context.dependencyOutputs.a)}`,
          },
        ],
      });
      scheduler.subscribe((event) => events.push(event));

      const first = await scheduler.run();
      const firstSummary = summarizeResults(first);
      const firstOrder = [...first.completionOrder];
      const firstEvents = events.splice(0);

      const second = await scheduler.run();
      const secondEvents = events.splice(0);

      assert.deepEqual(firstSummary, [
        ['a', 'succeeded', 2, 'a-2'],
        ['b', 'succeeded', 1, 'b-from-a-2'],
      ]);
      assert.deepEqual(summarizeResults(second), [
        ['a', 'succeeded', 2, 'a-4'],
        ['b', 'succeeded', 1, 'b-from-a-4'],
      ]);
      assert.deepEqual(summarizeResults(first), firstSummary, 'the second run must not alter the first result');
      assert.deepEqual([...first.completionOrder], firstOrder);
      assert.notEqual(first.results, second.results);

      assert.deepEqual(pickStarts(firstEvents), ['a#1', 'a#2', 'b#1']);
      assert.deepEqual(pickStarts(secondEvents), ['a#1', 'a#2', 'b#1']);
    });

    it('does not mutate the task definitions', async () => {
      const dependencies = Object.freeze(['a', 'a']);
      const retry = Object.freeze({ maxRetries: 1, delayMs: 0 });
      const tasks: TaskDefinition[] = [
        Object.freeze({ id: 'b', dependencies, run: () => 'B' }),
        Object.freeze({ id: 'a', retry, run: () => 'A' }),
      ];
      const frozenTasks = Object.freeze(tasks);
      const scheduler = new DagScheduler(Object.freeze({ tasks: frozenTasks, concurrency: 1 }));

      const first = await scheduler.run();
      const second = await scheduler.run();

      assert.equal(first.success, true);
      assert.equal(second.success, true);
      assert.deepEqual(frozenTasks.map((task) => task.id), ['b', 'a']);
      assert.deepEqual([...dependencies], ['a', 'a']);
      assert.deepEqual({ ...retry }, { maxRetries: 1, delayMs: 0 });
      assert.deepEqual(Object.keys(frozenTasks[0] ?? {}), ['id', 'dependencies', 'run']);
      assert.deepEqual(Object.keys(frozenTasks[1] ?? {}), ['id', 'retry', 'run']);
    });
  });
});
