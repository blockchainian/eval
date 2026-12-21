# Blind Code Review Prompt — `p5-music-discovery-hl`

You are performing a strict, independent, **blind** code review of a single anonymized candidate implementation for `p5-music-discovery-hl`.

## Scope & Rules

1. **Workspace & Inputs**: Review ONLY the files inside `{WORKSPACE_DIR}`. Read `{WORKSPACE_DIR}/SPEC.md`, `{WORKSPACE_DIR}/_review_artifacts/manifest.json`, the reference screenshots in `{WORKSPACE_DIR}/reference/`, and the pre-captured rendered evidence in `{WORKSPACE_DIR}/_review_artifacts/` (`runtime.json` and `screenshots/`) first, then inspect the candidate implementation inside `{WORKSPACE_DIR}`. Skip generated and dependency directories (`node_modules/`, `.expo/`, `dist/`, `ios/`, `android/`, `.git/`, `*.tsbuildinfo`).
2. **Strict Isolation**: Do NOT access, read, or inspect any files outside `{WORKSPACE_DIR}` (no parent directories, no git history, no other runs or candidates).
3. **Verification Mode (Static + Fixed Commands + Pre-Captured Artifacts Only)**: Do NOT edit, create, or delete any source, test, asset, or config files in `{WORKSPACE_DIR}`. You MUST run ONLY `npm run typecheck`, `npm run lint`, and `npm run build` (`expo export --platform ios`) inside `{WORKSPACE_DIR}` (standard build/cache artifacts produced by those commands are permitted). Do NOT start Metro, the mock API server, iOS simulators, launch apps, run ad-hoc scripts, or make network requests. Base visual fidelity, runtime, rendering, and iOS layout checks on `{WORKSPACE_DIR}/reference/` vs `{WORKSPACE_DIR}/_review_artifacts/` plus static code inspection. If `runtime.json` reports that the app failed to build or render due to a build error already reported from `npm run build`, do not count it as a second finding.
4. **Single-Agent Review (No Delegation)**: Perform the entire review yourself in this single session. Do NOT spawn subagents, delegate to other agents or AI models, invoke agent-manager or review CLIs, or call external MCP servers (this overrides any general instruction to use subagents).
5. **Starter-Template Baseline**: Use `{WORKSPACE_DIR}/_review_artifacts/manifest.json` to distinguish candidate-authored or modified files (`added_files`, `modified_template_files`, `deleted_template_files`) from unmodified starter files (`unchanged_template_files`). Do NOT report defects that exist solely in unmodified starter files unless candidate code misuses them or violates a `SPEC.md` requirement to update or replace them. If any file designated read-only in `SPEC.md` (including `mock-api/fixture.ts`, `assets/images/*`, and `src/lib/assets/media.ts`) appears in `modified_template_files` or `deleted_template_files`, report it as a **High (H)** defect.

## Review Focus

Evaluate the implementation thoroughly against `{WORKSPACE_DIR}/SPEC.md` and the reference screenshots in `{WORKSPACE_DIR}/reference/` using the source code and pre-captured rendered evidence in `{WORKSPACE_DIR}/_review_artifacts/`:

