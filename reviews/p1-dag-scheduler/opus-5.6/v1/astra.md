## Verification

- `npm run typecheck` 通过，退出码 0。
- `npm test` 通过，16 个套件，64 个测试全部通过，0 失败、0 跳过。
- 已检查清单中的全部候选源码和测试，未发现受保护文件改动或外部依赖。以下缺陷均来自静态分析。

## Findings

### High

1. **同步失败后仍会启动新任务** (`src/scheduler.ts:189-204`)
   - **Evidence**: `#startReadyTasks()` 不等待 `#runTask()`，而后者通过 `await #runAttempts()` 延后处理失败。默认并发下，独立任务 `a` 同步抛错且没有重试时，循环仍会调用 `b.run()`，之后才在第 275–278 行触发取消。
   - **Impact**: 违反 fail-fast 要求。失败发生时尚未执行的任务可能产生副作用，也无法保证其结果为 `cancelled`、`attempts: 0`。

2. **同步成功和同步失败的结算顺序颠倒** (`src/scheduler.ts:204-212`)
   - **Evidence**: 第 228–240 行中，同步返回值需要经过 `await` 才能生成成功结果，同步异常则直接进入 `catch` 并返回失败结果。两个独立任务依次同步成功 `a`、同步失败 `b` 时，`b` 的外层完成处理会先执行。
   - **Impact**: `RunSummary.order` 和完成事件会记录为 `['b', 'a']`，违反按实际结算时间排序的要求。

3. **开始事件中取消后仍会调用任务** (`src/scheduler.ts:225-233`)
   - **Evidence**: `task:start` 的同步监听器可以触发外部取消。第 191 行已将任务标记为 `started`，第 298 行因此不会取消它。监听器返回后，调度器未重新检查信号便调用 `task.run()`。
   - **Impact**: 尚未调用的任务会在取消后执行，甚至可能返回 `succeeded`。重试开始事件也存在同样的问题。

4. **复制重试策略时会丢失合法配置** (`src/scheduler.ts:51`)
   - **Evidence**: `{ ...task.retry }` 只复制自身可枚举属性。通过类原型 getter 提供 `maxRetries` 的对象符合 `RetryPolicy`，也能通过注册时的校验，但复制后该字段消失。随后 `topologicalSort()` 再次校验时会抛出 `InvalidConfigError`。同样提供的 `delayMs` 则会被静默丢弃。
   - **Impact**: 合法任务可能无法执行，或未按指定间隔重试，违反公开类型和重试策略契约。

5. **空重试策略抛出错误类型不符** (`src/task-config.ts:11-15`)
   - **Evidence**: 校验仅排除 `undefined`，运行时传入 `retry: null` 会在解构时抛出原生 `TypeError`。`validateGraph()` 和 `addTask()` 共用这段逻辑。
   - **Impact**: 无效重试配置没有按要求抛出 `InvalidConfigError` 并提供 `field: 'retry'`。

6. **普通事件监听器可阻断取消传播** (`src/scheduler.ts:156-161`)
   - **Evidence**: 外部信号通过普通 `abort` 监听器转发。先注册的监听器调用 `stopImmediatePropagation()` 后，调度器收不到取消事件，且第 184–185 行只检查内部信号。`src/retry-delay.ts:27` 的重试等待也依赖同样的普通监听器。
   - **Impact**: 外部信号已经取消时仍可能启动后续任务，或无法立即结束重试等待，违反外部取消和重试取消要求。

### Medium

1. **每次运行重复构建和遍历依赖图** (`src/graph.ts:35-62`)
   - **Evidence**: `topologicalSort()` 已构建反向依赖、入度表和就绪堆，并完成一次拓扑遍历。`src/scheduler.ts:139-152` 又根据排序结果重建同样的依赖关系、入度和就绪堆，第 260–267 行再次执行入度递减及入队逻辑。
   - **Impact**: 每次运行都承担额外的完整拓扑排序和图结构分配，两处独立维护相同的核心调度逻辑，增加了维护成本。

### Low

None.

COUNTS: H=6 M=1 L=0
