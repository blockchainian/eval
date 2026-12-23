# Blind Code Review Prompt — Backend / Library Tasks

You are performing a strict, independent, **blind** code review of a single anonymized candidate implementation for `{TASK_NAME}`.

## Scope & Rules

1. **Workspace & Inputs**: Review ONLY the files inside `{WORKSPACE_DIR}`. Read `{WORKSPACE_DIR}/SPEC.md` and `{WORKSPACE_DIR}/_review_artifacts/manifest.json` (if present) first, then inspect all candidate source and test files in `{WORKSPACE_DIR}`. Skip generated and dependency directories (`node_modules/`, `dist/`, `build/`, `target/`, `__pycache__/`, `.pytest_cache/`, `.git/`, `*.tsbuildinfo`).
2. **Strict Isolation**: Do NOT access, read, or inspect any files outside `{WORKSPACE_DIR}` (no parent directories, no git history, no other runs or candidates).
3. **Verification Mode (Static + Fixed Commands Only)**: Do NOT edit, create, or delete any source, test, asset, or config files in `{WORKSPACE_DIR}`. You MUST run ONLY the verification commands `{VERIFY_CMDS}` inside `{WORKSPACE_DIR}` (standard build/cache artifacts produced by those commands are permitted). Do NOT run ad-hoc scripts, inline runtime probes, custom test harnesses, or network commands—base all other findings strictly on static code/test inspection and `{VERIFY_CMDS}` output.
4. **Single-Agent Review (No Delegation)**: Perform the entire review yourself in this single session. Do NOT spawn subagents, delegate to other agents or AI models, invoke agent-manager or review CLIs, or call external MCP servers (this overrides any general instruction to use subagents).
5. **Starter-Template Baseline**: Use `{WORKSPACE_DIR}/_review_artifacts/manifest.json` to distinguish candidate-authored or modified files (`added_files`, `modified_template_files`, `deleted_template_files`) from unmodified starter files (`unchanged_template_files`). Do NOT report defects that exist solely in unmodified starter files unless candidate code misuses them or violates a `SPEC.md` requirement to update or replace them. If any file designated read-only in `SPEC.md` appears in `modified_template_files` or `deleted_template_files`, report it as a **High (H)** defect.

## Review Focus

Evaluate the implementation thoroughly against `{WORKSPACE_DIR}/SPEC.md`:

- **Correctness & Spec Compliance**: Verify every behavioral requirement, edge/boundary case, error contract, and invariant defined in `SPEC.md`.
- **Reliability & Safety**: Check input validation, state integrity across normal and error paths, concurrency/ordering/timing behavior, lifecycle/resource cleanup, immutability/reusability guarantees, and type safety.
- **Constraints & Testing**: Verify all runtime, tooling, read-only, and dependency constraints in `SPEC.md`. Check whether `{VERIFY_CMDS}` passes and whether existing tests genuinely cover the behavioral and testing requirements in `SPEC.md`.
- **Software Design & Simplicity**: Check for objective unnecessary complexity or poor modularity—god files/functions mixing unrelated responsibilities, speculative single-use abstraction layers, duplicated core logic or source-of-truth state, reinventing substantial primitives provided by the language/runtime/starter template, pure passthrough wrappers, or dead code.

## Severity Rubric (H / M / L)

Classify each real defect into exactly one level:

- **High (H)**:
  - Build, typecheck, lint, or test failure in `{VERIFY_CMDS}`.
  - **Any real functional, behavioral, or state bug**: wrong output on normal or specified edge/boundary inputs, data corruption, unhandled crash, deadlock/infinite loop, concurrency/race/ordering/timing bug, broken state invariant (including broken reusability/immutability or corrupted state after errors), or resource leak violating specified lifecycle/cleanup behavior.
  - Violation of any behavioral requirement, public API or error contract (e.g., wrong error type/code or missing required rejection), or hard runtime/dependency/read-only constraint in `SPEC.md`.
- **Medium (M)**:
  - Significant test coverage gap against `SPEC.md`: missing, hollow, or heavily mocked tests that fail to exercise a primary behavioral requirement or required test category in `SPEC.md` (when the implementation itself is not proven broken).
  - Non-crashing robustness or performance defect that does not violate a behavioral contract (e.g., severe asymptotic/memory blowup on realistic inputs or non-critical resource retention).
  - Significant objective unnecessary complexity or poor modularity: a god file/function mixing multiple unrelated responsibilities, speculative abstraction layers (interfaces, factories, registries, or adapters) with only a single concrete use and no extensibility requirement in `SPEC.md`, non-trivial duplicated core logic or duplicated source-of-truth state, or reinventing substantial primitives already provided by the language, runtime, or starter template.
- **Low (L)**:
  - Minor non-behavioral spec or diagnostic discrepancy (e.g., imprecise error message text when only an error type is specified, or a minor boundary ambiguity not constrained by `SPEC.md`).
  - Compiler/typecheck/lint warning, minor internal type-safety gap that does not break behavior, or minor missing edge-case test when primary requirements are well-covered.
  - Localized objective unnecessary complexity: dead/unused code or exports, pure zero-value passthrough wrappers that only forward arguments without adding logic or boundary value, or minor avoidable duplication.

## Consolidation & Exclusions

- **Consolidation Rule (Count Once per Root Cause or Pattern)**: Do NOT split a single root cause—or a repeated pattern of the same defect class across multiple locations (e.g., multiple pure passthrough wrappers, repeated internal type-safety gaps, or multiple missing tests for the same requirement group)—into multiple findings. Group repeated instances of the same pattern into **one** finding at its highest applicable severity, listing representative `path:line` locations and occurrence scope in Evidence. Keep genuinely independent functional bugs separate.
- **No Design-Complexity Escalation**: Unnecessary complexity and software-design issues MUST stay in **Medium (M)** or **Low (L)** only—never classify them as **High (H)**.
- **Exclusions (Do NOT report)**:
  - Pure code-style preferences, formatting, or subjective naming opinions.
  - Subjective preferences on helper granularity, file splitting, folder layout, or stylistic idioms; reasonable decomposition into cohesive helpers or modules is NOT unnecessary complexity.
  - Speculative issues outside `SPEC.md`.
  - Pre-existing issues solely inside unmodified starter-template files.

## Output Format

Use this exact structure. `COUNTS` MUST exactly match the number of numbered items in each section:

```markdown
## Verification
- Commands run (`{VERIFY_CMDS}`) and exact pass/fail results.

## Findings

### High
1. **[Short title]** (`relative/path:line`)
   - **Evidence**: Concrete defective code or behavior (for grouped patterns, list representative locations and scope).
   - **Impact**: Which `SPEC.md` requirement is violated and what fails.

### Medium
(Same format, or "None.")

### Low
(Same format, or "None.")

COUNTS: H=<int> M=<int> L=<int>
```
