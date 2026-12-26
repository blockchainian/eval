## Verification
- `npm run typecheck && npm test` 全部通过。类型检查无报错，18 个测试套件、48 个测试全部通过，0 失败、0 跳过。

## Findings

### High

1. **同步成功和同步失败的结算顺序颠倒** (`src/scheduler.ts:231`)
   - **Evidence**: `await run(...)` 会推迟同步返回值的处理，但同步抛错会立即进入 `catch`，并在第 239 行调用 `failTask`。两个独立任务按 `a`、`b` 启动，若 `a` 同步返回、`b` 同步抛错，最终 `order` 为 `['b', 'a']`。同样，若 `a` 返回已拒绝的 Promise，`b` 同步抛错触发 fail-fast，`a` 还会被误判为 `cancelled`。
   - **Impact**: 违反 `SPEC.md:164,188–192` 的实际结算顺序和失败状态要求。

2. **复制重试策略时丢失合法配置** (`src/scheduler.ts:52`)
   - **Evidence**: `validateRetryPolicy` 直接读取属性，注册时却通过 `{ ...task.retry }` 复制策略。合法的 `class Policy { get maxRetries() { return 1; } }` 可以通过注册校验，但原型上的 getter 不会被复制。随后 `run()` 重新校验时会因 `maxRetries` 缺失而拒绝执行。继承的 `delayMs` 也会丢失。
   - **Impact**: 违反 `SPEC.md:71–74,150,159,181–184`，合法重试策略可能导致整次运行失败或跳过指定延迟。

3. **无效的空重试策略抛出错误类型不符** (`src/graph.ts:21`)
   - **Evidence**: `validateRetryPolicy` 只排除 `undefined`，直接解构其余输入。传入 `retry: null` 时会抛出原生 `TypeError`，`validateGraph` 和 `addTask` 都使用这段逻辑。
   - **Impact**: 违反 `SPEC.md:127–129,150`，无效重试配置应抛出 `InvalidConfigError`，且 `field` 为 `retry`。

4. **取消通知可能被其他监听器阻断** (`src/scheduler.ts:163`)
   - **Evidence**: 外部取消和重试等待分别在第 163、371 行使用普通 `abort` 事件监听器。先注册的监听器调用 `stopImmediatePropagation()` 后，调度器收不到通知。外部信号已取消时仍可能启动后续任务，任务在 `ctx.signal` 上阻断通知时，重试等待也会持续到计时器到期。
   - **Impact**: 违反 `SPEC.md:183,198–200`，外部取消可能失效，重试等待也无法立即结束。

### Medium

None.

### Low

1. **缺少两个取消信号同时传入的测试** (`tests/scheduler.test.ts:715`)
   - **Evidence**: 两组参数分别只传构造器信号或运行信号，没有同时传入两个不同的信号，再分别触发其中一个。即使实现错误地只选用其中一个信号，现有测试仍能通过。
   - **Impact**: `SPEC.md:198,218` 要求的信号组合行为缺少直接验证。

COUNTS: H=4 M=0 L=1
