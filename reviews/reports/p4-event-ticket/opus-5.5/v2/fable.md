## Verification
- `npm run typecheck`: PASS (exit 0). `npm run lint`: PASS (exit 0, no warnings). `npm run build`: PASS (exit 0; `/` and `/api/calendar` are both dynamic `ƒ`).
- `runtime.json`: `/` returns 200 `text/html`, `/api/calendar` returns 200 `text/calendar`. `page_errors` is empty and there are no hydration errors; the only console warnings come from a browser extension's `contentscript.js`. No horizontal overflow and no broken images at 1440/834/390, and `qr_modal_opened: true`.
- Read-only and dependency constraints hold: `mock-api/fixture.ts` and `package.json` are in `unchanged_template_files`, and there are no barrel files.
- Disclosure: I redirected the typecheck output to `.next-review-typecheck.log` in the workspace root by mistake, then deleted it. No source, test, asset or config file was touched.

## Findings

### High
None.

### Medium
None.

### Low
1. **Apple Wallet button opens the QR modal under a misleading name** (`src/features/registration/components/ticket-pass-dialog.tsx:39`)
   - **Evidence**: The Apple Wallet icon is a second `DialogTrigger` on the same `Dialog` as the QR button (lines 36–41), with `aria-label="Add ticket to Apple Wallet"`. Clicking it shows the "Ticket QR Code" modal.
   - **Impact**: The accessible name does not match the action. Both buttons' names contain `ticket`, so the spec's "`aria-label` containing `QR` or `ticket`" no longer identifies the Ticket QR Code button uniquely.

2. **Minor visual deviations from the spec** (`src/features/community/components/subscribe-toggle.tsx:39`)
   - **Evidence**:
     - The Subscribe toggle is a text pill (`h-11 … rounded-full px-4`, "Subscribed" label) on the logo row, not a circular button beside the name (`presented-by.tsx:9-18`; all three screenshots).
     - `viewer.clockDisplay` is `hidden … lg:inline` (`top-nav.tsx:57`), so `tablet-834x1194.png` shows no clock despite spare room in the nav.
     - On mobile, `inline-flex` + `max-md:min-h-11` pushes "canceling your registration" onto its own 44px line (`cancel-registration-dialog.tsx:35`) and leaves an uneven gap between `ARC 380` and `Singapore` (`event-heading.tsx:63`; `mobile-390x844.png`).
   - **Impact**: Departs from "right-aligned circular Subscribe / Subscribed toggle button" and from the Top Navigation "Right: `viewer.clockDisplay`" item; mobile text rhythm is slightly broken. Functionality is unaffected.

3. **Mobile menu items have no spacing between them** (`src/features/navigation/components/mobile-nav-menu.tsx:9`)
   - **Evidence**: Each `Menu.LinkItem` is `min-h-11` and they stack directly inside `Menu.Popup` (`p-1.5`, no gap or `space-y`), so Events, Calendars and Discover are 0px apart; only the separator's `my-1` sits before Create Event.
   - **Impact**: Violates Touch Targets "`>= 8px` spacing between adjacent controls" on `< 768px`. Each target is still 44px tall, so the impact is limited.

4. **Upstream network failures are unhandled** (`src/lib/api/run-mutation.ts:28`)
   - **Evidence**: `runMutation` converts only `ApiRequestError` into `{ ok: false }` and rethrows everything else, including the `TypeError` from a failed `fetch`. Client callers `await` the action inside `startTransition` or `useActionState` with no catch (e.g. `subscribe-toggle.tsx:22-28`, `text-form-dialog.tsx:94-96`), and `src/app` has no `error.tsx`. `src/app/api/calendar/route.ts:5` likewise does not catch `fetchEventCalendar` throwing.
   - **Impact**: If the mock API is unreachable, a mutation replaces the whole page with the default error screen instead of showing the existing inline `role="alert"` message, and the calendar download returns a bare 500. Defensive edge case.

5. **Optimistic reminder summary relies on string replacement of API copy** (`src/features/registration/components/reminder-settings-dialog.tsx:39`)
   - **Evidence**: `summary.replace(reminderChannel, optimisticChannel)` assumes `readiness.summary` contains the channel word verbatim (currently "Profile Complete · Reminder: Email").
   - **Impact**: If the API copy stops containing the enum literal, the footer row gives no immediate feedback, and a summary containing the word elsewhere would be altered in the wrong place. Fragile coupling; works with the current fixture.

6. **Redundant state and repeated markup** (`src/components/text-form-dialog.tsx:43`)
   - **Evidence**:
     - The `session` counter with `key={session}` (lines 43–51, 68) resets a form that Base UI already unmounts on close. This rests on Base UI's default `keepMounted: false`, which I did not check in `node_modules`.
     - The header close button is copied across three dialogs (`text-form-dialog.tsx:60-65`, `reminder-settings-dialog.tsx:76-81`, `ticket-pass-dialog.tsx:46-51`).
     - The override `'rounded-full bg-control text-ink hover:bg-neutral-200'` on the `secondary` variant is repeated three times (`registration-card.tsx:81`, `registration-card.tsx:104`, `ticket-pass-dialog.tsx:25`) instead of being a variant in `button.tsx`, which the candidate already modified.
   - **Impact**: Localized unnecessary complexity and avoidable duplication; no behavioural effect.

COUNTS: H=0 M=0 L=6
