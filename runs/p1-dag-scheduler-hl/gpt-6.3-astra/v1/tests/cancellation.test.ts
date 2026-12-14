import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, type Task } from '../src/index.ts';

function createGate() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });

  return { open, promise };
}

describe('失败模式', () => {
  it('默认在首次失败时中止，等所有在途任务结束后再返回', async () => {
    const failure = new Error('任务失败');
    const release = createGate();
    const aborted = createGate();
    const started: string[] = [];
    const signals: AbortSignal[] = [];
    const scheduler = new Scheduler([
      {
        id: 'a',
        async run({ signal }) {
          signals.push(signal);
          signal.addEventListener('abort', aborted.open, { once: true });
          await release.promise;
          return 'done';
        },
      },
      {
        id: 'b',
        async run({ signal }) {
          signals.push(signal);
          await release.promise;
          throw new Error('取消后拒绝');
        },
      },
      { id: 'c', run: async () => { throw failure; } },
      { id: 'd', run: () => started.push('d') },
      { id: 'e', dependencies: ['c'], run: () => started.push('e') },
    ], { concurrency: 3 });

    let finished = false;
    const pending = scheduler.run().then((result) => {
      finished = true;
      return result;
    });

    await aborted.promise;
    assert.deepEqual(signals.map((signal) => signal.aborted), [true, true]);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    assert.equal(finished, false);

    release.open();
    const { success, results, completionOrder } = await pending;
    assert.equal(success, false);
    assert.deepEqual(started, []);
    assert.deepEqual(completionOrder, ['c', 'a']);
    assert.deepEqual(results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: 'done' });
    assert.deepEqual(results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });
    assert.deepEqual(results.get('c'), { taskId: 'c', status: 'failed', attempts: 1, error: failure });

    for (const taskId of ['d', 'e']) {
      assert.deepEqual(results.get(taskId), { taskId, status: 'cancelled', attempts: 0 });
    }
  });

  it('继续执行时跳过失败分支及其汇合点，独立分支仍能完成', async () => {
    const started: string[] = [];
    const failure = new Error('无法执行');
    const scheduler = new Scheduler([
      { id: 'a', run: () => { throw failure; } },
      { id: 'b', dependencies: ['a'], run: () => started.push('b') },
      { id: 'c', dependencies: ['b', 'd'], run: () => started.push('c') },
      { id: 'd', run: ({ signal }) => signal.aborted },
      { id: 'e', dependencies: ['d'], run: () => 'done' },
    ], { failureMode: 'continue-on-error', concurrency: 1 });

    const { success, results, completionOrder } = await scheduler.run();
    assert.equal(success, false);
    assert.deepEqual(started, []);
    assert.deepEqual(completionOrder, ['a', 'd', 'e']);
    assert.deepEqual(results.get('a'), { taskId: 'a', status: 'failed', attempts: 1, error: failure });
    assert.deepEqual(results.get('d'), { taskId: 'd', status: 'succeeded', attempts: 1, output: false });
    assert.deepEqual(results.get('e'), { taskId: 'e', status: 'succeeded', attempts: 1, output: 'done' });

    for (const taskId of ['b', 'c']) {
      assert.deepEqual(results.get(taskId), { taskId, status: 'skipped', attempts: 0 });
    }
  });
});

describe('外部取消', () => {
  for (const source of ['调度器', '单次运行']) {
    describe(source, () => {
      function prepare(tasks: Task[]) {
        const configured = new AbortController();
        const local = new AbortController();
        const scheduler = new Scheduler(tasks, {
          signal: configured.signal,
          failureMode: 'continue-on-error',
          concurrency: 2,
        });

        return {
          controller: source === '调度器' ? configured : local,
          run: () => scheduler.run({ signal: local.signal }),
        };
      }

      it('执行前已取消时不调用任何任务', async () => {
        const started: string[] = [];
        const { run, controller } = prepare([
          { id: 'a', run: () => started.push('a') },
          { id: 'b', dependencies: ['a'], run: () => started.push('b') },
        ]);
        controller.abort();

        const { success, results, completionOrder } = await run();
        assert.equal(success, false);
        assert.deepEqual(started, []);
        assert.deepEqual(completionOrder, []);

        for (const taskId of ['a', 'b']) {
          assert.deepEqual(results.get(taskId), { taskId, status: 'cancelled', attempts: 0 });
        }
      });

      it('运行中取消时通知在途任务，保留正常返回的值', async () => {
        const running = createGate();
        const release = createGate();
        const signals: AbortSignal[] = [];
        const started: string[] = [];
        const { run, controller } = prepare([
          {
            id: 'a',
            async run({ signal }) {
              signals.push(signal);
              await release.promise;
              return 42;
            },
          },
          {
            id: 'b',
            async run({ signal }) {
              signals.push(signal);
              running.open();
              await release.promise;
              signal.throwIfAborted();
            },
          },
          { id: 'c', run: () => started.push('c') },
          { id: 'd', dependencies: ['a'], run: () => started.push('d') },
        ]);

        const pending = run();
        await running.promise;
        controller.abort();
        assert.deepEqual(signals.map((signal) => signal.aborted), [true, true]);
        release.open();

        const { success, results, completionOrder } = await pending;
        assert.equal(success, false);
        assert.deepEqual(started, []);
        assert.deepEqual(completionOrder, ['a']);
        assert.deepEqual(results.get('a'), { taskId: 'a', status: 'succeeded', attempts: 1, output: 42 });
        assert.deepEqual(results.get('b'), { taskId: 'b', status: 'cancelled', attempts: 1 });

        for (const taskId of ['c', 'd']) {
          assert.deepEqual(results.get(taskId), { taskId, status: 'cancelled', attempts: 0 });
        }
      });
    });
  }
});
