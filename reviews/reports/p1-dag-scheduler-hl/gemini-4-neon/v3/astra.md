## Verification
- `npm run typecheck`：通过，退出码 0。
- `npm test`：通过，15 个测试套件，36 个测试全部通过，0 失败，0 跳过。
- 清单确认仅修改了模板中的 `src/index.ts`，未删除模板文件，未引入外部依赖。以下问题均来自静态审查。

## Findings

### High

1. **同步成功和同步失败的完成顺序颠倒** (`src/execution.ts:267`)
   - **Evidence**: `await task.run(context)` 会把同步返回值的处理推迟到微任务，但同步抛错会立即进入 `catch`。两个独立任务 `a` 同步返回、`b` 同步抛错时，第 325 行会先记录 `b`，再记录 `a`。
   - **Impact**: 违反 `SPEC.md:38,60-64`。实际完成顺序为 `a, b`，但 `completionOrder` 和完成通知都会变成 `b, a`。

2. **开始通知中取消仍会调用任务** (`src/execution.ts:253`)
   - **Evidence**: 第 370–373 行提前将任务标为运行中。若 `taskStart` 监听器同步触发外部取消，第 185–193 行会跳过该任务，随后第 267 行仍然调用 `run`，没有再次检查取消状态。重试调用也走同一路径。
   - **Impact**: 违反 `SPEC.md:46,58`。尚未调用的任务或下一次重试仍会执行，可能产生额外副作用，甚至被记录为成功。

3. **取消前已经拒绝的 Promise 会被误判为取消** (`src/execution.ts:276`)
   - **Evidence**: 任务返回待定 Promise 后，调用方在同一轮同步代码中先执行 `reject(error)`，再执行 `controller.abort()`。拒绝处理要等到微任务执行，此时 `cancelled` 已为 `true`，第 276–282 行会丢弃原始错误。
   - **Impact**: 违反 `SPEC.md:37-38,51,58`。取消前已经失败的任务被记录为 `cancelled`，失败错误和完成顺序记录都丢失。

4. **取消通知发出时，运行中的任务仍看不到取消信号** (`src/execution.ts:184`)
   - **Evidence**: `cancelRun` 在第 185–193 行同步发出所有待执行任务的取消完成通知，直到第 196 行才触发内部信号。失败路径还会在第 325 行先发出失败通知，第 343 行才开始取消。
   - **Impact**: 违反 `SPEC.md:49,58,60`。监听器已经收到任务取消通知时，运行中的任务仍能观察到 `signal.aborted === false`。监听器执行耗时还会进一步推迟取消。

5. **合法的大额重试延迟会退化为约 1 毫秒** (`src/execution.ts:53`)
   - **Evidence**: `src/graph.ts:76-81` 接受任意有限非负延迟。执行时直接传给 Node.js 的 `setTimeout`，超过 `2147483647` 毫秒的值会被运行时调整为 1 毫秒。
   - **Impact**: 违反 `SPEC.md:18,46`。例如配置 30 天的重试延迟，任务却会几乎立即重试。

6. **任务方法接收到了调度器内部的共享对象** (`src/scheduler.ts:38`)
   - **Evidence**: 快照和 `src/graph.ts:209-214` 都只复制 `run` 引用，第 `src/execution.ts:267` 行随后以 `task.run(context)` 调用，`this` 指向缓存的 `NormalizedTask`。使用类私有字段的任务方法会抛错。返回 `this` 的任务还会把该内部对象暴露给调用方。
   - **Impact**: 违反 `SPEC.md:31,37`。合法的实例方法可能执行失败，调用方也可以通过上一次运行的输出改变后续运行使用的内部任务定义。

7. **超大重试次数会导致计数失真或无限重试** (`src/execution.ts:248`)
   - **Evidence**: `src/graph.ts:69` 使用 `Number.isInteger`，允许超过安全整数范围的有限整数。当 `maxRetries` 为 `2 ** 53` 时，加一已经无法精确表示。若上限更大，第 252 行的 `attempt += 1` 到达 `2 ** 53` 后不再增长，而第 285 行仍可能允许重试。
   - **Impact**: 违反 `SPEC.md:18,45`。合法配置下可能少执行一次重试，或在持续失败时无法耗尽重试次数。

### Medium

None.

### Low

1. **依赖视图会暴露继承属性** (`src/execution.ts:26`)
   - **Evidence**: 依赖视图使用普通对象 `{}`。即使没有声明 `constructor`、`toString` 或 `__proto__` 依赖，这些键仍能通过属性访问和 `in` 检查。`tests/execution-and-concurrency.test.ts:115-127` 只测试了声明这些特殊名称的情况。
   - **Impact**: `SPEC.md:34` 要求仅提供直接依赖输出。虽然没有泄露其他任务的实际输出，但按键判断依赖是否存在时会出现误判。

2. **取消组合及部分生命周期边界缺少断言** (`tests/cancellation-and-lifecycle.test.ts:12`)
   - **Evidence**: 第 13–147 行分别测试两种外部信号，没有在有效图上同时传入两个信号、分别触发其中一个。第 150–249 行验证了成功和取消的完成通知，但没有验证失败和跳过任务的完成通知及次数。
   - **Impact**: `SPEC.md:56,64,78-79` 的主要场景已有覆盖，但信号组合和部分终态通知发生回归时，现有测试可能仍然通过。

3. **存在不可达兜底分支和未使用的返回值** (`src/execution.ts:317`)
   - **Evidence**: 合法重试配置保证循环至少执行一次，所有 `break` 路径均已赋值 `finalOutcome`，第 317–323 行的兜底分支不可达。第 144–174 行的 `recordTerminalOutcome` 返回布尔值，但所有调用点都忽略该结果。
   - **Impact**: 增加了无效控制流和维护成本，也让任务终态的实际保证更难辨认。

COUNTS: H=7 M=0 L=3