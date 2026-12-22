## Verification
- `npm run typecheck` (`tsc --noEmit`): **pass**, exit 0, no diagnostics.
- `npm test` (`node --test tests/*.test.ts`): **pass**, exit 0 — 59 tests, 18 suites, 59 pass, 0 fail, 0 skipped.
- Manifest check: only `src/index.ts` is a modified template file; `SPEC.md`, `package.json`, `tsconfig.json` and `types/node-test.d.ts` are unchanged. There are no external dependencies, and all relative imports carry `.ts` extensions.

## Findings

### High
None.

### Medium
None.

### Low
1. **Malformed non-string inputs escape as a raw `TypeError` instead of a validation error** (`src/errors.ts:20`, `src/task-graph.ts:54`, `src/task-graph.ts:69`)
   - **Evidence**: All cases are reachable only from untyped callers, and were found by static reading (not executed).
     - `buildTaskGraph` guards non-string IDs with `typeof id !== 'string'` (`task-graph.ts:55`) and passes the offending value to `new InvalidConfigurationError('id', …, id)`. The constructor formats it with `JSON.stringify(taskId)` (`errors.ts:20`), which throws for a BigInt ID such as `10n`, or an object ID that is circular or has a throwing `toJSON`. The intended `InvalidConfigurationError` is never created.
     - `const { id } = definition` (`task-graph.ts:54`) throws a bare `TypeError` for a `null`/`undefined` entry in the definitions array.
     - `new Set(definition.dependencies)` (`task-graph.ts:69`) throws a bare `TypeError` for a non-iterable value such as `5`. A string such as `'ab'` is silently split into dependencies `'a'` and `'b'`.
     - `InvalidConfigurationError.taskId` is typed `string | undefined` but can carry a non-string value (e.g. a number ID).
   - **Impact**: `SPEC.md` §1 requires an invalid task ID to be rejected as invalid configuration "identifying which setting is invalid". For these exotic inputs the caller gets an untyped `TypeError` with no `setting`, so `instanceof GraphValidationError` checks miss it. The dependency-shape cases are not explicitly constrained by `SPEC.md`.

COUNTS: H=0 M=0 L=1
