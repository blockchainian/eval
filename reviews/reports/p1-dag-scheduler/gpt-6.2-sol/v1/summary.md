# 评审汇总：p1-dag-scheduler / gpt-6.2-sol (v1)

- **去重校准后问题数**：`0/1/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 传递依赖跳过测试中 `transitive` 同时直接依赖 `failure`，无法验证真正的传递跳过行为 (astra)

## Low

1. `#settle` 同步重新调度，同轮已结算异步任务可能被同步新任务抢先记录顺序 (astra)
2. 同一同步栈先 reject 再外部 abort 时，已失败任务可能被误记为 `cancelled` (astra)
3. 注册时展开复制 `{ ...retry }` 会丢失原型 getter 定义的重试配置 (astra)
4. `addTask` 读取 `deps` getter 若重入注册同 ID 任务可绕过重复 ID 检查 (astra)
5. 监听器在 `task:start` 中同步中止运行时，已发出 `task:start` 但未调用 `task.run` (fable)
6. `#dispatch` 存在不可达分支及 `getTaskPromise` 手写多余 thenable 包装 (fable)
7. 缺少构造器信号预先中止的测试用例 (astra, fable)
