import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { TaskScheduler } from '../src/index.ts';

describe('failure modes', () => {
  test('fail-fast aborts in-flight tasks and waits for both resolution and rejection', async () => {
    const failure = new Error('terminal failure');
    const failing = Promise.withResolvers<never>();
    const resolving = Promise.withResolvers<string>();
    const rejecting = Promise.withResolvers<never>();
    const completed: string[] = [];
    const signalled: string[] = [];
    const started: string[] = [];
    let finished = false;

    const scheduler = new TaskScheduler([
      { id: 'a-failing', run: () => failing.promise },
      {
        id: 'b-resolving',
        run: ({ signal }) => {
          signal.addEventListener('abort', () => signalled.push('b-resolving'), { once: true });

          return resolving.promise;
        },
      },
      {
        id: 'c-rejecting',
        run: ({ signal }) => {
          signal.addEventListener('abort', () => signalled.push('c-rejecting'), { once: true });

          return rejecting.promise;
        },
      },
      { id: 'd-queued', run: () => undefined },
      { id: 'e-dependent', dependencies: ['a-failing'], run: () => undefined },
    ], { concurrency: 3 });
    scheduler.subscribe(event => {
      if (event.type === 'start') {
        started.push(event.taskId);
      } else if (event.type === 'completion') {
        completed.push(event.taskId);
      }
    });

    const running = scheduler.run().then(summary => {
      finished = true;

      return summary;
    });
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.deepEqual(started, ['a-failing', 'b-resolving', 'c-rejecting']);

    failing.reject(failure);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.deepEqual([...signalled].sort(), ['b-resolving', 'c-rejecting']);
    assert.equal(finished, false);

    resolving.resolve('finished through cancellation');
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.equal(finished, false);
    rejecting.reject(new Error('rejected after cancellation'));

    const summary = await running;

    assert.deepEqual(started, ['a-failing', 'b-resolving', 'c-rejecting']);
    assert.deepEqual([...completed].sort(), ['a-failing', 'b-resolving', 'c-rejecting', 'd-queued', 'e-dependent']);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['a-failing', 'b-resolving']);
    assert.deepEqual(summary.results, new Map<string, unknown>([
      ['a-failing', { taskId: 'a-failing', status: 'failed', attempts: 1, error: failure }],
      ['b-resolving', { taskId: 'b-resolving', status: 'succeeded', attempts: 1, output: 'finished through cancellation' }],
      ['c-rejecting', { taskId: 'c-rejecting', status: 'cancelled', attempts: 1 }],
      ['d-queued', { taskId: 'd-queued', status: 'cancelled', attempts: 0 }],
      ['e-dependent', { taskId: 'e-dependent', status: 'cancelled', attempts: 0 }],
    ]));
  });

  test('continue-on-error skips all descendants and completes unrelated branches', async () => {
    const failure = new Error('branch failed');
    const started: string[] = [];
    const completed: unknown[][] = [];
    const scheduler = new TaskScheduler([
      { id: 'direct', dependencies: ['bad'], run: () => undefined },
      { id: 'transitive', dependencies: ['direct', 'still-good'], run: () => undefined },
      { id: 'still-good', dependencies: ['good'], run: ({ dependencyOutputs }) => dependencyOutputs.get('good') },
      {
        id: 'bad',
        run: () => {
          throw failure;
        },
      },
      {
        id: 'good',
        run: ({ signal }) => {
          assert.equal(signal.aborted, false);

          return 'independent output';
        },
      },
    ], { failureMode: 'continue-on-error', concurrency: 1 });
    scheduler.subscribe(event => {
      if (event.type === 'start') {
        started.push(event.taskId);
      } else if (event.type === 'completion') {
        completed.push([event.taskId, event.status, event.attempts]);
      }
    });

    const summary = await scheduler.run();

    assert.deepEqual(started, ['bad', 'good', 'still-good']);
    assert.deepEqual(completed.map(([id]) => id).sort(), ['bad', 'direct', 'good', 'still-good', 'transitive']);
    assert.deepEqual(completed.find(([id]) => id === 'direct'), ['direct', 'skipped', 0]);
    assert.deepEqual(completed.find(([id]) => id === 'transitive'), ['transitive', 'skipped', 0]);
    assert.equal(summary.success, false);
    assert.deepEqual(summary.completionOrder, ['bad', 'good', 'still-good']);
    assert.deepEqual(summary.results.get('direct'), { taskId: 'direct', status: 'skipped', attempts: 0 });
    assert.deepEqual(summary.results.get('transitive'), { taskId: 'transitive', status: 'skipped', attempts: 0 });
    assert.deepEqual(summary.results.get('still-good'), {
      taskId: 'still-good', status: 'succeeded', attempts: 1, output: 'independent output',
    });
  });
});

