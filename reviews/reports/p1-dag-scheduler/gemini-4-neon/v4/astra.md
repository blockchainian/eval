## Verification
- `npm run typecheck`：通过，退出码 0。
- `npm test`：通过，8 个测试组，32 个测试全部通过，失败、取消、跳过均为 0。

## Findings

### High

1. **同步成功和同步失败的结算顺序颠倒** (`src/scheduler.ts:416`)
   - **Evidence**: `await task.run(context)` 会把同步返回值的处理推迟到微任务，而同步抛错会立即进入第 424 行的 `catch`。两个独立任务 `a`、`b` 并发执行时，如果 `a` 同步返回、`b` 同步抛错，第 338–343 行会先记录 `b`，再记录 `a`。
   - **Impact**: `summary.order` 和完成事件的顺序变成 `['b', 'a']`，违反 `SPEC.md:164` 的实际结算顺序要求。

2. **开始事件触发取消后仍会调用任务** (`src/scheduler.ts:402`)
   - **Evidence**: 第 392 行检查取消状态后，第 402–406 行同步通知监听器。如果监听器此时调用外部控制器的 `abort()`，第 416 行仍会执行 `task.run(context)`。重试也走同一条路径。
   - **Impact**: 已经取消且尚未调用的任务仍会执行，可能产生副作用，甚至因错过取消事件而一直等待。违反 `SPEC.md:183–185,200`。

3. **合法的长重试延迟会提前结束** (`src/scheduler.ts:73`)
   - **Evidence**: `src/graph.ts:34–38` 接受任何非负有限延迟，但调度器直接传给一次 `setTimeout`。例如 `delayMs: 2147483648` 超过 Node.js 定时器上限，会被调整为 1 毫秒。
   - **Impact**: 本应等待约 24.9 天的任务几乎立即重试，违反 `SPEC.md:129,183`。

4. **注册任务时丢失原对象的方法接收者** (`src/scheduler.ts:118`)
   - **Evidence**: 注册时只复制 `task.run`，第 416 行随后以内部 `RegisteredTask` 对象调用该方法。符合 `TaskDefinition` 的类实例如果在 `run()` 中读取 `this.#value`，会因接收者没有对应私有字段而抛出 `TypeError`。
   - **Impact**: 合法任务可能返回错误结果或被判定失败，违反 `SPEC.md:83–88,175` 的任务调用契约。

5. **旧退订函数可以删除后续注册的监听器** (`src/scheduler.ts:124`)
   - **Evidence**: 第 125–129 行使用回调本身作为 `Set` 的键。注册回调 `f`、退订、重新注册 `f` 后，再调用第一次返回的退订函数，会删除第二次注册。同一回调同时注册两次也只能保留一次。
   - **Impact**: 已经执行过的退订函数仍可改变后续订阅状态，违反 `SPEC.md:153–155` 的幂等退订要求。

6. **空重试策略抛出错误的异常类型** (`src/graph.ts:30`)
   - **Evidence**: 第 26 行只排除 `undefined`。显式提供 `retry: null` 时，读取 `retry.maxRetries` 会直接抛出 `TypeError`。`validateGraph` 和 `addTask` 都调用这个校验函数。
   - **Impact**: 无效重试配置没有得到规定的 `InvalidConfigError('retry', ...)`，违反 `SPEC.md:127–129,150`。

7. **取消信号可能被其他监听器截断** (`src/scheduler.ts:502`)
   - **Evidence**: 外部信号转发和第 78 行的重试等待都依赖普通 `abort` 事件监听器。如果先注册的监听器调用 `stopImmediatePropagation()`，后注册的调度器监听器不会执行。运行期间也没有重新检查外部信号的 `aborted` 属性。
   - **Impact**: 已取消的运行可能继续启动任务，重试等待也可能无法立即结束，违反 `SPEC.md:183,198–200`。

### Medium

1. **没有验证两个取消信号同时存在时的组合行为** (`tests/scheduler.test.ts:696`)
   - **Evidence**: 第 697、734、754、787 行的四个测试每次只提供一个信号。没有同时传入构造器信号和 `run(signal)`，再分别触发其中一个。
   - **Impact**: 即使实现错误地让一个信号覆盖另一个，现有测试也能全部通过。缺少 `SPEC.md:198,218` 要求的组合取消验证。

2. **fail-fast 测试不能可靠证明运行等待清理完成** (`tests/scheduler.test.ts:600`)
   - **Evidence**: 第 602 行先释放 `cleanupDone`，第 604 行才等待 `runPromise`。即使运行提前返回，清理任务也可能在断言执行前恢复并修改共享结果。
   - **Impact**: 测试无法可靠识别提前返回的实现，遗漏 `SPEC.md:190,216` 明确要求的等待保证。

3. **运行状态重复维护** (`src/scheduler.ts:152`)
   - **Evidence**: 第 152–155、217–218、261–267、305–312、329–340 行同时维护 `statusById`、`pendingTaskIds`、`results`、`valuesById` 和多个计数器。其中 `settledCount` 重复记录 `results.size`，`valuesById` 重复保存成功结果中的值。预取消和运行中取消也分别实现了结果构造与事件发送。
   - **Impact**: 多条终态路径都需要同步更新相同事实，增加状态不一致的维护风险，属于实质性的重复状态和核心逻辑。

### Low

1. **缺少部分终态事件的精确断言** (`tests/scheduler.test.ts:823`)
   - **Evidence**: 第 855–860 行完整检查了重试后成功的事件流，第 728–731 行检查了预取消事件。第 541、620 行的失败模式测试没有检查失败、跳过和运行中取消的完成事件是否恰好发送一次。
   - **Impact**: 这些路径遗漏或重复发送 `task:complete` 时，现有测试可能仍然通过。`SPEC.md:204,219` 的边界覆盖不完整。

2. **深链测试没有实际构造深度优先遍历的深栈** (`tests/scheduler.test.ts:167`)
   - **Evidence**: 任务按照依赖在前的顺序加入。`src/graph.ts:139–175` 遍历每个新节点时，其前驱已经访问完成，因此遍历栈不会随 5,000 个节点增长。
   - **Impact**: 测试能验证长链排序，却无法发现递归环检测在深依赖链上的栈溢出风险。

COUNTS: H=7 M=3 L=2
