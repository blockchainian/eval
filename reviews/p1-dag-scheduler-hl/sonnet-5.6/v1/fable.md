## Verification
- `npm run typecheck && npm test`：退出码 0。`tsc --noEmit` 无报错；`node --test tests/*.test.ts` 共 40 个用例、13 个套件，40 通过，0 失败，0 跳过。
- 清单核对：没有只读文件被改或被删，`package.json` 未变且无依赖，相对导入都带 `.ts`。

## Findings

### High
None.

### Medium
None.

### Low
1. **监听器在 `start` 事件里取消运行时，会发出一次没有对应调用的 start 通知** (`src/execution.ts:127`)
   - **Evidence**: `attemptTask` 先 `emit({ type: 'start', taskId, attempt })`（127 行），再检查 `signal.aborted` 并返回 `{ status: 'cancelled', attempts: attempt - 1 }`（128–130 行）。监听器在 start 回调里同步 abort 外部信号时，事件序列是 `start(X, 1)` 后跟 `complete(X, cancelled, attempts 0)`，任务函数没被调用。
   - **Impact**: SPEC 第 9 条规定 start 在"每次调用之前"发出。这里 start 的次数和 `attempts` 对不上。SPEC 没约束监听器触发取消这个边界，所以算轻微偏差。

2. **`retry: null` 抛出裸 `TypeError`，不是 `ConfigurationError`** (`src/graph.ts:33`)
   - **Evidence**: `const maxRetries = retry === undefined ? 0 : retry.maxRetries;` 只排除了 `undefined`。无类型的调用方传 `retry: null` 时，`null.maxRetries` 直接抛 `TypeError`。下一行 34 用的却是 `retry?.delayMs`，两行处理不一致。
   - **Impact**: SPEC 第 1 条要求非法重试策略报成可区分的配置错误，并指出是哪个设置。这个输入虽然被拒绝，但错误类型不对，也没有 `setting`。它超出了 TS 类型范围，属于内部健壮性缺口。

3. **`isDispatching` 重入保护是死代码** (`src/execution.ts:25`)
   - **Evidence**: `dispatchReadyTasks` 只有两个调用点：`execute()`（48 行）和 `runTask` 里 `await` 之后（119 行）。派发循环里同步跑到的代码是 start 监听器、`node.run`、`cancel()` 和 `settle()`，都不会调到 `dispatchReadyTasks`，`Execution` 也没对外暴露。所以 88–90 行的提前返回永远走不到，91 和 102 行的标志读写没有作用，87 行的注释也不成立。
   - **Impact**: 多余的状态和分支，会让人误以为这里存在重入路径。

4. **并发数和失败模式的默认值写了两遍** (`src/scheduler.ts:35`)
   - **Evidence**: `buildValidatedGraph` 在 52 行用解构默认值 `concurrency = Infinity, failureMode = 'fail-fast'` 做校验，校验后的值被丢弃。`run()` 在 35–36 行又用 `?? Infinity` 和 `?? 'fail-fast'` 重新算一遍。
   - **Impact**: 小范围可避免的重复，默认值有两个来源，改一处容易漏另一处。

5. **取消路径下的 `complete` 通知没有测试断言** (`tests/execution.test.ts:559`)
   - **Evidence**: "恰好一次"的用例（559–580 行）只跑 continue-on-error。fail-fast 用例（352–410 行）和外部取消用例（446–512 行）都没有订阅事件，只断言了 `summary`。而 `cancel()`（`src/execution.ts:76-80`）和 `runTask`（108 行）都会调 `settle`，这正是最容易重复发 complete 的路径。
   - **Impact**: SPEC 第 9 条的"每个任务恰好一次 complete"在 cancelled 状态下没有回归保护。主要需求已覆盖，只缺这个边界用例。

COUNTS: H=0 M=0 L=5
