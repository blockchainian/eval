import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler } from '../src/index.ts';
import type { TaskDefinition } from '../src/index.ts';
import { deepFreeze, flush, sleep, statuses, waitForAbort } from './helpers.ts';

describe('reusability', () => {
  it('produces independent results across repeated runs without mutating definitions', async () => {
    let invocations = 0;
    const tasks = deepFreeze([
      {
        id: 'flaky',
        retry: { maxRetries: 1 },
        run: (context) => {
          invocations += 1;
          if (context.attempt === 1) {
            throw new Error('first attempt of every run fails');
          }
          return invocations;
        },
      },
      { id: 'after', dependsOn: ['flaky', 'flaky'], run: (context) => context.dependencyOutputs.get('flaky') },
    ] satisfies TaskDefinition[]);
    const scheduler = new Scheduler(tasks);

    const first = await scheduler.run();
    const firstSnapshot = statuses(first);
    const second = await scheduler.run();

    assert.notEqual(first, second);
    for (const summary of [first, second]) {
      assert.equal(summary.success, true);
      assert.deepEqual(statuses(summary), [
        ['flaky', 'succeeded', 2],
        ['after', 'succeeded', 1],
      ]);
      assert.deepEqual(summary.completionOrder, ['flaky', 'after']);
    }
    assert.deepEqual([first.tasks.get('after')?.output, second.tasks.get('after')?.output], [2, 4]);
    assert.deepEqual(statuses(first), firstSnapshot);
    assert.deepEqual(tasks[1]?.dependsOn, ['flaky', 'flaky']);
  });

  it('confines a run-level cancellation to its own run', async () => {
    const controller = new AbortController();
    const scheduler = new Scheduler([
      {
        id: 'a',
        run: (context) => Promise.race([waitForAbort(context.signal, new Error('aborted')), sleep(20).then(() => 'ok')]),
      },
    ]);

    const cancelledRun = scheduler.run({ signal: controller.signal });
    await flush();
    controller.abort();
    const cancelled = await cancelledRun;

    assert.deepEqual(statuses(cancelled), [['a', 'cancelled', 1]]);

    const fresh = await scheduler.run();

    assert.deepEqual(statuses(fresh), [['a', 'succeeded', 1]]);
    assert.equal(fresh.tasks.get('a')?.output, 'ok');
  });

  it('runs again normally after a failed run', async () => {
    let shouldFail = true;
    const scheduler = new Scheduler([
      {
        id: 'a',
        run: () => {
          if (shouldFail) {
            throw new Error('first run fails');
          }
          return 'ok';
        },
      },
      { id: 'b', dependsOn: ['a'], run: () => 'b' },
    ]);

    const failed = await scheduler.run();
    shouldFail = false;
    const succeeded = await scheduler.run();

    assert.deepEqual(statuses(failed), [
      ['a', 'failed', 1],
      ['b', 'cancelled', 0],
    ]);
    assert.deepEqual(statuses(succeeded), [
      ['a', 'succeeded', 1],
      ['b', 'succeeded', 1],
    ]);
  });
});
