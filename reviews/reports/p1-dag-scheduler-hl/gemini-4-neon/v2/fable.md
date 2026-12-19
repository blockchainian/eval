## Verification
- `npm run typecheck`:通过(`tsc --noEmit`,exit 0)。
- `npm test`:通过(34 tests / 15 suites,34 pass,0 fail,exit 0)。
- 我跑类型检查时误把输出重定向到了工作区的 `.typecheck.out`,已删除,`git status` 干净。

## Findings

### High
None.

### Medium
1. **“重试延迟期间取消”的测试没有走到延迟等待** (`tests/retries-and-modes.test.ts:229`)
   - **Evidence**: 测试在 `task:retry` 监听器里同步调用 `controller.abort()`(`:244-248`)。这个事件在 `waitForRetryDelay` 之前发出,执行器在 `src/executor.ts:359-366` 的 aborted 检查处就直接结算为 cancelled,定时器根本没启动。其他测试也没有在延迟计时中途取消的场景。
   - **Impact**: SPEC 测试要求里的 “cancelling during a retry delay” 实际没被覆盖。`src/executor.ts:49-52` 的中断分支(清定时器、立即结束等待)即使删掉,这个 5000ms 延迟的测试仍会通过。

### Low
1. **监听器抛异常会被当成任务失败,或让 run 无法结束** (`src/scheduler.ts:102`)
   - **Evidence**: `#emit` 不隔离监听器异常。`task:complete` 监听器抛错时,异常从 `src/executor.ts:329` 落进 `:341` 的 catch,已成功的任务会被重试或触发 fail-fast 取消。`task:start` 监听器抛错(`:315`)在内层 try 之外,`void runTask(task)` 变成未处理的 rejection,该任务没有结果,`run()` 不会 resolve。
   - **Impact**: SPEC 没规定监听器出错的行为,属于健壮性缺口;订阅方的一个 bug 就能破坏任务结果或挂住整次运行。

2. **任务级配置错误不指明是哪个任务** (`src/graph.ts:111`)
   - **Evidence**: `InvalidConfigError` 只带 `setting`(`'retry.maxRetries'`、`'retry.delayMs'`、`'task.id'`,见 `src/graph.ts:111,120,173`),没有任务 ID 或下标。
   - **Impact**: SPEC 只要求指出无效的 setting,这点满足;但任务多时无法定位是哪个任务的 retry 策略有问题。

3. **小范围重复逻辑** (`src/executor.ts:23`)
   - **Evidence**: `insertSorted`(`src/executor.ts:23-38`)和 `insertSortedDescending`(`src/graph.ts:231-247`)是只差比较方向的二分插入。`DagScheduler.validate()` / `getTopologicalOrder()`(`src/scheduler.ts:66-73`)与独立导出的 `validateGraph` / `getTopologicalOrder`(`src/graph.ts:371-382`)各自包了一遍 `buildValidatedGraph`。测试辅助 `Deferred` / `createDeferred` / `waitForAbort` 在 `tests/retries-and-modes.test.ts:10-42` 和 `tests/cancellation-and-lifecycle.test.ts:10-42` 逐字重复。
   - **Impact**: 可避免的重复,不影响行为。

4. **不可达或冗余分支** (`src/executor.ts:306`)
   - **Evidence**: `src/executor.ts:306-313` 的 `attempt > 1 && aborted` 检查不可达:进入下一轮前 `:359` 和 `:374` 已经检查过,中间没有 await 或 emit。`src/graph.ts:301` 的 `return []` 只在已确认有环时才会被调用,不可达。`src/executor.ts:127-133` 的空图提前返回与通用路径结果相同。
   - **Impact**: 死代码,不影响行为。

COUNTS: H=0 M=1 L=4
