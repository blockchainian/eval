## Verification
- `npm run typecheck && npm test` 执行成功，退出码为 0。类型检查通过，9 个测试套件、28 个测试全部通过，失败、取消、跳过均为 0。以下问题来自静态审查。

## Findings

### High

1. **同步失败会递归派发任务，导致栈溢出** (`src/scheduler.ts:492`)
   - **Evidence**: 在 `continue-on-error` 模式下，`task.run()` 同步抛错时，第 362 行的 `await` 尚未让出控制权。第 492 行再次调用 `dispatch()`，第 519 行随即进入下一个 `executeTask()`。大量独立任务连续同步失败时，调用栈持续增长。
   - **Impact**: 栈溢出会产生未处理的 Promise 拒绝，并可能使 `run()` 永远无法完成，违反 `SPEC.md:193-196` 的继续执行要求。

2. **同步成功和同步失败的结算顺序颠倒** (`src/scheduler.ts:362`)
   - **Evidence**: 并发执行两个独立任务，`a` 同步返回值，`b` 同步抛错。`a` 在 `await` 处暂停，`b` 立即进入 `catch`，先在第 480 行写入 `order`，随后 `a` 才在第 374 行写入。结果为 `['b', 'a']`。
   - **Impact**: 先完成的同步任务反而排在后面，违反 `SPEC.md:164` 要求的实际结算顺序。

3. **开始事件中触发取消后仍会调用任务** (`src/scheduler.ts:347`)
   - **Evidence**: 第 328 行检查取消状态后，第 348 行同步发送 `task:start`。监听器可以立即调用外部控制器的 `abort()`，但第 362 行没有重新检查状态，仍调用 `task.run(context)`。此时任务已经被标记为 `running`，也不会被第 251 行的待执行任务清理逻辑处理。
   - **Impact**: 尚未调用的任务会在取消后执行，产生额外副作用。若任务只监听后续取消事件，还可能永久等待。违反 `SPEC.md:185,200`。

4. **失败完成事件发出时，运行中的任务还没收到取消信号** (`src/scheduler.ts:481`)
   - **Evidence**: 第 471–486 行先记录失败并同步发送 `task:complete`，第 489 行才调用 `triggerAbort()`。失败事件监听器此时检查其他运行中任务保存的 `ctx.signal.aborted`，仍会读到 `false`。
   - **Impact**: 失败已经对外可见，内部取消却尚未生效。同步监听器还能进一步延迟取消，违反 `SPEC.md:188` 的立即中止要求。

5. **合法的长重试延迟会被缩短到约 1 毫秒** (`src/scheduler.ts:46`)
   - **Evidence**: `src/graph.ts:37-47` 接受任意有限非负延迟，但等待逻辑直接把 `delayMs` 传给一次 `setTimeout`。例如 `2147483648` 毫秒超过 Node.js 单次定时器上限，会被调整为 1 毫秒。
   - **Impact**: 合法配置会提前触发下一次尝试，违反 `SPEC.md:129,183`。

6. **显式传入 `null` 会绕过校验或抛出错误类型** (`src/scheduler.ts:64`)
   - **Evidence**: 第 64–65 行使用 `??`，使 `concurrency: null` 和 `failureMode: null` 被当成默认值。`src/graph.ts:22-27` 只排除 `undefined`，使 `retry: null` 在读取 `maxRetries` 时抛出原生 `TypeError`。该路径同时影响 `validateGraph()` 和 `addTask()`。
   - **Impact**: 无效配置没有按 `SPEC.md:127-129,145-150` 抛出携带对应字段的 `InvalidConfigError`。

7. **外部取消事件被阻止传播时，调度器会忽略取消** (`src/scheduler.ts:284`)
   - **Evidence**: 两个外部信号都通过普通 `addEventListener` 转发取消。若调用方先注册的监听器调用 `event.stopImmediatePropagation()`，第 284–285 行的监听器不会执行。此后第 502 行只检查内部 `runAborted`，不会再次读取外部信号的 `aborted`。
   - **Impact**: 外部信号已经中止，运行中的任务仍收不到取消，待执行任务也可能继续启动，违反 `SPEC.md:198-200`。

### Medium

1. **重试取消测试没有进入实际等待阶段** (`tests/scheduler.test.ts:609`)
   - **Evidence**: 测试在同步的 `task:retry` 回调中立即取消。实现随后在 `src/scheduler.ts:428` 提前返回，根本不会执行第 447 行的 `waitWithAbort()`。
   - **Impact**: 即使删除重试等待期间的取消监听和定时器清理，现有测试仍能通过。缺少 `SPEC.md:215` 明确要求的等待中取消测试。

2. **任务终态处理存在大量重复逻辑和重复状态** (`src/scheduler.ts:328`)
   - **Evidence**: 第 328–344、401–418、428–445、448–465 行分别复制了运行中任务取消时的状态更新、两个计数器递减、结果写入、事件发送和结束判断。第 165、250、297 行还分别维护其他终态路径。`taskStatuses`、`completedValues` 和 `results` 也重复保存终态或成功值。
   - **Impact**: 同一套结算规则分散在多个分支中，增加了状态、计数和事件不一致的维护风险，属于实质性的核心逻辑重复。

### Low

1. **没有验证两个外部信号同时存在时的组合行为** (`tests/scheduler.test.ts:799`)
   - **Evidence**: 第 799–808、853–907、909–948 行分别测试构造器信号和 `run(signal)`，没有同时提供两个信号并分别触发其中一个。
   - **Impact**: 如果实现退化为只采用其中一个信号，现有测试仍会通过。`SPEC.md:198` 的组合行为缺少边界覆盖。

2. **失败和跳过事件缺少逐任务唯一性断言** (`tests/scheduler.test.ts:637`)
   - **Evidence**: 第 637–789 行的两种失败模式测试只检查最终结果，没有收集完成事件。第 952–989 行的完整事件序列只覆盖重试后成功的路径。
   - **Impact**: `failed` 或 `skipped` 的完成事件遗漏、重复发送以及尝试次数错误都可能漏检，未充分覆盖 `SPEC.md:204,219`。

3. **外部取消回调是纯转发包装** (`src/scheduler.ts:280`)
   - **Evidence**: `onExternalAbort` 只调用 `triggerAbort()`，没有参数转换、额外判断或清理逻辑。注册和移除监听器均可直接使用已有的 `triggerAbort` 函数引用。
   - **Impact**: 增加了一层没有实际职责的回调，属于局部冗余。

COUNTS: H=7 M=2 L=3
