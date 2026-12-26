## Verification
- `npm run typecheck && npm test`：通过，退出码 0。`tsc --noEmit` 无报错；`node --test` 共 24 个测试、6 个 suite，24 pass / 0 fail。

## Findings

### High
None.

### Medium
None.

### Low
1. **任务函数被解构后裸调用，丢失 `this`** (`src/graph.ts:132`)
   - **Evidence**: `snapshotTask({ id, deps, retry, run })` 把 `run` 从定义对象上拆下来（`src/graph.ts:143`），执行时以 `run({ taskId, ... })` 直接调用（`src/run.ts:78`、`src/run.ts:90`）。公开类型 `Task.run(context)` 用的是方法签名（`src/types.ts:17`），所以 `{ id: 'a', factor: 2, run() { return this.factor } }` 或类实例任务能通过类型检查，运行时却因 `this === undefined` 抛 `TypeError`，被记成 `failed`。
   - **Impact**: SPEC 只说“task function”，没约束 `this`，属于未限定的边界；但依赖 `this` 的合法任务定义会被误判为失败，没有测试覆盖。

2. **校验测试没断言“是哪个设置无效”** (`tests/graph.test.ts:18`)
   - **Evidence**: 空白 ID（`tests/graph.test.ts:18-22`）和非法重试策略（`tests/graph.test.ts:77-85`）只断言 `InvalidConfigurationError` 类型，没检查 `error.setting`（`'id'`、`'retry.maxRetries'`、`'retry.delayMs'`）。并发和失败模式只用消息正则间接验证。
   - **Impact**: SPEC 要求无效配置要“identifying which setting is invalid”。实现本身是对的，但 `setting` 字段回归时这些测试拦不住。

3. **规范化后的任务复用公开 `Task` 类型，留下死分支和非空断言** (`src/run.ts:49`)
   - **Evidence**: `snapshotTask` 总会写入 `deps` 数组，`dependents` 也为每个任务建了条目，但下游仍按可选处理：`graph.dependents.get(parent) ?? []`（`src/run.ts:49`）、`task.deps ?? []`（`src/run.ts:79`）、`task.deps?.length ?? 0`（`src/graph.ts:100`）、`deps = []`（`src/graph.ts:194`）都是到不了的兜底。同一个查找在 `src/graph.ts:117` 和 `src/graph.ts:169` 又改用 `!` 断言。
   - **Impact**: 不影响行为，属于局部死代码和内部类型安全缺口；“规范化后 deps 必有值”这条不变量没体现在类型里。

COUNTS: H=0 M=0 L=3
