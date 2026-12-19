import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler } from '../src/index.ts';
import type { TaskContext, TaskDefinition } from '../src/index.ts';
import { createDeferred, flush, recordEvents, statuses, track, waitForAbort } from './helpers.ts';

const sources = ['scheduler', 'run'] as const;
type Source = (typeof sources)[number];

function startRun(tasks: readonly TaskDefinition[], source: Source, signal: AbortSignal, concurrency = Number.POSITIVE_INFINITY) {
  const scheduler = new Scheduler(tasks, source === 'scheduler' ? { signal, concurrency } : { concurrency });
  const { events } = recordEvents(scheduler);
  const run = track(scheduler.run(source === 'run' ? { signal } : {}));
  return { scheduler, events, run };
}

describe('external cancellation', () => {
  for (const source of sources) {
    describe(`${source}-level signal`, () => {
      it('invokes nothing when already aborted', async () => {
        const controller = new AbortController();
        controller.abort();
        const invoked: string[] = [];
        const tasks: TaskDefinition[] = ['b', 'a', 'c'].map((id) => ({
          id,
          dependsOn: id === 'c' ? ['a'] : [],
          run: () => {
            invoked.push(id);
          },
        }));

        const { events, run } = startRun(tasks, source, controller.signal);
        const summary = await run.promise;

        assert.deepEqual(invoked, []);
        assert.equal(summary.success, false);
        assert.deepEqual(statuses(summary), [
          ['a', 'cancelled', 0],
          ['b', 'cancelled', 0],
          ['c', 'cancelled', 0],
        ]);
        assert.deepEqual(summary.completionOrder, []);
        assert.deepEqual(
          events.map((event) => [event.type, event.taskId]).sort(),
          [
            ['taskComplete', 'a'],
            ['taskComplete', 'b'],
            ['taskComplete', 'c'],
          ],
        );
      });

      it('notifies in-flight tasks, cancels unstarted ones and waits for in-flight ones mid-run', async () => {
        const controller = new AbortController();
        const resolveGate = createDeferred();
        const contexts = new Map<string, TaskContext>();
        const invoked: string[] = [];
        const tasks: TaskDefinition[] = [
          { id: 'done', run: () => { invoked.push('done'); return 'early'; } },
          {
            id: 'ignores',
            dependsOn: ['done'],
            run: async (context) => {
              invoked.push('ignores');
              contexts.set('ignores', context);
              await resolveGate.promise;
              return 'finished anyway';
            },
          },
          {
            id: 'observes',
            dependsOn: ['done'],
            run: (context) => {
              invoked.push('observes');
              contexts.set('observes', context);
              return waitForAbort(context.signal, new Error('aborted'));
            },
          },
          { id: 'queued', dependsOn: ['done'], run: () => { invoked.push('queued'); } },
          { id: 'later', dependsOn: ['ignores'], run: () => { invoked.push('later'); } },
        ];

        const { run } = startRun(tasks, source, controller.signal, 2);
        await flush();
        controller.abort();
        await flush();

        assert.deepEqual(
          [...contexts.values()].map((context) => context.signal.aborted),
          [true, true],
        );
        assert.equal(run.settled, false, 'run must wait for the in-flight task');

        resolveGate.resolve();
        const summary = await run.promise;

        assert.deepEqual(invoked, ['done', 'ignores', 'observes']);
        assert.equal(summary.success, false);
        assert.deepEqual(statuses(summary), [
          ['done', 'succeeded', 1],
          ['ignores', 'succeeded', 1],
          ['later', 'cancelled', 0],
          ['observes', 'cancelled', 1],
          ['queued', 'cancelled', 0],
        ]);
        assert.equal(summary.tasks.get('ignores')?.output, 'finished anyway');
        assert.deepEqual(summary.completionOrder, ['done', 'ignores']);
      });
    });
  }
});
