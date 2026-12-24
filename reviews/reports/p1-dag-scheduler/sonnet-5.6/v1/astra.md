## Verification
- `npm run typecheck && npm test` 执行成功，退出码为 0。类型检查通过，11 个套件共 35 个测试全部通过，失败、取消、跳过均为 0。
- 清单中没有修改或删除只读文件，未引入外部依赖。以下缺陷均来自静态检查。

## Findings

### High

1. **大量同步失败会导致调用栈溢出** (`src/dag-run.ts:86`)
   - **Evidence**: 在 `continue-on-error` 模式下，任务同步抛错且无需重试时，第 117 行直接调用 `finishTask()`，第 145 行又同步调用 `dispatch()`。大量相互独立的失败任务会形成连续递归，直到调用栈溢出。
   - **Impact**: 违反 `SPEC.md:193-196`。独立任务可能无法全部执行，`run()` 也无法正常返回完整结果。

2. **同步成功和同步失败的完成顺序颠倒** (`src/dag-run.ts:108`)
   - **Evidence**: 两个并发任务中，`a` 同步返回值，随后 `b` 同步抛错。`a` 的成功处理被 `await` 推迟到微任务，而 `b` 立即进入第 117 行记录失败，最终 `order` 为 `['b', 'a']`。
   - **Impact**: 违反 `SPEC.md:164`，结果没有按任务实际完成的先后排序。

3. **fail-fast 在通知失败后才中止其他任务** (`src/dag-run.ts:140`)
   - **Evidence**: 第 140 行同步发送失败任务的 `task:complete`，第 142 行才调用 `abort()`。监听器此时读取其他运行中任务的 `ctx.signal.aborted`，仍会得到 `false`。
   - **Impact**: 违反 `SPEC.md:188`。失败已经对外可见，但其他运行中的任务尚未收到中止信号。

4. **合法的重试策略在注册时丢失字段** (`src/scheduler.ts:39`)
   - **Evidence**: `checkRetryPolicy()` 直接读取属性，注册时却用对象展开复制。通过类原型 getter 提供 `maxRetries` 的合法 `RetryPolicy` 能通过首次校验，但复制后该字段消失，`run()` 再次校验时会抛错。原型上的 `delayMs` 也会丢失。
   - **Impact**: 违反 `SPEC.md:71-74,150,159,183`。合法任务可能无法执行，或者未按指定延迟重试。

5. **空重试策略抛出错误类型不符** (`src/task-checks.ts:12`)
   - **Evidence**: 只排除了 `undefined`。传入 `retry: null` 时，第 16 行直接访问 `retry.maxRetries`，导致 `validateGraph()` 和 `addTask()` 都抛出原生 `TypeError`。
   - **Impact**: 违反 `SPEC.md:127-129,150`，无效重试配置应抛出 `InvalidConfigError`，且 `field` 为 `retry`。

6. **中止事件被其他监听器截断时，取消失效** (`src/dag-run.ts:66`)
   - **Evidence**: 第 66、244 行均依赖普通 `abort` 事件监听器。如果先注册的监听器调用 `stopImmediatePropagation()`，调度器可能收不到外部中止通知，或者重试等待中的 `stopWaiting` 无法执行。
   - **Impact**: 违反 `SPEC.md:183,198-200`。外部信号已经中止后仍可能启动新任务，或者必须等完整重试延迟结束。

### Medium

1. **未验证两个取消信号同时存在时的组合行为** (`tests/scheduler.test.ts:489`)
   - **Evidence**: 第 489–545 行分别测试构造函数信号和 `run(signal)`，每次只传入其中一个。即使实现错误地只采用优先级更高的一个信号，这四个测试仍能通过。
   - **Impact**: `SPEC.md:198,218` 要求任一信号都能中止运行，现有测试无法验证这一核心组合行为。

### Low

1. **重试取消测试没有验证立即结束等待** (`tests/scheduler.test.ts:394`)
   - **Evidence**: 测试设置了 60 秒重试延迟，中止后直接等待运行结束，只断言最终状态、次数和事件。即使实现等待满 60 秒才取消，断言仍能通过。
   - **Impact**: 未充分验证 `SPEC.md:183,215` 要求的立即取消等待。

2. **线性依赖链未检查直接依赖结果** (`tests/scheduler.test.ts:209`)
   - **Evidence**: 线性链测试只检查执行顺序和最终结果，没有检查 `c` 的 `ctx.results` 是否只包含 `b`。菱形图和扇入测试已经覆盖部分相关行为。
   - **Impact**: `SPEC.md:212` 指定的线性链结果传递验证仍有缺口。

COUNTS: H=6 M=1 L=2
