## Verification

- `npm run typecheck` 通过，退出码 `0`。
- `npm test` 通过，退出码 `0`。189 个测试全部通过，0 个失败、取消或跳过。

## Findings

### High

1. **同步失败后仍会启动排队任务** (`src/execution.ts:97`)
   - **Evidence**: `callTask` 在 `src/execution.ts:232` 把同步抛错转成 Promise rejection。调度循环会在处理 rejection 前继续启动就绪任务。例如，默认并发下，`a` 第一次调用就抛错且没有重试时，排队的 `b` 仍会被调用。
   - **Impact**: 违反 `SPEC.md:48`–`51`。已耗尽重试的任务失败后，尚未启动的任务应以 0 次调用取消。

2. **取消后仍可能开始下一次重试** (`src/execution.ts:129`)
   - **Evidence**: 零延迟时，`waitForRetry` 在 `src/execution.ts:238`–`239` 立即返回已兑现为 `true` 的 Promise。若 `taskRetry` 订阅者通过 `queueMicrotask` 触发取消，取消会先于 `await` 的后续代码执行。下一轮循环仍会发出 `taskStart` 并调用任务。
   - **Impact**: 违反 `SPEC.md:46` 和 `SPEC.md:58`。取消发生在下一次调用前，任务仍被重试，甚至可能被记为成功。

3. **合法的长重试延迟会变成约 1 毫秒** (`src/execution.ts:247`)
   - **Evidence**: `src/graph.ts:55`–`57` 接受任意有限非负延迟，执行器却直接把该值传给 Node 的 `setTimeout`。例如，合法的 `2_147_483_648` 毫秒超过单个定时器的上限，会被设为 `1` 毫秒。
   - **Impact**: 违反 `SPEC.md:18` 和 `SPEC.md:46`。任务会远早于配置的时间重试。

4. **重试计数在合法上限处可能停止递增** (`src/execution.ts:107`)
   - **Evidence**: `src/graph.ts:51` 接受 `maxRetries: 2 ** 53`。`attempt` 达到 `2 ** 53` 后，JavaScript 的 `attempt + 1` 仍等于该值，`src/execution.ts:122` 的重试耗尽条件始终为假。
   - **Impact**: 违反 `SPEC.md:45`。持续失败的任务会重复使用同一个尝试编号，且无法靠配置的重试上限结束。

5. **订阅者抛错会让运行挂起或改写任务结果** (`src/scheduler.ts:40`)
   - **Evidence**: 订阅回调直接执行。`taskStart` 回调抛错时，任务已从等待队列移除，`#runTask` 在 `src/execution.ts:97` 返回的 rejection 无人处理，也没有终态记录。若回调只在成功的 `taskComplete` 上抛错，`src/execution.ts:114`–`123` 会把它当成任务失败，可能为同一任务再次记录完成。
   - **Impact**: 违反 `SPEC.md:35`–`38` 和 `SPEC.md:64`。运行可能一直无法完成，或把成功任务记为失败并重复发送完成通知。

6. **已有的信号监听器能拦住取消** (`src/execution.ts:80`)
   - **Evidence**: 外部取消和重试等待都依赖普通的 `abort` 事件监听器。外部信号上先注册的监听器调用 `stopImmediatePropagation()` 后，调度器收不到取消。任务也能在自己的运行信号上提前注册同样的监听器，拦住 `src/execution.ts:252` 的重试等待清理。
   - **Impact**: 违反 `SPEC.md:46` 和 `SPEC.md:55`–`58`。外部信号已取消时运行仍可能继续，重试等待也可能持续到定时器到期。

7. **依赖输出视图会暴露未声明的键** (`src/execution.ts:103`)
   - **Evidence**: `Object.fromEntries` 生成的对象继承 `Object.prototype`。即使未声明 `constructor` 或 `toString` 依赖，按这些合法任务 ID 读取 `dependencyOutputs` 仍会取得继承值。冻结对象不会移除原型。
   - **Impact**: 违反 `SPEC.md:34`。任务通过 ID 读取输出时，可能把未声明的依赖误判为存在。

8. **无效的任务定义绕过预检或抛出错误类型** (`src/graph.ts:40`)
   - **Evidence**: `retry: null` 会在 `src/graph.ts:51` 访问 `maxRetries` 时抛出原生 `TypeError`，错误没有指出重试配置无效。校验也没有检查 `run` 是否为函数。缺失 `run` 的节点可以通过拓扑校验，直到调用时才在 `src/execution.ts:233` 出错，此时其他任务可能已经执行。
   - **Impact**: 违反 `SPEC.md:18` 和 `SPEC.md:20`–`25`。无效图必须在调用任何任务前，以可区分的校验错误结束。

### Medium

1. **运行结束后仍可能保留取消监听器** (`src/execution.ts:68`)
   - **Evidence**: 配置级信号仍有效、单次运行信号已取消时，代码先在第 80 行挂上配置级监听器，再同步完成运行。此时第 84 行的清理函数尚未赋值。每次重复这样的运行，长期存活的配置级信号都会多保留一份执行状态。成功运行也不会移除第 48 行的内部监听器，任务若保留运行信号，该监听器仍会持有执行状态。
   - **Impact**: `SPEC.md:31` 和 `SPEC.md:56` 支持复用调度器和单次取消。重复执行时，已结束运行所占的内存可能持续累积。

2. **宽图和大量独立失败会触发平方级工作** (`src/graph.ts:155`)
   - **Evidence**: 拓扑排序每取一个节点都线性扫描就绪队列。执行时，`src/execution.ts:93` 和 `src/execution.ts:270` 也会移动数组元素。另在 `src/execution.ts:180`–`196`，每次继续执行模式下的失败都会扫描全图，即使失败节点没有任何后继。
   - **Impact**: `SPEC.md:26`–`28` 的排序和 `SPEC.md:52`–`54` 的失败分支处理，在任务数较多但边很少的图上仍可能消耗平方级时间。

### Low

1. **复用测试只覆盖顺序运行** (`tests/execution.test.ts:401`)
   - **Evidence**: 复用测试都等前一次运行结束后才启动下一次。`tests/cancellation.test.ts:195` 的单次信号隔离测试也采用顺序执行。
   - **Impact**: `SPEC.md:31` 和 `SPEC.md:56` 的主要行为已有覆盖，但测试无法发现同一调度器的两次重叠运行共享状态或互相取消的回归。

2. **测试辅助函数保留了未使用的拒绝接口** (`tests/helpers.ts:9`)
   - **Evidence**: `createDeferred` 捕获并返回 `reject`，但现有调用方只使用 `promise` 和 `resolve`。
   - **Impact**: 辅助接口包含一条未使用的路径，对规格要求的测试覆盖没有贡献。

COUNTS: H=8 M=2 L=2