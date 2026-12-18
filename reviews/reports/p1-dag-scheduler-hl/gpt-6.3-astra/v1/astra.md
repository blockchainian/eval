## Verification
- `npm run typecheck` — PASS，退出码 0。
- `npm test` — PASS，12 个测试套件，32 个测试全部通过，0 失败、0 跳过、0 取消。

## Findings

### High
1. **构图时复制对象导致合法任务和重试策略失效** (`src/graph.ts:67`)
   - **Evidence**: 构图时提取 `run` 并放入新对象，随后在 `src/attempts.ts:47` 上调用。合法的类实例任务如果通过 `this.#value` 读取私有字段，就会因接收对象错误而抛出 `TypeError`。同一处的 `{ ...retry }` 也会丢失原型上的 getter，导致通过校验的 `maxRetries` 在 `src/attempts.ts:38` 回退为 0。
   - **Impact**: 违反第 4、6 节。符合公开类型定义的任务可能执行失败，或在首次失败后直接结束，未按配置重试。

2. **取消会覆盖已经发生的异步失败** (`src/attempts.ts:49-56`)
   - **Evidence**: 异步任务拒绝后，代码在 `catch` 恢复执行时才检查 `signal.aborted`。如果调用方先拒绝正在等待的 Promise，再在同一轮同步调用 `abort()`，拒绝发生时运行尚未取消，但异常处理执行时信号已经取消。代码直接跳出循环，在第 73 行记录为 `cancelled`。
   - **Impact**: 违反第 4、7、8 节。已经耗尽重试且先于取消发生的失败会丢失错误，也不会进入 `completionOrder`。

### Medium
None.

### Low
1. **未验证从未启动的取消任务是否恰好收到一次完成通知** (`tests/cancellation.test.ts:112-173`)
   - **Evidence**: 预取消、运行中取消和快速失败测试都检查了未启动任务的最终状态及调用次数，但没有订阅并核对完成通知。`tests/retry.test.ts:67-71` 只覆盖已调用一次后取消的任务。
   - **Impact**: 第 9 节要求每个任务恰好收到一次完成通知。未启动任务漏发或重复发送通知时，现有测试无法发现。

COUNTS: H=2 M=0 L=1