import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CycleDetectedError,
  DagScheduler,
  DuplicateTaskError,
  InvalidConfigError,
  SchedulerError,
  UnknownDependencyError,
  topologicalSort,
  validateGraph,
  type FailureMode,
  type RunEvent,
  type TaskDefinition,
} from '../src/index.ts';

function task(id: string, ...deps: string[]): TaskDefinition<string> {
  return { id, deps, run: () => id };
}

function collectEvents(scheduler: DagScheduler) {
  const events: RunEvent[] = [];
  const unsubscribe = scheduler.onEvent(event => events.push(event));
  return { events, unsubscribe };
}

function createGate() {
  let open!: () => void;
  const wait = new Promise<void>(resolve => {
    open = resolve;
  });
  return { wait, open };
}

describe('配置和图校验', () => {
  it('注册和整图校验都会拒绝空白或非字符串 ID', () => {
    for (const id of ['', ' \t\n', 1 as unknown as string]) {
      const invalid = task(id);
      assert.throws(() => new DagScheduler().addTask(invalid), { name: 'InvalidConfigError', field: 'id' });
      assert.throws(() => validateGraph([invalid]), { name: 'InvalidConfigError', field: 'id' });
    }
  });

  it('重复 ID 在检查依赖之前报错', () => {
    const first = task('a', 'missing');
    const duplicate = task('a');
    const scheduler = new DagScheduler().addTask(first);

    for (const check of [() => scheduler.addTask(duplicate), () => validateGraph([first, duplicate])]) {
      assert.throws(check, (error: unknown) => {
        assert.ok(error instanceof DuplicateTaskError);
        assert.ok(error instanceof SchedulerError);
        assert.equal(error.name, 'DuplicateTaskError');
        assert.equal(error.taskId, 'a');
        return true;
      });
    }
  });

  it('允许先注册下游，缺少依赖时整次运行都不会启动', async () => {
    let calls = 0;
    const scheduler = new DagScheduler()
      .addTask({ id: 'free', run: () => ++calls })
      .addTask(task('child', 'parent'));
    const { events } = collectEvents(scheduler);

    assert.throws(() => scheduler.validate(), UnknownDependencyError);
    await assert.rejects(scheduler.run(), {
      name: 'UnknownDependencyError', taskId: 'child', dependencyId: 'parent',
    });
    assert.equal(calls, 0);
    assert.deepEqual(events, []);

    scheduler.addTask(task('parent'));
    assert.equal((await scheduler.run()).succeeded, true);
  });

  it('自环和多节点环只报告闭合的路径', () => {
    assert.throws(() => validateGraph([task('a', 'a')]), {
      name: 'CycleDetectedError', cycle: ['a', 'a'],
    });

    const graph = [task('tail', 'a'), task('a', 'b'), task('b', 'c'), task('c', 'a')];
    assert.throws(() => topologicalSort(graph), (error: unknown) => {
      assert.ok(error instanceof CycleDetectedError);
      const [first, second, third, last] = error.cycle;
      assert.equal(error.cycle.length, 4);
      assert.equal(first, last);
      assert.deepEqual([first, second, third].sort(), ['a', 'b', 'c']);
      return true;
    });
  });

  it('拒绝非法并发数和失败模式', () => {
    for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
      assert.throws(() => new DagScheduler({ concurrency }), {
        name: 'InvalidConfigError', field: 'concurrency',
      });
    }
    assert.throws(() => new DagScheduler({ failureMode: 'other' as FailureMode }), {
      name: 'InvalidConfigError', field: 'failureMode',
    });
    new DagScheduler({ concurrency: Infinity });
  });

  it('注册和整图校验都检查重试次数和延迟', () => {
    const policies = [
      ...[-1, 0.5, NaN, Infinity].map(maxRetries => ({ maxRetries })),
      ...[-1, NaN, Infinity].map(delayMs => ({ maxRetries: 0, delayMs })),
    ];
    for (const retry of policies) {
      const invalid = { ...task('a'), retry };
      assert.throws(() => new DagScheduler().addTask(invalid), InvalidConfigError);
      assert.throws(() => validateGraph([invalid]), { name: 'InvalidConfigError', field: 'retry' });
    }
    validateGraph([{ ...task('ok'), retry: { maxRetries: 0, delayMs: 0.5 } }]);
  });
});

