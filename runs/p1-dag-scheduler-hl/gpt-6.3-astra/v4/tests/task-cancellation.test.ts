import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskScheduler, type TaskEvent } from '../src/index.ts';

describe('Failure modes', () => {
  it('aborts peers on failure, waits for settlement and preserves normal resolutions', async () => {
    let hasResolved = false;
    let hasRejected = false;
    const scheduler = new TaskScheduler([
      {
        id: 'a',
        async run({ signal }) {
          await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve()));
          await new Promise(resolve => setTimeout(resolve, 1));
          hasResolved = true;
          return 42;
        },
      },
      {
        id: 'b',
        retry: { maxRetries: 1 },
        async run({ signal }) {
          await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve()));
          hasRejected = true;
          throw new Error('aborted');
        },
      },
      { id: 'c', run: () => Promise.reject(new Error('failure')) },
      { id: 'd', run: () => 'queued' },
    ], { concurrency: 3 });
    const completions: TaskEvent[] = [];
    scheduler.subscribe(event => {
      if (event.type === 'complete') {
        completions.push(event);
      }
    });

    const run = await scheduler.run();
    assert.equal(run.success, false);
    assert.ok(hasResolved && hasRejected);
    assert.deepEqual(run.completionOrder, ['c', 'a']);
    assert.deepEqual(run.results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: 42 });
    assert.deepEqual(run.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
    assert.equal(run.results.get('c')?.status, 'failed');
    assert.deepEqual(run.results.get('d'), { taskId: 'd', status: 'cancelled', attempts: 0 });
    assert.deepEqual(completions.map(event => event.taskId).sort(), ['a', 'b', 'c', 'd']);
  });

  it('skips only downstream tasks in continue-on-error mode', async () => {
    const scheduler = new TaskScheduler([
      { id: 'a', run: () => Promise.reject(new Error('failure')) },
      { id: 'b', dependencies: ['a'], run: () => 1 },
      { id: 'c', dependencies: ['b', 'd'], run: () => 2 },
      { id: 'd', run: ctx => ctx.signal.aborted },
    ], { failureMode: 'continue-on-error', concurrency: 1 });

    const run = await scheduler.run();
    assert.equal(run.success, false);
    assert.deepEqual(run.completionOrder, ['a', 'd']);
    assert.equal(run.results.get('a')?.status, 'failed');
    for (const taskId of ['b', 'c']) {
      assert.deepEqual(run.results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
    }
    assert.deepEqual(run.results.get('d'), { taskId: 'd', status: 'succeeded', attempts: 1, output: false });
  });
});

describe('External cancellation', () => {
  for (const source of ['scheduler', 'run']) {
    describe(`${source} signal`, () => {
      function createControllers() {
        const scheduler = new AbortController();
        const run = new AbortController();
        return { scheduler, run, controller: source === 'scheduler' ? scheduler : run };
      }

      it('signals running tasks and prevents dispatch of queued tasks', async () => {
        const { scheduler, run, controller } = createControllers();
        const tasks = new TaskScheduler([
          {
            id: 'a',
            run({ signal }) {
              controller.abort();
              return signal.aborted;
            },
          },
          { id: 'b', run: () => 'queued' },
        ], { signal: scheduler.signal });

        const result = await tasks.run({ signal: run.signal });
        assert.deepEqual(result.results.get('a'), {
          taskId: 'a', status: 'succeeded', attempts: 1, output: true,
        });
        assert.deepEqual(result.results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 0 });
        assert.equal(result.success, false);
      });

      it('cancels every task before invocation for an already aborted signal', async () => {
        const { scheduler, run, controller } = createControllers();
        controller.abort();
        let invocationCount = 0;
        const tasks = new TaskScheduler([
          { id: 'a', run: () => invocationCount++ },
          { id: 'b', dependencies: ['a'], run: () => invocationCount++ },
        ], { signal: scheduler.signal });

        const result = await tasks.run({ signal: run.signal });
        assert.equal(invocationCount, 0);
        assert.deepEqual(result.completionOrder, []);
        for (const taskId of ['a', 'b']) {
          assert.deepEqual(result.results.get(taskId), { taskId, status: 'cancelled', attempts: 0 });
        }
      });
    });
  }

  it('interrupts a retry timer without invoking another attempt', async () => {
    const controller = new AbortController();
    const scheduler = new TaskScheduler([{
      id: 'a',
      retry: { maxRetries: 1, delayMs: 1000 },
      run: () => Promise.reject(new Error('retry')),
    }]);
    scheduler.subscribe(event => {
      if (event.type === 'retry') {
        setTimeout(() => controller.abort(), 1);
      }
    });

    const startedAt = performance.now();
    const run = await scheduler.run({ signal: controller.signal });
    assert.ok(performance.now() - startedAt < 500);
    assert.deepEqual(run.results.get('a'), { taskId: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(run.completionOrder, []);
  });
});
