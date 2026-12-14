import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, type Task, type TaskContext } from '../src/index.ts';

describe('执行结果', () => {
  it('同步返回的任务先于随后同步抛错的任务完成', async () => {
    const scheduler = new Scheduler([
      { id: 'a', run: () => 1 },
      { id: 'b', run: () => { throw new Error('失败'); } },
    ]);

    const result = await scheduler.run();
    assert.deepEqual(result.completionOrder, ['a', 'b']);
  });

  it('空图即使收到取消信号也成功', async () => {
    const scheduler = new Scheduler([]);
    for (const signal of [undefined, AbortSignal.abort()]) {
      assert.deepEqual(await scheduler.run({ signal }), {
        success: true, results: new Map(), completionOrder: [],
      });
    }
  });

  it('链上的任务只能看到直接依赖，保留值为 undefined 的键', async () => {
    const views: TaskContext['outputs'][] = [];
    const scheduler = new Scheduler([
      { id: 'c', dependencies: ['b'], run: ({ outputs }) => views.push(outputs) },
      { id: 'a', run: ({ outputs }) => { views.push(outputs); return 7; } },
      { id: 'b', dependencies: ['a', 'a'], run: ({ outputs }) => { views.push(outputs); } },
    ]);

    const result = await scheduler.run();
    assert.equal(result.success, true);
    assert.deepEqual(result.completionOrder, ['a', 'b', 'c']);
    assert.deepEqual(views.map(view => [...view]), [[], [['a', 7]], [['b', undefined]]]);
    for (const view of views) {
      assert.equal('set' in view, false);
      view.forEach((_value, _key, map) => assert.equal(map, view));
    }
  });

  it('菱形汇合时排除祖先和独立任务，对依赖去重', async () => {
    const tasks: Task[] = [
      { id: '0', run: () => 99 },
      { id: 'a', run: () => 2 },
      { id: 'b', dependencies: ['a'], run: ({ outputs }) => Number(outputs.get('a')) + 1 },
      { id: 'c', dependencies: ['a'], run: async ({ outputs }) => Number(outputs.get('a')) * 2 },
      {
        id: 'd', dependencies: ['b', 'c', 'b'],
        run: ({ outputs }) => Object.fromEntries(outputs),
      },
    ];

    const { results, success } = await new Scheduler(tasks).run();
    assert.equal(success, true);
    assert.deepEqual(results.get('d'), {
      taskId: 'd', status: 'succeeded', attempts: 1, output: { b: 3, c: 4 },
    });
  });
});

describe('并发调度', () => {
  for (const concurrency of [1, 3, undefined]) {
    it(`分发再汇合时按就绪顺序占满并发名额，上限为 ${concurrency ?? '无限'}`, async () => {
      let active = 0;
      let peak = 0;
      const starts: string[] = [];
      const ids = ['z', 'a', '2', 'B', '10', 'A'];
      const branches: Task[] = ids.map(id => ({
        id,
        dependencies: ['root'],
        async run({ taskId, outputs }) {
          starts.push(taskId);
          peak = Math.max(peak, ++active);
          await Promise.resolve();
          active--;
          return String(outputs.get('root')) + taskId;
        },
      }));

      const scheduler = new Scheduler([
        ...branches,
        { id: 'root', run: () => '#' },
        { id: 'end', dependencies: ids, run: ({ outputs }) => [...outputs.values()].sort() },
      ], { concurrency });

      const result = await scheduler.run();
      assert.equal(result.success, true);
      assert.equal(peak, concurrency ?? ids.length);
      assert.deepEqual(starts, [...ids].sort());
      assert.deepEqual(result.results.get('end'), {
        taskId: 'end', attempts: 1, status: 'succeeded', output: ids.map(id => '#' + id).sort(),
      });
    });
  }

  it('新就绪的任务可以排在等待中的任务前面', async () => {
    const starts: string[] = [];
    const scheduler = new Scheduler([
      { id: 'z', run: () => starts.push('z') },
      { id: 'b', dependencies: ['a'], run: () => starts.push('b') },
      { id: 'a', run: () => starts.push('a') },
    ], { concurrency: 1 });

    await scheduler.run();
    assert.deepEqual(starts, ['a', 'b', 'z']);
  });

  it('并行和后续运行各自维护取消信号、依赖和重试次数', async () => {
    const signals = new Set<AbortSignal>();
    const root: Task = {
      id: 'a', retry: Object.freeze({ maxRetries: 1 }),
      run({ signal, attempt }) {
        signals.add(signal);
        if (attempt === 1) {
          throw new Error('重试');
        }

        return signal.aborted;
      },
    };
    const leaf: Task = {
      id: 'b', dependencies: Object.freeze(['a', 'a']),
      run: ({ outputs }) => outputs.get('a'),
    };
    const scheduler = new Scheduler(Object.freeze([Object.freeze(root), Object.freeze(leaf)]));
    const controller = new AbortController();

    const first = scheduler.run({ signal: controller.signal });
    const second = scheduler.run();
    controller.abort();
    assert.equal((await first).results.get('a')?.status, 'cancelled');

    const concurrent = await second;
    const later = await scheduler.run();
    assert.equal(signals.size, 3);
    assert.notEqual(later.results, concurrent.results);
    assert.notEqual(later.completionOrder, concurrent.completionOrder);
    for (const result of [concurrent, later]) {
      assert.equal(result.success, true);
      assert.equal(result.results.get('a')?.attempts, 2);
      assert.deepEqual(result.results.get('b'), {
        taskId: 'b', status: 'succeeded', attempts: 1, output: false,
      });
    }
  });
});