describe('排序和依赖结果', () => {
  const graph = [task('z'), task('a', 'B', 'B'), task('B'), task('10'), task('2')];
  const sorted = ['10', '2', 'B', 'a', 'z'];

  it('拓扑排序每次都在所有就绪节点里选最小的 ID', () => {
    assert.deepEqual(topologicalSort(graph), sorted);
    assert.deepEqual(topologicalSort([...graph].reverse()), sorted);
    assert.deepEqual(topologicalSort([]), []);
  });

  it('空图直接成功', async () => {
    assert.deepEqual(await new DagScheduler().run(), { succeeded: true, results: new Map(), order: [] });
  });

  it('串行调度时，新解锁的任务和原有任务一起排序', async () => {
    const scheduler = new DagScheduler({ concurrency: 1 });
    for (const definition of graph) {
      scheduler.addTask(definition);
    }

    const { events } = collectEvents(scheduler);
    const summary = await scheduler.run();
    assert.deepEqual(events.filter(e => e.type === 'task:start').map(e => e.taskId), sorted);
    assert.deepEqual(summary.order, sorted);
    assert.equal(summary.succeeded, true);
  });

  it('链式任务只收到直接依赖，保留值为 undefined 的条目', async () => {
    const scheduler = new DagScheduler()
      .addTask({ id: 'a', run: ({ results }) => [...results] })
      .addTask({ id: 'b', deps: ['a'], run: () => undefined })
      .addTask({ id: 'c', deps: ['b', 'b'], run: ({ results }) => [...results] });

    const { results, order } = await scheduler.run();
    assert.deepEqual(order, ['a', 'b', 'c']);
    assert.deepEqual(results.get('a')?.value, []);
    assert.deepEqual(results.get('c')?.value, [['b', undefined]]);
  });

  it('菱形分支汇合时，结果里没有祖先和无关任务', async () => {
    const scheduler = new DagScheduler()
      .addTask(task('unrelated'))
      .addTask({ id: 'root', run: async () => 3 })
      .addTask({ id: 'left', deps: ['root'], run: ctx => Number(ctx.results.get('root')) + 1 })
      .addTask({ id: 'right', deps: ['root'], run: ctx => Number(ctx.results.get('root')) * 2 })
      .addTask({ id: 'end', deps: ['right', 'left'], run: ctx => ctx.results });

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, true);
    assert.deepEqual(summary.results.get('end')?.value, new Map([['left', 4], ['right', 6]]));
  });

  it('多路分支占满并发槽，全部完成后才能汇合', async () => {
    const scheduler = new DagScheduler({ concurrency: 3 }).addTask(task('root'));
    const ids = Array.from({ length: 12 }, (_, i) => String(i));
    let active = 0;
    let peak = 0;
    const starts: string[] = [];

    for (const id of ids) {
      scheduler.addTask({
        id, deps: ['root'],
        async run(ctx) {
          starts.push(ctx.taskId);
          peak = Math.max(peak, ++active);
          await Promise.resolve();
          active--;
          return [...ctx.results];
        },
      });
    }
    scheduler.addTask({ id: 'join', deps: ids, run: ctx => ctx.results });

    const summary = await scheduler.run();
    assert.equal(peak, 3);
    assert.deepEqual(starts, [...ids].sort());
    assert.deepEqual(summary.results.get('join')?.value, new Map(ids.map(id => [id, [['root', 'root']]])));
  });
});

