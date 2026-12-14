## Verification

- `npm run typecheck` 通过，退出码 `0`。
- `npm test` 通过，退出码 `0`。56 项通过，0 项失败、取消或跳过。

## Findings

### High

1. **生命周期监听器抛错会卡住整次运行** (`src/events.ts:29`)
   - **Evidence**: `emit()` 直接调用监听器。监听器在 `start`、`retry` 或 `complete` 中抛错时，`runTask()` 会拒绝，而派发器在 `src/executor.ts:455` 丢弃了这个 Promise。比如 `start` 监听器抛错后，任务已经占用并发槽，但再也走不到释放槽位和完成运行的代码。
   - **Impact**: `run()` 可能一直挂起，后续监听器和任务收不到应有的通知，Node.js 还可能因未处理的拒绝退出。违反 `SPEC.md:35–38,60–64`。

2. **`start` 监听器取消运行后，任务函数仍会被调用** (`src/executor.ts:339`)
   - **Evidence**: 派发器在 `src/executor.ts:453` 先把任务标为已启动，再发出 `start`。如果订阅者在回调里同步调用外部控制器的 `abort()`，取消逻辑会跳过这个任务，随后执行器仍在 `src/executor.ts:346` 调用任务函数。
   - **Impact**: 取消时尚未调用的任务仍可产生副作用，甚至被记为成功、调用一次。规格要求尚未启动的任务以 `cancelled` 结束，调用次数为 `0`。违反 `SPEC.md:55–58,62`。

3. **已有信号监听器可以阻断外部取消** (`src/executor.ts:462`)
   - **Evidence**: 两种外部信号都只通过普通 `abort` 事件监听器传入运行控制器。若某个信号上先注册的监听器调用 `stopImmediatePropagation()`，该信号的 `aborted` 已变为 `true`，但执行器的处理函数不会被调用。派发循环只检查内部信号。
   - **Impact**: 配置级或单次运行级的信号已经取消时，运行中的任务仍可能收不到取消信号，队列里的任务也可能继续启动。违反 `SPEC.md:55–58`。

4. **超出 Node.js 单次定时器上限的重试延迟会缩短为 1 毫秒** (`src/executor.ts:144`)
   - **Evidence**: 校验接受任意有限的非负延迟，执行器却把它原样传给 `setTimeout()`。例如 `2_147_483_648` 毫秒符合校验条件，但 Node.js 会把这个定时器的延迟设为 `1` 毫秒。
   - **Impact**: 任务会在配置的等待期结束前重试。违反 `SPEC.md:18,46`。

5. **合法的大重试次数会让计数停住** (`src/executor.ts:327`)
   - **Evidence**: `src/graph.ts:112` 接受 `maxRetries = 2 ** 53`。到达该次数时，JavaScript 的 `attempt += 1` 不再改变数值，而 `attempt <= task.retry.maxRetries` 仍为真。失败的任务会以同一个尝试编号继续重试。
   - **Impact**: 一直失败的任务无法耗尽重试次数，也无法释放并发槽或给出终态。违反 `SPEC.md:37,41,45–46`。

6. **长环会让周期校验栈溢出** (`src/graph.ts:289`)
   - **Evidence**: 拓扑排序发现剩余节点后，`findCycle()` 每沿一条未访问的依赖边就递归一层。足够长的环会在找到闭合边之前触发 `RangeError`。
   - **Impact**: 调用者拿不到规定的周期校验错误和闭合任务 ID 序列。违反 `SPEC.md:20–25`。

7. **显式传入的 `null` 配置会绕过校验** (`src/graph.ts:59`)
   - **Evidence**: `concurrency` 和 `failureMode` 都在校验前用 `??` 取默认值，后者位于 `src/graph.ts:71`。因此 `concurrency: null` 被当成 `Infinity`，`failureMode: null` 被当成 `'fail-fast'`。
   - **Impact**: 不合法的配置会进入执行，调用者收不到指出具体设置的配置错误。违反 `SPEC.md:20–25`。

8. **复制配置时会丢失合法的 getter 配置** (`src/scheduler.ts:29`)
   - **Evidence**: 重试策略和调度器选项都用对象展开复制，后者位于 `src/scheduler.ts:48`。例如，类实例通过原型 getter 提供的 `maxRetries` 能通过 `validateGraph()`，却会在构造调度器时被丢掉。同样方式提供的 `concurrency` 会被静默替换成默认值。
   - **Impact**: 合法的重试策略可能被拒绝，合法的并发上限也可能失效。违反 `SPEC.md:18,40,44–46`。

9. **缺少任务函数的图能通过校验** (`src/graph.ts:384`)
   - **Evidence**: `validateGraph()` 直接保存 `task.run`。如果某项的 `run` 缺失或不可调用，图仍能通过校验，健康任务可以先执行。之后，对无效 `run` 的调用才会在 `src/executor.ts:346` 产生 `TypeError`，并被当作普通任务失败处理。
   - **Impact**: 无效图可以先产生副作用，再以任务失败结束。规格要求在调用任何任务前报告校验错误。违反 `SPEC.md:18,25`。

10. **依赖输出视图会把继承属性暴露为任务 ID** (`src/executor.ts:54`)
    - **Evidence**: 输出视图是带有 `Object.prototype` 的普通对象。任务即使没有声明 `toString` 为直接依赖，`'toString' in context.dependencies` 也会返回 `true`，按该 ID 读取还会得到原型函数。冻结对象保留了这些继承属性。
    - **Impact**: `toString`、`constructor` 等都是合法任务 ID，任务无法靠视图的成员判断或索引读取区分这些 ID 是否真的是直接依赖。违反 `SPEC.md:32–34`。

11. **同步返回和同步抛错的完成顺序会颠倒** (`src/executor.ts:346`)
    - **Evidence**: 两个独立任务 `a`、`b` 按词典序派发时，如果 `a` 同步返回、`b` 同步抛错，`await` 会推迟 `a` 的成功处理，`b` 的失败却在同一调用栈内记入完成顺序。最终顺序为 `['b', 'a']`，尽管 `a` 在 `b` 被调用前就已返回。
    - **Impact**: 混合同步成功与同步失败时，摘要会颠倒任务实际结束的先后顺序。违反 `SPEC.md:38`。

### Medium

1. **宽图上的调度开销会退化为平方级** (`src/executor.ts:47`)
   - **Evidence**: 单并发下，一个根任务可以一次释放大量词典序靠前的子任务。每个子任务都通过 `splice()` 插到大量已排队任务之前，反复移动同一批元素。`continue-on-error` 路径也有同类开销，`src/executor.ts:285` 会为每次失败扫描全图，即使失败任务没有任何下游。
   - **Impact**: 大量现成任务或独立失败任务会产生平方级调度开销。小图中的派发和跳过结果仍然正确。

### Low

None.

COUNTS: H=11 M=1 L=0