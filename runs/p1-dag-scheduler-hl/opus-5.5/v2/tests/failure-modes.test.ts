import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DagScheduler } from '../src/index.ts';
import { countCalls, sleep, waitForAbort } from './helpers.ts';

describe('fail-fast mode', () => {
  it('is the default failure mode', async () => {
    const error = new Error('a failed');
    const dependent = countCalls({ id: 'b', dependsOn: ['a'] });

    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: () => {
          throw error;
        },
      },
      dependent.task,
    ]);

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.equal(dependent.calls(), 0);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error });
    assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
  });

  it('aborts the signal seen by in-flight tasks', async () => {
    let sawAbort = false;

    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: async () => {
          await sleep(5);
          throw new Error('a failed');
        },
      },
      {
        id: 'b',
        run: async ({ signal }) => {
          sawAbort = await waitForAbort(signal);

          return 'b done';
        },
      },
    ]);

    await scheduler.run();

    assert.equal(sawAbort, true);
  });

  it('records an in-flight task that resolves after cancellation as succeeded', async () => {
    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: async () => {
          await sleep(5);
          throw new Error('a failed');
        },
      },
      {
        id: 'b',
        run: async ({ signal }) => {
          await waitForAbort(signal);

          return 'b done';
        },
      },
    ]);

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'succeeded', attempts: 1, output: 'b done' });
    assert.deepEqual(result.completionOrder, ['a', 'b']);
  });

  it('records an in-flight task that rejects after cancellation as cancelled without retrying it', async () => {
    let bCalls = 0;

    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: async () => {
          await sleep(5);
          throw new Error('a failed');
        },
      },
      {
        id: 'b',
        retry: { maxRetries: 2 },
        run: async ({ signal }) => {
          bCalls += 1;
          await waitForAbort(signal);
          throw new Error('b aborted');
        },
      },
    ]);

    const result = await scheduler.run();

    assert.equal(bCalls, 1);
    assert.equal(result.success, false);
    assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
    assert.deepEqual(result.completionOrder, ['a']);
  });

  it('cancels unstarted tasks without invoking them', async () => {
    const child = countCalls({ id: 'b', dependsOn: ['a'] });
    const grandchild = countCalls({ id: 'c', dependsOn: ['b'] });
    const unrelated = countCalls({ id: 'z' });

    const scheduler = new DagScheduler(
      [
        {
          id: 'a',
          run: async () => {
            await sleep(5);
            throw new Error('a failed');
          },
        },
        child.task,
        grandchild.task,
        unrelated.task,
      ],
      { concurrency: 1 },
    );

    const result = await scheduler.run();

    assert.equal(child.calls(), 0);
    assert.equal(grandchild.calls(), 0);
    assert.equal(unrelated.calls(), 0);
    assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
    assert.deepEqual(result.results.get('c'), { taskId: 'c', status: 'cancelled', attempts: 0 });
    assert.deepEqual(result.results.get('z'), { taskId: 'z', status: 'cancelled', attempts: 0 });
    assert.deepEqual(result.completionOrder, ['a']);
  });

  it('waits for in-flight tasks to finish before resolving', async () => {
    let slowFinished = false;

    const scheduler = new DagScheduler([
      {
        id: 'a',
        run: async () => {
          await sleep(5);
          throw new Error('a failed');
        },
      },
      {
        id: 'slow',
        run: async () => {
          await sleep(30);
          slowFinished = true;

          return 'slow done';
        },
      },
    ]);

    const result = await scheduler.run();

    assert.equal(slowFinished, true);
    assert.deepEqual(result.results.get('slow'), {
      taskId: 'slow',
      status: 'succeeded',
      attempts: 1,
      output: 'slow done',
    });
  });
});

describe('continue-on-error mode', () => {
  it('skips direct and transitive dependents without invoking them', async () => {
    const error = new Error('a failed');
    const direct = countCalls({ id: 'b', dependsOn: ['a'] });
    const transitive = countCalls({ id: 'c', dependsOn: ['b'] });
    const mixed = countCalls({ id: 'd', dependsOn: ['x', 'b'] });

    const scheduler = new DagScheduler(
      [
        {
          id: 'a',
          run: () => {
            throw error;
          },
        },
        direct.task,
        transitive.task,
        mixed.task,
        { id: 'x', run: () => 'x out' },
        { id: 'y', dependsOn: ['x'], run: ({ dependencyOutputs }) => `${String(dependencyOutputs['x'])} -> y` },
      ],
      { failureMode: 'continue-on-error' },
    );

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.equal(direct.calls(), 0);
    assert.equal(transitive.calls(), 0);
    assert.equal(mixed.calls(), 0);
    assert.deepEqual(result.results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error });
    assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'skipped', attempts: 0 });
    assert.deepEqual(result.results.get('c'), { taskId: 'c', status: 'skipped', attempts: 0 });
    assert.deepEqual(result.results.get('d'), { taskId: 'd', status: 'skipped', attempts: 0 });
    assert.deepEqual(result.results.get('x'), { taskId: 'x', status: 'succeeded', attempts: 1, output: 'x out' });
    assert.deepEqual(result.results.get('y'), {
      taskId: 'y',
      status: 'succeeded',
      attempts: 1,
      output: 'x out -> y',
    });
    assert.deepEqual([...result.completionOrder].sort(), ['a', 'x', 'y']);
    assert.ok(result.completionOrder.indexOf('x') < result.completionOrder.indexOf('y'));
  });

  it('does not abort the signal for independent tasks', async () => {
    const abortedFlags: boolean[] = [];

    const scheduler = new DagScheduler(
      [
        {
          id: 'a',
          run: () => {
            throw new Error('a failed');
          },
        },
        {
          id: 'x',
          run: async ({ signal }) => {
            await sleep(20);
            abortedFlags.push(signal.aborted);

            return 'x out';
          },
        },
        {
          id: 'y',
          dependsOn: ['x'],
          run: ({ signal }) => {
            abortedFlags.push(signal.aborted);

            return 'y out';
          },
        },
      ],
      { failureMode: 'continue-on-error' },
    );

    const result = await scheduler.run();

    assert.deepEqual(abortedFlags, [false, false]);
    assert.equal(result.results.get('x')?.status, 'succeeded');
    assert.equal(result.results.get('y')?.status, 'succeeded');
    assert.equal(result.success, false);
  });
});
