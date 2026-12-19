import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Failure modes', () => {
  describe('fail-fast (default)', () => {
    it('signals in-flight tasks, settles them appropriately, cancels unstarted tasks, and waits for settlement', async () => {
      const rootError = new Error('boom');
      let resolveWorkerObservedAbort = false;
      let rejectWorkerObservedAbort = false;
      let resolveWorkerSettledBeforeRunFinished = false;
      let rejectWorkerSettledBeforeRunFinished = false;
      let unstartedRan = false;

      const tasks: TaskDefinition[] = [
        {
          id: 'a-failer',
          run: async () => {
            await delay(15);
            throw rootError;
          },
        },
        {
          id: 'b-inflight-resolves',
          run: async (ctx) => {
            await new Promise<void>((resolve) => {
              ctx.signal.addEventListener(
                'abort',
                () => {
                  resolveWorkerObservedAbort = true;
                  setTimeout(() => {
                    resolveWorkerSettledBeforeRunFinished = true;
                    resolve();
                  }, 25);
                },
                { once: true }
              );
            });
            return 'finished-anyway';
          },
        },
        {
          id: 'c-inflight-rejects',
          run: async (ctx) => {
            await new Promise<void>((_, reject) => {
              ctx.signal.addEventListener(
                'abort',
                () => {
                  rejectWorkerObservedAbort = true;
                  setTimeout(() => {
                    rejectWorkerSettledBeforeRunFinished = true;
                    reject(new Error('aborted'));
                  }, 20);
                },
                { once: true }
              );
            });
          },
        },
        {
          id: 'd-unstarted',
          dependencies: ['b-inflight-resolves'],
          run: () => {
            unstartedRan = true;
            return 'never';
          },
        },
      ];

      const summary = await new DagScheduler(tasks).run();

      assert.equal(resolveWorkerObservedAbort, true);
      assert.equal(rejectWorkerObservedAbort, true);
      assert.equal(resolveWorkerSettledBeforeRunFinished, true);
      assert.equal(rejectWorkerSettledBeforeRunFinished, true);
      assert.equal(unstartedRan, false);

      assert.equal(summary.succeeded, false);
      assert.deepEqual(summary.results.get('a-failer'), {
        taskId: 'a-failer',
        status: 'failed',
        attempts: 1,
        error: rootError,
      });
      assert.deepEqual(summary.results.get('b-inflight-resolves'), {
        taskId: 'b-inflight-resolves',
        status: 'succeeded',
        attempts: 1,
        output: 'finished-anyway',
      });
      assert.deepEqual(summary.results.get('c-inflight-rejects'), {
        taskId: 'c-inflight-rejects',
        status: 'cancelled',
        attempts: 1,
      });
      assert.deepEqual(summary.results.get('d-unstarted'), {
        taskId: 'd-unstarted',
        status: 'cancelled',
        attempts: 0,
      });
      assert.deepEqual(summary.completionOrder, [
        'a-failer',
        'b-inflight-resolves',
      ]);
    });

    it('cancels queued ready tasks that have not started under finite concurrency', async () => {
      let ranB = false;

      const tasks: TaskDefinition[] = [
        {
          id: 'a',
          run: () => {
            throw new Error('sync fail');
          },
        },
        {
          id: 'b',
          run: () => {
            ranB = true;
            return 'b';
          },
        },
      ];

      const summary = await new DagScheduler(tasks, { concurrency: 1 }).run();

      assert.equal(summary.succeeded, false);
      assert.equal(ranB, false);
      assert.equal(summary.results.get('a')?.status, 'failed');
      assert.deepEqual(summary.results.get('b'), {
        taskId: 'b',
        status: 'cancelled',
        attempts: 0,
      });
    });
  });

  describe('continue-on-error', () => {
    it('skips direct and transitive dependents while independent branches succeed', async () => {
      const failure = new Error('branch-a failed');
      let directRan = false;
      let transitiveRan = false;
      let diamondJoinRan = false;

      const tasks: TaskDefinition[] = [
        {
          id: 'a-root',
          run: async () => {
            await delay(10);
            throw failure;
          },
        },
        {
          id: 'a-direct',
          dependencies: ['a-root'],
          run: () => {
            directRan = true;
          },
        },
        {
          id: 'a-transitive',
          dependencies: ['a-direct'],
          run: () => {
            transitiveRan = true;
          },
        },
        {
          id: 'b-root',
          run: async (ctx) => {
            await delay(25);
            assert.equal(ctx.signal.aborted, false);
            return 'b-ok';
          },
        },
        {
          id: 'b-child',
          dependencies: ['b-root'],
          run: (ctx) => `${String(ctx.dependencies['b-root'])}-child`,
        },
        {
          id: 'mixed-join',
          dependencies: ['a-direct', 'b-root'],
          run: () => {
            diamondJoinRan = true;
          },
        },
      ];

      const summary = await new DagScheduler(tasks, {
        failureMode: 'continue-on-error',
      }).run();

      assert.equal(summary.succeeded, false);
      assert.equal(directRan, false);
      assert.equal(transitiveRan, false);
      assert.equal(diamondJoinRan, false);

      assert.deepEqual(summary.results.get('a-root'), {
        taskId: 'a-root',
        status: 'failed',
        attempts: 1,
        error: failure,
      });
      assert.deepEqual(summary.results.get('a-direct'), {
        taskId: 'a-direct',
        status: 'skipped',
        attempts: 0,
      });
      assert.deepEqual(summary.results.get('a-transitive'), {
        taskId: 'a-transitive',
        status: 'skipped',
        attempts: 0,
      });
      assert.deepEqual(summary.results.get('mixed-join'), {
        taskId: 'mixed-join',
        status: 'skipped',
        attempts: 0,
      });
      assert.deepEqual(summary.results.get('b-root'), {
        taskId: 'b-root',
        status: 'succeeded',
        attempts: 1,
        output: 'b-ok',
      });
      assert.deepEqual(summary.results.get('b-child'), {
        taskId: 'b-child',
        status: 'succeeded',
        attempts: 1,
        output: 'b-ok-child',
      });
      assert.deepEqual(summary.completionOrder, [
        'a-root',
        'b-root',
        'b-child',
      ]);
    });
  });
});
