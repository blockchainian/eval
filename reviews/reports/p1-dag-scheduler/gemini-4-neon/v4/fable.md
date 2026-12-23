## Verification
- `npm run typecheck`：通过，退出码 0，无报错。
- `npm test`：通过，退出码 0，32 个测试、8 个 suite 全过，0 失败。

## Findings

### High
None.

### Medium
1. **`run()` 是一个 370 多行的巨型函数** (`src/scheduler.ts:136`)
   - **Evidence**: `run()` 占 136–508 行。它在一个函数里做了图索引构建、外部信号合并、预中止处理、并发派发、重试执行、失败传播和收尾。函数内嵌 8 个闭包，共享十多个可变局部量（`activeCount`、`settledCount`、`abortHandled`、`resolved`、`isDispatching` 等）。预中止分支（193–206）又手写了一遍 `cancelPendingTasks`（252–275）的取消结算逻辑。`pendingTaskIds` 和 `statusById` 里的 `'pending'` 是同一份状态存了两遍。
   - **Impact**: 不违反行为契约，属于模块化差：每次运行的状态没有独立封装，取消结算有两处实现，改一处容易漏另一处。

### Low
1. **`run()` 里有多处走不到的防御分支** (`src/scheduler.ts:468`)
   - **Evidence**: 
     - `isDispatching` 重入保护（221、468–494）：`dispatchReadyTasks` 在循环内同步走不回自己。
     - 482 行的 `statusById.get(nextTaskId) !== 'pending'`：堆里只会有 pending 任务。
     - 392–399 行循环顶部的 aborted 检查：首轮被派发条件挡住，重试轮在 444 行已同步查过。
     - 285 行的 `if (!runController.signal.aborted)`：`abortHandled` 已经保证。
     - 191 行预中止时的 `runController.abort(...)`：没有任何消费者。
     - 257 行的状态复查和 `resolved` 标志同样多余。
   - **Impact**: 死代码，加重阅读负担，不影响行为。

2. **`addTask` 拆走 `run` 后丢了 `this`** (`src/scheduler.ts:118`)
   - **Evidence**: 注册时存的是 `run: task.run`，调用处是 416 行的 `task.run(context)`，这里的 `task` 是内部的 `RegisteredTask`。用类实例或带 `this` 的对象方法当任务时，`this` 指向内部记录，读不到原对象的字段。
   - **Impact**: SPEC 写的是调用 `task.run(ctx)`，但没约束 `this`，属于规格没管到的边界偏差。

3. **`onEvent` 用 `Set` 存监听器，退订不是按注册算** (`src/scheduler.ts:124`)
   - **Evidence**: `this.#listeners.add(listener)` 加 `delete(listener)`。同一个函数注册两次只会被调一次，第一个退订函数会把两次注册都清掉。`off = onEvent(f); off(); onEvent(f); off()` 时，过期的 `off` 会删掉后来的新注册。
   - **Impact**: “幂等退订”在重复注册同一函数时不成立，SPEC 没定义重复注册的语义。

4. **部分 `task:complete` 事件和失败后复用没测** (`tests/scheduler.test.ts:541`)
   - **Evidence**: 
     - fail-fast 测试（541–618）和 continue-on-error 测试（620–673）只断言 `results`，没断言 `skipped` 和运行中 `cancelled` 的 `task:complete` 事件。`cancelled` 事件只在预中止用例（728）里验证过。
     - 复用测试（863–888）只覆盖连续两次成功运行，没覆盖失败或中止后再跑。
   - **Impact**: SPEC 行为要求 5 里的事件发射缺直接断言，主要需求已覆盖，属于次要边界缺口。

COUNTS: H=0 M=1 L=4
