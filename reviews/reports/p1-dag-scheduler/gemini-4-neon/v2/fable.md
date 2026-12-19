## Verification
- `npm run typecheck`：通过（exit 0，无报错）。
- `npm test`：通过（16 个测试、6 个 suite，全过，0 失败）。

## Findings

### High
None.

### Medium
None.

### Low
1. **监听器抛异常会搞坏运行状态** (`src/scheduler.ts:301`)
   - **Evidence**: `#emit`（381-385 行）直接调用监听器，没有隔离异常。成功路径的 `onTaskFinished` 在 `try` 里（301 行），`task:complete` 监听器一抛，就落进 308 行的 `catch`，被当成任务失败。结果是已成功的任务被重试，或再走一次 `onTaskFinished`：`activeCount` 被减两次，结果被改写成 `failed`，`order` 里重复，`task:complete` 发两次。297 行的 `task:start` 在 `try` 外，监听器一抛，`void executeTask(...)` 就成了未处理的 rejection，任务不会结算，`run()` 挂住。
   - **Impact**: SPEC 没规定监听器抛错怎么办，所以只算 Low。但它会破坏“`task:complete` 每个任务只发一次”和并发上限这两条。

2. **几条明确要求没有断言** (`tests/scheduler.test.ts:454`)
   - **Evidence**: 同一类缺口有四处：
     - fail-fast 测试（454-529 行）只看 `results`，没断言未启动任务发了 `task:complete`/`cancelled`。
     - continue-on-error 测试（531-581 行）没断言 `task:complete`/`skipped`。
     - 外部中途取消（626-675 行）只测了在跑任务 reject 变 `cancelled`，没测 resolve 变 `succeeded`。
     - 复用测试（724-752 行）只测了两次成功运行，没测失败或取消之后再跑。
   - **Impact**: 对应 SPEC 行为要求 5、6、7 和 “Reusable DagScheduler”。主路径都覆盖了，属于小缺口。

3. **局部重复和没用的代码** (`src/scheduler.ts:150`)
   - **Evidence**: 
     - `run()` 在 150-174 行又建了一遍入度表、下游表和就绪堆，跟 `topologicalSort`（`src/graph.ts:188-211`）是同一套逻辑。119 行调用 `topologicalSort` 得到的 `sortedIds` 只用来给取消事件排序。
     - `dispatch` 里 350-352 行的 `status !== 'pending'` 判断走不到：取消前先清了堆，被跳过的任务入度也到不了 0。
     - `compareLex`（`src/graph.ts:13`）被导出，但只在本模块内用。
   - **Impact**: 不影响行为，只是可以省掉的重复和死代码。

COUNTS: H=0 M=0 L=3
