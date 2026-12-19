import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler } from '../src/index.ts';
import type { RetryPolicy, TaskContext, TaskDefinition } from '../src/index.ts';
import { createDeferred, flush, recordEvents, statuses, waitForAbort } from './helpers.ts';

type FailStyle = 'throw' | 'reject';

/** A task that fails its first `failures` attempts, recording every attempt number it sees. */
function buildFlakyTask(failures: number, style: FailStyle, retry?: RetryPolicy) {
  const attempts: number[] = [];
  const errors: Error[] = [];
  const task: TaskDefinition = {
    id: 'flaky',
    ...(retry === undefined ? {} : { retry }),
    run: (context: TaskContext) => {
      attempts.push(context.attempt);
      if (context.attempt <= failures) {
        const error = new Error(`attempt ${context.attempt}`);
        errors.push(error);
        if (style === 'throw') {
          throw error;
        }
        return Promise.reject(error);
      }
      return `done on ${context.attempt}`;
    },
  };
  return { task, attempts, errors };
}

describe('retries', () => {
  for (const style of ['throw', 'reject'] as const) {
    describe(`when the task fails by ${style}`, () => {
      it('succeeds on a later attempt', async () => {
        const { task, attempts } = buildFlakyTask(2, style, { maxRetries: 2 });

        const summary = await new Scheduler([task]).run();

        assert.deepEqual(attempts, [1, 2, 3]);
        assert.equal(summary.success, true);
        assert.deepEqual(summary.tasks.get('flaky'), {
          taskId: 'flaky',
          status: 'succeeded',
          attempts: 3,
          output: 'done on 3',
        });
      });

      const exhaustion: ReadonlyArray<{ readonly name: string; readonly retry: RetryPolicy | undefined; readonly calls: number }> = [
        { name: 'no retry policy', retry: undefined, calls: 1 },
        { name: 'maxRetries 0', retry: { maxRetries: 0 }, calls: 1 },
        { name: 'maxRetries 2', retry: { maxRetries: 2 }, calls: 3 },
      ];

      for (const { name, retry, calls } of exhaustion) {
        it(`fails with the last error after exhausting retries (${name})`, async () => {
          const { task, attempts, errors } = buildFlakyTask(Number.POSITIVE_INFINITY, style, retry);

          const summary = await new Scheduler([task]).run();

          assert.equal(attempts.length, calls);
          assert.equal(summary.success, false);
          assert.deepEqual(summary.tasks.get('flaky'), {
            taskId: 'flaky',
            status: 'failed',
            attempts: calls,
            error: errors.at(-1),
          });
          assert.equal(summary.tasks.get('flaky')?.error, errors.at(-1));
          assert.deepEqual(summary.completionOrder, ['flaky']);
        });
      }
    });
  }

  it('waits at least the configured delay between attempts', async () => {
    const delayMs = 30;
    const startTimes: number[] = [];
    const task: TaskDefinition = {
      id: 'a',
      retry: { maxRetries: 2, delayMs },
      run: (context) => {
        startTimes.push(Date.now());
        if (context.attempt < 3) {
          throw new Error('again');
        }
      },
    };

    const summary = await new Scheduler([task]).run();

    assert.equal(summary.tasks.get('a')?.attempts, 3);
    const gaps = startTimes.slice(1).map((time, index) => time - (startTimes[index] ?? 0));
    for (const gap of gaps) {
      assert.ok(gap >= delayMs - 5, `gap ${gap}ms shorter than ${delayMs}ms`);
    }
  });

  describe('cancellation during a retry delay', () => {
    const sources = ['scheduler', 'run'] as const;

    for (const source of sources) {
      it(`ends the wait immediately on ${source}-level abort`, async () => {
        const controller = new AbortController();
        const task: TaskDefinition = {
          id: 'a',
          retry: { maxRetries: 3, delayMs: 10_000 },
          run: () => {
            throw new Error('fail');
          },
        };
        const tasks: TaskDefinition[] = [task, { id: 'b', dependsOn: ['a'], run: () => undefined }];
        const scheduler = new Scheduler(tasks, source === 'scheduler' ? { signal: controller.signal } : {});
        const { events } = recordEvents(scheduler);
        scheduler.subscribe((event) => {
          if (event.type === 'taskRetry') {
            setTimeout(() => {
              controller.abort();
            }, 5);
          }
        });
        const startedAt = Date.now();

        const summary = await scheduler.run(source === 'run' ? { signal: controller.signal } : {});

        assert.ok(Date.now() - startedAt < 1000, 'retry delay was not interrupted');
        assert.deepEqual(statuses(summary), [
          ['a', 'cancelled', 1],
          ['b', 'cancelled', 0],
        ]);
        assert.equal(events.filter((event) => event.type === 'taskStart').length, 1);
        assert.deepEqual(summary.completionOrder, []);
      });
    }

    it('ends the wait when fail-fast cancels the run', async () => {
      const failGate = createDeferred();
      const tasks: TaskDefinition[] = [
        {
          id: 'retrying',
          retry: { maxRetries: 3, delayMs: 10_000 },
          run: () => {
            throw new Error('retry me');
          },
        },
        {
          id: 'failing',
          run: async () => {
            await failGate.promise;
            throw new Error('fatal');
          },
        },
      ];
      const scheduler = new Scheduler(tasks);
      scheduler.subscribe((event) => {
        if (event.type === 'taskRetry') {
          failGate.resolve();
        }
      });
      const startedAt = Date.now();

      const summary = await scheduler.run();

      assert.ok(Date.now() - startedAt < 1000, 'retry delay was not interrupted');
      assert.deepEqual(statuses(summary), [
        ['failing', 'failed', 1],
        ['retrying', 'cancelled', 1],
      ]);
    });
  });

  it('does not retry a rejection that happens after cancellation', async () => {
    const controller = new AbortController();
    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        retry: { maxRetries: 5 },
        run: (context) => waitForAbort(context.signal, new Error('aborted')),
      },
    ];
    const scheduler = new Scheduler(tasks);
    const { events } = recordEvents(scheduler);
    const run = scheduler.run({ signal: controller.signal });

    await flush();
    controller.abort();
    const summary = await run;

    assert.deepEqual(statuses(summary), [['a', 'cancelled', 1]]);
    assert.equal(events.some((event) => event.type === 'taskRetry'), false);
  });
});
