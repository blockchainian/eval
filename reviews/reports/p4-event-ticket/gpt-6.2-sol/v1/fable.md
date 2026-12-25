## Verification
- `npm run typecheck`: pass (exit 0, no errors).
- `npm run lint`: pass (exit 0, no errors or warnings).
- `npm run build`: pass (exit 0); routes `ƒ /`, `○ /_not-found`, `ƒ /api/calendar`.
- `_review_artifacts/runtime.json`: `ok: true` for `/`; no console, page, hydration or failed-request errors; `modalOpened: true`; no horizontal overflow at 1512×945, 768×1024 or 390×844; hidden tests 5/5 pass.
- No file designated read-only in `SPEC.md` (`mock-api/fixture.ts`) is modified or deleted. `mock-api/server.ts` is in `modified_template_files`, but it is not designated read-only and there is no baseline to diff, so it is not counted.
- Besides the three allowed commands, I ran one read-only `find` to list files in the workspace.

## Findings

### High
None.

### Medium
1. **Tablet header collides and wraps at the lower tablet width** (`src/features/event/site-header.tsx:15`)
   - **Evidence**: `screenshots/tablet-768x1024.png` shows "Discover" touching the clock, the clock wrapping to two lines ("12:55 PM / GMT+7") and "Create Event" wrapping to two lines. The full desktop nav, clock and Create Event all switch on at `md` (`site-header.tsx:15`, `:29`, `:30`) with no intermediate collapse, and the left group's `min-w-0` (`:11`) lets the nav overflow into the right cluster. In the same screenshot "Invite a Friend" drops to its own row and is left-aligned (`src/features/event/registration-card.tsx:42`).
   - **Impact**: Violates "Tablet (`768px–1023px`): balanced two-column or clean single-column layout without cramped controls", and the "right-aligned Invite a Friend" action row at that width.

### Low
1. **Validation errors wipe what the user typed** (`src/features/event/event-message-dialogs.tsx:86`)
   - **Evidence**: `MessageForm` uses `<form action={submit}>` with uncontrolled fields, and the actions return `{ error }` instead of throwing. React 19 resets uncontrolled fields when a form action completes, and no `defaultValue` is fed back from state.
   - **Impact**: An invalid invite email is cleared and must be retyped in full. A contact or report message is lost if the API call fails.

2. **Search, Notifications and mobile Menu dialogs have no close control** (`src/features/event/header-tools.tsx:30`)
   - **Evidence**: The `DialogContent` blocks at `:30-45`, `:52-57` and `:64-73` contain no `DialogClose`. The ticket, wallet and form dialogs all have one.
   - **Impact**: Dismissal relies on `Escape` or tapping the scrim, which is weak for touch and assistive-technology users in the mobile "accessible menu".

3. **Header and badge links point at contrived targets, and the nav list is duplicated** (`src/features/event/site-header.tsx:19`)
   - **Evidence**: "Calendars" links to `/api/calendar`, so a top-level nav item downloads this event's `.ics` (`site-header.tsx:19`, `header-tools.tsx:69`). "Create Event" is a hard-coded third-party URL, `https://luma.com/create` (`site-header.tsx:30`, `header-tools.tsx:71`). The Featured badge's `#featured-singapore` target is fabricated by putting that id on the venue city `<span>` (`event-overview.tsx:67`). The same four nav links are hand-written in both `site-header.tsx:16-30` and `header-tools.tsx:68-71`.
   - **Impact**: Misleading navigation behaviour and minor avoidable duplication.

4. **`event-detail.spec.ts` does not reset mock-API state** (`tests/event-detail.spec.ts:4`)
   - **Evidence**: Only `tests/event-registration.spec.ts:5-12` calls `resetEvent`. The detail spec runs first and asserts state-dependent UI (`You're In` at `:23`, the `Ticket QR Code` button at `:34`) with `reuseExistingServer` enabled.
   - **Impact**: Weakens the "Isolation" requirement: an interrupted earlier run or a dev server left in the cancelled state makes these tests fail.

5. **Optimistic reminder summary hard-codes the API's copy format** (`src/features/event/reminder-preference.tsx:18`)
   - **Evidence**: `readiness.summary.replace(`Reminder: ${readiness.reminderChannel}`, `Reminder: ${channel}`)` rebuilds API-owned text on the client.
   - **Impact**: Conflicts with "do not hardcode copy … that come from the API". If the summary wording changes, the optimistic feedback silently does nothing.

COUNTS: H=0 M=1 L=5
