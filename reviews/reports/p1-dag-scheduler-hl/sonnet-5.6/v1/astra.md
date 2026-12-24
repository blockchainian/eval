## Verification
- `npm run typecheck && npm test` 执行成功，退出码为 0。类型检查通过，13 个测试套件共 40 个测试全部通过，失败、取消、跳过均为 0。

## Findings

### High
1. **同步失败后仍会启动新任务** (`src/execution.ts:100`)
   - **Evidence**: `attemptTask` 在第 140–142 行捕获同步异常并返回失败结果，但 `runTask` 在第 106 行经过 `await`，直到后续微任务才在第 114 行取消运行。默认并发下，任务 `a` 同步抛错后，派发循环仍会调用独立任务 `b`。
   - **Impact**: 违反规格第 7 节的 fail-fast 要求。原本应以 0 次调用取消的任务会实际执行，可能产生不可撤销的副作用。

2. **同步成功和同步失败的完成顺序会颠倒** (`src/execution.ts:134`)
   - **Evidence**: 在 `continue-on-error` 模式下，独立任务 `a` 同步返回，随后 `b` 同步抛错。`a` 的成功路径需要等待第 134 行的 `await`，而 `b` 的异常路径直接返回失败结果。第 106–108 行因此先结算 `b`，得到 `completionOrder = ['b', 'a']`。
   - **Impact**: 违反规格第 4、9 节。完成顺序和完成通知与任务实际成功、失败的先后顺序相反。

3. **依赖输出在运行时可写** (`src/execution.ts:133`)
   - **Evidence**: `src/types.ts:14` 将 `dependencyOutputs` 声明为 `ReadonlyMap`，实际传入的却是普通 `Map`。任务通过 `instanceof Map` 收窄类型后，即可调用 `set`、`delete` 或 `clear` 修改当前视图。
   - **Impact**: 违反规格第 4 节的只读视图要求。每次创建副本保护了调度器内部结果，但任务仍能修改收到的依赖视图。

4. **部分非法配置抛出错误的异常类型** (`src/graph.ts:33`)
   - **Evidence**: `retry: null` 会直接访问 `null.maxRetries`，抛出原生 `TypeError`。类似地，第 27 行对非法 BigInt 标识符调用 `JSON.stringify`，以及 `src/scheduler.ts:54–57` 对 Symbol 配置进行字符串插值，都会在构造 `ConfigurationError` 前抛出异常。
   - **Impact**: 违反规格第 1 节。调用方无法通过统一的配置错误类型和 `setting` 字段识别这些非法配置。

5. **未验证任务函数是否可调用** (`src/graph.ts:25`)
   - **Evidence**: 第 25–43 行直接保存 `run`，没有检查其类型。缺少 `run` 或提供非函数值的任务可以通过 `validate()`，直到 `src/execution.ts:134` 才触发调用异常，并进入普通失败或重试流程。
   - **Impact**: 违反规格第 1 节。非法任务图可能先执行其他任务，预先取消时甚至会直接返回取消结果，掩盖配置错误。

6. **外部取消可能被其他监听器阻断** (`src/execution.ts:62`)
   - **Evidence**: 两种外部信号均依赖普通 `abort` 事件监听器转发取消。若此前注册的监听器调用 `event.stopImmediatePropagation()`，第 63 行注册的回调不会执行。调度器随后只检查内部信号。
   - **Impact**: 违反规格第 8 节。外部信号已经取消，调度器仍可能继续派发任务，等待取消信号的在途任务也可能一直无法结束。

### Medium
None.

### Low
1. **取消重试等待的测试未验证是否立即生效** (`tests/execution.test.ts:329`)
   - **Evidence**: 测试配置了 60 秒重试延迟，取消后直接 `await running`，只检查最终状态和尝试次数。
   - **Impact**: 即使实现等待完整的 60 秒才处理取消，该测试仍能通过，无法发现规格第 6 节要求的即时中断失效。

2. **派发重入保护没有可达的触发路径** (`src/execution.ts:88`)
   - **Evidence**: `dispatchReadyTasks()` 只由第 48 行和第 119 行调用。后者必定经过第 106 行的 `await`，而 `cancel()` 和 `settle()` 均不会同步重新派发。因此第 25、88–91、102 行维护的 `isDispatching` 无法在当前调用结构中阻止任何实际重入。
   - **Impact**: 增加了无效状态和控制分支，使并发逻辑更难核对。

COUNTS: H=6 M=0 L=2
