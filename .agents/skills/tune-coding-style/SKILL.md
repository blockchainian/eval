---
name: tune-coding-style
description: Tunes coding style and user instructions to make a model's code more readable. Use when asked to improve a model's code readability on a benchmark task.
---

Improve the readability of `<TARGET_MODEL>`'s code on `<TASK_PATH>` until it matches or exceeds `<REFERENCE_MODEL>`'s. Every step follows these rules:

1. Never modify the task spec shared among candidates.
2. Test each new rule change separately. Never combine undecided experiments. A new experiment may build on accepted changes.
3. Isolate parallel experiments so that no run reads another experiment's coding style or user instructions.
4. Accept an experiment only when both the agent and the user agree after reading the generated code directly.
5. Do not commit coding style or user instruction changes until the user has reviewed the diff and approved it.

## Input

| Name | Description | Default |
|---|---|---|
| `<TARGET_MODEL>` | Model whose code readability is being improved | |
| `<REFERENCE_MODEL>` | Model whose code readability is the target bar | |
| `<TASK_PATH>` | Benchmark task path containing both candidates' code | |
| `<RULES_REPO>` | Repository holding coding style and user instructions | `dot/` |
| `<WORKTREE>` | Worktree name in `<RULES_REPO>` for migrated changes | `tune-coding-style` |

## Steps

### Audit readability rules

List `<REFERENCE_MODEL>`'s rules for writing readable code in a table, sorted by descending priority. Add a `Source` column that classifies each rule as `Model`, `User instructions`, `Coding style`, or `Other`. Specify the source of each `Other` rule.

List `<REFERENCE_MODEL>`'s default coding tendencies as rules in a second table, sorted by descending priority. Then filter the readability rules into a separate table.

Ask `<TARGET_MODEL>` the same questions in a dedicated interrogation session. Report its readability rules in a table, sorted by descending priority.

### Diagnose root causes

Review both models' code under `<TASK_PATH>`. Continue questioning `<TARGET_MODEL>` in the same interrogation session to determine which of its default rules, about readability or anything else, make its code less readable.

Report the root causes to the user. Stop and wait for the user's review and further instructions before experimenting.

### Experiment with coding style

Start a new `<TARGET_MODEL>` task for each experiment on `Coding style`. Change a single variable in each experiment. Run the experiments in parallel, each in an isolated environment that provides only its own `Coding style` and `User instructions`.

Skip the repository's existing `reviews/` checks during experiments.

Judge each experiment by reading its generated code directly, and report the review results. Open the code from all experiments in one VS Code workspace so that the user can review it as the second judge.

Mark an experiment as accepted once both judges agree. Combine later experiments only with accepted changes.

### Experiment with user instructions

Repeat the same experiment and review process on the `WRITING HIGH-QUALITY CODE` section of `User instructions`. Build on the accepted `Coding style` changes.

### Migrate accepted rules

Migrate only the accepted `Coding style` and `User instructions` changes into `<RULES_REPO>`, using worktree `<WORKTREE>`.

Put the coding style rules under an uppercase `# CODING STYLE` heading. Split them into subsections ordered by priority.

Leave the changes uncommitted, and open `<RULES_REPO>` in a new VS Code window for the user to review.
