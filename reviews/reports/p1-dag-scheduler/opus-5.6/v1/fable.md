## Verification
- `npm run typecheck`（`tsc --noEmit`）：通过，退出码 0，无任何输出。
- `npm test`（`node --test tests/*.test.ts`）：通过，退出码 0，43 个测试、14 个 suite，pass 43，fail 0。

## Findings

### High
None.

### Medium
1. **同步抛错的任务会让调度递归加深，任务多时会爆栈** (`src/scheduler.ts:211`)
   - **Evidence**: `value = await task.run(ctx)`（`src/scheduler.ts:211`）在 `task.run` 同步抛错时，`catch` 在同一调用栈里同步执行，接着 `#finishRunningTask`（`src/scheduler.ts:218`）又同步调用 `#startReadyTasks`（`src/scheduler.ts:265`），后者在 `src/scheduler.ts:186` 同步启动下一个就绪任务。`continue-on-error` 模式下，每个重试耗尽且同步抛错的就绪任务都会再叠三层栈帧（`#startReadyTasks` → `#runTask` → `#finishRunningTask`），递归深度与这类任务的数量成正比。这条结论来自静态阅读，没有实际跑出来。
   - **Impact**: 几千个非 `async` 且同步抛错的任务在 `continue-on-error` 下会触发 `RangeError: Maximum call stack size exceeded`。这个错误可能从 `void this.#runTask(...)` 里逃出去变成未处理的 rejection，也可能让某个任务永远不结算，`run()` 就一直不返回。`SPEC.md` 没规定任务规模，所以按健壮性问题算；候选自己的测试把 `validateGraph` 压到了 20,000 个任务（`tests/scheduler.test.ts:153`），调度器却撑不住同等规模。

### Low
1. **重复 ID 和非法 retry 同时出现时，报错顺序跟 SPEC 列的不一样** (`src/graph.ts:42`)
   - **Evidence**: `validateGraph` 先调 `validateTaskConfig`（查 id 和 retry，`src/graph.ts:42`），再查重复（`src/graph.ts:43-45`）；`addTask` 也是同样的顺序（`src/scheduler.ts:44-47`）。`SPEC.md` 两处列的顺序都是 id → 重复 → retry。
   - **Impact**: 一个任务既是重复 ID、retry 又非法时，这里抛 `InvalidConfigError('retry')`，按 SPEC 的顺序应该抛 `DuplicateTaskError`。SPEC 没明说这几项检查之间的优先级，只有这种双重非法的输入才看得出差别。

2. **「同时 reject」的测试其实没测到同时 reject** (`tests/scheduler.test.ts:542`)
   - **Evidence**: 用例 `marks only the first of several simultaneous rejections as failed` 里 `a`、`b` 都是同步抛错。`a` 在 `#startReadyTasks` 的循环里同步失败并中止整个 run，`b` 根本没启动，是作为未启动任务被取消的（`attempts: 0`）。用例只断言了状态，没断言 `attempts`。
   - **Impact**: `src/scheduler.ts:190-194` 注释里说的行为没有测试覆盖，也就是多个在跑的任务同一拍 reject 时，只有第一个算 `failed`，其余算 `cancelled`。主要需求的测试都齐，这只是一个边角用例名不副实。

COUNTS: H=0 M=1 L=2
