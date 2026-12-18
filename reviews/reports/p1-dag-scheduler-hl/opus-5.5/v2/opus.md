## Verification
- 在 `/tmp/opus-blind/c03` 里跑了 `npm run typecheck && npm test`，退出码 0。
  - `tsc --noEmit` 没有报错。
  - `node --test`：189 个测试，42 个 suite，189 通过，0 失败，0 取消，0 跳过。

## Findings

### High
1. **零延迟重试可能在整个运行已被取消后又调用一次任务** (`src/execution.ts:129`)
   - **Evidence**：`waitForRetry` 在 `src/execution.ts:238-239` 处，只要 `delayMs === 0` 就直接返回 `Promise.resolve(!signal.aborted)`，所以中止状态是在调用的那一刻取的。`#runTask` 拿到这个值是在 `await` 之后，中间至少隔了一个 microtask。等它恢复时 `if (!(await waitForRetry(...)))` 用的是旧值，然后直接进入下一轮循环，发出 `taskStart` 并调用 `node.run`，期间没有再检查 `signal.aborted`。具体能触发的场景如下：
     - 使用默认 fail-fast 模式。
     - 任务 `a` 设置 `retry: { maxRetries: 1 }`，延迟用默认的 0 ms。
     - 任务 `b` 没有重试。
     - 两个任务都同步抛错，并且在同一次 `#dispatch` 里被启动。
     - 两个任务的 `await callTask(...)` 续体排进同一轮 microtask 队列。`a` 的 catch 先执行：这时还没中止，于是发出 `taskRetry`，`waitForRetry` 返回一个已经 resolve 成 `true` 的 promise，`a` 的续体被排到 `b` 的续体后面。
     - 接着 `b` 的 catch 执行，`b` 失败，`#controller.abort()` 取消了整个运行。
     - 最后 `a` 恢复执行，拿到的是 `true`，于是开始第 2 次尝试：发出 `taskStart`，并用已经中止的 signal 调用任务函数。

     中止发生在零延迟重试的 microtask 间隙里时也是一样，比如外部 signal 在同一轮 microtask 里被中止。只有 `delayMs > 0` 的分支注册了 abort 监听，所以 `src/execution.ts:242-253` 能正确处理这种情况。测试只覆盖了「先取消、后 reject」(`tests/failure-modes.test.ts:82`) 和非零延迟下的取消 (`tests/retries.test.ts:178`)，都碰不到这个时序。
   - **Impact**：违反 SPEC §6：只有在「the run is not cancelled」时才允许运行下一次尝试，取消后应当「cancelling the task」。也违反 §7 和 §8：运行被取消后不能再调用任何任务。结果是取消之后又多出一次调用和一个 `taskStart` 事件，`attempts` 被算多了。如果多出来的这次尝试成功了，任务会被记成 `succeeded`，而按规格它本该是 `cancelled`，`attempts: 1`。

### Medium
None.

### Low
None.

COUNTS: H=1 M=0 L=0
