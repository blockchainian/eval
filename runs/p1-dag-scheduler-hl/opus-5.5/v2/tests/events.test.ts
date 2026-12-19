import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler } from '../src/index.ts';
import type { SchedulerEvent, SchedulerOptions, TaskDefinition } from '../src/index.ts';
import { createDeferred, flush, recordEvents } from './helpers.ts';

describe('lifecycle notifications', () => {
  it('emits start, retry and completion events in order', async () => {
    const retryError = new Error('first try');
    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        retry: { maxRetries: 1 },
        run: (context) => {
          if (context.attempt === 1) {
            throw retryError;
          }
          return 'a';
        },
      },
      { id: 'b', dependsOn: ['a'], run: () => 'b' },
    ];
    const scheduler = new Scheduler(tasks);
    const { events } = recordEvents(scheduler);

    await scheduler.run();

    assert.deepEqual(events, [
      { type: 'taskStart', taskId: 'a', attempt: 1 },
      { type: 'taskRetry', taskId: 'a', attempt: 1, error: retryError },
      { type: 'taskStart', taskId: 'a', attempt: 2 },
      { type: 'taskComplete', taskId: 'a', status: 'succeeded', attempts: 2 },
      { type: 'taskStart', taskId: 'b', attempt: 1 },
      { type: 'taskComplete', taskId: 'b', status: 'succeeded', attempts: 1 },
    ]);
    const retry = events[1];
    assert.equal(retry?.type === 'taskRetry' ? retry.error : undefined, retryError);
  });

  it('delivers events synchronously, before the task is invoked', async () => {
    const log: string[] = [];
    const scheduler = new Scheduler([
      {
        id: 'a',
        run: () => {
          log.push('run a');
        },
      },
    ]);
    scheduler.subscribe((event) => {
      log.push(event.type);
    });

    await scheduler.run();

    assert.deepEqual(log, ['taskStart', 'run a', 'taskComplete']);
  });

  describe('completion is emitted exactly once per task and matches the summary', () => {
    const fail = (): never => {
      throw new Error('boom');
    };
    const cases: ReadonlyArray<{ readonly name: string; readonly options: SchedulerOptions; readonly tasks: TaskDefinition[] }> = [
      {
        name: 'continue-on-error with failed, skipped and succeeded tasks',
        options: { failureMode: 'continue-on-error' },
        tasks: [
          { id: 'a', retry: { maxRetries: 2 }, run: fail },
          { id: 'b', dependsOn: ['a'], run: () => undefined },
          { id: 'c', dependsOn: ['b'], run: () => undefined },
          { id: 'd', run: () => undefined },
        ],
      },
      {
        name: 'fail-fast with cancelled tasks',
        options: { concurrency: 1 },
        tasks: [
          { id: 'a', run: fail },
          { id: 'b', run: () => undefined },
          { id: 'c', dependsOn: ['a'], run: () => undefined },
        ],
      },
    ];

    for (const { name, options, tasks } of cases) {
      it(name, async () => {
        const scheduler = new Scheduler(tasks, options);
        const { events } = recordEvents(scheduler);

        const summary = await scheduler.run();

        const completions = events.filter(
          (event): event is Extract<SchedulerEvent, { type: 'taskComplete' }> => event.type === 'taskComplete',
        );
        assert.deepEqual(
          completions.map((event) => [event.taskId, event.status, event.attempts]).sort(),
          [...summary.tasks.values()].map((outcome) => [outcome.taskId, outcome.status, outcome.attempts]).sort(),
        );
      });
    }
  });

  describe('unsubscribing', () => {
    it('stops delivery mid-run, is idempotent and leaves other listeners subscribed', async () => {
      const gate = createDeferred();
      const scheduler = new Scheduler([
        { id: 'a', run: () => gate.promise },
        { id: 'b', dependsOn: ['a'], run: () => undefined },
      ]);
      const first = recordEvents(scheduler);
      const second = recordEvents(scheduler);
      const run = scheduler.run();

      await flush();
      first.unsubscribe();
      first.unsubscribe();
      gate.resolve();
      await run;

      assert.deepEqual(
        first.events.map((event) => `${event.type}:${event.taskId}`),
        ['taskStart:a'],
      );
      assert.deepEqual(
        second.events.map((event) => `${event.type}:${event.taskId}`),
        ['taskStart:a', 'taskComplete:a', 'taskStart:b', 'taskComplete:b'],
      );
    });

    it('delivers nothing to a listener removed before the run', async () => {
      const scheduler = new Scheduler([{ id: 'a', run: () => undefined }]);
      const { events, unsubscribe } = recordEvents(scheduler);
      unsubscribe();

      await scheduler.run();

      assert.deepEqual(events, []);
    });
  });
});
