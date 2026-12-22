import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DagScheduler,
  runTaskGraph,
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

describe('Retries and failure modes', () => {
  describe('retry behavior', () => {
    it('succeeds on retry after synchronous throws and asynchronous rejections', async () => {
      const seenAttempts: number[] = [];

      const tasks: TaskDefinition[] = [
        {
          id: 'flaky',
          retry: { maxRetries: 2 },
          run: ({ attempt }) => {
            seenAttempts.push(attempt);

            if (attempt === 1) {
              throw new Error('sync boom');
            }

            if (attempt === 2) {
              return Promise.reject(new Error('async boom'));
            }

            return 'finally-ok';
          },
        },
      ];

      const result = await runTaskGraph(tasks);

      assert.equal(result.succeeded, true);
      assert.deepEqual(seenAttempts, [1, 2, 3]);

      const outcome = result.outcomes.get('flaky');
      assert.ok(outcome && outcome.status === 'succeeded');
      assert.equal(outcome.attempts, 3);
      assert.equal(outcome.output, 'finally-ok');
    });

    it('fails after exhausting retries and records the final error', async () => {
      const tasks: TaskDefinition[] = [
        {
          id: 'always-fails',
          retry: { maxRetries: 2, delayMs: 0 },
          run: ({ attempt }) => {
            throw new Error(`failure-${attempt}`);
          },
        },
      ];

      const result = await runTaskGraph(tasks);

      assert.equal(result.succeeded, false);
      assert.deepEqual(result.completionOrder, ['always-fails']);

      const outcome = result.outcomes.get('always-fails');
      assert.ok(outcome && outcome.status === 'failed');
      assert.equal(outcome.attempts, 3);
      assert.ok(outcome.error instanceof Error);
      assert.equal(outcome.error.message, 'failure-3');
    });

    it('waits at least the configured retry delay between attempts', async () => {
      const attemptTimestamps: number[] = [];

      const tasks: TaskDefinition[] = [
        {
          id: 'delayed',
          retry: { maxRetries: 1, delayMs: 35 },
          run: ({ attempt }) => {
            attemptTimestamps.push(Date.now());

            if (attempt === 1) {
              throw new Error('retry me');
            }

            return 'ok';
          },
        },
      ];

      const result = await runTaskGraph(tasks);

      assert.equal(result.succeeded, true);
      assert.equal(attemptTimestamps.length, 2);

      const elapsedMs = attemptTimestamps[1]! - attemptTimestamps[0]!;
      assert.ok(elapsedMs >= 25, `Expected retry delay >= 25ms, got ${elapsedMs}ms`);
    });

    it('aborts a retry delay immediately when cancelled during the wait', async () => {
      const controller = new AbortController();
      const retryStarted = createDeferred<void>();

      const tasks: TaskDefinition[] = [
        {
          id: 'long-delay',
          retry: { maxRetries: 2, delayMs: 10_000 },
          run: () => {
            throw new Error('fail attempt 1');
          },
        },
      ];

      const scheduler = new DagScheduler(tasks);
      scheduler.subscribe((event) => {
        if (event.type === 'task-retry') {
          retryStarted.resolve();
        }
      });

      const startedAt = Date.now();
      const runPromise = scheduler.run({ signal: controller.signal });

      await retryStarted.promise;
      controller.abort();

      const result = await runPromise;
      const elapsedMs = Date.now() - startedAt;

      assert.equal(result.succeeded, false);
      assert.ok(elapsedMs < 1000, `Expected immediate abort during retry delay, took ${elapsedMs}ms`);

      const outcome = result.outcomes.get('long-delay');
      assert.ok(outcome && outcome.status === 'cancelled');
      assert.equal(outcome.attempts, 1);
      assert.deepEqual(result.completionOrder, []);
    });
  });

  describe('fail-fast mode', () => {
    it('cancels unstarted tasks, signals in-flight tasks, and waits for in-flight tasks to settle', async () => {
      const failingGate = createDeferred<void>();
      const resolvingGate = createDeferred<void>();
      const rejectingGate = createDeferred<void>();
      let inFlightObservedAbort = false;
      let unstartedInvoked = false;

      const tasks: TaskDefinition[] = [
        {
          id: 'a-fails',
          run: async () => {
            await failingGate.promise;
            throw new Error('fatal');
          },
        },
        {
          id: 'b-resolves-after-cancel',
          run: async ({ signal }) => {
            signal.addEventListener('abort', () => {
              inFlightObservedAbort = true;
            });
            await resolvingGate.promise;
            return 'finished-anyway';
          },
        },
        {
          id: 'c-rejects-after-cancel',
          run: async ({ signal }) => {
            await new Promise<void>((_resolve, reject) => {
              signal.addEventListener('abort', () => {
                rejectingGate.promise.then(() => reject(new Error('aborted by signal')));
              });
            });
          },
        },
        {
          id: 'd-unstarted',
          dependencies: ['b-resolves-after-cancel'],
          run: () => {
            unstartedInvoked = true;
            return 'never';
          },
        },
      ];

      const scheduler = new DagScheduler(tasks, { failureMode: 'fail-fast' });
      const runPromise = scheduler.run();

      let runSettled = false;
      void runPromise.then(() => {
        runSettled = true;
      });

      failingGate.resolve();
      await new Promise((resolve) => setTimeout(resolve, 15));

      assert.equal(inFlightObservedAbort, true);
      assert.equal(runSettled, false);

      resolvingGate.resolve();
      rejectingGate.resolve();

      const result = await runPromise;

      assert.equal(result.succeeded, false);
      assert.equal(unstartedInvoked, false);

      const failOutcome = result.outcomes.get('a-fails');
      assert.ok(failOutcome && failOutcome.status === 'failed');
      assert.equal(failOutcome.attempts, 1);

      const resolvedOutcome = result.outcomes.get('b-resolves-after-cancel');
      assert.ok(resolvedOutcome && resolvedOutcome.status === 'succeeded');
      assert.equal(resolvedOutcome.output, 'finished-anyway');

      const rejectedOutcome = result.outcomes.get('c-rejects-after-cancel');
      assert.ok(rejectedOutcome && rejectedOutcome.status === 'cancelled');
      assert.equal(rejectedOutcome.attempts, 1);

      const unstartedOutcome = result.outcomes.get('d-unstarted');
      assert.ok(unstartedOutcome && unstartedOutcome.status === 'cancelled');
      assert.equal(unstartedOutcome.attempts, 0);

      assert.deepEqual(result.completionOrder, ['a-fails', 'b-resolves-after-cancel']);
    });
  });

  describe('continue-on-error mode', () => {
    it('skips direct and transitive dependents while independent branches succeed', async () => {
      const completedEvents: TaskLifecycleEvent[] = [];

      const tasks: TaskDefinition[] = [
        {
          id: 'a-fails',
          run: () => {
            throw new Error('branch-1 broken');
          },
        },
        {
          id: 'b-direct-dep',
          dependencies: ['a-fails'],
          run: () => 'never',
        },
        {
          id: 'c-transitive-dep',
          dependencies: ['b-direct-dep'],
          run: () => 'never',
        },
        {
          id: 'd-independent',
          run: () => 'ok-d',
        },
        {
          id: 'e-independent-child',
          dependencies: ['d-independent'],
          run: ({ dependencyOutputs }) => `${dependencyOutputs.get('d-independent') as string}-e`,
        },
        {
          id: 'f-mixed-join',
          dependencies: ['a-fails', 'd-independent'],
          run: () => 'never',
        },
      ];

      const scheduler = new DagScheduler(tasks, { failureMode: 'continue-on-error' });
      scheduler.subscribe((event) => {
        if (event.type === 'task-complete') {
          completedEvents.push(event);
        }
      });

      const result = await scheduler.run();

      assert.equal(result.succeeded, false);
      assert.equal(result.outcomes.get('a-fails')?.status, 'failed');

      for (const skippedId of ['b-direct-dep', 'c-transitive-dep', 'f-mixed-join']) {
        const outcome = result.outcomes.get(skippedId);
        assert.ok(outcome && outcome.status === 'skipped');
        assert.equal(outcome.attempts, 0);
      }

      const independentChild = result.outcomes.get('e-independent-child');
      assert.ok(independentChild && independentChild.status === 'succeeded');
      assert.equal(independentChild.output, 'ok-d-e');

      assert.equal(completedEvents.length, tasks.length);
      assert.ok(result.completionOrder.includes('a-fails'));
      assert.ok(result.completionOrder.includes('d-independent'));
      assert.ok(result.completionOrder.includes('e-independent-child'));
      assert.equal(result.completionOrder.length, 3);
    });
  });
});