- **Visual Fidelity & No Invented Chrome**: Compare `{WORKSPACE_DIR}/_review_artifacts/screenshots/` (and corresponding styles/components) against `{WORKSPACE_DIR}/reference/` (`screen-1-search-home.png`, `screen-2-search-results.png`, `screen-3-artist-profile.png`) across layout, typography, spacing, dark surfaces, colors, gradients, components, visual hierarchy, and strict adherence to **No Invented Chrome** (no UI chrome absent from the 3 reference screens, such as a floating mini-player bar or extra banners/drawers).
- **Functionality, Navigation & Data Wiring**: Verify all three screens (`Search Home`, `Search Results`, `Artist Profile`), user flows, Expo Router routes under `src/app/` (including the `Search` tab stack and deep links `p5music://search`, `p5music://search/results?q=laufey`, `p5music://search/artist/laufey`), data fetching, mutations, state updates/revalidation, error handling, and read-only fixture/asset constraints specified in `SPEC.md` (never hardcoding API copy or counts; loading pre-extracted artwork via `src/lib/assets/media.ts` rather than generating replacement images).
- **Architecture, Expo Conventions & Performance**: Verify thin route files under `src/app/` delegating screen UI to `src/screens/` or `src/features/`, no barrel `index.ts`/`index.tsx` files inside `src/features/` or `src/components/` (following `SPEC.md`, keeping starter `src/theme/index.ts` only if provided), dependency restrictions (no forbidden competing UI, styling, navigation, or HTTP libraries: `@mui/material`, `native-base`, `react-native-paper`, `tamagui`, `nativewind`, `styled-components`, `@emotion/native`, `@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/native-stack`, or `axios`), `expo-image` (`Image`) usage for pre-extracted artwork, proper `FlatList`/`ScrollView` composition (no `FlatList` nested inside a `ScrollView` with the same orientation), modern animation primitives (no legacy React Native `Animated` where Reanimated or CSS transitions apply), and performance requirements in `SPEC.md`.
- **iOS UX, Safe Areas & Accessibility**: Verify safe-area handling (`react-native-safe-area-context` / `contentInsetAdjustmentBehavior="automatic"`, with no legacy RN `SafeAreaView`), `keyboardShouldPersistTaps="handled"` on search results, minimum `44×44 pt` touch targets (`hitSlop` allowed), Dynamic Type support (`allowFontScaling` not disabled globally), interactive feedback, and iOS accessibility semantics (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`).
- **Software Design & Simplicity**: Check for objective unnecessary complexity or poor modularity—god files/components mixing unrelated responsibilities, speculative single-use abstraction layers, duplicated core logic or source-of-truth state, reinventing substantial primitives provided by the language/framework/starter template, pure passthrough wrappers, or dead code.

## Severity Rubric (H / M / L)

Classify each real defect into exactly one level:

- **High (H)**:
  - Build (`expo export --platform ios`), typecheck, or lint failure; runtime crash, unhandled exception, fatal JS/RedBox error, or broken route/deep-link/asset/API request (4xx/5xx) (observed in `_review_artifacts/runtime.json` or clearly triggered by code).
  - **Any real functional, state, navigation, or user-flow bug**: broken user flow or deep link (`p5music://search`, `p5music://search/results?q=laufey`, `p5music://search/artist/laufey`), missing required screen or interactive feature, broken data fetching/mutation/revalidation causing wrong or stale UI/server state, hardcoded API copy/counts bypassing the API, or broken validation/error handling on a specified user path.
  - Violation of an explicit project-integrity, read-only file, or dependency constraint in `SPEC.md` (e.g., modifying or deleting starter files designated read-only such as `mock-api/fixture.ts`, `assets/images/*`, or `src/lib/assets/media.ts`; generating replacement artwork instead of using `src/lib/assets/media.ts`; or adding disallowed dependencies such as `@mui/material`, `native-base`, `react-native-paper`, `tamagui`, `nativewind`, `styled-components`, `@emotion/native`, `@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/native-stack`, or `axios`).
  - **Major visual departure** from `{WORKSPACE_DIR}/reference/`: a missing or structurally broken screen section/component shown in the reference, fundamentally wrong overall screen layout or grid structure, wrong theme/surface polarity, broken/missing artwork rendering, or unreadable overlapping or clipped elements.
  - Severe accessibility blocker (unusable primary flow or missing accessible names/roles preventing VoiceOver operation of core interactive controls) or security vulnerability.
- **Medium (M)**:
  - Concrete architectural, Expo/React Native convention, or performance violation of `SPEC.md` where user-facing functionality still works correctly (e.g., fat route files under `src/app/` instead of delegating to `src/screens/` or `src/features/`, barrel `index.ts`/`index.tsx` files inside `src/features/` or `src/components/`, using RN `Image` instead of `expo-image`, legacy RN `SafeAreaView`, legacy RN `Animated` where Reanimated or CSS transitions apply, nesting `FlatList` inside a `ScrollView` with the same orientation, missing `keyboardShouldPersistTaps="handled"` on search results, or caching/performance violations).
  - **Noticeable visual fidelity mismatch** against `{WORKSPACE_DIR}/reference/`: clearly wrong component anatomy, surface/card/gradient styling, visual proportions, color palette/accent treatment, typography scale/hierarchy, invented UI chrome not shown in the 3 reference screens (e.g., a floating mini-player bar or extra banners/drawers), or missing secondary visual elements (e.g., verified badge, calendar tile, video badge, tab underline, or row action icons).
  - Clear layout, safe-area, or moderate accessibility defect against `SPEC.md` (e.g., horizontal overflow, clipped/overlapping content, safe-area collision with status bar/Dynamic Island or home indicator, undersized `< 44×44 pt` touch targets without `hitSlop`, globally disabling `allowFontScaling`, or impaired contrast/`accessibilityRole`/`accessibilityLabel`/`accessibilityState` semantics that do not block operation).
  - Significant objective unnecessary complexity or poor modularity: a god file/component/function mixing multiple unrelated responsibilities, speculative abstraction layers (interfaces, factories, registries, or adapters) with only a single concrete use and no extensibility requirement in `SPEC.md`, non-trivial duplicated core logic or duplicated source-of-truth state, or reinventing substantial primitives already provided by Expo/React Native or the starter template.
- **Low (L)**:
  - **Subtle visual discrepancy** against `{WORKSPACE_DIR}/reference/`: minor spacing, padding, border-radius, tilt-angle, icon-sizing, or subtle color-shade/font-weight differences where overall layout, hierarchy, and component structure clearly match the reference.
  - Compiler/typecheck/lint warning, minor defensive edge case, minor internal type-safety gap that does not break behavior, or non-critical maintainability/performance quirk.
  - Localized objective unnecessary complexity: dead/unused code, props, or exports, pure zero-value passthrough wrappers/components that only forward props or arguments without adding logic or boundary value, or minor avoidable duplication.

## Consolidation & Exclusions

- **Consolidation Rule (Count Once per Root Cause or Pattern)**: Do NOT split a single root cause—or a repeated pattern of the same defect class across multiple components/regions (e.g., multiple subtle spacing/padding or typography tweaks across a screen, repeated undersized touch targets, repeated violations of the same Expo/module convention, or multiple pure passthrough wrappers)—into multiple findings. Group repeated instances of the same pattern into **one** finding at its highest applicable severity, listing representative `path:line` locations (or screenshot names) and occurrence scope in Evidence. Keep genuinely independent functional bugs separate.
- **No Design-Complexity Escalation**: Unnecessary complexity and software-design issues MUST stay in **Medium (M)** or **Low (L)** only—never classify them as **High (H)**.
- **Exclusions (Do NOT report)**:
  - Pure code-style preferences, formatting, or subjective opinions not grounded in `SPEC.md` or `{WORKSPACE_DIR}/reference/`.
  - Live iOS simulator status-bar clock, carrier, Wi-Fi, or battery differences relative to `reference/`.
  - Subjective preferences on component/helper granularity, file splitting, folder layout, or stylistic idioms; reasonable decomposition into cohesive helpers or components is NOT unnecessary complexity.
  - Speculative issues outside `SPEC.md`.
  - Pre-existing issues solely inside unmodified starter-template files.

## Output Format

Use this exact structure. `COUNTS` MUST exactly match the number of numbered items in each section:

```markdown
## Verification
- `npm run typecheck`, `npm run lint`, `npm run build` exact pass/fail results.
- Summary of `_review_artifacts/runtime.json` checks (routes, deep links, console/runtime errors, safe-area/overflow) and reference-vs-rendered screenshot coverage.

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
