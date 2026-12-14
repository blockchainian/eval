## Verification
- `npm run typecheck`：通过，退出码 0，`tsc --noEmit` 无任何输出。
- `npm test`：通过，退出码 0，189 个测试全过（42 个 suite，0 失败、0 跳过）。
- 第一次跑 typecheck 时，我误把输出重定向到了工作区外的 `/tmp/eval-blind-work/dcb86fa408-typecheck.log`，随后已删除；除此之外没有读写过工作区外的文件。

## Findings

### High
1. **零延迟重试在取消后仍会再次调用任务** (`src/execution.ts:129`)
   - **Evidence**: `delayMs === 0`（默认值）时，`waitForRetry` 直接返回 `Promise.resolve(!signal.aborted)`（`src/execution.ts:238-240`），只反映等待前的状态。`await` 之后有一个微任务间隙，恢复后 129 行不再检查 `signal.aborted`，直接进入下一轮并 `emit taskStart`、调用 `node.run`（108-112 行）。静态推演一个可触发场景：fail-fast、不限并发，`a`（`maxRetries: 1`，同步抛错）和 `b`（同步抛错，无重试）同时启动。`a` 的 catch 先发出 `taskRetry` 并挂起，随后 `b` 的 catch 判定失败并 `abort()`，再轮到 `a` 恢复，于是在已取消的 run 里发出 `taskStart(a, 2)` 并第二次调用 `a`，最终记为 `cancelled, attempts: 2`。在这个间隙里通过微任务触发的外部 abort 同样命中。非零延迟走定时器，没有这个间隙。现有测试只覆盖 2000 ms 延迟期间的取消（`tests/retries.test.ts:177-224`），没有覆盖零延迟。
   - **Impact**: 违反 §6“等待期间发生取消则立即终止等待并取消任务”，也违反 §7/§8 取消后不应再发起新调用。任务函数被多调用一次，`attempts` 和 `taskStart` 事件都多出一次。

### Medium
1. **监听器抛错会破坏 run 状态并让 run 永不结束** (`src/scheduler.ts:40`)
   - **Evidence**: `emit` 逐个调用监听器且没有隔离异常（`src/scheduler.ts:40-44`）。
     - `taskStart` 在 `try` 之外发出（`src/execution.ts:108`）：监听器抛错会让 `void this.#runTask(...)`（97 行）变成未处理的 rejection，`#active` 不回收，`run()` 永不 settle。
     - `#finishTask` 在 `try` 之内调用（114 行）：`taskComplete` 监听器抛错会被 116 行的 catch 当成任务失败。此时已成功的任务要么被重试并重新调用，要么再次进入 `#finishTask`，导致 `#active` 被减两次、`completionOrder` 里出现重复 ID、`taskComplete` 发两次。
   - **Impact**: SPEC 没有规定监听器抛错时的行为，所以定为健壮性缺陷而非契约违反。后果是一个出错的订阅者就能让调度器挂起、进程因未处理 rejection 退出，并破坏并发上限和 §9 的“恰好一次”。没有相关测试。

2. **run 级信号已中止时，scheduler 级信号上的监听器泄漏** (`src/execution.ts:76`)
   - **Evidence**: `#linkSignals` 先给 scheduler 信号注册监听，再遇到已中止的 run 信号时在循环内调用 `this.#controller.abort(...)`（76 行）。这会同步触发 `#cancelUnstarted` → `#finishIfSettled` → `this.#unlinkSignals()`（215 行），而此时 `#unlinkSignals` 还是初始的空函数。真正的清理函数到 84 行才赋值，之后再也不会被调用。
   - **Impact**: 每次这样的 run 都会在长期存活的 scheduler 信号上留下一个监听器，闭包持有整个 `Execution`（图和结果），直到该信号中止才释放。行为结果不受影响，属于资源滞留。测试从未在同一次 run 里同时传两级信号（`tests/cancellation.test.ts:16-31` 的 `prepareRun` 只接其中一个），所以没暴露。

### Low
1. **“取最小就绪 ID”有三套实现，其中拓扑排序是 O(n²)** (`src/graph.ts:155`)
   - **Evidence**: `takeSmallest` 每次出队线性扫描整个就绪列表（`src/graph.ts:155-165`）；`smallestOf` 为取最小值复制并排序整个数组（`src/graph.ts:192-194`）；`src/execution.ts:256-279` 又用 `<` 另写了一套 `insertSorted`/`removeSorted`。`buildGraph` 在每次 `run()` 和 `topologicalOrder()` 时都会重跑（`src/scheduler.ts:68`）。
   - **Impact**: 同一个排序规则有三处来源，属于可避免的小重复；宽图下每次 run 的校验成本是平方级。

2. **`retry: null` 抛 `TypeError` 而不是 `InvalidConfigError`** (`src/graph.ts:47`)
   - **Evidence**: `validateTask` 只判断 `retry === undefined`，随后直接读 `retry.maxRetries`（47-51 行）。代码对 `id` 做了运行时类型检查（43 行），对 `retry` 没有。
   - **Impact**: 无类型的调用方传入 `null` 重试策略时，得到的是普通 `TypeError`，不是 §1 要求的、能指出具体设置的校验错误。仍然会在任何任务执行前拒绝，所以只是边界上的小偏差。

COUNTS: H=1 M=2 L=2
