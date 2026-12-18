## Verification

- `npm run typecheck && npm test` 退出码为 0。`tsc --noEmit` 通过。Node 测试共 28 项，分 10 个套件，28 项通过，失败、取消、跳过和待办均为 0。

## Findings

### High

1. **同步成功与同步失败的完成顺序会颠倒** (`src/execute.ts:48`)
   - **Evidence**: 在 `continue-on-error` 下，两个无依赖任务按 `a`、`b` 启动。若 `a.run` 同步返回，`await` 会把成功记录推迟到微任务。若 `b.run` 随后同步抛错，`catch` 会立刻调用 `finish`，依次记录 `b`、`a`。`src/scheduler.ts:83` 按收到 `finish` 的顺序写入 `completionOrder`。
   - **Impact**: `SPEC.md:37`–`38` 要求按任务达到成功或失败的时间排序。这里 `a` 已经正常返回，之后 `b` 才开始并抛错，摘要却给出 `['b', 'a']`。

2. **启动通知内触发取消后仍会调用任务** (`src/execute.ts:42`)
   - **Evidence**: 循环先检查 `signal.aborted`，再增加尝试次数并同步发出 `start`。如果订阅者收到通知时取消本次运行，第 48 行仍会调用尚未进入的 `task.run`。同一条路径也会调用已经取消的重试尝试。
   - **Impact**: 违反 `SPEC.md:46` 和 `55`–`58` 的取消要求。原本尚未调用的任务会在取消后执行副作用，并可能以 1 次尝试成功结束。

3. **订阅回调抛错会中断失败处理** (`src/scheduler.ts:36`)
   - **Evidence**: `emit` 直接调用订阅者。`finish` 在 `src/scheduler.ts:88` 先发出完成通知，到第 95 行才触发 fail-fast 取消。若订阅者处理失败通知时抛错，`executeTask` 的 Promise 会被拒绝，`dispatch` 在第 145 行随即拒绝整个运行。失败任务占用的并发名额也没有释放。若同时运行的另一个任务稍后完成，它仍会调用 `fillSlots`，此时信号未取消，队列里还有任务可启动。
   - **Impact**: 违反 `SPEC.md:49`–`51` 和 `60`–`64`。一次通知回调异常就能阻止取消、漏发通知，并使运行在仍有任务执行时提前拒绝。排队任务也可能在运行返回后才开始。

4. **重试等待依赖可被拦截的取消事件** (`src/execute.ts:16`)
   - **Evidence**: `waitForRetry` 只有通过第 27 行注册的 `abort` 回调才能立即结束等待。任务拿到的是同一个信号。若任务在失败前注册了一个调用 `event.stopImmediatePropagation()` 的 `abort` 监听器，该监听器会先执行，重试等待只能等定时器回调再看到 `signal.aborted`。
   - **Impact**: `SPEC.md:46` 和 `58` 要求立即中止重试等待，再完成取消。此时取消已生效，运行仍会被当前定时器阻塞，最长可达约 24.9 天。

5. **合法的大重试次数可能永远耗不尽** (`src/execute.ts:43`)
   - **Evidence**: `src/graph.ts:83` 接受 `maxRetries: 2 ** 53`，它是有限非负整数。`attempts` 使用 `number`，到达 `2 ** 53` 后再执行 `++attempts` 仍得到 `2 ** 53`。第 53 行的 `attempt > maxRetries` 因此一直为假。
   - **Impact**: 持续失败的任务会重复同一个尝试编号，耗不尽重试次数，也不会进入失败终态，违反 `SPEC.md:37` 和 `45`。

### Medium

None.

### Low

1. **成功输出在运行期间被重复记录** (`src/scheduler.ts:54`)
   - **Evidence**: `results` 已按 ID 保存含 `output` 的成功结果，第 91 行又把相同值写入 `outputs`。第 105 行读取依赖输出，第 122 行计算整体成功，两处所需的信息都可以从结果记录得到。
   - **Impact**: 每个成功任务都多占一个 Map 条目，运行过程还要维护两份成功状态。

COUNTS: H=5 M=0 L=1
