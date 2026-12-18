## Verification

- `npm run typecheck` 通过，退出码 0。
- `npm test` 通过，退出码 0。28 个测试全部通过，0 个失败、取消或跳过。

## Findings

### High

1. **开始通知触发取消后，仍会调用任务** (`src/attempts.ts:44`)
   - **Evidence**: 调度器先检查 `signal.aborted`，再同步发出 `start` 通知。如果订阅者在通知里调用 `abort()`，第 50 行仍会调用 `task.run`。
   - **Impact**: 取消时任务函数还没被调用。按 `SPEC.md:58`，该任务应以 `cancelled` 结束，调用次数应为 0。

2. **取消前发生的拒绝会被记成取消** (`src/attempts.ts:65`)
   - **Evidence**: 对一个正在运行且已无重试次数的任务，在同一调用栈中先拒绝它返回的 Promise，再调用外部控制器的 `abort()`。`catch` 在微任务中执行，此时 `signal.aborted` 已经为真，于是丢弃原始错误并把任务记为 `cancelled`。
   - **Impact**: `SPEC.md:51` 和 `SPEC.md:58` 按拒绝发生时是否已取消来区分结果。这个任务应保留失败错误，并进入 `completionOrder`。

3. **任务的事件监听器可以挡住重试取消** (`src/attempts.ts:31`)
   - **Evidence**: 任务可以在抛错前给运行信号注册一个 `abort` 监听器，并在监听器中调用 `stopImmediatePropagation()`。重试等待随后注册的监听器收不到中止事件，只能等计时器到期。
   - **Impact**: `SPEC.md:46` 要求取消时立即结束重试等待。配置 60 秒重试延迟时，运行可能仍要等到这 60 秒结束才能返回。

4. **任务回调可以改坏调度器的依赖图** (`src/attempts.ts:50`)
   - **Evidence**: `task.run(...)` 把内部图节点用作回调的 `this`。如果 `a` 的回调执行 `this.dependents.pop()`，它会移除内部依赖边。若 `b` 是 `a` 唯一的下游任务，`a` 成功后调度器就无法把 `b` 加入就绪队列。
   - **Impact**: `b` 永远不会执行，整次运行也不会返回 `SPEC.md:33–38` 要求的结果。

5. **检查 Promise 类型时会把合法输出记成失败** (`src/attempts.ts:53`)
   - **Evidence**: 同步任务可以正常返回一个普通对象的代理，该代理只在读取原型时抛错。`value instanceof Promise` 会触发它的 `getPrototypeOf`，调度器随后把这个异常当成任务抛出的错误。
   - **Impact**: `SPEC.md:37` 要求记录任务成功返回的值。这里任务已经正常返回，调度器却会重试或将其标记为失败。

6. **部分非法任务 ID 会绕过规定的验证错误** (`src/validation-error.ts:10`)
   - **Evidence**: `src/graph.ts:118–119` 会为非字符串 ID 构造 `ValidationError`，但错误消息直接对该值调用 `JSON.stringify`。例如，ID 为 `1n` 时，序列化先抛出 `TypeError`。
   - **Impact**: `SPEC.md:18–25` 要求验证错误能指出非法设置。调用方在这里收到的是序列化异常，无法按验证错误处理非法 ID。

7. **合法的大重试次数可能让任务无限重试** (`src/attempts.ts:45`)
   - **Evidence**: `src/graph.ts:29` 接受有限整数 `2 ** 53` 作为 `maxRetries`。当 `attempts` 到达这个值后，`attempts++` 无法再改变它。若任务每次都抛错，第 69 行的 `attempts > task.retry.maxRetries` 永远不会成立。
   - **Impact**: `SPEC.md:18` 和 `SPEC.md:45–46` 允许该配置，并要求重试耗尽后结束。这里任务会一直重试，运行无法完成。

### Medium

None.

### Low

None.

COUNTS: H=7 M=0 L=0