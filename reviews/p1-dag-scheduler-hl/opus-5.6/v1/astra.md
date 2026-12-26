实际执行 `npm run typecheck && npm test` 成功，49 个测试全部通过。但默认并发下，同步失败后仍会启动其他就绪任务，违反 fail-fast 的明确行为要求。

Full review comments:

- [P1] 同步抛错且重试耗尽时立即停止派发任务 — src/graph-run.ts:279-284
  `invokeTask` 将同步异常转换为 `Promise.reject`，导致 `#runTask` 延迟到下一次微任务才处理失败。默认并发下，若两个独立任务 `a`、`b` 均已就绪，`a` 同步抛错且没有重试机会，`#startReadyTasks` 仍会调用 `b`，甚至可能产生不可撤销的副作用。这违反了 `SPEC.md:49-50` 要求的立即取消及未启动任务零调用。应在继续派发前处理同步异常，并补充并发大于 1 的回归测试；现有 `tests/execution.test.ts:346-370` 仅验证了串行场景。

- [P3] 补充空字符串 ID 和非整数重试次数的校验测试 — tests/graph.test.ts:42-48
  当前配置校验测试仅覆盖纯空白 ID，重试次数则覆盖缺失、负数和无穷大，未验证空字符串 ID 和非整数 `maxRetries`。这两个边界均由 `SPEC.md:18-21` 明确约束，尤其是将重试次数校验误改为仅检查有限非负数时，现有测试仍会通过。建议补充这两种输入并断言对应的 `setting`。
