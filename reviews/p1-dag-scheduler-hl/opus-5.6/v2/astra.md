## Verification
- `npm run typecheck && npm test` 通过，退出码 0。类型检查通过，18 个套件、49 个测试全部通过，0 失败、0 跳过。

## Findings

### High

1. **同步失败后仍会启动新任务** (`src/graph-run.ts:97`)
   - **Evidence**: 第 123、279–284 行把同步异常转成 Promise 拒绝，等待微任务处理。默认并发下，独立任务 `a` 同步抛错且没有重试时，调度循环仍会调用 `b`。如果此时外部取消，第 130 行还会把 `a` 已发生的失败记为取消。
   - **Impact**: 违反 SPEC 第 7、8 条。Fail-fast 未立即停止派发，已发生的失败也可能从结果和完成顺序中消失。

2. **任务函数能修改跨运行共享的图状态** (`src/graph-run.ts:281`)
   - **Evidence**: `node.run(context)` 把内部 `GraphNode` 绑定为 `this`，而 `src/scheduler.ts:65–71` 缓存并复用该节点。任务使用 `run() { return this; }` 就能把内部节点作为输出暴露。清空该输出的 `dependents` 数组后，下次运行不会解锁对应的下游任务。
   - **Impact**: 违反 SPEC 第 3、4 条。前一次运行的输出可以破坏后续执行，甚至让 `run()` 永远无法完成。

3. **复制重试配置时丢失合法属性** (`src/scheduler.ts:94`)
   - **Evidence**: `{ ...task.retry }` 只复制自身可枚举属性。符合 `RetryPolicy` 接口、通过类的 getter 提供 `maxRetries` 的配置会被复制成缺少该字段的对象。通过 getter 提供的 `delayMs` 也会丢失。
   - **Impact**: 违反 SPEC 第 1、6 条。合法配置可能被拒绝，或按默认零延迟执行重试。

4. **取消事件被截断时无法及时取消** (`src/graph-run.ts:58`)
   - **Evidence**: 外部信号和 `src/abortable-delay.ts:28` 的重试等待都依赖普通 `abort` 事件监听器。先注册的监听器调用 `stopImmediatePropagation()` 后，调度器可能收不到外部取消，或者已开始的重试等待无法被中断。
   - **Impact**: 违反 SPEC 第 6、8 条。信号已经取消时仍可能派发任务，或必须等完整个重试延迟才能结束。

### Medium

None.

### Low

1. **部分边界条件缺少针对性测试** (`tests/graph.test.ts:14`)
   - **Evidence**: 第 14–21 行只测试了纯空白 ID，缺少空字符串。第 114–126 行的拓扑排序用例中，新解锁的任务没有与仍在等待的任务竞争。`tests/execution.test.ts:427–432` 分别测试两种取消信号，未同时传入两者并分别触发。
   - **Impact**: SPEC 第 69、70、78 行对应的测试无法发现这些边界上的回归，包括按批次排序和一个取消信号覆盖另一个信号的实现错误。

COUNTS: H=4 M=0 L=1
