# Blind Code Review Prompt — `p4-event-ticket-visual`

You are performing a strict, independent, **blind** code review of a single anonymized candidate implementation for `p4-event-ticket-visual`.

## Scope & Rules

1. **Workspace & Inputs**: Review ONLY the files inside `{WORKSPACE_DIR}`. Read `{WORKSPACE_DIR}/SPEC.md`, `{WORKSPACE_DIR}/_review_artifacts/manifest.json`, the reference screenshots in `{WORKSPACE_DIR}/reference/`, and the pre-captured rendered evidence in `{WORKSPACE_DIR}/_review_artifacts/` (`runtime.json` and `screenshots/`) first, then inspect the candidate implementation inside `{WORKSPACE_DIR}`. Skip generated and dependency directories (`node_modules/`, `.next/`, `dist/`, `build/`, `out/`, `.turbo/`, `.git/`, `*.tsbuildinfo`).
2. **Strict Isolation**: Do NOT access, read, or inspect any files outside `{WORKSPACE_DIR}` (no parent directories, no git history, no other runs or candidates).
3. **Verification Mode (Static + Fixed Commands + Pre-Captured Artifacts Only)**: Do NOT edit, create, or delete any source, test, asset, or config files in `{WORKSPACE_DIR}`. You MUST run ONLY `npm run typecheck`, `npm run lint`, and `npm run build` inside `{WORKSPACE_DIR}` (standard build/cache artifacts produced by those commands are permitted). Do NOT start dev or production servers, launch browsers, run ad-hoc scripts, or make network requests. Base visual fidelity, runtime, rendering, and responsive checks on `{WORKSPACE_DIR}/reference/` vs `{WORKSPACE_DIR}/_review_artifacts/` plus static code inspection. If `runtime.json` reports that the app failed to build or render due to a build error already reported from `npm run build`, do not count it as a second finding.
4. **Single-Agent Review (No Delegation)**: Perform the entire review yourself in this single session. Do NOT spawn subagents, delegate to other agents or AI models, invoke agent-manager or review CLIs, or call external MCP servers (this overrides any general instruction to use subagents).
5. **Starter-Template Baseline**: Use `{WORKSPACE_DIR}/_review_artifacts/manifest.json` to distinguish candidate-authored or modified files (`added_files`, `modified_template_files`, `deleted_template_files`) from unmodified starter files (`unchanged_template_files`). Do NOT report defects that exist solely in unmodified starter files unless candidate code misuses them or violates a `SPEC.md` requirement to update or replace them. If any file designated read-only in `SPEC.md` appears in `modified_template_files` or `deleted_template_files`, report it as a **High (H)** defect.

## Review Focus

Evaluate the implementation thoroughly against `{WORKSPACE_DIR}/SPEC.md` and the reference screenshots in `{WORKSPACE_DIR}/reference/` using the source code and pre-captured rendered evidence in `{WORKSPACE_DIR}/_review_artifacts/`:

- **Visual Fidelity**: Compare `{WORKSPACE_DIR}/_review_artifacts/screenshots/` (and corresponding styles/markup) against `{WORKSPACE_DIR}/reference/` across layout, typography, spacing, surfaces, colors, components, and visual hierarchy.
- **Functionality & Data Wiring**: Verify all screens, user flows, data fetching, mutations, state updates/revalidation, error handling, and read-only fixture/asset constraints specified in `SPEC.md`.
- **Architecture & Performance**: Verify framework boundaries, module/import organization, validation/revalidation patterns, dependency restrictions, media handling, and performance requirements in `SPEC.md`.
- **Responsiveness & Accessibility**: Verify responsive behavior across viewports, interactive feedback, and accessibility requirements in `SPEC.md`.
- **Software Design & Simplicity**: Check for objective unnecessary complexity or poor modularity—god files/components mixing unrelated responsibilities, speculative single-use abstraction layers, duplicated core logic or source-of-truth state, reinventing substantial primitives provided by the language/framework/starter template, pure passthrough wrappers, or dead code.

## Severity Rubric (H / M / L)

Classify each real defect into exactly one level:

