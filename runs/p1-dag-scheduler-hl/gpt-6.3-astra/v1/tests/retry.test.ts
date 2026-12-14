import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, type TaskEvent } from '../src/index.ts';

describe('重试', () => {
  it('同步抛错和异步拒绝都能重试，等待期间保留并发名额', async () => {
    const starts: string[] = [];
    const times: number[] = [];
    const scheduler = new Scheduler([
      {
        id: 'a',
        retry: { maxRetries: 3, delayMs: 20 },
        run({ attempt }) {
          starts.push(`a${attempt}`);
          times.push(performance.now());

          if (attempt === 1) {
            throw new Error('同步失败');
          }
          if (attempt === 2) {
            return Promise.reject(new Error('异步失败'));
          }
          return 42;
        },
      },
      { id: 'b', run: () => starts.push('b') },
    ], { concurrency: 1 });

    const result = await scheduler.run();

    assert.equal(result.success, true);
    assert.deepEqual(starts, ['a1', 'a2', 'a3', 'b']);
    assert.ok(times[1]! - times[0]! >= 18);
    assert.ok(times[2]! - times[1]! >= 18);
    assert.deepEqual(result.results.get('a'), {
      taskId: 'a', status: 'succeeded', attempts: 3, output: 42,
    });
  });

  it('等待中取消会提前结束，不再执行下一次尝试', async () => {
    const controller = new AbortController();
    const events: TaskEvent[] = [];
    const error = new Error('失败');
    const scheduler = new Scheduler([{
      id: 'a',
      retry: { maxRetries: 1, delayMs: 2000 },
      run() {
        throw error;
      },
    }]);
    scheduler.subscribe(event => {
      events.push(event);
      if (event.type === 'retry') {
        setTimeout(() => controller.abort(), 0);
      }
    });

    const start = performance.now();
    const result = await scheduler.run({ signal: controller.signal });

    assert.ok(performance.now() - start < 1000);
    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, []);
    assert.deepEqual(result.results.get('a'), {
      taskId: 'a', status: 'cancelled', attempts: 1,
    });
    assert.deepEqual(events, [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'retry', taskId: 'a', attempt: 1, error },
      { type: 'complete', taskId: 'a', status: 'cancelled', attempts: 1 },
    ]);
  });
});

describe('生命周期通知', () => {
  it('每次调用前同步通知，重试耗尽后只完成一次并保留最后的错误', async () => {
    const first = new Error('首次失败');
    const last = new Error('重试失败');
    const trace: (TaskEvent | number)[] = [];
    const scheduler = new Scheduler([{
      id: 'a',
      retry: { maxRetries: 1 },
      run({ attempt }) {
        trace.push(attempt);
        throw attempt === 1 ? first : last;
      },
    }]);
    scheduler.subscribe(event => trace.push(event));

    const result = await scheduler.run();

    assert.equal(result.success, false);
    assert.deepEqual(result.completionOrder, ['a']);
    assert.deepEqual(result.results.get('a'), {
      taskId: 'a', status: 'failed', attempts: 2, error: last,
    });
    assert.deepEqual(trace, [
      { type: 'start', taskId: 'a', attempt: 1 },
      1,
      { type: 'retry', taskId: 'a', attempt: 1, error: first },
      { type: 'start', taskId: 'a', attempt: 2 },
      2,
      { type: 'complete', taskId: 'a', status: 'failed', attempts: 2 },
    ]);
  });

  it('重复退订不影响其他订阅者，跳过的任务只发完成通知', async () => {
    const scheduler = new Scheduler([
      { id: 'a', run: () => Promise.reject(new Error('失败')) },
      { id: 'b', dependencies: ['a'], run: () => 1 },
      { id: 'c', run: () => 2 },
    ], { failureMode: 'continue-on-error', concurrency: 1 });
    const events: TaskEvent[] = [];
    const initial: TaskEvent[] = [];
    const unsubscribe = scheduler.subscribe(event => {
      initial.push(event);
      unsubscribe();
      unsubscribe();
    });
    scheduler.subscribe(event => events.push(event));

    await scheduler.run();

    assert.deepEqual(initial, [{ type: 'start', taskId: 'a', attempt: 1 }]);
    const completions = events.filter(event => event.type === 'complete');
    completions.sort((a, b) => a.taskId.localeCompare(b.taskId));

    assert.deepEqual(completions, [
      { type: 'complete', taskId: 'a', status: 'failed', attempts: 1 },
      { type: 'complete', taskId: 'b', status: 'skipped', attempts: 0 },
      { type: 'complete', taskId: 'c', status: 'succeeded', attempts: 1 },
    ]);
    assert.deepEqual(events.filter(event => event.type !== 'complete'), [
      { type: 'start', taskId: 'a', attempt: 1 },
      { type: 'start', taskId: 'c', attempt: 1 },
    ]);
  });
});
