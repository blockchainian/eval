## Verification
- `npm run typecheck`：通过，退出码 0，无类型错误。
- `npm test`：通过，16 个测试套件，56 项通过，0 项失败，0 项跳过。
- 已静态审查全部候选源码和测试。清单中没有只读文件被修改或删除。以下问题均来自静态分析，未运行额外验证。

## Findings

### High

1. **显式传入 `null` 会绕过配置校验** (`src/graph.ts:59`)
   - **Evidence**: 第 59、71 行使用 `??` 设置默认值，导致 `concurrency: null` 和 `failureMode: null` 分别被接受为 `Infinity` 和 `fail-fast`。
   - **Impact**: 违反 SPEC §1。非法配置没有触发对应的校验错误，任务仍会执行。

2. **没有校验任务函数是否可调用** (`src/graph.ts:390`)
   - **Evidence**: `validateGraph` 直接保存 `task.run`。缺失或非函数的 `run` 可以通过校验，直到 `src/executor.ts:346` 才触发 `TypeError`，并被当作任务执行失败处理。
   - **Impact**: 违反 SPEC §1。无效任务图可能先执行其他任务，预取消时还会直接返回取消结果。

3. **复制配置时丢失合法的访问器属性** (`src/scheduler.ts:48`)
   - **Evidence**: 调度器配置和第 31 行的重试配置都使用对象展开复制。通过类原型 getter 提供的 `concurrency`、`signal` 或 `maxRetries` 不会被复制。例如通过 getter 返回并发上限 `1` 的合法配置会变成无限并发。
   - **Impact**: 违反 SPEC §1、§5、§6 和 §8。合法配置可能被忽略或错误拒绝。

4. **深层依赖环会导致调用栈溢出** (`src/graph.ts:289`)
   - **Evidence**: `findCycle` 对每一层依赖递归调用 `visit`，递归深度没有限制。足够长的环或通往环的长依赖链会耗尽 JavaScript 调用栈。
   - **Impact**: 违反 SPEC §1。此时抛出 `RangeError`，无法返回规定的循环依赖错误和闭合路径。

5. **超长重试延迟会变成约 1 毫秒** (`src/executor.ts:144`)
   - **Evidence**: `src/graph.ts:126-135` 接受所有有限非负延迟，执行器直接将其传给 `setTimeout`。例如 `2147483648` 毫秒超过 Node.js 单次定时器上限，会被调整为 1 毫秒。
   - **Impact**: 违反 SPEC §6。合法的长延迟配置会导致任务几乎立即重试。

6. **生命周期监听器抛错会导致执行悬挂** (`src/events.ts:29`)
   - **Evidence**: 监听器异常直接向外传播。`src/executor.ts:339` 的开始通知位于任务异常处理之外，第 455 行又通过 `void runTask(task)` 丢弃返回的 Promise。监听器抛错后，已增加的活动任务计数无法归还，也没有路径拒绝外层 Promise。重试和完成通知存在同类问题。
   - **Impact**: 产生未处理的 Promise 拒绝，可能导致进程退出或 `run()` 永远无法完成，破坏 SPEC §4 和 §9 的执行及通知保证。

7. **同步成功和同步失败混合时完成顺序颠倒** (`src/executor.ts:346`)
   - **Evidence**: 两个独立任务按顺序启动，`a` 同步返回，`b` 同步抛错。`await` 将 `a` 的成功处理推迟到微任务，而 `b` 的异常立即进入 `catch` 并完成结算，最终得到 `['b', 'a']`。
   - **Impact**: 违反 SPEC §4 和 §9。完成顺序与实际同步执行结束顺序不符，完成通知也随之颠倒。

8. **依赖视图会暴露未声明的原型属性** (`src/executor.ts:54`)
   - **Evidence**: 依赖视图使用普通对象 `{}`。即使没有任何直接依赖，`'constructor' in dependencies` 和 `'toString' in dependencies` 仍为真，读取这些合法任务 ID 也会得到继承的值。`Object.freeze` 不会消除原型链。
   - **Impact**: 违反 SPEC §4。任务无法可靠地通过属性访问或 `in` 判断这些 ID 是否属于自己的直接依赖。

### Medium

1. **运行时就绪队列在宽图上退化为平方复杂度** (`src/executor.ts:47`)
   - **Evidence**: 执行器使用二分查找配合 `splice` 插入，并在第 441 行反复调用 `shift()` 取出首项。两种操作都可能移动大量数组元素。`src/graph.ts:164-229` 已实现同样按 ID 排序的最小堆。
   - **Impact**: 大量任务同时就绪时，队列维护最坏达到 `O(V²)`，同时维护了两套优先队列实现。

2. **每次失败都会重新扫描整张任务图** (`src/executor.ts:282`)
   - **Evidence**: `skipDependents` 每次重新遍历可达后继，再扫描全部拓扑序。即使失败任务没有任何后继，第 285 行仍会遍历所有任务。多个失败任务共享后继时，还会重复遍历已跳过的分支。
   - **Impact**: `continue-on-error` 下，`V` 个互相独立的失败任务会产生 `O(V²)` 次检查，明显拖慢大批量失败场景。

### Low

1. **部分边界测试无法识别错误实现** (`tests/retries-and-failures.test.ts:175`)
   - **Evidence**: 默认延迟测试只要求两次重试总耗时小于 200 毫秒，即使默认延迟错误地设为 50 毫秒也能通过。`tests/execution.test.ts:441` 没验证新解锁任务与已有排队任务之间的排序，`tests/cancellation-and-events.test.ts:112,205` 也没验证两级信号同时配置时任一信号都能取消运行。
   - **Impact**: SPEC §5、§6 和 §8 的主要场景已有覆盖，但这些边界回归仍可能通过现有测试。

2. **测试辅助逻辑重复实现** (`tests/cancellation-and-events.test.ts:18`)
   - **Evidence**: `tests/retries-and-failures.test.ts:13` 重复实现了相同的 `createDeferred`。该文件第 41 行的 `sleep` 和 `tests/execution.test.ts:7` 的 `wait` 也具有相同实现。
   - **Impact**: 同一套异步测试辅助逻辑需要在多个位置维护。

COUNTS: H=8 M=2 L=2