describe('external cancellation', () => {
  for (const source of ['configuration', 'run'] as const) {
    describe(`signal from ${source}`, () => {
      test('settles all tasks as cancelled when the signal is already aborted', async () => {
        const signal = AbortSignal.abort();
        const tasks = [
          { id: 'first', run: () => assert.fail('Started a task in a pre-aborted run') },
          { id: 'second', dependencies: ['first'], run: () => assert.fail('Started a dependent in a pre-aborted run') },
        ];
        const scheduler = new TaskScheduler(tasks, source === 'configuration' ? { signal } : undefined);
        const events: unknown[][] = [];
        scheduler.subscribe(event => {
          if (event.type === 'completion') {
            events.push([event.taskId, event.status, event.attempts]);
          } else {
            events.push([event.taskId, event.type]);
          }
        });

        const summary = await scheduler.run(source === 'run' ? { signal } : undefined);

        assert.equal(summary.success, false);
        assert.deepEqual(summary.completionOrder, []);
        assert.deepEqual(summary.results, new Map([
          ['first', { taskId: 'first', status: 'cancelled', attempts: 0 }],
          ['second', { taskId: 'second', status: 'cancelled', attempts: 0 }],
        ]));
        assert.deepEqual(events.sort(), [['first', 'cancelled', 0], ['second', 'cancelled', 0]]);
      });

      test('notifies in-flight tasks, preserves normal resolution and cancels rejection', async () => {
        const configuration = new AbortController();
        const run = new AbortController();
        const resolve = Promise.withResolvers<string>();
        const reject = Promise.withResolvers<never>();
        const signalled: string[] = [];
        const started: string[] = [];
        let finished = false;

        const scheduler = new TaskScheduler([
          {
            id: 'a-resolving',
            run: ({ signal }) => {
              signal.addEventListener('abort', () => signalled.push('a-resolving'), { once: true });

              return resolve.promise;
            },
          },
          {
            id: 'b-rejecting',
            retry: { maxRetries: 1 },
            run: ({ signal }) => {
              signal.addEventListener('abort', () => signalled.push('b-rejecting'), { once: true });

              return reject.promise;
            },
          },
          { id: 'c-queued', run: () => assert.fail('Started queued work after cancellation') },
        ], { concurrency: 2, signal: configuration.signal, failureMode: 'continue-on-error' });
        scheduler.subscribe(event => {
          if (event.type === 'start') {
            started.push(event.taskId);
          }
        });

        const running = scheduler.run({ signal: run.signal }).then(summary => {
          finished = true;

          return summary;
        });
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        assert.deepEqual(started, ['a-resolving', 'b-rejecting']);

        const controller = source === 'configuration' ? configuration : run;
        controller.abort();
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        assert.deepEqual([...signalled].sort(), ['a-resolving', 'b-rejecting']);
        assert.equal(finished, false);

        reject.reject(new Error('rejected after cancellation'));
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        assert.equal(finished, false);
        resolve.resolve('finished');

        const summary = await running;

        assert.deepEqual(started, ['a-resolving', 'b-rejecting']);
        assert.equal(summary.success, false);
        assert.deepEqual(summary.completionOrder, ['a-resolving']);
        assert.deepEqual(summary.results, new Map<string, unknown>([
          ['a-resolving', { taskId: 'a-resolving', status: 'succeeded', attempts: 1, output: 'finished' }],
          ['b-rejecting', { taskId: 'b-rejecting', status: 'cancelled', attempts: 1 }],
          ['c-queued', { taskId: 'c-queued', status: 'cancelled', attempts: 0 }],
        ]));
      });
    });
  }
});

describe('lifecycle notifications', () => {
  test('delivers start before each invocation, retry after failure and one terminal event per task', async () => {
    const failure = new Error('first attempt failed');
    const timeline: unknown[][] = [];
    const scheduler = new TaskScheduler([
      {
        id: 'parent',
        retry: { maxRetries: 1 },
        run: ({ attempt }) => {
          timeline.push(['invoke', 'parent', attempt]);
          if (attempt === 1) {
            throw failure;
          }

          return 'parent output';
        },
      },
      {
        id: 'child',
        dependencies: ['parent'],
        run: ({ attempt }) => {
          timeline.push(['invoke', 'child', attempt]);
        },
      },
    ]);
    const observed: string[] = [];
    const unsubscribe = scheduler.subscribe(event => observed.push(event.type));
    const record = scheduler.subscribe(event => {
      if (event.type === 'start') {
        timeline.push([event.type, event.taskId, event.attempt]);
        unsubscribe();
        unsubscribe();
      } else if (event.type === 'retry') {
        timeline.push([event.type, event.taskId, event.attempt, event.error]);
      } else {
        timeline.push([event.type, event.taskId, event.status, event.attempts]);
      }
    });

    assert.equal((await scheduler.run()).success, true);
    const expected = [
      ['start', 'parent', 1],
      ['invoke', 'parent', 1],
      ['retry', 'parent', 1, failure],
      ['start', 'parent', 2],
      ['invoke', 'parent', 2],
      ['completion', 'parent', 'succeeded', 2],
      ['start', 'child', 1],
      ['invoke', 'child', 1],
      ['completion', 'child', 'succeeded', 1],
    ];
    assert.deepEqual(timeline, expected);
    assert.deepEqual(observed, ['start']);

    record();
    record();
    assert.equal((await scheduler.run()).success, true);
    assert.deepEqual(timeline, [...expected, ['invoke', 'parent', 1], ['invoke', 'parent', 2], ['invoke', 'child', 1]]);
    assert.deepEqual(observed, ['start']);
  });
});
