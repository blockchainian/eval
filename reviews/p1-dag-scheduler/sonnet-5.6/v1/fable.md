## Verification
- `npm run typecheck && npm test`:退出码 0。`tsc --noEmit` 无报错;`node --test` 35 个测试、11 个 suite 全过,0 失败。
- 清单检查:SPEC 没有指定只读文件;`src/index.ts` 的改动只是按 SPEC 做四个 re-export,不算违规。

## Findings

### High
1. **同步抛错的任务会让调度递归,任务多了爆栈** (`src/dag-run.ts:145`)
   - **Evidence**:`run` 同步抛错时,`await task.run(...)`(`:108`)还没让出就进了 `catch`,同步调 `finishTask`(`:117`),它又同步调 `dispatch()`(`:145`),再同步进下一个 `executeTask`(`:86`)。在 `continue-on-error` 模式下,每个连续同步失败且 `maxRetries=0` 的就绪任务会叠 3 层栈帧,和 `concurrency` 无关。几千个这样的独立任务就会触发 `RangeError: Maximum call stack size exceeded`。这个错经 `.catch(this.rejectCompletion)` 让 `run()` 直接 reject;已经弹出队列、标了 `started` 的任务永远拿不到结果。这是静态推出来的,评审规则不许跑探针,阈值是估的。现有测试只覆盖了长链(`tests/scheduler.test.ts:614-637`),没有覆盖宽图同步失败。
   - **Impact**:违反 `continue-on-error`「其余独立任务跑完」、`results` 含每个任务、每个任务恰好一次 `task:complete`。SPEC 明确支持同步任务(`run` 可返回 `T`),候选自己的测试也按 2 万任务规模在测。

### Medium
None.

### Low
1. **Kahn 算法的建索引和释放逻辑写了两遍** (`src/graph.ts:66`)
   - **Evidence**:`topologicalSort`(`src/graph.ts:66-93`)和 `DagRun`(`src/dag-run.ts:44-54`、`:149-157`)各自建「未满足依赖数 + 下游列表 + 初始就绪堆」,又各自写一遍「减一、到零入堆」。
   - **Impact**:小范围可避免的重复,改一处容易漏另一处;不影响行为。

2. **几处测试断言偏薄** (`tests/scheduler.test.ts:209`)
   - **Evidence**:
     - 线性链用例(`:209-217`)没验 `ctx.results`,SPEC 要求线性、菱形、扇入都验。
     - fail-fast 两个用例(`:410-455`)没断言被取消任务的 `task:complete`(`status: 'cancelled'`)事件。
     - continue-on-error 用例(`:483-484`)只比了事件里的任务 ID,没比 `status: 'skipped'`。
   - **Impact**:主要需求都有覆盖,这些只是边角断言缺失。

COUNTS: H=1 M=0 L=2
