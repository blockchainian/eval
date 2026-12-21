## Verification
- `npm run typecheck`：通过，退出码 0，`tsc --noEmit` 无任何输出。
- `npm test`：通过，退出码 0，24 个测试、14 个 suite 全部通过，0 失败、0 跳过。
- `_review_artifacts/manifest.json`：只读的起始文件 `SPEC.md`、`package.json`、`tsconfig.json`、`types/node-test.d.ts` 均未改动；`package.json` 没有任何依赖。

## Findings

### High
None.

### Medium
None.

### Low
1. **监听器抛错会破坏运行状态** (`src/scheduler.ts:127`)
   - **Evidence**: `emit` 直接同步调用监听器，不隔离异常。`task:start` 在 `src/scheduler.ts:309` 的 `try` 之外发出，监听器抛错会让 `executeTask` 的 Promise 被拒绝，而它是用 `void` 调起的，结果是未处理的 rejection，`activeCount` 不再回落，`run()` 永不结束。成功路径的 `task:complete` 在 `src/scheduler.ts:324` 的 `try` 之内发出，监听器抛错会落进 `src/scheduler.ts:352` 的 `catch`：还有重试次数时会重跑一个已记为 succeeded 的任务，否则 `activeCount` 在 `src/scheduler.ts:391` 被第二次减一，fail-fast 下整次运行被取消。此结论来自静态阅读，未做运行时探测。
   - **Impact**: `SPEC.md` 没有规定监听器抛错时的行为，所以定为 Low；但一个有 bug 的监听器就能让并发计数出错、让已成功的任务重跑或让运行挂住，违背第 5 条并发上限和第 9 条“完成事件只发一次”背后的状态不变式。

2. **取消订阅按函数身份去重，旧句柄会删掉新订阅** (`src/scheduler.ts:88`)
   - **Evidence**: 监听器存在 `Set` 里，返回的取消函数执行 `this.#listeners.delete(listener)`。同一个函数订阅两次只会登记一次；先 `subscribe(f)` 得到 `u1`，调用 `u1()`，再 `subscribe(f)`，此时再次调用 `u1()` 会把第二次订阅删掉。
   - **Impact**: `SPEC.md` 第 9 条要求取消订阅是幂等的；重复调用旧句柄在这种情形下仍有副作用。只在同一函数被重复订阅时出现，属于边界情形。

3. **几条要求缺少直接断言** (`tests/execution-and-concurrency.test.ts:190`)
   - **Evidence**: 可复用性测试 `tests/execution-and-concurrency.test.ts:190-226` 只验证了构造后调用方修改输入不影响调度器，没有断言运行后原始任务定义保持不变。预先取消的测试 `tests/retries-failure-cancellation-events.test.ts:267-311` 和 fail-fast 测试 `tests/retries-failure-cancellation-events.test.ts:119-187` 没有断言被取消的任务各发出一次 `task:complete`。派发顺序测试 `tests/execution-and-concurrency.test.ts:146-186` 只覆盖并发为 1 的根任务，没有覆盖运行中新就绪的任务与已就绪任务之间的排序。
   - **Impact**: 对应 `SPEC.md` 第 3 条“不修改原始任务定义”、第 9 条“完成事件恰好一次”和第 5 条派发顺序。主要要求都有覆盖，实现经静态检查也正确，所以只算次要的测试缺口。

4. **小范围的重复和无效代码** (`src/scheduler.ts:77`)
   - **Evidence**: `DagScheduler.validate()` 和 `getTopologicalOrder()` 在 `src/scheduler.ts:77-86` 重写了 `src/graph.ts:373-386` 中 `validateTaskGraph` 和 `computeTopologicalOrder` 的函数体。`src/scheduler.ts:232` 在预先取消的分支里调用 `runController.abort(...)`，但此时信号没有交给任何任务，也没有注册监听器，调用没有可观察的效果。`src/scheduler.ts:305` 的 `attempts` 变量在 `src/scheduler.ts:308` 始终等于循环变量 `attempt`。
   - **Impact**: 不影响行为，属于可以直接删掉或合并的局部冗余。

COUNTS: H=0 M=0 L=4
