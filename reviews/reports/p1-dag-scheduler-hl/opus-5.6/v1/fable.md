## Verification
- `npm run typecheck`:通过,exit 0,无报错。
- `npm test`:通过,exit 0,75 个测试全过,0 失败、0 跳过。
- `SPEC.md` 没有指定只读文件;`src/index.ts` 是允许修改的模板文件,其余模板文件未动。

## Findings

### High
None.

### Medium
1. **continue-on-error 下同步抛错的任务会递归派发,任务多时爆栈** (`src/graph-run.ts:182`)
   - **Evidence**:任务函数同步抛错且没有剩余重试时,`#runTask` 在 `catch` 里同步调用 `#settleActiveTask`(`src/graph-run.ts:129-136`)。`#settleActiveTask` 末尾又同步调用 `#startReadyTasks()`(`src/graph-run.ts:182`),后者再同步进入下一个任务的 `#runTask`(`src/graph-run.ts:100-109`)。每个同步失败的就绪任务叠 3 层栈帧,中间没有 `await` 断开;并发设为 1 也一样。
   - **Impact**:`RangeError` 可能从 `catch` 块里的 `#settleActiveTask` 冒出去,让被 `void` 掉的 `#runTask` promise 变成未处理拒绝。对应任务不会记录结果,`#allTasksSettled` 永远不 resolve,run 挂住或进程崩溃。

### Low
1. **`TaskIdQueue.size` 是没人用的死代码** (`src/task-id-queue.ts:6`)
   - **Evidence**:`get size()` 在 `src/` 和 `tests/` 里都没有调用;两个使用方只用了 `push`、`pop`、`clear`。
   - **Impact**:局部多余代码,不影响行为。

COUNTS: H=0 M=1 L=1
