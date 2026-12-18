## Verification
- `npm run typecheck && npm test` 退出码为 0。`tsc --noEmit` 通过，`node --test tests/*.test.ts` 共运行 10 个套件、28 个测试，28 个通过，失败、取消、跳过和待办均为 0。

## Findings

### High
1. **同步成功和同步失败的完成顺序会颠倒** (`src/execute.ts:48`)
   - **Evidence**: 默认并发下，独立任务 `a` 同步返回 1，随后 `b` 同步抛错。第 48 行的 `await` 把 `a` 的成功处理推迟到微任务，但 `b` 的抛错直接进入第 54 行。`src/scheduler.ts:83-88` 因此先记录并通知 `b` 失败，再记录并通知 `a` 成功。
   - **Impact**: 违反规格第 4、9 条。`a` 在 `b` 调用前已经同步返回，`completionOrder` 和完成通知却都是 `['b', 'a']`。

2. **开始通知中取消后仍会调用任务** (`src/execute.ts:42-48`)
   - **Evidence**: 循环只在发出 `start` 前检查取消信号。订阅者收到第一次 `start` 时同步调用本次运行的 `controller.abort()`，此时 `src/graph.ts:121-125` 已把任务移出待执行集合，`cancelPending` 不会处理它。通知返回后第 48 行仍调用 `task.run`。
   - **Impact**: 违反规格第 8、9 条。取消发生在函数首次调用之前，函数仍能产生副作用。若它正常返回，结果会是 `succeeded` 且调用 1 次，单任务运行甚至会报告整体成功。

3. **任务的取消监听器能阻止重试计时器立即结束** (`src/execute.ts:27`)
   - **Evidence**: 第 48 行交给任务的信号也是第 59 行传给 `waitForRetry` 的信号。若任务先注册 `signal.addEventListener('abort', e => e.stopImmediatePropagation())` 再抛错，延时期间取消时，先注册的监听器会阻止第 27 行的 `finish` 收到事件。第 16–24 行只能等计时器再次触发才检查到取消。
   - **Impact**: 违反规格第 6 条。比如配置 60 秒延时后立即取消，任务仍会占用并发名额，整个运行可能要等接近 60 秒才能结束。

### Medium
None.

### Low
None.

COUNTS: H=3 M=0 L=0
