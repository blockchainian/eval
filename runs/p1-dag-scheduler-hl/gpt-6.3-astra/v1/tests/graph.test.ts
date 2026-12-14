import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Scheduler, ValidationError, topologicalOrder, validate } from '../src/index.ts';
import type { SchedulerOptions, Task } from '../src/index.ts';

function createTask(id: string, ...dependencies: string[]): Task {
  return { id, dependencies, run: () => id };
}

function checkSetting(name: string) {
  return (error: unknown) => {
    assert.ok(error instanceof ValidationError);
    assert.equal(error.code, 'INVALID_CONFIG');
    assert.equal(error.setting, name);
    return true;
  };
}

describe('图校验', () => {
  describe('配置', () => {
    it('拒绝空字符串、纯空白和非字符串标识', () => {
      for (const id of ['', ' \t\n', 42 as unknown as string]) {
        assert.throws(() => validate([createTask(id)]), checkSetting('id'));
      }
    });

    it('并发上限只接受正整数和 Infinity', () => {
      for (const concurrency of [0, -1, 1.5, NaN, -Infinity]) {
        assert.throws(() => validate([], { concurrency }), checkSetting('concurrency'));
      }

      validate([], { concurrency: 1 });
      validate([], { concurrency: Infinity });
    });

    it('拒绝未知失败模式', () => {
      const options = { failureMode: 'ignore' } as unknown as SchedulerOptions;
      assert.throws(() => validate([], options), checkSetting('failureMode'));
    });

    it('重试次数必须是非负有限整数', () => {
      for (const maxRetries of [-1, 0.5, NaN, Infinity, -Infinity]) {
        const task = { ...createTask('a'), retry: { maxRetries } };
        assert.throws(() => validate([task]), checkSetting('retry.maxRetries'));
      }
    });

    it('传入重试策略时必须提供重试次数', () => {
      const task = { ...createTask('a'), retry: {} } as Task;
      assert.throws(() => validate([task]), checkSetting('retry.maxRetries'));
    });

    it('重试间隔允许小数，拒绝负数和非有限值', () => {
      for (const delayMs of [-1, NaN, Infinity, -Infinity]) {
        const task = { ...createTask('a'), retry: { maxRetries: 1, delayMs } };
        assert.throws(() => validate([task]), checkSetting('retry.delayMs'));
      }

      validate([{ ...createTask('a'), retry: { maxRetries: 0, delayMs: 0.5 } }]);
    });
  });

  describe('依赖关系', () => {
    it('指出重复的任务', () => {
      const tasks = [createTask('a'), createTask('b'), createTask('a')];
      assert.throws(() => validate(tasks), (error: unknown) => {
        assert.ok(error instanceof ValidationError);
        assert.equal(error.code, 'DUPLICATE_ID');
        assert.equal(error.taskId, 'a');
        return true;
      });
    });

    it('指出引用方和缺失的依赖', () => {
      assert.throws(() => validate([createTask('b', 'a')]), (error: unknown) => {
        assert.ok(error instanceof ValidationError);
        assert.equal(error.code, 'UNKNOWN_DEPENDENCY');
        assert.equal(error.taskId, 'b');
        assert.equal(error.dependencyId, 'a');
        return true;
      });
    });

    it('自环包含两次相同的任务标识', () => {
      assert.throws(() => validate([createTask('a', 'a')]), (error: unknown) => {
        assert.ok(error instanceof ValidationError);
        assert.equal(error.code, 'CYCLE');
        assert.deepEqual(error.cycle, ['a', 'a']);
        return true;
      });
    });

    it('按依赖方向报告闭环，排除环外的任务', () => {
      const tasks = [
        createTask('downstream', 'b'),
        createTask('a', 'c'),
        createTask('b', 'a'),
        createTask('c', 'b'),
      ];

      assert.throws(() => topologicalOrder(tasks), (error: unknown) => {
        assert.ok(error instanceof ValidationError);
        assert.equal(error.code, 'CYCLE');
        assert.ok(error.cycle);

        const path = ['a', 'c', 'b', 'a', 'c', 'b'];
        const start = path.indexOf(error.cycle[0]!);
        assert.ok(start >= 0);
        assert.deepEqual(error.cycle, path.slice(start, start + 4));
        return true;
      });
    });

    it('执行和处理预先取消之前都要检查整个图', async () => {
      let calls = 0;
      const tasks = [
        { id: 'a', run: () => ++calls },
        createTask('b', 'c'),
        createTask('c', 'b'),
      ];

      for (const signal of [undefined, AbortSignal.abort()]) {
        await assert.rejects(async () => new Scheduler(tasks).run({ signal }), (error: unknown) => {
          assert.ok(error instanceof ValidationError);
          assert.equal(error.code, 'CYCLE');
          return true;
        });
        assert.equal(calls, 0);
      }
    });
  });
});

describe('拓扑排序', () => {
  it('新就绪的任务和之前已就绪的任务一起按字符串大小排序', () => {
    const tasks = [
      createTask('z'),
      createTask('2'),
      createTask('a', 'A', 'A'),
      createTask('A', '2'),
      createTask('10'),
      createTask('B'),
    ];
    const order = ['10', '2', 'A', 'B', 'a', 'z'];

    assert.deepEqual(topologicalOrder(tasks), order);
    assert.deepEqual(topologicalOrder([...tasks].reverse()), order);
  });

  it('空图没有任务', () => {
    assert.deepEqual(topologicalOrder([]), []);
  });
});
