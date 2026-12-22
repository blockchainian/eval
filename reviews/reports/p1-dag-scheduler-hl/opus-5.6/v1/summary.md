# 评审汇总：p1-dag-scheduler-hl / opus-5.6 (v1)

- **去重校准后问题数**：`0/1/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Ready queue uses binary search with `Array.prototype.splice`/`shift`, causing O(n²) element shifts on wide graphs declared in descending ID order (astra)

## Low

1. Same-tick `reject()` followed synchronously by `abort()` classifies the rejected task as `cancelled` instead of `failed` (astra)
2. Shallow spread `{ ...definition.retry }` drops prototype getters on class-instance retry policies (astra)
3. `copyDefinition` lazy-reads `definition.run` instead of snapshotting and validating it at construction time (astra, fable)
4. Cancelling inside a `start` listener leaves an emitted `start` event without invoking the task (fable)
5. Null-prototype `dependencyOutputs` and `outcomes` objects are typed as standard `Record` (fable)
6. Unrelated-branch isolation test evaluates `c` before the unrelated task runs (astra)
7. Retry-delay cancellation tests do not explicitly assert bounded elapsed time (astra)
