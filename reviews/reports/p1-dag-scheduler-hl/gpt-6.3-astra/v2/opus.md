## Verification
- Ran `npm run typecheck && npm test` in `/tmp/opus-blind/c01`. Exit code was 0.
- `tsc --noEmit` passed with no diagnostics.
- `node --test tests/*.test.ts`: 28 tests in 10 suites, 28 pass, 0 fail, 0 cancelled, 0 skipped.

## Findings

### High
None.

### Medium
None.

### Low
1. **Validation details exist only in the error message** (`src/graph.ts:168`)
   - **Evidence**: `ValidationError` has one structured field, `cycle`. The duplicate ID (`graph.ts:168`), the unknown dependency's task and missing ID (`graph.ts:179`), and the name of the bad setting (`graph.ts:62,65,71,74,77,84,88`) appear only in `message`. The tests read them back with regexes (`tests/validation.test.ts:13-15`).
   - **Impact**: The SPEC says these errors must identify the task ID, the dependency ID or the bad setting. The message does name them, but code that wants those values has to parse the text. This is a diagnostic gap and does not change behavior.

2. **The dispatch queue's state is changed from outside the queue** (`src/scheduler.ts:65`)
   - **Evidence**: `DispatchQueue.pending` is a public mutable `Map` (`graph.ts:107`). `cancelPending` (`scheduler.ts:65-66`) and `skipDependents` (`scheduler.ts:75`) delete entries from it directly. The private `#ready` heap is not updated, so cancelled IDs stay in the heap. The run is still correct only because `fillSlots` checks `!signal.aborted` before every `take()` (`scheduler.ts:135`).
   - **Impact**: The queue's correctness rests on an invariant held by another module. No behavior breaks today, but `take()` could hand out an ID that was already cancelled if the abort guard were ever reordered.

COUNTS: H=0 M=0 L=2
