## Verification
- `npm run typecheck`:通过(exit 0,`tsc --noEmit` 无输出)。
- `npm test`:通过(exit 0,31 个测试、15 个 suite,31 pass / 0 fail)。
- `SPEC.md` 等只读模板文件未被改动;`src/index.ts` 的改动是规格要求的 barrel 导出。

## Findings

### High
None.

### Medium
None.

### Low
1. **校验顺序与规格不一致:retry 先于重复 ID 检查** (`src/validation.ts:10`)
   - **Evidence**: `validateTaskFields` 一次查完 id 和 retry,之后 `src/graph.ts:9-11` 和 `src/scheduler.ts:32-35` 才查重复 ID。规格列出的顺序是 id → 重复 → retry。
   - **Impact**: 一个任务同时是重复 ID 且 retry 非法时,例如已有 `a` 再加 `{ id: 'a', retry: { maxRetries: -1 } }`,抛的是 `InvalidConfigError('retry')` 而不是 `DuplicateTaskError('a')`。只影响双重非法输入,且没有测试覆盖这个优先级。

2. **监听器抛错会让 `run()` 永远不结束** (`src/execution.ts:116`)
   - **Evidence**: `emit` 直接调用监听器,没有隔离(`src/scheduler.ts:63-67`)。`task:start`(`execution.ts:132`)和 `task:retry`(`:145`)在 `attempt()` 里抛出会让它 reject,而 `launch` 只写了 `void this.attempt(...).then(...)`,没有拒绝分支。`task:complete`(`:160`)在 `.then` 回调里抛出同理。静态推断,未运行验证。
   - **Impact**: `running` 不再递减,`pump()` 不再执行,`run()` 的 promise 悬挂,外部 signal 的监听也不会解除,并产生 unhandled rejection。规格没规定监听器抛错的行为,所以定为 Low。

3. **Kahn 簿记逻辑重复,`topologicalSort` 跑两遍排序** (`src/graph.ts:44`)
   - **Evidence**: 建 `dependents` 和 `unresolved` 的代码在 `src/graph.ts:44-59` 和 `src/execution.ts:43-56` 几乎逐行相同;"依赖计数减一、归零后 `insertSorted`" 也在 `graph.ts:68-74` 和 `execution.ts:174-182` 各写一遍。另外 `topologicalSort`(`graph.ts:30-34`)先经 `validateGraph` 跑一次 `sortByKahn` 并丢弃结果,再跑第二次。
   - **Impact**: 不影响行为,属于局部可避免的重复和多余计算。

COUNTS: H=0 M=0 L=3
