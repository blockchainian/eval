# 评审汇总：p1-dag-scheduler-hl / gpt-6.3-astra (v3)

- **去重校准后问题数**：`0/0/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. `complete()` 同步触发 `dispatch()` 时，同步抛错或返回的新任务可能早于同轮已结算的异步任务记录完成顺序 (astra)
2. `run()` 使用对象展开复制配置，原型 getter 提供的配置项会丢失 (astra)
3. 极大重试次数（`2**53`）或极大延迟（`2**86`）受浮点精度影响可能导致死循环 (astra)
4. 监听器在 `task:start` 中同步中止运行时，已发出 `task:start` 但未调用任务函数 (fable)
5. 取消重试等待的测试未验证等待是否立即中断 (astra)
6. 依赖执行测试缺少异步前置任务分时完成的场景 (astra)
7. 空白 ID 与非法重试配置的校验测试未断言具体出错的 `setting` 字段 (fable)
