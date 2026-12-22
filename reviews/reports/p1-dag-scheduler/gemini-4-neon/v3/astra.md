## Verification

- `npm run typecheck` — PASS，退出码 0，无类型错误。
- `npm test` — PASS，8 个测试套件，27 个用例全部通过，失败 0，跳过 0。
- 已检查全部候选源码和测试。清单中没有只读文件被修改或删除。以下问题均来自静态审查。

## Findings

### High

1. **同步成功和同步失败的结算顺序颠倒** (`src/scheduler.ts:315`)
   - **Evidence**: `await task.run(ctx)` 会推迟同步返回值的处理，但同步抛错会立即进入第 353 行的 `catch`。并发执行独立任务 `a` 和 `b`，若 `a` 先同步返回、`b` 随后同步抛错，第 418 行会先于第 327 行记录结果，得到 `['b', 'a']`。
   - **Impact**: 违反 `SPEC.md:164` 的实际结算顺序要求，`task:complete` 事件顺序也会颠倒。

2. **开始事件触发取消后仍会调用任务** (`src/scheduler.ts:308`)
   - **Evidence**: 第 458 行先把任务标记为 `running`，随后同步发送 `task:start`。如果监听器此时调用外部控制器的 `abort()`，第 221 行会跳过该任务，第 315 行仍直接调用 `task.run(ctx)`。重试也走同一条路径。
   - **Impact**: 违反 `SPEC.md:185,200`。尚未调用的任务仍可能产生副作用，甚至因错过取消事件而永久等待。

3. **快速失败模式在通知失败后才发出取消信号** (`src/scheduler.ts:421`)
   - **Evidence**: 第 411–419 行已经把任务结算为 `failed`，第 421 行同步通知监听器，第 429 行才调用 `abortRun(error)`。失败事件监听器此时仍能观察到其他运行中任务的 `ctx.signal.aborted === false`。
   - **Impact**: 违反 `SPEC.md:188` 要求的失败后立即取消。同步监听器执行期间，其他任务仍处于未取消状态。

4. **复制任务时丢失原始方法的 `this`** (`src/scheduler.ts:110`)
   - **Evidence**: `addTask` 只复制 `task.run` 函数，第 315 行通过新建的 `NormalizedTask` 对象调用它。符合 `TaskDefinition` 的类实例如果在 `run()` 中读取 `this.#value`，会因接收者不是原实例而抛出 `TypeError`。读取普通实例字段也可能得到 `undefined`。
   - **Impact**: 合法任务会返回错误结果或意外失败，违反 `SPEC.md:83–88,175` 的任务执行契约。

5. **合法的长重试延时会被缩短到约 1 毫秒** (`src/scheduler.ts:46`)
   - **Evidence**: `src/graph.ts:106–114` 接受所有非负有限延时，但 `delayWithAbort` 把延时直接传给 `setTimeout`。例如 `delayMs = 2147483648` 超过 Node.js 单次定时器上限，会被调整为约 1 毫秒。
   - **Impact**: 违反 `SPEC.md:129,183`，合法配置下重试会远早于指定时间执行。

6. **显式传入 `null` 时配置校验失效** (`src/scheduler.ts:64`)
   - **Evidence**: 第 64、75 行使用 `??`，使 `concurrency: null` 和 `failureMode: null` 静默采用默认值。`retry: null` 则通过第 96 行的判断，在 `src/graph.ts:98` 访问属性时抛出原生 `TypeError`。`validateGraph` 也存在同样的问题。
   - **Impact**: 违反 `SPEC.md:127–129,145–146,150` 的运行时校验和 `InvalidConfigError` 错误契约。

7. **超大合法重试次数会导致无限重试** (`src/scheduler.ts:405`)
   - **Evidence**: `src/graph.ts:96–104` 接受 `maxRetries = 2 ** 53`，该值是有限整数。当 `attempt` 达到这个值时，JavaScript 的 `attempt + 1` 仍等于原值，第 375 行的重试条件将一直成立。
   - **Impact**: 对持续失败且未取消的任务，重试次数无法耗尽，违反 `SPEC.md:128,181–185`。这是极端数值边界，但属于规范允许的输入。

### Medium

1. **测试没有真正验证传递依赖跳过** (`tests/scheduler.test.ts:570`)
   - **Evidence**: `grandchild` 同时依赖 `child` 和必然失败的 `fail-other`。即使实现只跳过失败任务的直接依赖，`child` 和 `grandchild` 仍都会被跳过，现有断言全部成立。
   - **Impact**: `SPEC.md:217` 明确要求验证传递跳过。当前测试无法发现缺少递归传播的实现。

2. **没有验证两个取消信号同时生效** (`tests/scheduler.test.ts:670`)
   - **Evidence**: 第 674–702 行只传入 `run(signal)`，第 705–725 行只使用构造器信号。预取消测试也分别使用单个信号。没有用例同时传入两个不同信号，再分别触发其中一个。
   - **Impact**: 无法发现一个信号覆盖另一个信号的实现错误，遗漏 `SPEC.md:198,218` 的组合取消行为。

3. **终态处理和运行状态存在大量重复维护** (`src/scheduler.ts:165`)
   - **Evidence**: 第 165–179、219–239、267–279、354–372、384–402 行分别重复写入终态、构造结果并发送完成事件。其中两个运行中取消分支几乎完全相同。第 146–149、196–201 行还同时维护状态表、结果表、成功值表以及多个关联计数器。
   - **Impact**: 同一终态转换需要在多个分支中分别保持结果、计数和事件一致，属于实质性的核心逻辑重复和状态来源重复。

### Low

1. **多节点环测试没有验证路径的相邻依赖关系** (`tests/scheduler.test.ts:119`)
   - **Evidence**: 断言只检查长度、首尾相同以及节点集合，没有检查返回路径上每一对相邻节点是否符合声明的依赖方向。
   - **Impact**: 对 `SPEC.md:51,209` 要求的有序环路径验证不完整。

2. **存在未使用的同步辅助代码和导出** (`tests/scheduler.test.ts:482`)
   - **Evidence**: `startedA` 在第 492 行被兑现，但没有任何代码等待它。第 22–33 行的 `createDeferred` 返回的 `reject` 也没有调用者。`src/graph.ts:9` 的 `compareTaskIds` 只在本文件内部使用，却额外导出。
   - **Impact**: 增加了无实际作用的测试同步代码和模块接口，属于局部冗余。

COUNTS: H=7 M=3 L=2