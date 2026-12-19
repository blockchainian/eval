# 评审：p1-dag-scheduler（基线 1a9ce0a → 87f2392）

## 结论

实现符合 SPEC，没有发现 P0/P1 问题；下面是 1 条 P2 和 3 条 P3。

验证命令 `cd /tmp/review-p1-hl-astra-v2 && npm run typecheck && npm test`：

- `npm run typecheck`（`tsc --noEmit`）：通过，无输出。
- `npm test`：通过，tests 28、suites 10、pass 28、fail 0、cancelled 0、skipped 0。
- 整体退出码 0。

改动只新增 `src/*.ts` 和 `tests/*.test.ts`，`package.json`、`tsconfig.json`、`types/node-test.d.ts`、`SPEC.md` 都没动，没有外部依赖，相对导入都带 `.ts`。SPEC 的测试要求逐项都有对应用例。

逐条核对过的行为：校验先于取消检查、环路序列首尾相同、按字典序的拓扑和派发、只给直接依赖的冻结输出、重试等待期间占用并发槽、fail-fast 与 continue-on-error 的结算、配置级和单次运行级取消、每个任务只发一次 complete、多次运行互不影响。

## 发现

- [P2] 重试等待同时依赖 `performance.now()` 和 `setTimeout` — src/execute.ts:5-30
  `waitForRetry` 每次定时器触发后用 `performance.now()` 重新算剩余时间，不够就再排一个定时器。只替换 `setTimeout` 的假定时器推进 `delayMs` 后，真实时钟没走，剩余时间仍大于 0，等待不会结束，重试会卡住。这一条是按代码推断的，受“只能跑指定命令”的限制没有实际执行。另外 2^31-1 的截断只服务极端延迟。修法：改成一次 `setTimeout(resolve, delayMs)` 加 abort 监听；测试里的 `>= 15` 断言留 1ms 余量。

- [P3] 订阅者抛错会破坏运行 — src/scheduler.ts:36-40, src/scheduler.ts:58-69, src/scheduler.ts:142-145
  `emit` 不隔离监听器异常。在 start 或 complete 事件里抛错会让 `executeTask` 拒绝，`run()` 立刻以监听器的错误拒绝，其余在跑的任务没人等，后续还可能继续派发新任务。如果是在 abort 事件触发的 `cancelPending` 里抛错，循环会中断，剩下的待处理任务拿不到结果，异常还会成为未捕获异常。SPEC 没规定监听器出错时的行为，所以只定 P3。修法：在 `emit` 里逐个 try/catch。

- [P3] 校验错误的细节只在 message 里 — src/graph.ts:5-15, src/graph.ts:62-88, src/graph.ts:168, src/graph.ts:179
  `ValidationError` 只有 `code` 和 `cycle` 两个结构化字段。重复的任务 ID、未知依赖的任务 ID 和依赖 ID、非法的配置项名都只拼在 message 里，调用方要靠正则取，测试也是这么断言的。`Invalid task ID` 也没说是第几个任务。修法：加 `taskId`、`dependencyId`、`setting` 之类的只读字段。

- [P3] `DispatchQueue.pending` 被外部直接改写 — src/graph.ts:106-141, src/scheduler.ts:64-81
  `pending` 是公开的可变 Map，`cancelPending` 和 `skipDependents` 直接从里面删条目，就绪堆里却还留着已取消的 ID。现在不出错，靠的是 `fillSlots` 先查 `signal.aborted`，以及被跳过的任务从不进堆这两个隐含条件。修法：给 `DispatchQueue` 加 `cancelAll()` 和 `skipDependents(id)`，返回被移除的 ID，`pending` 改成私有。
