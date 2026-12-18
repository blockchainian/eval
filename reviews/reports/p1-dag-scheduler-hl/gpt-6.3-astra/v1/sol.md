## Verification

- `npm run typecheck` 通过，退出码 `0`。
- `npm test` 通过，32 个测试全部通过，失败、取消、跳过各 0 个，退出码 `0`。

## Findings

### High

1. **开始通知触发取消后仍会调用任务** (`src/attempts.ts:41`)
   - **Evidence**: 代码先检查 `signal.aborted`，再同步发出 `start`，随后直接调用 `task.run()`。如果订阅者在 `start` 回调里调用本次运行的 `AbortController.abort()`，任务函数仍会执行。
   - **Impact**: 违反 `SPEC.md` 第 8 节。收到取消时尚未调用的任务应以 `cancelled` 结束，调用次数为 `0`。

2. **完成订阅者抛错会中断快速失败流程** (`src/execution.ts:53`)
   - **Evidence**: `settle()` 先通过 `record()` 同步通知订阅者，再调用 `controller.abort()`。如果订阅者处理 `failed` 完成事件时抛错，异常会经 `src/execution.ts:86` 直接拒绝整次运行，跳过取消步骤。
   - **Impact**: 违反 `SPEC.md` 第 7 节。重试耗尽后，在途任务收不到取消信号，运行也可能在它们结束前返回。

3. **任务的取消监听器可以阻断重试等待的取消** (`src/attempts.ts:25`)
   - **Evidence**: 任务先拿到运行信号，可以注册一个调用 `event.stopImmediatePropagation()` 的取消监听器。任务随后失败并进入重试等待时，调度器注册的普通 `abort` 监听器排在后面。外部控制器取消后，该监听器收不到事件，定时器继续等待。
   - **Impact**: 违反 `SPEC.md` 第 6 节。取消应立即结束重试等待，当前运行可能一直等到完整的重试间隔结束。

4. **任务方法在错误的对象上执行** (`src/attempts.ts:47`)
   - **Evidence**: `src/graph.ts:61` 和 `src/graph.ts:67` 取出原始 `run` 方法并放到新对象上，随后以 `task.run()` 调用。一个符合 `Task` 接口、在 `run()` 中读取 `this.#value` 的类实例会通过校验，执行时却因接收者缺少该私有字段而抛出 `TypeError`。
   - **Impact**: 违反 `SPEC.md` 第 1 节和第 4 节。有效任务会被错误地记为失败，依赖任务拿不到其输出。

5. **重试策略通过校验后可能丢失字段** (`src/graph.ts:67`)
   - **Evidence**: 校验通过属性访问读取 `maxRetries` 和 `delayMs`，建图却用对象展开复制重试策略。类原型上的 getter 能通过校验，但不会被复制。`src/attempts.ts:38` 随后会把丢失的字段按默认值 `0` 处理。
   - **Impact**: 违反 `SPEC.md` 第 6 节。有效策略指定的重试次数或等待时间会被忽略。

6. **重复读取 `then` 会改变异步任务的输出** (`src/attempts.ts:48`)
   - **Evidence**: 代码先读取返回值的 `then` 做类型判断，随后 `await` 再读一次。如果一个合法的 thenable 在首次读取时提供解析为 `7` 的函数，之后返回 `undefined`，单次 `await` 会得到 `7`，调度器却会把 thenable 对象本身记为输出。
   - **Impact**: 违反 `SPEC.md` 第 4 节。执行摘要和下游任务都会收到错误的输出值。

7. **有效的重试上限可能永远无法耗尽** (`src/attempts.ts:42`)
   - **Evidence**: 校验接受 `maxRetries: 2 ** 53`，因为它是非负有限整数。`attempts` 到达 `2 ** 53` 后，JavaScript 的 `number` 再加 `1` 仍是原值，因此 `src/attempts.ts:55` 的 `attempt > maxRetries` 永远不会成立。
   - **Impact**: 违反 `SPEC.md` 第 6 节。在没有取消的情况下，持续失败的任务会重复使用同一个尝试编号，整次运行无法结束。

### Medium

None.

### Low

None.

COUNTS: H=7 M=0 L=0