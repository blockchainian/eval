## Verification
- `npm run typecheck` 通过，退出码 0，`tsc --noEmit` 无诊断。
- `npm test` 通过，退出码 0。共 16 组、70 个测试，70 通过，0 失败，0 取消，0 跳过，0 待办。
- 清单中只有 `src/index.ts` 改自模板，没有删除模板文件。以下问题均来自静态检查。

## Findings

### High
1. **取消会掩盖已经发生的失败** (`src/graph-execution.ts:161-172`)
   - **Evidence**: 让一个没有重试的任务返回待定 Promise。在同一段同步代码中先调用该 Promise 的 `reject(error)`，再调用外部控制器的 `abort()`。`#cancel` 在第 87 行同步设置取消状态。等 `await` 的异常处理恢复执行时，第 166 行只看此时的信号，把任务记为 `cancelled`。
   - **Impact**: 按 `SPEC.md:37-38,58`，这个任务在取消前已拒绝，应记为 `failed`。实际结果丢了错误，完成顺序中也少了该任务。

2. **复制重试策略时丢失原型上的配置** (`src/task-scheduler.ts:95`)
   - **Evidence**: 对象展开只复制自有可枚举属性。符合 `RetryPolicy` 的类实例可以用原型上的 getter 提供 `maxRetries` 和 `delayMs`。前者丢失后，`src/task-graph.ts:79` 会拒绝合法策略。若只有后者来自原型，第 83 行会跳过校验，第 40 行会把延迟设为 0。
   - **Impact**: 违反 `SPEC.md:18-21,44-46`。合法的重试策略可能被拒绝，正延迟可能被忽略，负延迟也可能通过校验。

3. **其他监听器能阻断取消** (`src/graph-execution.ts:60-62`)
   - **Evidence**: 外部信号和重试定时器都通过普通 `addEventListener` 监听取消。若外部信号上先注册的监听器调用 `event.stopImmediatePropagation()`，运行中的调度器收不到取消。任务也能在首次尝试中对运行信号注册这样的监听器后抛错，阻止 `src/abortable-delay.ts:17-24` 的清理回调执行。
   - **Impact**: 违反 `SPEC.md:46,56-58`。外部信号已经取消，调度器仍可能启动后续任务。重试等待被阻断时，运行要等到原定时器到期才能结束。

4. **缺失任务函数的图仍能通过校验** (`src/task-scheduler.ts:96`)
   - **Evidence**: `copyDefinition` 无条件生成函数包装原始 `run`。`src/task-graph.ts:49-53` 只检查 ID 和重试策略。JavaScript 调用方传入合法任务 `a` 和只有 ID 的任务 `b` 时，`validate()` 通过，`a` 先执行，随后调用 `b` 才产生 TypeError，并被记为一次任务失败。
   - **Impact**: `SPEC.md:18,25` 要求每个任务有可执行函数，非法图在任何任务执行前就应校验失败。这里合法任务已经可能产生副作用，预先取消时还会直接返回取消结果。

### Medium
1. **宽图的就绪队列需要平方级搬移** (`src/ready-queue.ts:23-27`)
   - **Evidence**: 二分查找后用 `splice` 插入数组，取最小值用 `shift`。若有 n 个按 ID 降序声明的独立任务，每次都在数组头部插入，累计需搬移 n(n−1)/2 个已有元素。`src/task-graph.ts:134-146` 和 `src/graph-execution.ts:98-124` 在一次运行中各建一次队列。
   - **Impact**: 即使图中没有边，校验和派发都可能耗费平方级时间，且同步占用事件循环。`tests/execution.test.ts:242-257` 的长链队列至多只有一个元素，覆盖不到这种开销。

### Low
1. **无关任务的输出隔离没有被实际检验** (`tests/execution.test.ts:66-80`)
   - **Evidence**: 同步任务 `a` 完成后依次解锁 `b` 和 `c`，两者的 ID 都排在 `unrelated` 前面。`c` 检查输出时，无关任务还没执行。
   - **Impact**: 该用例能检出传递依赖泄漏，但即便实现把已完成的无关分支输出传给当前任务，也能通过这项检查。缺少对 `SPEC.md:34,72` 中无关输出隔离的验证。

2. **取消重试的测试只核对最终状态** (`tests/failure.test.ts:88-103`)
   - **Evidence**: 两个长延迟用例在取消后直接等待运行结束，再检查状态和次数。第 164-177 行的快速失败用例也没有检查等待是否及时结束。
   - **Impact**: 若实现等到定时器到期才检查取消，结果仍符合断言，测试却可能长时间挂起。`SPEC.md:46,75` 要求取消时立即结束等待。

COUNTS: H=4 M=1 L=2