describe('重试和事件', () => {
  it('同步抛错后按顺序发事件，取消订阅可重复调用', async () => {
    const failure = new Error('first');
    const trace: (RunEvent | number)[] = [];
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 1 },
      run({ attempt }) {
        trace.push(attempt);
        if (attempt === 1) {
          throw failure;
        }
        return 'ok';
      },
    });
    const unsubscribe = scheduler.onEvent(event => trace.push(event));
    const { events } = collectEvents(scheduler);

    const summary = await scheduler.run();
    assert.deepEqual(trace, [
      { type: 'task:start', taskId: 'a', attempt: 1 },
      1,
      { type: 'task:retry', taskId: 'a', attempt: 1, error: failure },
      { type: 'task:start', taskId: 'a', attempt: 2 },
      2,
      { type: 'task:complete', taskId: 'a', status: 'succeeded', attempts: 2 },
    ]);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'succeeded', attempts: 2, value: 'ok' });
    assert.deepEqual(summary.order, ['a']);

    unsubscribe();
    unsubscribe();
    trace.length = 0;
    await scheduler.run();
    assert.deepEqual(trace, [1, 2]);
    assert.equal(events.length, 8);
  });

  it('异步重试耗尽后返回最后一次错误', async () => {
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 2 },
      async run({ attempt }) {
        throw new Error(String(attempt));
      },
    });
    const { events } = collectEvents(scheduler);

    const summary = await scheduler.run();
    const result = summary.results.get('a');
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a']);
    assert.equal(result?.status, 'failed');
    assert.equal(result?.attempts, 3);
    assert.ok(result?.error instanceof Error);
    assert.equal(result.error.message, '3');
    assert.deepEqual(events.filter(e => e.type === 'task:retry').map(e => e.attempt), [1, 2]);
    assert.deepEqual(events.filter(e => e.type === 'task:complete'), [
      { type: 'task:complete', taskId: 'a', status: 'failed', attempts: 3 },
    ]);
  });

  it('等待重试的任务继续占用并发槽', async () => {
    const times: number[] = [];
    const scheduler = new DagScheduler({ concurrency: 1 })
      .addTask({
        id: 'a', retry: { maxRetries: 1, delayMs: 25 },
        run({ attempt }) {
          times.push(performance.now());
          if (attempt === 1) {
            throw new Error('retry');
          }
        },
      })
      .addTask(task('b'));
    const { events } = collectEvents(scheduler);

    await scheduler.run();
    assert.deepEqual(events.filter(e => e.type === 'task:start').map(e => e.taskId), ['a', 'a', 'b']);
    assert.ok(times[1]! - times[0]! >= 23);
  });

  it('延迟超过定时器上限时不会提前重试', async () => {
    const controller = new AbortController();
    let calls = 0;
    const scheduler = new DagScheduler().addTask({
      id: 'long', retry: { maxRetries: 1, delayMs: 2 ** 31 },
      run() {
        calls++;
        throw new Error('retry');
      },
    });
    scheduler.onEvent(event => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 20);
      }
    });

    const summary = await scheduler.run(controller.signal);
    assert.equal(calls, 1);
    assert.deepEqual(summary.results.get('long'), { id: 'long', status: 'cancelled', attempts: 1 });
  });

  it('在重试间隔中取消会立即结束等待', async () => {
    const controller = new AbortController();
    const scheduler = new DagScheduler().addTask({
      id: 'a', retry: { maxRetries: 1, delayMs: 2000 },
      run() {
        throw new Error('retry');
      },
    });
    const { events } = collectEvents(scheduler);
    scheduler.onEvent(event => {
      if (event.type === 'task:retry') {
        setTimeout(() => controller.abort(), 0);
      }
    });

    const start = performance.now();
    const summary = await scheduler.run(controller.signal);
    assert.ok(performance.now() - start < 1500);
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.order, []);
    assert.deepEqual(events.map(e => e.type), ['task:start', 'task:retry', 'task:complete']);
  });
});

describe('失败处理', () => {
  it('首次失败会取消待执行任务，并等运行中的任务清理结束', async () => {
    const aborted = createGate();
    const cleanup = createGate();
    const scheduler = new DagScheduler({ concurrency: 3 })
      .addTask({
        id: 'a',
        async run({ signal }) {
          signal.addEventListener('abort', aborted.open, { once: true });
          await cleanup.wait;
          signal.throwIfAborted();
        },
      })
      .addTask({
        id: 'b',
        async run() {
          await cleanup.wait;
          return 42;
        },
      })
      .addTask({
        id: 'c',
        async run() {
          throw new Error('fail');
        },
      })
      .addTask(task('d'))
      .addTask(task('e', 'c'));
    const { events } = collectEvents(scheduler);

    let settled = false;
    const run = scheduler.run().then(summary => {
      settled = true;
      return summary;
    });
    await aborted.wait;
    assert.equal(settled, false);
    cleanup.open();

    const summary = await run;
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['c', 'b']);
    assert.equal(summary.results.get('c')?.status, 'failed');
    assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
    assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'succeeded', attempts: 1, value: 42 });
    for (const id of ['d', 'e']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
    }
    assert.deepEqual(events.filter(e => e.type === 'task:complete').map(e => e.taskId).sort(),
      ['a', 'b', 'c', 'd', 'e']);
  });

  it('继续执行时只跳过失败任务的下游，汇合点只完成一次', async () => {
    const scheduler = new DagScheduler({ failureMode: 'continue-on-error', concurrency: 1 })
      .addTask({ id: 'a', run: () => Promise.reject('failed') })
      .addTask(task('b', 'a'))
      .addTask(task('c', 'a'))
      .addTask(task('d', 'b', 'c', 'f'))
      .addTask(task('e'))
      .addTask({ id: 'f', deps: ['e'], run: ({ signal }) => signal.aborted });
    const { events } = collectEvents(scheduler);

    const summary = await scheduler.run();
    assert.equal(summary.succeeded, false);
    assert.deepEqual(summary.order, ['a', 'e', 'f']);
    assert.equal(summary.results.get('a')?.status, 'failed');
    assert.equal(summary.results.get('e')?.status, 'succeeded');
    assert.equal(summary.results.get('f')?.value, false);
    for (const id of ['b', 'c', 'd']) {
      assert.deepEqual(summary.results.get(id), { id, status: 'skipped', attempts: 0 });
    }
    const skipped = events.filter(e => e.type === 'task:complete' && e.status === 'skipped');
    assert.deepEqual(skipped.map(e => e.taskId).sort(), ['b', 'c', 'd']);
  });
});

