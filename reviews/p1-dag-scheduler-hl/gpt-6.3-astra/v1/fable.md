## Verification
- `npm run typecheck`：通过，退出码 0，无任何输出。
- `npm test`：通过，退出码 0，36 个测试、6 个 suite 全过，0 失败。

## Findings

### High
None.

### Medium
None.

### Low
1. **start 监听器里取消运行时，会发出没有对应调用的 `task:start`** (`src/attempts.ts:43`)
   - **Evidence**: `runAttempts` 先 `notify('task:start', { taskId, attempt })`，再在 44–46 行检查 `signal.aborted` 并 `break`，最后在 76 行以 `attempts`（首次尝试时为 0）结算为 `cancelled`。监听器在 start 通知里同步 abort 时，订阅者会收到 `task:start(attempt=1)`，随后收到 `task:complete(cancelled, attempts=0)`，而任务函数从未被调用。
   - **Impact**: SPEC §9 规定 start 在“每次调用之前”发出，这里 start 事件数和 `attempts` 对不上。只在监听器同步取消这个边界触发，SPEC 没有明确约束，所以算 Low。

2. **部分校验测试只断言错误类型，没断言是哪个设置非法** (`tests/graph.test.ts:15`)
   - **Evidence**: 空白 ID 测试（15 行）和 7 个非法 retry 用例（40 行）都只写 `assert.throws(..., InvalidConfigError)`，没检查 `setting`。同文件的 concurrency（21–23 行）和 failureMode（29–31 行）用例是检查了的。
   - **Impact**: SPEC §1 要求非法配置要“identifying which setting is invalid”。实现本身是对的（`src/graph.ts:60,77,81` 给出 `id`、`retry.maxRetries`、`retry.delayMs`），但这部分契约没被测试锁住，回归时发现不了。

COUNTS: H=0 M=0 L=2
