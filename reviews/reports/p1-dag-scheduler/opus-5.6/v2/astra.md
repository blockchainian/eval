## Verification
- `npm run typecheck` — PASS，退出码 0，无类型错误。
- `npm test` — PASS，退出码 0，15 个套件，56 个测试通过，0 失败，0 跳过。
- 已审查清单中的全部候选源码和测试，未发现只读文件或依赖限制违规。以下问题均来自静态审查，未运行额外探针。

## Findings

### High

1. **同步成功和同步失败的结算顺序颠倒** (`src/dag-run.ts:147`)
   - **Evidence**: `await definition.run(...)` 会把同步成功的处理推迟到微任务，但同步抛错会立即进入 `catch`，并在第 149、174 行同步执行失败结算。并发执行 `a` 和 `b`，若 `a` 先同步返回、`b` 随后同步抛错，最终 `order` 会是 `['b', 'a']`。
   - **Impact**: 违反 `SPEC.md:164` 的实际结算时间顺序要求，`task:complete` 事件顺序也随之颠倒。

2. **连续同步失败会导致递归调度栈溢出** (`src/dag-run.ts:240`)
   - **Evidence**: 在 `continue-on-error` 下，第 129、149、174、240 行形成同步递归调用链。每个同步抛错且无需重试的任务，都会在当前调用栈返回前再次调用 `#startReadyTasks()`。大量独立失败任务即使并发限制为 1，也会不断加深调用栈。
   - **Impact**: 合法的大型 DAG 可能触发 `RangeError` 和未处理的 Promise 拒绝，导致 `run()` 无法正常返回完整结果，违反 `SPEC.md:193-196`。

3. **开始事件触发取消后仍然调用任务** (`src/dag-run.ts:137`)
   - **Evidence**: 第 127、137 行提前设置 `running` 并增加尝试次数，随后同步发送 `task:start`。如果监听器立即调用外部 `abort()`，第 264 行只取消 `pending` 任务，第 147 行仍会调用当前任务，且没有重新检查信号。
   - **Impact**: 尚未调用的任务会在取消后执行，产生额外副作用，甚至以 `succeeded` 结算，违反 `SPEC.md:185,200,202`。

4. **取消信号可能被其他监听器截断** (`src/dag-run.ts:70`)
   - **Evidence**: 外部取消和重试等待分别在 `src/dag-run.ts:70`、`src/abortable-delay.ts:28` 使用普通 `addEventListener`。先注册的监听器若调用 `event.stopImmediatePropagation()`，调度器的取消回调就不会执行，即使信号已经处于 aborted 状态。
   - **Impact**: 外部取消可能无法传递给执行中的任务，重试等待也可能持续到原定超时，违反 `SPEC.md:183,198-200`。等待取消信号才能结束的任务可能永久挂起。

5. **空重试配置抛出错误类型不符合约定** (`src/task-validation.ts:15`)
   - **Evidence**: `validateRetryPolicy` 仅排除 `undefined`，随后直接解构 `retry`。运行时传入 `retry: null` 会抛出原生 `TypeError`。`validateGraph` 和 `addTask` 都使用这个校验函数。
   - **Impact**: 已提供但缺少合法 `maxRetries` 的配置没有抛出 `InvalidConfigError('retry', ...)`，违反 `SPEC.md:127-129,150` 的错误契约。

### Medium

None.

### Low

1. **依赖去重测试没有验证依赖仍然保留** (`tests/scheduler.test.ts:233`)
   - **Evidence**: 测试只断言运行成功和原始 `deps` 数组不变，没有检查 `b` 是否等待 `a` 完成，以及 `ctx.results` 是否包含 `a`。即使实现错误地删除全部重复出现的依赖，该测试仍能通过。
   - **Impact**: 未覆盖 `SPEC.md:151` 明确要求的去重后保留依赖关系这一边界条件。

2. **部分取消路径缺少完成事件断言** (`tests/scheduler.test.ts:549`)
   - **Evidence**: `fail-fast` 测试只检查启动事件，运行中外部取消测试在第 644-657 行只检查结果。两处都没有核对每个取消任务的 `task:complete` 是否恰好发送一次，以及事件中的状态和尝试次数。
   - **Impact**: 这些路径即使遗漏或重复发送取消完成事件，现有测试仍可能通过，未完整覆盖 `SPEC.md:189,204,219`。

COUNTS: H=5 M=0 L=2