---
name: tune-coding-readability
description: Tunes coding style and user instructions to make a model's code more readable. Use when asked to improve a model's code readability on a benchmark task.
---

Improve the readability of `<TARGET_MODEL>`'s code on `<TASK_PATH>` until it matches or exceeds `<REFERENCE_MODEL>`'s. Every step follows these rules:

1. Never modify the task spec shared among candidates.
2. Change a single variable in each experiment, and build only on accepted changes.
3. Run experiments in parallel, each in an isolated environment that provides only its own coding style and user instructions.
4. Accept an experiment only when both the agent and the user agree after reading its generated code directly.
5. Do not commit coding style or user instruction changes until the user has reviewed and approved the diff.

## Input

| Name | Description | Default |
|---|---|---|
| `<TARGET_MODEL>` | Model whose code readability is being improved | |
| `<REFERENCE_MODEL>` | Model whose code readability is the target bar | |
| `<TASK_PATH>` | Benchmark task path containing both candidates' code | |
| `<RULES_REPO>` | Repository holding coding style and user instructions | `dot/` |
| `<WORKTREE>` | Worktree name in `<RULES_REPO>` for migrated changes | `tune-coding-readability` |

## Steps

### Audit readability rules

Open one dedicated interrogation session running `<REFERENCE_MODEL>` and another running `<TARGET_MODEL>`. Never interrogate in the current session, even if it runs `<REFERENCE_MODEL>`. Take both models through the questions below, asking directly rather than inferring their rules. Sort every table by descending priority.

Ask the model to list the rules it follows to write readable code in a table. Its `Source` column classifies each rule as `Model`, `User instructions`, `Coding style`, or `Other` with the exact source named.

Ask what `Model`, `User instructions`, and `Coding style` refer to in its own context. Verify that every attribution is fully accurate against its actual injected instructions.

Ask it to list its default coding tendencies as rules in a second table, and filter the readability rules into a separate table.

Report `<TARGET_MODEL>`'s readability rules in a table.

### Diagnose root causes

Review both models' code under `<TASK_PATH>`. Continue questioning `<TARGET_MODEL>` in its interrogation session to determine which of its default rules, about readability or anything else, make its code less readable.

Report the root causes to the user. Wait for their review and further instructions before experimenting.

### Experiment with coding style

Start a new `<TARGET_MODEL>` task for each experiment on `Coding style`. Skip the repository's existing `reviews/` checks.

Report your review of each experiment's code. Open the code from all experiments in one VS Code workspace for the user to review.

### Experiment with user instructions

Repeat the previous stage on the `WRITING HIGH-QUALITY CODE` section of `User instructions`, starting from the accepted `Coding style` changes.

### Migrate accepted rules

Migrate only the accepted changes into `<RULES_REPO>`, using worktree `<WORKTREE>`.

Put the coding style rules under an uppercase `# CODING STYLE` heading, split into subsections ordered by priority.

Open `<RULES_REPO>` in a new VS Code window for the user to review the diff.
