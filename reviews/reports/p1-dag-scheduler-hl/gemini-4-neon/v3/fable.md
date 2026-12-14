## Verification
- `npm run typecheck`：通过，`tsc --noEmit` 退出码 0，无报错。
- `npm test`：通过，56 个测试、16 个 suite 全过，0 失败、0 跳过。

## Findings

### High
None.

### Medium
1. **订阅者抛异常会让 `run()` 永远不结束** (`src/executor.ts:339`)
   - **Evidence**: `bus.emit` 没有任何隔离，监听器一抛错就打断调度状态机，分三种情况。
     - `start` 事件（`:339`）在 `try` 外，`retry` 事件（`:366`）在 `catch` 块里，抛错会让 `runTask` 的 promise reject。`:455` 用 `void runTask(task)` 丢掉了这个 promise，结果是未处理的 rejection；`activeCount` 不再回减，任务也没有 outcome，`finishIfDone` 永远不成立。
     - `complete` 事件（`settleTask`，`:251`）抛错时 outcome 已写入，但 `:412-425` 的 `unlockDependents`、`dispatchReadyTasks`、`finishIfDone` 全被跳过，下游任务不再派发。
     - 预取消路径（`:181`）抛错时，`run()` 直接以监听器的错误 reject，剩下的任务收不到 `complete`。
   - **Impact**: SPEC 没规定监听器出错时的行为，所以不算违约。但一个有 bug 的订阅者就能让整次运行挂死，Node 默认还会因未处理的 rejection 退出进程；外部 signal 的监听也不会被清理。测试没覆盖这条路径。

### Low
1. **`null` 配置和非函数 `run` 没被校验拦住** (`src/graph.ts:59`)
   - **Evidence**: `options?.concurrency ?? Infinity`（`:59`）和 `options?.failureMode ?? 'fail-fast'`（`:71`）把 `null` 当成没传，而字符串 `'2'` 会被拒。`validateGraph`（`:390`）不检查 `task.run` 是不是函数，非函数会在运行时变成 `TypeError`，被当作任务失败，还会按重试策略重试。
   - **Impact**: SPEC 要求并发数只能是 `Infinity` 或正整数，任务要带任务函数。这些值只有绕过类型的调用方才传得进来，SPEC 也没逐条列出，所以算边界上的校验不一致。

2. **入口导出了内部实现和一个纯转发函数** (`src/graph.ts:413`)
   - **Evidence**: `sortTasksTopologically`（`:413-417`）只是 `validateGraph(tasks).topologicalOrder`，和 `DagScheduler.getTopologicalOrder`（`src/scheduler.ts:61-65`）重复，只有测试在用。`src/index.ts:10-21` 还导出了 `compareTaskIds`、`validateGraph`、`validateSchedulerOptions` 和 `Normalized*`、`ValidatedGraph` 这些内部类型；`compareTaskIds` 在 `src` 之外没人用。
   - **Impact**: 同一个能力有两个公开入口，内部的规范化结构成了公开 API。校验测试大多直接调这些内部函数，没走调度器的公开接口。

3. **执行器里有用不上的防护和重复实现** (`src/executor.ts:429`)
   - **Evidence**: 共三处。
     - `dispatching` 重入标志（`:209`、`:429-433`、`:457-459`）永远不会生效：`runTask` 的同步段到不了 `dispatchReadyTasks`。
     - `:373-380` 的取消检查和紧接着的 `waitForDelay` 开头（`:130-132`）重复，结果一样。
     - “取最小的就绪 ID”实现了两套：`src/graph.ts:164-229` 手写了约 65 行的最小堆，`src/executor.ts:32-48` 又写了一个二分插入的有序队列。
   - **Impact**: 不影响行为，只是多了要维护的代码和状态。

COUNTS: H=0 M=1 L=3
