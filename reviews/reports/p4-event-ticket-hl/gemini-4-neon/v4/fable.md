## Verification
- `npm run typecheck`: pass (exit 0). `npm run lint`: pass (exit 0, no warnings). `npm run build`: pass (exit 0; routes `/`, `/_not-found`, `/api/calendar`).
- `_review_artifacts/runtime.json`: `errors` is empty, no horizontal overflow at 1440 / 834 / 390, and all 12 Playwright tests passed in the recorded run.
- Screenshot coverage: `desktop-1440.png` against `screen-1-event-detail.png`, `ticket-modal-1440.png` against `screen-2-ticket-modal.png`; `tablet-834.png` and `mobile-390.png` have no reference and were checked against `SPEC.md` only.
- Read-only `mock-api/fixture.ts` is unchanged, `package.json` has no new dependencies, and there are no barrel files.

## Findings

### High
None.

### Medium
1. **Ticket modal shows a "Close" pill over the QR frame** (`src/features/event-detail/components/ticket-modal.tsx:58`)
   - **Evidence**: The `sr-only focus-visible:not-sr-only` close button is the first tabbable element in the popup, so it takes focus on open. `ticket-modal-1440.png` shows a black "Close" pill overlapping the top-right corner of the dashed QR frame.
   - **Impact**: `screen-2-ticket-modal.png` has no such element; the pass card anatomy differs from the reference as soon as the modal opens.

2. **Several mobile controls are under the 44×44 px tap target** (`src/features/event-detail/components/event-header.tsx:81`)
   - **Evidence**: These controls have no `min-h-11` below 768px:
     - venue link `ARC 380` (`event-header.tsx:81-86`), about 20px tall
     - community name link (`event-sidebar-meta.tsx:39-43`), about 18px tall
     - the `Done` buttons in the contact and report success states (`event-meta-dialogs.tsx:113`, `:203`), default `h-9` = 36px
     - the invite email input (`invite-friend-dialog.tsx:104`), about 42px tall
   - **Impact**: Violates the `SPEC.md` rule that interactive controls have at least a `44×44 px` tap target below 768px.

3. **Contact and report dialogs are copy-pasted inside one component** (`src/features/event-detail/components/event-meta-dialogs.tsx:22`)
   - **Evidence**: `EventMetaDialogs` holds two full sets of state (`:23-33`), two open handlers (`:35-49`), two submit handlers (`:51-81`) and two near-identical ~90-line dialog trees (`:85-173`, `:175-264`). They differ only in copy, field id and action.
   - **Impact**: Non-trivial duplicated form-dialog logic, and one component owns two unrelated flows; any fix has to be made twice.

### Low
1. **Subtle visual differences from the reference** (`src/features/event-detail/components/event-cover.tsx:18`)
   - **Evidence**:
     - The cover glow sits at `-z-10` beneath the opaque page wrapper (`src/app/page.tsx:23`), so by static reasoning it never paints; only the small box shadow shows in `desktop-1440.png`.
     - The nav uses a fixed `lg:ml-[246px]` (`site-header.tsx:39`), so at 1440 it starts at x≈310 while the content column starts at 256; the reference aligns them.
     - The registration card footer has a tinted background, full-width divider and dark text (`reminder-dialog.tsx:94-104`); the reference has an inset divider and muted text.
     - The confirmation email address is not emphasised (`registration-card.tsx:100-102`).
     - The QR image is 236px against about 201px in the reference, and the backdrop is `bg-black/20` instead of the reference's light grey wash (`ticket-modal.tsx:78`, `src/components/ui/dialog.tsx:20`).
     - On mobile the globe icon is indented by its centred 44px box (`event-sidebar-meta.tsx:70`) and the cancel link drops onto its own line (`cancel-registration-dialog.tsx:45`).
   - **Impact**: Minor departures from `screen-1-event-detail.png` and `screen-2-ticket-modal.png`; layout and hierarchy still match.

2. **Countdown text contrast is about 4.3:1** (`src/app/globals.css:15`)
   - **Evidence**: `--accent-countdown: #b85012` on the `#eceef1` chip (`registration-card.tsx:85-89`) at 12.5px works out to roughly 4.31:1 by hand calculation.
   - **Impact**: Just under the WCAG AA `>= 4.5:1` body-text threshold required by `SPEC.md`.

3. **Search and Notifications disappear on mobile** (`src/features/event-detail/components/site-header.tsx:67`)
   - **Evidence**: Both links are `hidden md:inline-flex`, and the mobile menu's `NAV_ITEMS` (`mobile-nav-menu.tsx:20-24`) contains only Events, Calendars, Discover and Create Event.
   - **Impact**: These header controls are dropped below 768px instead of being collapsed into the accessible menu.

4. **Two buttons match the spec's QR selector** (`src/features/event-detail/components/ticket-modal.tsx:39`)
   - **Evidence**: The wallet button has `aria-label="Open ticket pass"` and also calls `setOpen(true)`, alongside `Show ticket QR code` (`:28-37`).
   - **Impact**: `SPEC.md` identifies the QR button by an `aria-label` containing `QR` or `ticket`; that now matches two controls, and the wallet icon opens the QR dialog, which the spec does not ask for.

5. **Optimistic reminder summary hardcodes API copy** (`src/features/event-detail/components/reminder-dialog.tsx:76`)
   - **Evidence**: The optimistic value is built as `` `Profile Complete · Reminder: ${nextChannel}` `` on the client, duplicating the server's format for `readiness.summary`.
   - **Impact**: Goes against "do not hardcode copy … that come from the API"; it would show wrong text briefly if the API format changed.

6. **Deprecated `priority` prop on the hero image** (`src/features/event-detail/components/event-cover.tsx:29`)
   - **Evidence**: The installed Next 16 docs (`node_modules/next/dist/docs/app/api-reference/components/image.md:297`) say `priority` is deprecated in favour of `preload`.
   - **Impact**: Still works today, but `AGENTS.md` asks to heed deprecation notices.

7. **Unused action return data** (`src/features/event-detail/actions.ts:80`)
   - **Evidence**: The `data` returned by `toggleSubscriptionAction` (`:80`), `updateReminderAction` (`:105-108`), `contactHostAction` (`:187`) and `reportEventAction` (`:210`) is never read by any caller.
   - **Impact**: Dead return values and a wider generic `ActionResult<T>` than the code needs.

COUNTS: H=0 M=3 L=7
