## Verification
- `npm run typecheck`:通过(`tsc --noEmit`,exit 0,无输出)。
- `npm test`:通过(17 个测试、7 个 suite,pass 17 / fail 0,exit 0)。
- 只读文件:`manifest.json` 里 `SPEC.md`、`package.json`、`tsconfig.json`、`types/node-test.d.ts` 都没动,只改了 `src/index.ts`(纯 re-export)。

## Findings

### High
None.

### Medium
None.

### Low
1. **外部取消后 in-flight 任务 reject 的路径没测** (`tests/failures.test.ts:182`)
   - **Evidence**: 外部取消的唯一用例(182-218 行)里,in-flight 任务 `a` 总是正常 resolve 成 `'done'`,只断言了 `succeeded`。"取消后 reject → cancelled" 只在 fail-fast 用例(116-150 行的任务 `c`)和重试延迟用例(76-103 行)里间接覆盖。
   - **Impact**: SPEC §8 "rejection while cancelled -> cancelled" 在外部取消场景下没有直接断言。实现本身是对的(`src/scheduler.ts:153` 与 fail-fast 共用同一个 `signal.aborted` 分支),所以只是小的边界测试缺口。

COUNTS: H=0 M=0 L=1
