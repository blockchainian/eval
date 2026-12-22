import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler } from '../src/index.ts';
import type { RunOptions, SchedulerOptions, TaskDefinition } from '../src/index.ts';
import {
  createDeferred,
  describeOutcomes,
  listCompletions,
  recordEvents,
  rejectOnAbort,
} from './helpers.ts';

interface SignalSource {
  readonly name: string;
  readonly createOptions: (signal: AbortSignal) => {
    scheduler: SchedulerOptions;
    run: RunOptions;
  };
}

const signalSources: SignalSource[] = [
  {
    name: 'scheduler signal',
    createOptions: (signal) => ({
      scheduler: { signal },
      run: { signal: new AbortController().signal },
    }),
  },
  {
    name: 'run signal',
    createOptions: (signal) => ({
      scheduler: { signal: new AbortController().signal },
      run: { signal },
    }),
  },
];

for (const { name, createOptions } of signalSources) {
  describe(`cancellation through the ${name}`, () => {
    it('invokes no task when already aborted', async () => {
      let invocationCount = 0;
      const run = (): void => {
        invocationCount += 1;
      };
      const options = createOptions(AbortSignal.abort());
      const scheduler = new TaskScheduler(
        [
          { id: 'a', run },
          { id: 'b', dependencies: ['a'], run },
        ],
        options.scheduler,
      );
      const events = recordEvents(scheduler);

      const summary = await scheduler.run(options.run);

      assert.equal(invocationCount, 0);
      assert.equal(summary.success, false);
      assert.deepEqual(describeOutcomes(summary), { a: 'cancelled:0', b: 'cancelled:0' });
      assert.deepEqual(summary.completionOrder, []);
      assert.equal(events.length, 2);
      assert.deepEqual(listCompletions(events), [
        ['a', 'cancelled', 0],
        ['b', 'cancelled', 0],
      ]);
    });

    it('signals and awaits in-flight tasks when aborted mid-run', async () => {
      const controller = new AbortController();
      const abortReason = new Error('stop');
      const resolvingTask = createDeferred<string>();
      let receivedReason: unknown;
      const options = createOptions(controller.signal);
      const scheduler = new TaskScheduler(
        [
          {
            id: 'rejects',
            retry: { maxRetries: 2 },
            run: ({ signal }) =>
              rejectOnAbort(signal).catch((reason) => {
                receivedReason = reason;
                throw reason;
              }),
          },
          { id: 'resolves', run: () => resolvingTask.promise },
          { id: 'dependent', dependencies: ['resolves'], run: () => undefined },
        ],
        options.scheduler,
      );

      const execution = scheduler.run(options.run);
      controller.abort(abortReason);
      resolvingTask.resolve('finished');
      const summary = await execution;

      assert.equal(receivedReason, abortReason);
      assert.deepEqual(describeOutcomes(summary), {
        rejects: 'cancelled:1',
        resolves: 'succeeded:1',
        dependent: 'cancelled:0',
      });
      assert.deepEqual(summary.completionOrder, ['resolves']);
    });
  });
}

describe('cancellation scope', () => {
  it('leaves other runs of the scheduler untouched', async () => {
    const controller = new AbortController();
    const finishTasks = createDeferred();
    const scheduler = new TaskScheduler([
      { id: 'a', run: () => finishTasks.promise },
      { id: 'b', dependencies: ['a'], run: () => undefined },
    ]);

    const cancelledExecution = scheduler.run({ signal: controller.signal });
    const otherExecution = scheduler.run();
    controller.abort();
    finishTasks.resolve();
    const cancelledSummary = await cancelledExecution;
    const otherSummary = await otherExecution;

    assert.deepEqual(describeOutcomes(cancelledSummary), { a: 'succeeded:1', b: 'cancelled:0' });
    assert.equal(otherSummary.success, true);
  });

  it('succeeds for an empty graph even when already cancelled', async () => {
    const summary = await new TaskScheduler([], { signal: AbortSignal.abort() }).run();

    assert.equal(summary.success, true);
  });
});

describe('cancellation from inside the run', () => {
  const independentTasks: TaskDefinition[] = [
    { id: 'a', run: () => undefined },
    { id: 'b', run: () => undefined },
  ];

  it('stops dispatching when a task cancels synchronously', async () => {
    const controller = new AbortController();
    const summary = await new TaskScheduler(
      [{ id: 'a', run: () => controller.abort() }, independentTasks[1]!],
      { signal: controller.signal },
    ).run();

    assert.deepEqual(describeOutcomes(summary), { a: 'succeeded:1', b: 'cancelled:0' });
  });

  it('does not invoke a task whose start listener cancels', async () => {
    const controller = new AbortController();
    const scheduler = new TaskScheduler(independentTasks, { signal: controller.signal });
    scheduler.subscribe((event) => {
      if (event.type === 'start') {
        controller.abort();
      }
    });
    const events = recordEvents(scheduler);

    const summary = await scheduler.run();

    assert.deepEqual(describeOutcomes(summary), { a: 'cancelled:0', b: 'cancelled:0' });
    assert.equal(listCompletions(events).length, 2);
  });
});
