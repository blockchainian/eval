## Verification
- `npm run typecheck && npm test` 通过，退出码为 0。类型检查通过，6 个测试套件共 24 个测试全部通过，失败、取消、跳过均为 0。

## Findings

### High
1. **运行时丢失原型上的调度配置** (`src/scheduler.ts:60`)
   - **Evidence**: `validate()` 和 `topologicalOrder()` 直接读取配置对象，`run()` 却用对象展开复制配置，只保留自身可枚举属性。符合 `SchedulerOptions` 类型的类实例若通过原型 getter 提供 `concurrency = 1` 或已取消的 `signal`，运行时会丢失这些设置。
   - **Impact**: 违反 `SPEC.md:21,40,56-57`。运行时可能绕过配置校验、突破并发限制，或在已取消时执行任务。

2. **取消前的 Promise 拒绝被误判为取消** (`src/run.ts:91-99`)
   - **Evidence**: `catch` 根据执行时的 `signal.aborted` 判断结果。对于没有重试的进行中任务，若调用方在同一同步调用栈内先拒绝任务 Promise，再调用 `abort()`，拒绝处理会在取消后的微任务中执行，最终走到第 110 行记录为 `cancelled`。
   - **Impact**: 违反 `SPEC.md:37-38,51,58`。取消前已经发生的失败会丢失错误信息，也不会进入完成顺序。

3. **任务的取消监听器可以阻止重试等待立即结束** (`src/retry.ts:26`)
   - **Evidence**: 重试等待通过普通 `abort` 监听器清除定时器。任务可以在首次执行时先给同一个信号注册调用 `stopImmediatePropagation()` 的监听器。取消时，后注册的 `finish` 不会执行，`src/run.ts:103` 仍需等待定时器到期。
   - **Impact**: 违反 `SPEC.md:46`。取消无法立即中断重试等待，整个运行可能持续阻塞到原定延迟结束。

### Medium
None.

### Low
1. **依赖输出测试没有验证只读性和无关任务隔离** (`tests/graph.test.ts:107-133`)
   - **Evidence**: 链式测试中的 `unrelated` 按字典序排在 `last` 后面，检查输出时它尚未执行。现有测试也没有尝试修改输出视图，或验证修改不会影响其他任务。
   - **Impact**: `SPEC.md:34,72` 要求的输出隔离只得到部分验证。泄露已完成的无关任务输出或暴露可写映射的实现仍可能通过这些测试。

COUNTS: H=3 M=0 L=1
