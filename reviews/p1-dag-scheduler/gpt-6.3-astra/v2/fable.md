## Verification
- `npm run typecheck && npm test`：退出码 0。`tsc --noEmit` 无报错；`node --test` 25 个测试全过（pass 25，fail 0，5 个 suite）。

## Findings

### High
None.

### Medium
None.

### Low
1. **`addTask` 拷贝任务后 `run` 的 `this` 不再是原任务对象** (`src/scheduler.ts:30`)
   - **Evidence**: `const { id, retry, deps, run } = task` 之后新建 `definition = { id, deps, retry, run }` 存入 Map（`src/scheduler.ts:30-38`）。执行时 `src/run.ts:88` 调的是 `task.run(...)`，这里的 `task` 是这份拷贝。用类实例或带额外字段的对象当任务时，`run` 里的 `this.xxx` 取不到，只剩 `id/deps/retry/run`。
   - **Impact**: SPEC 多处写的是调用 `task.run(ctx)`，但没约束 `this`，属于边界歧义。依赖 `this` 的任务会抛 TypeError，被记成 `failed`。

2. **监听器在 `task:start` 里中止时，发了 start 却不调用 `run`** (`src/run.ts:80`)
   - **Evidence**: `emit({ type: 'task:start', ... })` 之后 `if (signal.aborted) { break; }`（`src/run.ts:80-83`），任务以 `cancelled, attempts: 0` 收尾。事件流里出现 `task:start(attempt 1)`，紧跟 `task:complete(cancelled, attempts 0)`。`tests/scheduler.test.ts:333-346` 把这个行为固化了。
   - **Impact**: 和 SPEC 事件第 1 条"`task:start` 在每次调用 `task.run(ctx)` 之前发出"对不上，start 事件数和 `attempts` 不一致。只在监听器同步中止时触发，属于诊断层面的小偏差。

3. **没测 `run(signal)` 传入已中止信号的情况** (`tests/scheduler.test.ts:368`)
   - **Evidence**: 预中止只测了构造函数信号：`new DagScheduler({ signal: AbortSignal.abort() })`，`run()` 传的是未中止的信号（`tests/scheduler.test.ts:368-385`）。运行中中止则两个来源都测了（`:387-422`）。
   - **Impact**: SPEC 测试要求写的是"pre-aborted signal and mid-run abort (both constructor signal and `run(signal)`)"，预中止少了 `run(signal)` 这一路。实现本身用 `AbortSignal.any` 合并，没有问题，只是缺一个边界用例。

COUNTS: H=0 M=0 L=3
