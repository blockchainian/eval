## Verification
- `npm run typecheck && npm test`：通过，退出码 0。`tsc --noEmit` 无报错；`node --test` 28 个用例全过，0 失败。

## Findings

### High
1. **continue-on-error 下同步抛错的任务让 `dispatch` 和 `executeTask` 互相递归，任务多了会爆栈** (`src/scheduler.ts:492`)
   - **Evidence**: `dispatch()` 在 `src/scheduler.ts:519` 同步调用 `executeTask(task)`。`task.run` 同步抛错且没有重试时，`await task.run(context)`（`:362`）不会让出执行，直接进 `catch`。`catch` 里先把 `inFlightCount` 减一（`:472`），再同步调用 `dispatch()`（`:492`），于是下一个就绪任务又在同一条调用栈上启动。每个同步失败的就绪任务多压两层栈，`concurrency: 1` 也一样。这条是静态推导的，按规则没跑探针；爆栈阈值估计在几千个任务。
   - **Impact**: 违反「Continue running all remaining independent tasks to completion」。几千个互相独立、同步抛错的任务会触发 `RangeError: Maximum call stack size exceeded`。这个错从 `catch` 块里抛出，变成 `void executeTask(task)` 的未处理拒绝，进程会崩。出错的任务还停在 `'running'`，`inFlightCount` 和 `unsettledCount` 不再归零，`run()` 也不会 resolve。

### Medium
1. **任务收尾逻辑在 `run()` 里复制了 7 处，其中一处走不到** (`src/scheduler.ts:328`)
   - **Evidence**: `run()` 是一个约 380 行的闭包（`:144-526`）。「取消」收尾块在 `executeTask` 里逐字重复 4 次（`:328-345`、`:401-418`、`:428-445`、`:448-465`），每块都是设状态、减两个计数、写 `results`、发事件、调 `finishIfDone`。`cancelAllPendingTasks`（`:251-264`）、`skipDependents`（`:297-310`）和预取消路径（`:165-176`）又各有一份近似的。`:328-345` 走不到：第 1 次尝试前 `dispatch` 已经检查过 `!runAborted`，后续尝试前 `:448` 也检查过，中间没有 `await`。`:428-445` 是多余的：`waitWithAbort` 在 `:32` 对已中止的信号直接返回 `false`，会落到 `:448` 的同一段处理。
   - **Impact**: 核心状态迁移没有单一出口，`taskStatuses`、`results`、`inFlightCount`、`unsettledCount` 四份状态要在每处手动保持同步。改一处漏一处就会让 `run()` 挂住或重复发 `task:complete`。

### Low
1. **两处测试没有真正覆盖 SPEC 要求的行为** (`tests/scheduler.test.ts:605`)
   - **Evidence**: 「abort during retry delay」用例在 `task:retry` 监听器里同步中止（`:609-613`），这时等待还没开始，走的是 `src/scheduler.ts:428` 的分支。`waitWithAbort` 里计时中途被中止的路径（`src/scheduler.ts:41-44`）没有任何用例触发。另外，fail-fast 和 continue-on-error 两个用例（`:637`、`:717`）只断言 `results`，没断言 `status: 'cancelled'` 或 `'skipped'` 的 `task:complete` 事件；事件流用例（`:952`）只覆盖成功路径。
   - **Impact**: SPEC 的「abort during retry delay cancels cleanly」和「emit `task:complete` with `status: 'skipped'/'cancelled'`」只被部分验证。等待中途取消或这些事件发射出了回归，现有测试发现不了。

COUNTS: H=1 M=1 L=1
