## Verification
- `npm run typecheck && npm test` 退出码为 0。类型检查通过，5 个测试套件、25 个测试全部通过，0 失败、0 跳过。
- 清单中没有删除的模板文件，唯一修改的模板文件是 `src/index.ts`，符合规格要求。

## Findings

### High
1. **异步任务的结算顺序和失败状态可能出错** (`src/run.ts:88-108`)
   - **Evidence**: 同步返回和抛错会立即处理，Promise 则经过 `await` 后才处理。假设并发任务 `a` 返回一个 Promise，`b` 在执行期间先兑现该 Promise，再同步返回，最终 `order` 为 `['b', 'a']`。如果 `b` 先拒绝该 Promise 再同步抛错，默认模式下还会先触发内部取消，导致 `a` 在第 94 行被判为 `cancelled`。
   - **Impact**: 违反 `SPEC.md:164` 的实际结算顺序要求，以及 `SPEC.md:188-192` 对失败和取消的区分。取消前已经拒绝的任务可能丢失失败结果。

2. **注册任务时丢失了原始方法的 `this`** (`src/scheduler.ts:30-38`, `src/run.ts:88`)
   - **Evidence**: `addTask` 提取 `run` 后放入新对象，执行时以该对象作为方法接收者。合法的任务类实例如果在 `run()` 中读取自身的私有字段，执行时会抛出 `TypeError`。读取普通实例字段也可能得到 `undefined`。
   - **Impact**: 符合 `TaskDefinition` 接口的任务可能执行失败或返回错误结果，违反 `SPEC.md:83-88`、`SPEC.md:174-175` 的任务执行和依赖结果契约。

3. **任务的取消监听器可以阻断重试等待的立即取消** (`src/run.ts:26-27`, `src/run.ts:88-100`)
   - **Evidence**: 任务可以在首次执行时向 `ctx.signal` 注册调用 `event.stopImmediatePropagation()` 的取消监听器，然后抛错进入重试等待。`waitForRetry` 随后注册的普通监听器将收不到取消事件，定时器只能等到原定延迟结束。此时 `active` 仍大于零，调度器无法结束。
   - **Impact**: 违反 `SPEC.md:183` 的立即取消要求。重试延迟很长时，外部取消和 fail-fast 都可能长时间无法完成。

### Medium
None.

### Low
1. **缺少 `run(signal)` 传入预取消信号的测试** (`tests/scheduler.test.ts:368-385`)
   - **Evidence**: 预取消测试只让构造器信号提前取消，传给 `run()` 的信号仍然有效。第 387-422 行虽然分别测试了两个信号来源，但只覆盖运行途中取消。
   - **Impact**: `SPEC.md:218` 要求覆盖两个信号来源的预取消和运行途中取消。现有测试无法发现仅忽略 `run(signal)` 初始取消状态的回归。

COUNTS: H=3 M=0 L=1
