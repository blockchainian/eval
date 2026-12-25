## Verification
- `npm run typecheck` 通过，退出码 0。
- `npm test` 通过，5 个套件、26 个测试，失败 0，跳过 0。

## Findings

### High

1. **同步任务可能打乱已结算任务的先后顺序** (`src/scheduler.ts:188`)
   - **Evidence**: Promise 的完成回调调用 `#settle`，随后在第 236 行立即重新调度。假设并发为 2，`a`、`b` 正在运行，`c` 等待。若同一轮依次 resolve `a`、`b`，且 `c` 同步返回，处理 `a` 的回调时就会启动并结算 `c`，最终得到 `[a, c, b]`。
   - **Impact**: 违反 `SPEC.md:164` 的实际结算顺序要求。如果 `b` 在这一轮拒绝，默认 fail-fast 模式还可能启动本应取消的 `c`，违反第 188–189 行。

2. **取消前已经发生的拒绝可能被记为取消** (`src/scheduler.ts:200`)
   - **Evidence**: `#handleFailure` 根据处理拒绝时的 `signal.aborted` 判断状态。对于没有重试的任务，如果先 reject 它返回的 Promise，再在同一同步调用栈执行外部 `abort()`，拒绝回调运行时信号已经取消。
   - **Impact**: 已经失败的任务会被记为 `cancelled`，丢失原始错误，也不会进入 `order`。违反 `SPEC.md:164,192,200` 对失败和取消时机的区分。

3. **复制重试策略时可能丢失合法配置** (`src/scheduler.ts:316`)
   - **Evidence**: `validateRetry` 直接读取属性，注册时却用 `{ ...retry }` 复制。符合 `RetryPolicy` 接口、通过类的原型 getter 提供 `maxRetries` 或 `delayMs` 的对象可以通过首次校验，但展开复制会遗漏这些属性。
   - **Impact**: 合法任务可能在 `run()` 重新校验时收到 `InvalidConfigError`，或者跳过指定的重试延迟。违反 `SPEC.md:71–74,150,179–184`。

4. **重入注册可以绕过重复 ID 检查** (`src/scheduler.ts:307`)
   - **Evidence**: 第 307 行检查重复 ID 后，第 310–317 行仍会读取调用方提供的属性。若任务的 `deps` getter 在读取时注册另一个同 ID 的任务，内层注册成功后，外层会直接覆盖它，两次调用都不会抛错。
   - **Impact**: 已注册任务被静默替换，违反 `SPEC.md:149` 的 `DuplicateTaskError` 契约。

### Medium

1. **测试没有真正验证传递依赖的跳过行为** (`tests/scheduler.test.ts:482`)
   - **Evidence**: 名为 `transitive` 的任务同时直接依赖 `failure` 和 `direct`。即使实现只跳过失败任务的直接依赖者，第 492–497 行的断言仍然可以通过。
   - **Impact**: 未有效覆盖 `SPEC.md:195,217` 明确要求的传递跳过行为。

### Low

1. **缺少构造器信号预先取消的测试** (`tests/scheduler.test.ts:502`)
   - **Evidence**: 预取消用例只向 `run()` 传入已取消的信号。第 521–549 行虽然分别验证了两种信号来源，但只覆盖运行中取消。
   - **Impact**: `SPEC.md:218` 要求的外部取消测试矩阵缺少一个边界场景。

COUNTS: H=4 M=1 L=1