- **High (H)**:
  - Build, typecheck, or lint failure; runtime crash, unhandled exception, broken route/asset request (4xx/5xx), or hydration error (observed in `_review_artifacts/runtime.json` or clearly triggered by code).
  - **Any real functional, state, or user-flow bug**: broken user flow, missing required screen or interactive feature, broken data fetching/mutation/revalidation causing wrong or stale UI/server state, or broken validation/error handling on a specified user path.
  - Violation of an explicit project-integrity, read-only file, or dependency constraint in `SPEC.md` (e.g., modifying or deleting starter files designated read-only, or adding disallowed dependencies).
  - **Major visual departure** from `{WORKSPACE_DIR}/reference/`: a missing or structurally broken page section/component shown in the reference, fundamentally wrong overall page layout or column/grid structure, wrong theme/surface polarity, broken/missing media rendering, or unreadable overlapping elements.
  - Severe accessibility blocker (keyboard-inaccessible primary flow or missing accessible names/roles preventing operation of core interactive controls) or security vulnerability.
- **Medium (M)**:
  - Concrete architectural, framework-convention, or performance violation of `SPEC.md` where user-facing functionality still works correctly (e.g., violating specified server/client boundaries, module/import organization rules, media/image handling rules, or caching/performance requirements).
  - **Noticeable visual fidelity mismatch** against `{WORKSPACE_DIR}/reference/`: clearly wrong component anatomy, surface/card styling, visual proportions, color palette/accent treatment, typography scale/hierarchy, or missing secondary visual elements (e.g., badges, dividers, metadata rows).
  - Clear layout, responsive, or moderate accessibility defect against `SPEC.md` (e.g., horizontal overflow on a target viewport, clipped/overlapping content, undersized interactive targets, or impaired focus/contrast/ARIA semantics that do not block operation).
  - Significant objective unnecessary complexity or poor modularity: a god file/component/function mixing multiple unrelated responsibilities, speculative abstraction layers (interfaces, factories, registries, or adapters) with only a single concrete use and no extensibility requirement in `SPEC.md`, non-trivial duplicated core logic or duplicated source-of-truth state, or reinventing substantial primitives already provided by the framework or starter template.
- **Low (L)**:
  - **Subtle visual discrepancy** against `{WORKSPACE_DIR}/reference/`: minor spacing, padding, border-radius, shadow, icon-sizing, or subtle color-shade/font-weight differences where overall layout, hierarchy, and component structure clearly match the reference.
  - Compiler/typecheck/lint warning, minor defensive edge case, minor internal type-safety gap that does not break behavior, or non-critical maintainability/performance quirk.
  - Localized objective unnecessary complexity: dead/unused code, props, or exports, pure zero-value passthrough wrappers/components that only forward props or arguments without adding logic or boundary value, or minor avoidable duplication.

## Consolidation & Exclusions

- **Consolidation Rule (Count Once per Root Cause or Pattern)**: Do NOT split a single root cause—or a repeated pattern of the same defect class across multiple components/regions (e.g., multiple subtle spacing/padding or typography tweaks across a screen, repeated undersized interactive targets, repeated violations of the same module/framework convention, or multiple pure passthrough wrappers)—into multiple findings. Group repeated instances of the same pattern into **one** finding at its highest applicable severity, listing representative `path:line` locations (or screenshot names) and occurrence scope in Evidence. Keep genuinely independent functional bugs separate.
- **No Design-Complexity Escalation**: Unnecessary complexity and software-design issues MUST stay in **Medium (M)** or **Low (L)** only—never classify them as **High (H)**.
- **Exclusions (Do NOT report)**:
  - Pure code-style preferences, formatting, or subjective opinions not grounded in `SPEC.md` or `{WORKSPACE_DIR}/reference/`.
  - Subjective preferences on component/helper granularity, file splitting, folder layout, or stylistic idioms; reasonable decomposition into cohesive helpers or components is NOT unnecessary complexity.
  - Speculative issues outside `SPEC.md`.
  - Pre-existing issues solely inside unmodified starter-template files.

## Output Format

Use this exact structure. `COUNTS` MUST exactly match the number of numbered items in each section:

```markdown
## Verification
- `npm run typecheck`, `npm run lint`, `npm run build` exact pass/fail results.
- Summary of `_review_artifacts/runtime.json` checks and reference-vs-rendered screenshot coverage.

## Findings

### High
1. **[Short title]** (`relative/path:line`)
   - **Evidence**: Concrete defective code, runtime telemetry, or reference-vs-rendered screenshot comparison (for grouped patterns, list representative locations and scope).
   - **Impact**: Which `SPEC.md` requirement or reference screenshot detail is violated and what fails.

### Medium
(Same format, or "None.")

### Low
(Same format, or "None.")

COUNTS: H=<int> M=<int> L=<int>
```
