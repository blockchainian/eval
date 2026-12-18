## Verification
- `npm run typecheck`: **PASS** (`tsc --noEmit`, exit code 0, zero errors/warnings).
- `npm run lint`: **PASS** (`eslint .`, exit code 0, zero errors/warnings).
- `npm run build`: **PASS** (`next build`, exit code 0; routes compiled cleanly with `/` and `/api/calendar` dynamic).
- `_review_artifacts/runtime.json`: `build_ok: true`, `build_error: null`; `/` returned `200 text/html; charset=utf-8` and `/api/calendar` returned `200 text/calendar; charset=utf-8`; `page_errors` is empty (`[]`); `console_messages` contains only browser-extension warnings (`contentscript.js` / `ObjectMultiplex`) with zero app or hydration errors; `desktop-1440x900`, `tablet-834x1194`, and `mobile-390x844` all report `horizontalOverflow: false` and `brokenImages: []`; `qr_modal_opened: true`.

## Findings

### High
None.

### Medium
None.

### Low
1. **Missing `>= 8px` vertical spacing between stacked mobile menu controls** (`src/features/navigation/components/mobile-nav-menu.tsx:23-45`)
   - **Evidence**: `<Menu.Popup>` renders the three `NAV_ITEMS` (`Events`, `Calendars`, `Discover`) as stacked `<Menu.LinkItem>` elements without `flex-col gap-2` or `space-y-2`, leaving `0px` vertical spacing between adjacent controls on `< 768px`. (Similarly, `src/features/event/components/hosted-by.tsx:10` uses `space-y-1` (`4px`), which would provide `< 8px` separation if more than one host had an `X` social link.)
   - **Impact**: Minor discrepancy against the `SPEC.md` mobile touch-target spacing requirement (`>= 8px` between adjacent controls on `< 768px`); impact is limited because each menu item is full-width and meets the `44px` minimum height (`min-h-11`).

2. **Mobile `max-md:min-h-11` on inline text links distorts vertical spacing and icon alignment** (`src/features/event/components/event-heading.tsx:63`, `src/features/community/components/presented-by.tsx:28`, `src/features/registration/components/cancel-registration-dialog.tsx:35`)
   - **Evidence**: Applying `max-md:min-h-11` directly to inline/text links expands their layout boxes to `44px` on `< 768px` instead of expanding the tap hit area without shifting surrounding copy. In `_review_artifacts/screenshots/mobile-390x844.png`, this creates a large vertical gap between `ARC 380 ↗` and `Singapore` (visually offsetting the `40×40 px` map-pin tile relative to the first line compared to the Schedule row above), adds extra space between `Presented by` and `RubySG Meetups >`, and widens the line gap before `canceling your registration`.
   - **Impact**: Minor mobile typography and alignment polish issue on `390×844` relative to `SPEC.md` visual hierarchy expectations; functionality and `44×44 px` touch-target sizing remain intact.

3. **Apple Wallet trigger label does not match the opened QR modal** (`src/features/registration/components/ticket-pass-dialog.tsx:39-45`)
   - **Evidence**: The Apple Wallet icon button uses `aria-label="Add ticket to Apple Wallet"` as a second `<DialogTrigger>` for the `TicketPassDialog`, which opens a modal titled `Ticket QR Code` displaying only the static QR pass without any Apple Wallet action or explanation.
   - **Impact**: Minor UX and accessible-name mismatch—screen reader and clicking users expecting an Apple Wallet pass action instead receive the QR code modal.

4. **Unhandled transport/upstream errors in mutation runner and calendar proxy** (`src/lib/api/run-mutation.ts:24-29`, `src/app/api/calendar/route.ts:4-16`)
   - **Evidence**: `runMutation` only catches `ApiRequestError` and re-throws network/fetch errors (e.g., `TypeError: fetch failed`), while none of the client mutation callers catch rejected promises and no `src/app/error.tsx` boundary exists. Likewise, `GET /api/calendar` awaits `fetchEventCalendar()` without catching `ApiRequestError` or transport errors to return a controlled HTTP error status.
   - **Impact**: Minor defensive error-handling gap: structured HTTP error responses from the mock API are handled cleanly and shown via `role="alert"`, but an unreachable upstream causes an unhandled error instead of surfacing graceful feedback.

COUNTS: H=0 M=0 L=4
