## Verification
- `npm run typecheck && npm test` 通过，退出码为 0。类型检查通过，11 个测试套件、31 个测试全部通过，失败、取消、跳过均为 0。

## Findings

### High
1. **显式传入 `null` 的非法配置被接受** (`src/graph.ts:45`)
   - **Evidence**: 第 45、58、272 行分别用 `??` 给 `concurrency`、`failureMode`、`retry.delayMs` 设置默认值。显式传入 `null` 会绕过后续校验。
   - **Impact**: 违反 `SPEC.md:18-25`。非法配置可以直接执行任务，预先取消时也不会优先返回配置错误。

2. **启动通知期间取消仍会调用任务** (`src/scheduler.ts:219`)
   - **Evidence**: 第 200 行先将任务加入活动集合，再同步发送 `task:start`。如果监听器调用外部控制器的 `abort()`，第 157 行会排除该任务，第 230 行仍无条件调用 `node.run()`。重试启动也走相同路径。
   - **Impact**: 违反 `SPEC.md:57-58,62`。取消后仍会产生新的调用和副作用。任务若只监听后续的 `abort` 事件，还可能永久等待。

3. **同步返回和同步抛错的结算顺序不一致** (`src/scheduler.ts:230`)
   - **Evidence**: 默认并发下，独立任务 `a` 同步返回，`b` 随后同步抛错。`a` 的成功处理被 `await` 推迟，`b` 的异常却立即进入第 272 行。最终 `completionOrder` 为 `['b', 'a']`，完成通知也按此顺序发送。
   - **Impact**: 违反 `SPEC.md:38,60-64`。先完成的同步任务被记录在后完成的任务之后。

4. **超长重试延迟会被缩短到约 1 毫秒** (`src/scheduler.ts:98`)
   - **Evidence**: `src/graph.ts:274-289` 接受任意非负有限延迟，调度器直接将其传给 `setTimeout`。例如合法的 `2147483648` 毫秒超过 Node.js 单次定时器上限，会被重置为 1 毫秒。
   - **Impact**: 违反 `SPEC.md:18,46`。任务会提前重试，无法遵守配置的等待时间。

5. **复制配置时丢失原型上的合法属性** (`src/scheduler.ts:46`)
   - **Evidence**: 第 46、64 行通过对象展开复制重试策略和调度器配置，只保留自身可枚举属性。符合公开 TypeScript 接口、通过类的 getter 提供 `concurrency`、`signal` 或 `maxRetries` 的实例会丢失这些设置。
   - **Impact**: 违反 `SPEC.md:18,40,45,56`。可能忽略并发限制和取消信号，或错误拒绝合法重试策略。

### Medium
1. **多个失败分支会反复遍历已经跳过的子图** (`src/scheduler.ts:383`)
   - **Evidence**: 每次调用 `skipDependents` 都新建 `visited`。第 395 行发现已有结果时只跳过结算，第 403-414 行仍继续遍历后代。若有 N 个失败根节点共同指向一条长度为 N 的链，整张图只有约 2N 条边，却需要约 N² 次遍历。
   - **Impact**: `continue-on-error` 在大量失败分支汇聚时出现明显的二次性能退化。

### Low
1. **取消相关测试没有覆盖双信号组合及取消完成通知** (`tests/retries-failures-cancellation.test.ts:279`)
   - **Evidence**: 第 279-423 行分别测试两种信号，没有同时提供两个不同信号并分别触发。第 425-484 行的生命周期测试只检查成功、失败和跳过。
   - **Impact**: `SPEC.md:56,64,78-79` 的部分边界缺少回归保护，信号组合失效或取消通知重复、遗漏都可能漏检。

2. **重复维护成功输出和终态数据** (`src/scheduler.ts:112`)
   - **Evidence**: 第 112-113 行同时维护 `outcomes` 和 `outputs`，第 298-307 行把同一成功输出写入两处。第 286 行可以直接读取已成功任务的 `outcome.output`。
   - **Impact**: 增加了不必要的存储和状态同步责任。

COUNTS: H=5 M=1 L=2
