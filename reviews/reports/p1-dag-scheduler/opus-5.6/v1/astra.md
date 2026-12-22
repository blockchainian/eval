## Verification
- `npm run typecheck` 通过，退出码 0，无诊断。
- `npm test` 通过，退出码 0。14 个套件，43 项通过，失败、取消、跳过、待办均为 0。
- 以下触发路径来自静态审查。清单中唯一修改的模板文件是 `src/index.ts`，没有删除模板文件。

## Findings

### High
1. **同步成功和同步失败的完成顺序会颠倒** (`src/scheduler.ts:211`)
   - **Evidence**: 两个独立任务并发执行，a 先同步返回 1，b 再同步抛错。a 要等到微任务才执行第 231 行，b 却立即走第 218 行。第 247 行记录的顺序和完成事件都是 b、a。
   - **Impact**: `SPEC.md:164,204` 要求按实际结算时间记录。这里 a 已先返回，摘要却把 b 排在前面。
2. **连续同步失败会耗尽调用栈** (`src/scheduler.ts:265`)
   - **Evidence**: 在 `continue-on-error` 下，即使并发上限为 1，大量独立任务同步抛错且不重试时，第 186、211、218、265 行会在上一轮返回前反复嵌套调用。同步抛错绕过了 `await` 的暂停点。
   - **Impact**: 栈溢出后，第 186 行丢弃的 Promise 可产生未处理的拒绝，任务无法全部结算，违反 `SPEC.md:163,196`。
3. **长重试延时被缩短到 1 毫秒** (`src/scheduler.ts:341`)
   - **Evidence**: `src/graph.ts:30` 接受 `delayMs = 2147483648`。调度器把它直接交给 Node 的 `setTimeout`，超过 32 位有符号整数上限后定时器按 1 毫秒调度。
   - **Impact**: 合法的长延时会几乎立即触发重试，违反 `SPEC.md:129,183`。
4. **重复 ID 的错误被重试配置错误覆盖** (`src/graph.ts:42`)
   - **Evidence**: `validateGraph` 和 `addTask` 都先调用 `validateTaskConfig`，再查重，见 `src/graph.ts:15-17,42-45` 和 `src/scheduler.ts:44-47`。第二个同名任务若带有 `maxRetries: -1`，会先抛出 `InvalidConfigError`。
   - **Impact**: `SPEC.md:124-129,148-150` 规定先检查重复 ID，此时应抛出带有该 ID 的 `DuplicateTaskError`。调用 `validateGraph` 的 `topologicalSort` 同样受影响。
5. **部分无效配置会抛出原生 TypeError** (`src/graph.ts:21`)
   - **Evidence**: 运行时传入 `retry: null` 会通过第 15 行的存在检查，随后解构失败。传入 Symbol 作为并发数、重试次数或延时，错误消息中的隐式字符串转换也会抛错，见 `src/scheduler.ts:28` 和 `src/graph.ts:26,33`。
   - **Impact**: 调用方收不到 `SPEC.md:127-129,145,150` 要求的 `InvalidConfigError` 和对应的 `field`。
6. **开始事件中取消仍会调用任务** (`src/scheduler.ts:207`)
   - **Evidence**: 第 184 行已将任务移出未启动集合。同步监听器在 `task:start` 中取消时，第 211 行仍会调用尚未执行的 `run(ctx)`。`tests/scheduler.test.ts:691-705` 甚至要求该任务成功。若任务像测试第 49-52 行那样等待 abort 事件，它会错过已发出的事件。
   - **Impact**: 在首次调用前取消仍会产生任务副作用，甚至使整个运行一直等待，违反 `SPEC.md:185,199-202` 的取消和调用次数要求。
7. **普通事件监听器可能收不到取消通知** (`src/scheduler.ts:160`)
   - **Evidence**: 若外部信号先注册的监听器调用 `event.stopImmediatePropagation()`，第 160 行的监听器就不会执行。第 164 行只在启动时检查一次，之后第 179 行只检查内部信号。同样，任务先在 `ctx.signal` 上阻止事件继续传播，会让第 342 行的重试等待错过取消。
   - **Impact**: 外部信号已取消时仍可启动排队任务，或必须等完整个重试延时才结束，违反 `SPEC.md:183,198-200`。

### Medium
1. **宽图的就绪队列需要二次方量级的搬移** (`src/graph.ts:170`)
   - **Evidence**: 对 n 个按 ID 降序注册的独立任务，二分查找每次都定位到数组头部，`splice` 累计搬移 n(n−1)/2 个元素。拓扑排序和实际运行都用这套插入逻辑，并逐项 `shift`，见 `src/graph.ts:117,123` 和 `src/scheduler.ts:132,183`。
   - **Impact**: 即使图中没有边，两条路径仅初始化队列就需要 O(n²) 时间，调度器会在首个任务启动前同步阻塞。

### Low
1. **双信号测试漏掉构造器信号优先取消** (`tests/scheduler.test.ts:621`)
   - **Evidence**: 第 621-625 行只传构造器信号。第 629-635 行同时传两个信号，却只取消传给 `run` 的那个。
   - **Impact**: 若实现改成只使用 `runSignal ?? options.signal`，现有测试仍能通过，无法完整验证 `SPEC.md:198,218`。
2. **同时拒绝的测试实际只执行一个任务** (`tests/scheduler.test.ts:542`)
   - **Evidence**: 两个任务都同步抛错。a 直接触发 fail-fast，b 尚未启动就被取消。第 552 行只检查状态，未检查调用次数。
   - **Impact**: 该用例无法验证两个已启动的 Promise 接连拒绝时的失败归属。第 489 行的清理测试只覆盖收到取消后才拒绝的路径。
3. **就绪条件的更新逻辑重复** (`src/graph.ts:113`)
   - **Evidence**: `src/graph.ts:113-131` 和 `src/scheduler.ts:128-134,268-275` 分别实现了依赖计数初始化、逐边减一和归零入队。前者现场去重，后者依赖注册时去重。
   - **Impact**: 两处都要维护同一套就绪规则，修改依赖计数时容易使拓扑排序和实际调度出现偏差。

COUNTS: H=7 M=1 L=3
