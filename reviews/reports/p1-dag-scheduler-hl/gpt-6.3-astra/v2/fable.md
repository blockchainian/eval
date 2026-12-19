## Verification
- `npm run typecheck`：通过（`tsc --noEmit`，exit 0）。
- `npm test`：通过（20 tests / 6 suites，pass 20，fail 0）。
- 说明：跑 typecheck 时我误把输出重定向到工作区里的 `.typecheck.log`，已删除，`git status` 干净。

## Findings

### High
None.

### Medium
None.

### Low
1. **校验错误的类别只能靠 message 文本区分** (`src/graph.ts:3`)
   - **Evidence**: 四类错误都抛同一个 `ValidationError`，`name` 相同，没有 `code`/`kind` 字段。只有环带结构化的 `cycle`；重复 ID（`src/graph.ts:95`）、未知依赖的任务 ID 和依赖 ID（`src/graph.ts:113`）、非法配置项名（`src/graph.ts:15-39`）都只拼在英文 message 里。测试也只能用正则匹配文案（`tests/graph.test.ts:14-18`）。
   - **Impact**: SPEC 第 1 条要求 "clearly distinguish" 四类错误并 "identifying" 相关 ID。现在只在文案层面满足，调用方要按类别处理或取出 ID 只能解析字符串。

2. **任务被浅拷贝后调用，`run` 里的 `this` 不再是原任务对象** (`src/graph.ts:99`)
   - **Evidence**: `prepareGraph` 把每个任务重建为 `{ id, dependencies, retry, run: task.run }`，`executeTask` 再用 `task.run(...)` 调用（`src/attempts.ts:36`）。此时 `this` 是内部副本，原对象上的其他字段都读不到。
   - **Impact**: `Task.run` 在 `src/types.ts:17` 按方法声明，用类实例或在 `run` 里读 `this.xxx` 的任务会静默拿到 `undefined`。SPEC 只说 "task function"，没规定 `this`，所以定为 Low。

COUNTS: H=0 M=0 L=2
