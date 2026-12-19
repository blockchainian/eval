**要点**
- 实现符合规格，没发现 P0/P1 问题。
- 类型检查通过，35 个测试全过，0 失败。
- 有 1 个 P2、3 个 P3，都不影响正常流程。

**验证结果**：`npm run typecheck && npm test` 退出码 0；`tsc --noEmit` 无报错；`tests 35 / pass 35 / fail 0 / cancelled 0 / skipped 0`。模板文件 `package.json`、`tsconfig.json`、`types/node-test.d.ts`、`SPEC.md` 都没动，也没加依赖。

**发现**

- [P2] 监听器抛错会让整次运行挂掉 — src/scheduler.ts:64-68, src/runner.ts:107-112, src/runner.ts:228-232, src/runner.ts:348
  - `emit` 直接同步调用监听器，没有隔离异常。
  - `task:start` 或 `task:complete` 的监听器一抛错，`runTask` 就以 rejection 结束，而它是用 `void runTask()` 启动的，没人接。
  - 结果是 Node 默认因未处理的 rejection 直接退出进程；如果装了 `unhandledRejection` 处理器，`run()` 就永远不 resolve，因为任务停在 `running`，或者下游依赖没被解锁。
  - 规格没定义监听器出错的语义，所以定 P2；这条是读代码推出来的，没实际跑。
  - 修法：在 `emit` 里对每个监听器做 try/catch，或者在 `runTask` 里接住异常并让 `run()` 以该错误 reject。

- [P3] 依赖视图继承了 `Object.prototype` — src/runner.ts:15-26
  - `deps` 是普通 `{}`，所以 `'toString' in ctx.dependencies` 为 true，`ctx.dependencies['constructor']` 会返回继承来的值。
  - 这和“只暴露直接依赖”不完全一致，不过只有任务 ID 恰好叫这些名字时才碰得到。
  - 修法：改用 `Object.create(null)` 或 `ReadonlyMap`。

- [P3] runner 里有一批走不到的防御代码 — src/runner.ts:87-88, 95-97, 155-157, 174-176, 218-225, 330-334, 342-344; src/graph.ts:38-48
  - `isDispatching`、`finished`、`settleTask` 的已结算判断、循环顶部的 abort 检查、出队后的 `pending` 检查，在现有调用路径下都不会触发。
  - `abort()` 前的 `aborted` 判断多余，因为 `abort()` 本身幂等。
  - `compareTaskIds` 和字符串的默认 `sort()` 等价。
  - 这些让约 300 行的 `executeGraph` 闭包更难读，建议删掉，或者只留一处“只结算一次”的保证。

- [P3] 测试有两处没真正断言 — tests/execution.test.ts:161-205, tests/lifecycle.test.ts:8-92
  - “不修改原始定义”的用例只是自己改了输入来验证快照，没有比较运行前后的原始任务定义。
  - “完成事件只发一次”只覆盖了 succeeded、failed、skipped，没覆盖 cancelled 路径，包括快速失败、外部取消和重试等待中取消。

**另外**：跑验证时我把输出重定向到了 `/tmp/review-v1-neon-verify.log`，这个文件在工作区外，工作区内 `git status` 是干净的。
