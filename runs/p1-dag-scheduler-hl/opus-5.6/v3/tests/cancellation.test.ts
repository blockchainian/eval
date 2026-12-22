import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DagScheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';
import { createDeferred, describeOutcomes, flushPromises } from './support.ts';

describe('external cancellation', () => {
  for (const source of ['scheduler', 'run'] as const) {
    describe(`through the ${source} signal`, () => {
      it('invokes no task when already aborted', async () => {
        const controllers = { scheduler: new AbortController(), run: new AbortController() };
        const invokedIds: string[] = [];
        const scheduler = new DagScheduler(
          [
            { id: 'a', run: () => invokedIds.push('a') },
            { id: 'b', dependencies: ['a'], run: () => invokedIds.push('b') },
          ],
          { signal: controllers.scheduler.signal },
        );

        controllers[source].abort();
        const summary = await scheduler.run({ signal: controllers.run.signal });

        assert.equal(summary.success, false);
        assert.deepEqual(invokedIds, []);
        assert.deepEqual(describeOutcomes(summary), { a: ['cancelled', 0], b: ['cancelled', 0] });
      });

      it('signals in-flight tasks and cancels unstarted ones', async () => {
        const controllers = { scheduler: new AbortController(), run: new AbortController() };
        const observedAbort = createDeferred();
        const scheduler = new DagScheduler(
          [
            {
              id: 'a',
              run: ({ signal }) => {
                signal.addEventListener('abort', () => observedAbort.resolve());
                return observedAbort.promise;
              },
            },
            { id: 'b', dependencies: ['a'], run: () => {} },
            { id: 'c', run: () => {} },
          ],
          { concurrency: 1, signal: controllers.scheduler.signal },
        );

        const running = scheduler.run({ signal: controllers.run.signal });
        controllers[source].abort();
        const summary = await running;

        assert.deepEqual(describeOutcomes(summary), {
          a: ['succeeded', 1],
          b: ['cancelled', 0],
          c: ['cancelled', 0],
        });
      });
    });
  }

  it('waits for in-flight tasks, cancelling those that reject', async () => {
    const cancellation = new AbortController();
    const resolvingTask = createDeferred();
    const rejectingTask = createDeferred();
    let settled = false;
    const tasks: TaskDefinition[] = [
      { id: 'rejecting', retry: { maxRetries: 2 }, run: () => rejectingTask.promise },
      { id: 'resolving', run: () => resolvingTask.promise },
    ];

    const running = new DagScheduler(tasks).run({ signal: cancellation.signal }).finally(() => {
      settled = true;
    });
    cancellation.abort();
    rejectingTask.reject(new Error('interrupted'));
    await flushPromises();
    const settledEarly = settled;
    resolvingTask.resolve();
    const summary = await running;

    assert.equal(settledEarly, false);
    assert.deepEqual(describeOutcomes(summary), {
      rejecting: ['cancelled', 1],
      resolving: ['succeeded', 1],
    });
    assert.deepEqual(summary.completionOrder, ['resolving']);
  });
});
