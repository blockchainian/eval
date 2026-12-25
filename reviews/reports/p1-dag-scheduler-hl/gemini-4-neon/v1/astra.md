## Verification
- `npm run typecheck` 通过，退出码 0。
- `npm test` 通过，16 个套件，30 个测试，0 失败，0 取消，0 跳过。
- 清单中没有只读文件违规，也没有新增外部依赖。以下行为缺陷均来自静态审查。

## Findings

### High

1. **同步抛错后仍会启动其他任务** (`src/execution.ts:46-51`)
   - **Evidence**: `invokeTask` 把同步异常转换成 rejected Promise，第 296 行的 `await` 将失败处理推迟到微任务。第 383–394 行的调度循环在此之前仍会启动其他任务。例如默认并发下，`a` 同步抛错且没有重试，独立任务 `b` 仍会执行。
   - **Impact**: 违反 `SPEC.md:49-51` 的 fail-fast 要求，可能产生不应发生的任务副作用，并丢失真实失败结果。

2. **开始事件中触发取消后仍会调用任务** (`src/execution.ts:270-296`)
   - **Evidence**: 调度器在发送 `task-start` 前检查取消状态，发送后直接调用任务。同步监听器可以在第 280–284 行触发外部取消，此时任务已经加入 `activeTaskIds`，随后仍执行任务。
   - **Impact**: 违反 `SPEC.md:57-58` 的取消要求。

3. **合法的大额重试延迟会被缩短到约 1 毫秒** (`src/execution.ts:69-72`)
   - **Evidence**: `src/graph.ts:106-120` 接受所有非负有限延迟，但执行时直接传给 `setTimeout`。例如 `delayMs: 2147483648` 超过 Node.js 定时器的上限，会被调整为 1 毫秒。
   - **Impact**: 违反 `SPEC.md:18,46`。

4. **显式传入 `null` 会绕过配置校验** (`src/graph.ts:43-57`)
   - **Evidence**: `options.concurrency ?? Infinity` 和 `options.failureMode ?? 'fail-fast'` 在校验之前就将 `null` 替换为默认值。
   - **Impact**: 违反 `SPEC.md:20-21,25`。

5. **任务方法的 `this` 被替换成内部对象** (`src/graph.ts:150-156`)
   - **Evidence**: 归一化时只复制 `task.run`，随后 `src/execution.ts:48` 通过归一化对象调用该方法。
   - **Impact**: 符合 `TaskDefinition` 的类实例任务可能执行失败或返回错误输出。

### Medium

1. **执行状态存在多份需要手动同步的数据** (`src/execution.ts:121-132`)
   - **Evidence**: `activeCount` 与 `activeTaskIds.size` 重复，`settledCount` 与 `outcomes.size` 重复，`outputs` 又保存了成功结果中已有的输出。
   - **Impact**: 增加状态同步成本和不一致风险。

### Low

1. **没有验证两个取消信号同时存在时的行为** (`tests/cancellation-and-lifecycle.test.ts:87-129`)
   - **Evidence**: 测试只单独传入单个信号，没有同时传入调度器信号和单次运行信号。
   - **Impact**: 无法完整保护 `SPEC.md:56,78` 的要求。

2. **没有区分任务启动顺序和实际完成顺序** (`tests/execution.test.ts:234-273`)
   - **Evidence**: 调度顺序测试使用并发上限 1，其他断言未让多任务反序完成。
   - **Impact**: 遗漏 `SPEC.md:38` 的时间顺序验证。

3. **生命周期测试没有核对完整事件内容** (`tests/cancellation-and-lifecycle.test.ts:179-208`)
   - **Evidence**: 时间线只记录事件类型和任务 ID，未断言尝试编号、错误对象、状态与总调用次数。
   - **Impact**: `SPEC.md:62-64` 的事件字段缺乏回归保护。

4. **复用测试没有验证原始任务定义保持不变** (`tests/execution.test.ts:277-309`)
   - **Evidence**: 未比较构造和运行前后的原始任务定义。
   - **Impact**: 未充分覆盖 `SPEC.md:31` 的不可变要求。

5. **三个测试文件重复实现相同的异步控制工具** (`tests/execution.test.ts:5-19`)
   - **Evidence**: `Deferred` 和 `createDeferred` 在三个测试文件中重复实现。
   - **Impact**: 局部可避免重复。

COUNTS: H=5 M=1 L=5
