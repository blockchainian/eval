# 评审汇总：p1-dag-scheduler / gpt-6.3-astra (v2)

- **去重校准后问题数**：`0/0/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Synchronous return vs synchronous throw completion order reversal (astra)
2. Shallow task copy loses original `this` receiver when invoking `task.run` (astra)
3. Peak-concurrency test assertion is vacuous because only task `a` awaits across ticks (astra, fable)
4. In `fail-fast` mode, pending tasks emit `task:complete` (`cancelled`) before the failing task emits `failed` (fable)
