## Verification
- 在 `/tmp/blind-review-p1-hl-2` 运行 `npm run typecheck && npm test`,退出码 0。
- `npm run typecheck`(`tsc --noEmit`):通过,无错误、无警告。
- `npm test`(`node --test tests/*.test.ts`):28 个测试、10 个 suite,全部通过,0 失败、0 跳过。

## Findings

### High
None.

### Medium
1. **订阅者抛异常时没有隔离,运行状态被破坏** (`src/scheduler.ts:36`)
   - **Evidence**: `emit`(`src/scheduler.ts:36-40`)直接遍历调用监听器,没有任何保护,后果按调用点分三种:
     - **start / retry 事件**(`src/execute.ts:44`、`src/execute.ts:58`):异常让 `executeTask` 的 promise 被拒绝,经 `start(id).then(..., reject)`(`src/scheduler.ts:142-145`)让 `run()` 以监听器的异常拒绝。此时 `controller` 没有 abort,其他在途任务继续跑却没人等待,`finally` 还摘掉了 `cancelPending`(`src/scheduler.ts:118`)。
     - **完成事件**(`record`,`src/scheduler.ts:58-62`):异常让 `finish` 中断在 `record` 处,后面的 `outputs.set`、`queue.release` 或 fail-fast 的 `controller.abort`(`src/scheduler.ts:90-98`)都不会执行。
     - **取消路径**:`cancelPending` 是 abort 事件监听器(`src/scheduler.ts:114`),异常从 `EventTarget` 派发里逃出。按 Node 文档这会成为 `uncaughtException`,默认终止进程。循环(`src/scheduler.ts:65-68`)也在第一次抛出处中断,其余未启动任务留在 `pending` 里没有结果。
     - 同一事件里排在后面的监听器也收不到通知。
   - **Impact**: `SPEC.md` 没有规定监听器抛错的语义,所以不算契约违规,只是健壮性缺陷。一个出错的订阅者就能让 `run()` 在在途任务结束前返回、让结果缺少部分任务,甚至让进程崩溃。这些后果触及第 7/8 条“等待在途任务结束”、第 4 条“每个任务都有最终结果”和第 9 条“完成通知恰好一次”。测试没有覆盖这条路径。

### Low
1. **任务定义和选项按引用保存,没有做快照** (`src/scheduler.ts:11`)
   - **Evidence**: 构造函数直接保存调用方的数组和选项对象(`this.#tasks = tasks; this.#options = options;`,`src/scheduler.ts:11-12`)。`buildGraph` 把原始 task 对象放进 `tasks` Map(`src/graph.ts:170`)。`executeTask` 每次尝试才现读 `task.run`(`src/execute.ts:48`)、`retry.maxRetries`(`src/execute.ts:53`)和 `retry.delayMs`(`src/execute.ts:59`)。
   - **Impact**: 构造之后外部改动数组或 task 对象,会悄悄改变后续运行的图。运行中途在校验之后改 `retry`,能绕过校验:比如把 `maxRetries` 改成 `NaN`,`attempt > NaN` 恒为 false,任务会无限重试。调度器自己不改定义,所以第 3 条的字面要求没有违反,只是“同一份已配置任务图”的稳定性没有保证。

2. **校验错误的识别信息只在 message 文本里** (`src/graph.ts:5`)
   - **Evidence**: `ValidationError` 只有 `code` 和 `cycle` 两个结构化字段(`src/graph.ts:5-15`)。重复的 ID(`src/graph.ts:168`)、未知依赖的任务 ID 和缺失依赖 ID(`src/graph.ts:179`)、非法配置是哪一项(`src/graph.ts:62`、`65`、`71`、`84`、`88`)都只拼在 message 里。所有配置错误共用 `INVALID_CONFIG`,`'Invalid task ID'` 也不指明是哪个任务条目。测试用正则匹配 message 来验证(`tests/validation.test.ts:9-18`)。
   - **Impact**: 第 1 条要求“识别”重复 ID、任务与缺失依赖、非法设置项。目前靠 message 能满足,但调用方只能解析字符串才能拿到这些值,属于诊断层面的小偏差。

COUNTS: H=0 M=1 L=2
