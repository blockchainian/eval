## Verification
- `npm run typecheck`:通过,退出码 0,`tsc --noEmit` 无输出。
- `npm test`:通过,退出码 0,26 个测试、5 个 suite 全过,0 失败。
- `manifest.json`:只改了 `src/index.ts`(barrel),SPEC 没把它列为只读;`package.json`、`tsconfig.json`、`types/node-test.d.ts` 未动,无外部依赖。

## Findings

### High
None.

### Medium
None.

### Low
1. **`task:start` 发出后可能不调用 `run()`** (`src/scheduler.ts:168`)
   - **Evidence**: `#attempt` 在 168–170 行先发 `task:start`,171–174 行再查一次 abort;如果监听器在 `task:start` 回调里 abort,任务直接记为 `cancelled`,`run` 不被调用。事件流变成 `task:start{attempt:1}` 后接 `task:complete{status:'cancelled', attempts:0}`;重试时同理,`start{attempt:2}` 后接 `attempts:1`。`tests/scheduler.test.ts:572-589` 把这个行为固定下来了。
   - **Impact**: SPEC 行为要求 7 说 `task:start` 是 "emitted right before each invocation of `task.run(ctx)`",这里 start 事件数和 `attempts` 对不上。SPEC 没明确规定监听器在 start 时 abort 的情形,属于边界歧义,不算违约。

2. **局部多余代码:不可达分支和手写 thenable 包装** (`src/scheduler.ts:145`)
   - **Evidence**: 两处同类问题。
     - `#dispatch` 的 `if (this.#results.has(id)) { continue; }`(145–147 行)走不到。ready 队列里的任务只可能通过 `#cancelPending` 提前拿到结果,而那只在 abort 之后发生,此时循环条件 `!this.#signal.aborted` 已为假;被 skip 的任务 `remainingDependencies` 永远大于 0,进不了队列。
     - `getTaskPromise`(53–70 行)先走 `instanceof Promise` 快路径,再手工取 `then` 并包一层 `{ then(resolve, reject) {...} }` 交给 `Promise.resolve`。判断出 `then` 是函数后直接 `Promise.resolve(result)` 就够了。
   - **Impact**: 不影响行为,只是死代码和小范围的重复造轮子。

3. **缺少构造函数信号预先 abort 的测试** (`tests/scheduler.test.ts:502`)
   - **Evidence**: 预先 abort 的用例(502–519 行)只测了 `scheduler.run(AbortSignal.abort())`;`new DagScheduler({ signal: 已abort })` 这条路径没测。运行中 abort 两个来源都测了(521–549 行)。
   - **Impact**: SPEC 测试要求写的是 "pre-aborted signal and mid-run abort (both constructor signal and `run(signal)`)",预先 abort 少了构造函数这一半。实现里两个信号走同一个 `AbortSignal.any`,主要需求已覆盖,只算小缺口。

COUNTS: H=0 M=0 L=3
