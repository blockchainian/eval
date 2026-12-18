## Verification
- `npm run typecheck`: **PASS** (`tsc --noEmit`, exit 0)
- `npm run lint`: **PASS** (`eslint .`, exit 0, no warnings)
- `npm run build`: **PASS** (Next.js 16.5.1; `/` and `/api/calendar` are dynamic routes, `/_not-found` is static)
- `_review_artifacts/runtime.json`:
  - `build_ok: true`.
  - `/` returns 200 `text/html`. `/api/calendar` returns 200 `text/calendar`.
  - No page errors. The only console warnings (`MaxListenersExceededWarning`, `ObjectMultiplex`) come from a browser extension's `contentscript.js`, not from the app.
  - No horizontal overflow and no broken images at 1440×900, 834×1194 or 390×844.
  - The QR modal opened through "Show ticket QR code".
- Screenshots:
  - Desktop has two columns (330px rail and about 590px column), and the registration card is above the fold.
  - Mobile has a single-row header with a hamburger menu. Content follows the task-first order: Cover → Badge/Title/Date/Venue → Registration → About → Presented By → Hosted By → Going → Links.
  - The QR modal has a dashed frame, the title, a dashed divider and a two-column Name/Email footer, with the email truncated.

## Findings

### High
None.

### Medium
None.

### Low
1. **Apple Wallet button opens the QR dialog under a misleading label** (`src/features/registration/components/ticket-pass-dialog.tsx:39`)
   - **Evidence**: The Apple Wallet icon is a second `<DialogTrigger aria-label="Add ticket to Apple Wallet">` on the same `Dialog` as the QR trigger. Activating it opens the same "Ticket QR Code" modal and does nothing wallet-related.
   - **Impact**: Screen-reader users hear "Add ticket to Apple Wallet" but get the QR pass instead. The accessible name does not match what the control does. Limited user impact.

2. **Optimistic reminder summary is built by string surgery on API copy** (`src/features/registration/components/reminder-settings-dialog.tsx:39-42`)
   - **Evidence**: `summary.replace(reminderChannel, optimisticChannel)` rewrites the server-provided `readiness.summary`. It assumes the channel name appears verbatim in the copy, and that the first match is the right one.
   - **Impact**: The spec says not to hardcode copy that comes from the API. This works with the current fixture text (`Profile Complete · Reminder: Email`), but any change to the summary wording would show wrong or unchanged optimistic text. Minor maintainability issue.

3. **Calendar proxy has no upstream error handling** (`src/app/api/calendar/route.ts:4-7`)
   - **Evidence**: `fetchEventCalendar()` throws `ApiRequestError` on any non-OK upstream response or network failure. `GET` neither catches it nor maps it to a meaningful status, so the user gets a generic 500 error page.
   - **Impact**: When the mock API fails, **Add to Calendar** lands on an unhandled server error instead of a controlled response. This is a minor defensive edge case on a specified path.

4. **`viewer.clockDisplay` is hidden on tablet** (`src/features/navigation/components/top-nav.tsx:57`)
   - **Evidence**: The clock uses `hidden … lg:inline`, so it is missing at 834px even though the tablet header has plenty of room (`tablet-834x1194.png` shows a large gap between **Discover** and **Create Event**).
   - **Impact**: The spec lists `viewer.clockDisplay` in the header's right side. Only mobile calls for collapsing secondary navigation, so dropping the clock on tablet is a small spec deviation.

COUNTS: H=0 M=0 L=4
