## Verification
- `npm run typecheck`：通过（exit 0，无输出错误）。
- `npm test`：通过（21 个测试、4 个 suite，0 失败）。

## Findings

### High
None.

### Medium
None.

### Low
1. **并发上限测试里的 peak 断言是空的** (`tests/scheduler.test.ts:160`)
   - **Evidence**: `tests/scheduler.test.ts:148-155` 里只有任务 `a` 会跨 `await` 占着 `active`，`b`/`c`/`d` 在同一次同步调用里 `++active` 后马上 `active--`。所以不管调度器实际并发是 2、3 还是 `Infinity`，`peak` 都只能是 2；`order` 和 `starts` 两个断言在这些情况下结果也一样。
   - **Impact**: SPEC 测试要求里的“verifying peak active count never exceeds `concurrency`”没有被这个断言真正验证。上限本身有间接覆盖：`tests/scheduler.test.ts:392-394` 要求 `queued` 以 `attempts: 0` 被取消，`:225-232` 验证并发 1 时重试期间占住槽位，所以只算 Low。

2. **fail-fast 下，待执行任务的 `cancelled` 事件先于失败任务自己的 `failed` 事件发出** (`src/scheduler.ts:173`)
   - **Evidence**: `src/scheduler.ts:173-176` 先调 `controller.abort()`，它同步触发 `:204` 注册的 `cancelPending`，给所有未开始任务发 `task:complete cancelled`；之后才执行 `complete({ status: 'failed' })`。continue-on-error 路径（`:176-178`）则是先发 `failed` 再发 `skipped`，两种模式顺序相反。这是按代码和 `AbortSignal.any` 同步传播语义推出来的，没有运行验证。
   - **Impact**: SPEC 第 7 条只说 `task:complete` 在任务到达终态时发出，没规定跨任务顺序，所以不算违约。但监听者会先看到一批取消，再看到引发取消的失败，`results` 的插入顺序也一样；现有测试在 `tests/scheduler.test.ts:395` 对完成事件排序后才比较，测不出这个顺序。

COUNTS: H=0 M=0 L=2