describe('外部取消', () => {
  for (const source of ['构造参数', '运行参数']) {
    describe(source, () => {
      const createSignals = () => {
        const initial = new AbortController();
        const current = new AbortController();
        const controller = source === '构造参数' ? initial : current;
        return { initial: initial.signal, current: current.signal, controller };
      };

      it('提前取消时每个任务只有一次完成事件', async () => {
        const { initial, current, controller } = createSignals();
        controller.abort();
        let calls = 0;
        const scheduler = new DagScheduler({ signal: initial })
          .addTask({ id: 'a', run: () => ++calls })
          .addTask(task('b', 'a'));
        const { events } = collectEvents(scheduler);

        const summary = await scheduler.run(current);
        assert.equal(calls, 0);
        assert.equal(summary.succeeded, false);
        assert.deepEqual(summary.order, []);
        assert.equal(summary.results.size, 2);
        assert.equal(events.length, 2);
        for (const id of ['a', 'b']) {
          assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
          assert.deepEqual(events.filter(e => e.taskId === id), [
            { type: 'task:complete', taskId: id, status: 'cancelled', attempts: 0 },
          ]);
        }
      });

      it('中途取消会通知运行中的任务，保留正常返回的结果', async () => {
        const { initial, current, controller } = createSignals();
        const started = createGate();
        const finish = createGate();
        const scheduler = new DagScheduler({ signal: initial, concurrency: 2, failureMode: 'continue-on-error' })
          .addTask({
            id: 'a', retry: { maxRetries: 2 },
            async run({ signal }) {
              await finish.wait;
              signal.throwIfAborted();
            },
          })
          .addTask({
            id: 'b',
            async run({ signal }) {
              started.open();
              await finish.wait;
              return signal.aborted;
            },
          })
          .addTask(task('c'))
          .addTask(task('d', 'b'));
        const { events } = collectEvents(scheduler);

        const run = scheduler.run(current);
        await started.wait;
        controller.abort();
        finish.open();

        const summary = await run;
        assert.deepEqual(summary.order, ['b']);
        assert.equal(summary.succeeded, false);
        assert.deepEqual(summary.results.get('a'), { id: 'a', status: 'cancelled', attempts: 1 });
        assert.deepEqual(summary.results.get('b'), { id: 'b', status: 'succeeded', attempts: 1, value: true });
        assert.equal(events.some(e => e.type === 'task:retry'), false);
        for (const id of ['c', 'd']) {
          assert.deepEqual(summary.results.get(id), { id, status: 'cancelled', attempts: 0 });
        }
      });
    });
  }
});

describe('重复运行', () => {
  it('上次失败不会污染下一次的信号、结果和尝试次数', async () => {
    const signals: AbortSignal[] = [];
    const scheduler = new DagScheduler()
      .addTask({
        id: 'a',
        run({ signal }) {
          signals.push(signal);
          if (signals.length === 1) {
            throw new Error('fail');
          }
          return 7;
        },
      })
      .addTask({ id: 'b', deps: ['a'], run: ctx => ctx.results.get('a') });

    const first = await scheduler.run();
    const second = await scheduler.run();
    assert.notEqual(first.results, second.results);
    assert.notEqual(signals[0], signals[1]);
    assert.equal(signals[0]?.aborted, true);
    assert.equal(signals[1]?.aborted, false);
    assert.equal(first.succeeded, false);
    assert.deepEqual(first.order, ['a']);
    assert.equal(first.results.get('b')?.status, 'cancelled');
    assert.equal(second.succeeded, true);
    assert.deepEqual(second.order, ['a', 'b']);
    assert.deepEqual(second.results.get('b'), { id: 'b', status: 'succeeded', attempts: 1, value: 7 });
  });
});
