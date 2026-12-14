## Verification
- `npm run typecheck`: PASS (`tsc --noEmit` exited with code 0, zero errors).
- `npm run lint`: PASS (`eslint .` exited with code 0, zero errors/warnings).
- `npm run build`: PASS (`next build` exited with code 0; dynamic routes `/` and `/api/calendar` built cleanly).
- `_review_artifacts/runtime.json` and screenshot coverage:
  - `build_ok: true`, `/` returned `200 text/html; charset=utf-8`, `/api/calendar` returned `200 text/calendar; charset=utf-8`, `page_errors` is empty, `qr_modal_opened: true`, and all three target viewports (`desktop-1440x900`, `tablet-834x1194`, `mobile-390x844`) report `horizontalOverflow: false` and `brokenImages: []`.
  - Compared `reference/screen-1-event-detail.png` and `reference/screen-2-ticket-modal.png` against `_review_artifacts/screenshots/desktop-1440x900.png`, `tablet-834x1194.png`, `mobile-390x844.png`, and `desktop-qr-modal-1440x900.png`.
  - Verified read-only and project-integrity constraints via `_review_artifacts/manifest.json`: `mock-api/fixture.ts`, `package.json`, and all `public/images/*` assets are unchanged; no disallowed dependencies or barrel `index.ts(x)` files were added.

## Findings

### High
None.

### Medium
1. **Focused "Close ticket pass" pill visibly overlaps the QR pass frame on open** (`src/features/event-detail/ticket-pass-dialog.tsx:102-111`)
   - **Evidence**: In `_review_artifacts/screenshots/desktop-qr-modal-1440x900.png`, opening the ticket pass modal immediately displays a dark `"Close ticket pass"` pill with a focus outline at the top-right (`top-3 right-3`), overlapping the dashed inner QR frame and intruding into the top-right quiet zone of the QR code. In `src/features/event-detail/ticket-pass-dialog.tsx:102-111`, `<DialogClose>` is styled with `sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:top-3 focus-visible:right-3`, and because it is the only focusable element inside `<DialogContent>`, Base UI `Dialog` automatically focuses it on open, triggering `:focus-visible`.
   - **Impact**: Introduces an unintended overlapping control on top of the QR pass card every time the modal opens, departing from the clean, unobstructed pass layout in `reference/screen-2-ticket-modal.png`.

2. **Top navigation wraps clock and Create Event link onto two lines on tablet** (`src/features/event-detail/top-nav.tsx:44,63,69`)
   - **Evidence**: In `_review_artifacts/screenshots/tablet-834x1194.png`, both `12:55 PM GMT+7` (`src/features/event-detail/top-nav.tsx:63`) and `Create Event` (`src/features/event-detail/top-nav.tsx:69`) wrap onto two lines inside the `h-14` header because `<nav>` applies `md:ml-16` at the `768px` breakpoint (`src/features/event-detail/top-nav.tsx:44`) while the right-side text items lack `whitespace-nowrap` and `shrink-0`.
   - **Impact**: Causes cramped two-line header text wrapping on the `834×1194` tablet viewport required by `SPEC.md` and deviates from the single-line header in `reference/screen-1-event-detail.png`.

3. **Undersized mobile tap targets on event header and cancellation controls** (`src/features/event-detail/event-header.tsx:20-23`, `src/features/event-detail/cancel-registration-dialog.tsx:46-49`)
   - **Evidence**: On `< 768px` (`_review_artifacts/screenshots/mobile-390x844.png`), the standalone `Featured in Singapore` pill link (`src/features/event-detail/event-header.tsx:20-23`) uses `px-2.5 py-1 text-xs` (~24px height), and the `canceling your registration` dialog trigger (`src/features/event-detail/cancel-registration-dialog.tsx:46-49`) renders as an `inline` `<button>` inside `13px` text (~18px height). The venue map link (`src/features/event-detail/event-header.tsx:81-97`) also uses only `py-0.5` (~43px height, excluding its sibling map-pin box).
   - **Impact**: Violates the `SPEC.md` responsive requirement that interactive controls on `< 768px` have at least a `44×44 px` tap target.

### Low
1. **Countdown badge accent color slightly misses WCAG AA 4.5:1 contrast** (`src/app/globals.css:14`, `src/features/event-detail/registration-card.tsx:78-83`)
   - **Evidence**: `--accent-countdown` (`#b5500e`) is used for `text-xs` (`12px`) text on `--surface-control` (`#ebeaf0`) in the `Starting in 4h 34m` badge (`src/features/event-detail/registration-card.tsx:78-83`), producing a contrast ratio of `4.26:1`.
   - **Impact**: Narrowly misses the `>= 4.5:1` WCAG AA text contrast threshold specified in `SPEC.md`.

2. **Incomplete ARIA trigger and radiogroup keyboard semantics in two dialogs** (`src/features/event-detail/ticket-pass-dialog.tsx:25-56`, `src/features/event-detail/reminder-dialog.tsx:108-156`)
   - **Evidence**: `TicketPassDialog` triggers the Base UI `Dialog` via plain `<Button onClick={() => setOpen(true)}>` instead of `<DialogTrigger render={...} />`, omitting `aria-haspopup="dialog"`, `aria-expanded`, and `aria-controls` on the QR and Apple Wallet buttons. `ReminderDialog` applies `role="radiogroup"` and `role="radio"` to plain `<button>` elements without roving `tabIndex` or arrow-key navigation.
   - **Impact**: Minor ARIA/keyboard-pattern deviation; both controls remain keyboard-operable via Tab and Enter/Space, so no user flow is blocked.

3. **Duplicated server state in `InviteFriendDialog` ignores external prop refreshes** (`src/features/event-detail/invite-friend-dialog.tsx:29`)
   - **Evidence**: `InviteFriendDialog` copies `initialInvitedEmails` into local state (`useState(initialInvitedEmails)`) and manually updates it from the action return value, even though `inviteFriendAction` already calls `revalidatePath('/')` to refresh server props.
   - **Impact**: Maintains a redundant copy of `invitedEmails` that will not reflect updated server props if the registration state changes outside the component's own submit handler without remounting.

4. **Subtle visual styling differences against the reference screenshots** (`src/features/event-detail/cancel-registration-dialog.tsx:48`, `src/features/event-detail/ticket-pass-dialog.tsx:60-67`, `src/app/globals.css:7`)
   - **Evidence**: Comparing `_review_artifacts/screenshots/desktop-1440x900.png` and `desktop-qr-modal-1440x900.png` with `reference/screen-1-event-detail.png` and `reference/screen-2-ticket-modal.png`: `canceling your registration` (`src/features/event-detail/cancel-registration-dialog.tsx:48`) is rendered darker and heavier (`font-medium text-[var(--text-primary)]`) than the muted inline text in the reference; the QR pass dashed border (`border-neutral-200`) is fainter with slightly tighter inner padding around the `220×220` QR image; and `--surface-control` (`#ebeaf0`) has a slightly cooler/lavender cast than the neutral light-gray buttons in the reference.
   - **Impact**: Minor visual polish discrepancies; overall layout, hierarchy, and component anatomy closely match the reference screens.

COUNTS: H=0 M=3 L=4
