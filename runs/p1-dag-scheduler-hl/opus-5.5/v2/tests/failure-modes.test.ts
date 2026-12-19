import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler } from '../src/index.ts';
import type { SchedulerOptions, TaskContext, TaskDefinition } from '../src/index.ts';
import { createDeferred, flush, recordEvents, statuses, track } from './helpers.ts';

describe('fail-fast mode', () => {
  const modeOptions: ReadonlyArray<{ readonly name: string; readonly options: SchedulerOptions }> = [
    { name: 'default', options: {} },
    { name: 'explicit', options: { failureMode: 'fail-fast' } },
  ];

  const inFlightEndings = [
    { name: 'resolves normally', ending: 'resolve', status: 'succeeded', completionOrder: ['a', 'b'] },
    { name: 'rejects after cancellation', ending: 'reject', status: 'cancelled', completionOrder: ['a'] },
  ] as const;

  for (const { name: modeName, options } of modeOptions) {
    for (const { name, ending, status, completionOrder } of inFlightEndings) {
      it(`(${modeName}) signals in-flight tasks, cancels unstarted ones and waits for an in-flight task that ${name}`, async () => {
        const failure = new Error('a failed');
        const failGate = createDeferred();
        const inFlightGate = createDeferred();
        let inFlightContext: TaskContext | undefined;
        const invoked: string[] = [];
        const tasks: TaskDefinition[] = [
          {
            id: 'a',
            run: async () => {
              invoked.push('a');
              await failGate.promise;
              throw failure;
            },
          },
          {
            id: 'b',
            run: async (context) => {
              invoked.push('b');
              inFlightContext = context;
              await inFlightGate.promise;
              if (ending === 'reject') {
                throw new Error('b saw cancellation');
              }
              return 'b-output';
            },
          },
          { id: 'c', run: () => { invoked.push('c'); } },
          { id: 'd', dependsOn: ['a'], run: () => { invoked.push('d'); } },
          { id: 'e', dependsOn: ['b'], run: () => { invoked.push('e'); } },
        ];
        const scheduler = new Scheduler(tasks, { ...options, concurrency: 2 });
        const { events } = recordEvents(scheduler);
        const run = track(scheduler.run());

        await flush();
        assert.equal(inFlightContext?.signal.aborted, false);

        failGate.resolve();
        await flush();
        assert.equal(inFlightContext?.signal.aborted, true);
        assert.equal(run.settled, false, 'run must wait for the in-flight task');

        inFlightGate.resolve();
        const summary = await run.promise;

        assert.deepEqual(invoked, ['a', 'b']);
        assert.equal(summary.success, false);
        assert.deepEqual(statuses(summary), [
          ['a', 'failed', 1],
          ['b', status, 1],
          ['c', 'cancelled', 0],
          ['d', 'cancelled', 0],
          ['e', 'cancelled', 0],
        ]);
        assert.equal(summary.tasks.get('a')?.error, failure);
        assert.equal(summary.tasks.get('b')?.output, ending === 'resolve' ? 'b-output' : undefined);
        assert.equal(summary.tasks.get('b')?.error, undefined);
        assert.deepEqual(summary.completionOrder, completionOrder);
        assert.equal(events.filter((event) => event.type === 'taskComplete').length, 5);
      });
    }
  }

  it('treats a synchronous throw as a failure', async () => {
    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        run: () => {
          throw new Error('sync');
        },
      },
      { id: 'b', dependsOn: ['a'], run: () => undefined },
    ];

    const summary = await new Scheduler(tasks).run();

    assert.deepEqual(statuses(summary), [
      ['a', 'failed', 1],
      ['b', 'cancelled', 0],
    ]);
  });
});

describe('continue-on-error mode', () => {
  it('skips direct and transitive dependents while independent branches finish', async () => {
    const failure = new Error('a failed');
    const slowGate = createDeferred();
    const signals = new Map<string, AbortSignal>();
    const invoked: string[] = [];
    const succeed = (id: string) => (context: TaskContext) => {
      invoked.push(id);
      signals.set(id, context.signal);
      return id;
    };
    const tasks: TaskDefinition[] = [
      {
        id: 'a',
        run: async () => {
          invoked.push('a');
          throw failure;
        },
      },
      { id: 'b', dependsOn: ['a'], run: succeed('b') },
      { id: 'c', dependsOn: ['b'], run: succeed('c') },
      { id: 'd', dependsOn: ['a', 'slow'], run: succeed('d') },
      {
        id: 'slow',
        run: async (context) => {
          invoked.push('slow');
          signals.set('slow', context.signal);
          await slowGate.promise;
          return 'slow';
        },
      },
      { id: 'x', run: succeed('x') },
      { id: 'y', dependsOn: ['x'], run: succeed('y') },
    ];
    const scheduler = new Scheduler(tasks, { failureMode: 'continue-on-error' });
    const { events } = recordEvents(scheduler);
    const run = track(scheduler.run());

    await flush();
    assert.equal(run.settled, false);
    slowGate.resolve();
    const summary = await run.promise;

    assert.deepEqual(invoked.sort(), ['a', 'slow', 'x', 'y']);
    assert.equal(summary.success, false);
    assert.deepEqual(statuses(summary), [
      ['a', 'failed', 1],
      ['b', 'skipped', 0],
      ['c', 'skipped', 0],
      ['slow', 'succeeded', 1],
      ['d', 'skipped', 0],
      ['x', 'succeeded', 1],
      ['y', 'succeeded', 1],
    ]);
    assert.equal(summary.tasks.get('a')?.error, failure);
    assert.deepEqual([...summary.completionOrder].sort(), ['a', 'slow', 'x', 'y']);
    assert.equal(summary.completionOrder.at(-1), 'slow');
    assert.deepEqual(
      [...signals.values()].map((signal) => signal.aborted),
      [false, false, false],
    );
    assert.deepEqual(
      events
        .filter((event) => event.type === 'taskComplete' && event.status === 'skipped')
        .map((event) => event.taskId)
        .sort(),
      ['b', 'c', 'd'],
    );
  });
});
