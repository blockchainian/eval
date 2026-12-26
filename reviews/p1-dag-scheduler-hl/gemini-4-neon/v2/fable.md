## Verification
- `npm run typecheck && npm test`:退出码 0。`tsc --noEmit` 无报错;`node --test` 31 个测试、11 个 suite,全部通过,0 失败。

## Findings

### High
None.

### Medium
1. **`skipDependents` 每次失败都重走整个下游闭包** (`src/scheduler.ts:376`)
   - **Evidence**: `visited` 是每次调用新建的(383-384 行)。遇到已 skipped 的节点仍继续展开它的 `dependents`(395-414 行),没有"已结算就不再下钻"的剪枝。
   - **Impact**: continue-on-error 下,F 个失败任务共享同一段大小为 N 的下游时,同步开销是 O(F×N),不是 O(V+E)。行为没错,但会随失败数超线性变慢,并阻塞事件循环。

### Low
1. **`task:start` 监听器里取消后,任务仍被调用** (`src/scheduler.ts:219`)
   - **Evidence**: 发出 `task:start`(219-223 行)后直接 `await node.run(context)`(230 行),没有复查 `runCancelled`。而 `task:retry` 之后是复查了的(254 行),两处不一致。
   - **Impact**: 监听器在 start 事件里同步 abort 外部信号时,运行已取消,该任务(包括重试的下一次尝试)仍会被执行。SPEC 没明确这个边界,算边界歧义。

2. **`null` 配置值被当成默认值放行** (`src/graph.ts:45`)
   - **Evidence**: `options?.concurrency ?? Infinity`(45 行)、`options?.failureMode ?? 'fail-fast'`(58 行)、`retry.delayMs ?? 0`(272 行)都把 `null` 当成未设置。而 `retry: null`、`dependencies: null` 会被拒绝。
   - **Impact**: JS 调用方传 `concurrency: null` 这类非法值时,不会得到 `InvalidConfigurationError`。这在类型契约之外,属于次要的校验不一致。

3. **`run()` 里重复的结算逻辑和不可达的防御代码** (`src/scheduler.ts:515`)
   - **Evidence**:
     - 空图分支(515-521 行)和预取消分支(526-551 行)重写了 `SchedulerRun.cancel()` 加 `finishIfDone()` 已有的结算、发事件、组装 summary(147-167、448-469 行)。零节点时 `start()` 本来就会立即返回同样结果。
     - `subscribe` 的 `isActive` 标志和 `SubscriptionEntry` 包装(497-509 行)与 `Set.delete` 自带的幂等重复。
     - `dispatchReadyTasks` 的 190-198 行分支不可达。
     - `findDependencyCycle` 结尾的 `return []`(`src/graph.ts:391`)不可达。
   - **Impact**: 局部多余复杂度。预取消的结算和事件有两份实现,改一处容易漏另一处。

4. **测试的次要缺口** (`tests/validation-and-ordering.test.ts:166`)
   - **Evidence**:
     - 非法并发数、失败模式、重试策略的用例只断言 `err.setting.length > 0`(166、182、207 行),没断言具体是哪个设置。
     - 预取消和 fail-fast 路径下,`task:complete` 对 cancelled 任务"恰好一次"没有断言。
     - 退订只测了运行前退订(`tests/retries-failures-cancellation.test.ts:486`)。
   - **Impact**: SPEC 要求"指出哪个设置非法"和"完成事件恰好一次",这两点在取消路径上没被测试锁住。主要需求覆盖充分。

COUNTS: H=0 M=1 L=4
