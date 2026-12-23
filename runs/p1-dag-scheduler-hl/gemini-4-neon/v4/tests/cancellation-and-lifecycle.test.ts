import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DagScheduler,
  type TaskDefinition,
  type TaskLifecycleEvent,
} from '../src/index.ts';

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('External cancellation and lifecycle notifications', () => {
  describe('external cancellation', () => {
    it('settles all tasks as cancelled with 0 attempts when scheduler signal is pre-aborted', async () => {
      const controller = new AbortController();
      controller.abort();

      let invoked = false;
      const tasks: TaskDefinition[] = [
        {
          id: 'a',
          run: () => {
            invoked = true;
            return 'a';
          },
        },
        {
          id: 'b',
          dependencies: ['a'],
          run: () => {
            invoked = true;
            return 'b';
          },
        },
      ];

      const scheduler = new DagScheduler(tasks, { signal: controller.signal });
      const result = await scheduler.run();

      assert.equal(invoked, false);
      assert.equal(result.succeeded, false);
      assert.deepEqual(result.completionOrder, []);

      for (const taskId of ['a', 'b']) {
        const outcome = result.outcomes.get(taskId);
        assert.ok(outcome && outcome.status === 'cancelled');
        assert.equal(outcome.attempts, 0);
      }
    });

    it('settles all tasks as cancelled with 0 attempts when per-run signal is pre-aborted', async () => {
      const runController = new AbortController();
      runController.abort();

      let invoked = false;
      const scheduler = new DagScheduler([
        {
          id: 'a',
          run: () => {
            invoked = true;
            return 'a';
          },
        },
      ]);

      const result = await scheduler.run({ signal: runController.signal });

      assert.equal(invoked, false);
      assert.equal(result.succeeded, false);
      assert.equal(result.outcomes.get('a')?.status, 'cancelled');
      assert.equal(result.outcomes.get('a')?.attempts, 0);
    });

    it('handles mid-run cancellation via both scheduler-level and per-run signals', async () => {
      for (const mode of ['scheduler-signal', 'run-signal'] as const) {
        const controller = new AbortController();
        const taskAGate = createDeferred<void>();
        const taskBStarted = createDeferred<void>();
        let taskCInvoked = false;

        const tasks: TaskDefinition[] = [
          {
            id: 'a-resolves',
            run: async () => {
              await taskAGate.promise;
              return 'done-a';
            },
          },
          {
            id: 'b-aborts',
            run: async ({ signal }) => {
              taskBStarted.resolve();
              await new Promise<void>((_resolve, reject) => {
                signal.addEventListener('abort', () => reject(new Error('cancelled')));
              });
            },
          },
          {
            id: 'c-unstarted',
            dependencies: ['a-resolves'],
            run: () => {
              taskCInvoked = true;
              return 'never';
            },
          },
        ];

        const scheduler =
          mode === 'scheduler-signal'
            ? new DagScheduler(tasks, { signal: controller.signal })
            : new DagScheduler(tasks);

        const runPromise =
          mode === 'run-signal'
            ? scheduler.run({ signal: controller.signal })
            : scheduler.run();

        await taskBStarted.promise;
        controller.abort();
        taskAGate.resolve();

        const result = await runPromise;

        assert.equal(result.succeeded, false);
        assert.equal(taskCInvoked, false);
        assert.equal(result.outcomes.get('a-resolves')?.status, 'succeeded');
        assert.equal(result.outcomes.get('b-aborts')?.status, 'cancelled');
        assert.equal(result.outcomes.get('b-aborts')?.attempts, 1);
        assert.equal(result.outcomes.get('c-unstarted')?.status, 'cancelled');
        assert.equal(result.outcomes.get('c-unstarted')?.attempts, 0);
        assert.deepEqual(result.completionOrder, ['a-resolves']);
      }
    });
  });

  describe('lifecycle notifications', () => {
    it('emits start, retry, and exactly-once completion events synchronously', async () => {
      const timeline: string[] = [];
      const events: TaskLifecycleEvent[] = [];

      const tasks: TaskDefinition[] = [
        {
          id: 'a',
          retry: { maxRetries: 1, delayMs: 0 },
          run: ({ attempt }) => {
            timeline.push(`run:a:${attempt}`);

            if (attempt === 1) {
              throw new Error('retry-once');
            }

            return 'ok';
          },
        },
        {
          id: 'b',
          dependencies: ['a'],
          run: () => {
            timeline.push('run:b:1');
            return 'done';
          },
        },
      ];

      const scheduler = new DagScheduler(tasks);
      scheduler.subscribe((event) => {
        events.push(event);
        timeline.push(`event:${event.type}:${event.taskId}`);
      });

      const result = await scheduler.run();

      assert.equal(result.succeeded, true);
      assert.deepEqual(timeline, [
        'event:task-start:a',
        'run:a:1',
        'event:task-retry:a',
        'event:task-start:a',
        'run:a:2',
        'event:task-complete:a',
        'event:task-start:b',
        'run:b:1',
        'event:task-complete:b',
      ]);

      const completeCounts = new Map<string, number>();

      for (const event of events) {
        if (event.type === 'task-complete') {
          completeCounts.set(event.taskId, (completeCounts.get(event.taskId) ?? 0) + 1);
        }
      }

      assert.equal(completeCounts.get('a'), 1);
      assert.equal(completeCounts.get('b'), 1);
    });

    it('supports idempotent unsubscribing and isolates throwing listeners', async () => {
      const receivedByActive: TaskLifecycleEvent[] = [];
      const receivedByUnsubscribed: TaskLifecycleEvent[] = [];

      const scheduler = new DagScheduler([
        { id: 'a', run: () => 1 },
        { id: 'b', dependencies: ['a'], run: () => 2 },
      ]);

      const unsubscribeFirst = scheduler.subscribe((event) => {
        receivedByUnsubscribed.push(event);
        // Unsubscribe mid-run and call twice to confirm idempotency
        unsubscribeFirst();
        unsubscribeFirst();
      });

      scheduler.subscribe(() => {
        throw new Error('listener failure must not break scheduler');
      });

      scheduler.subscribe((event) => {
        receivedByActive.push(event);
      });

      const result = await scheduler.run();

      assert.equal(result.succeeded, true);
      assert.equal(receivedByUnsubscribed.length, 1);
      assert.equal(receivedByActive.length, 4);
    });
  });
});
