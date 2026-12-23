## Verification
- `npm run typecheck`: pass (exit 0). `npm run lint`: pass (exit 0, no warnings). `npm run build`: pass (exit 0; routes `ƒ /`, `○ /_not-found`, `ƒ /api/calendar`).
- `_review_artifacts/runtime.json`: `ok: true`, `consoleErrors`, `pageErrors` and `failedRequests` all empty, `modalOpened: true`. No overflow at desktop (1440/1440), tablet (834/834) or mobile (390/390).
- Screenshots match the spec layout: desktop two-column with the registration card above the fold, tablet single column, mobile in the required task-first order with a collapsed menu.
- No read-only file is modified (`mock-api/fixture.ts` is unchanged) and no disallowed dependency is added.

## Findings

### High
None.

### Medium
1. **Undersized mobile tap targets on text-style links** (`src/features/event-detail/event-header.tsx:86`)
   - **Evidence**: Several interactive controls have no `min-h-11` or padding below 768px, so their hit area is only the text line height (about 18–24px). Every other control does get `min-h-11`.
     - Venue link `ARC 380 ↗`: `event-header.tsx:86-90` (`inline-flex … text-[15px] leading-snug`).
     - Community name link `RubySG Meetups ›`: `presented-by-section.tsx:37-41`.
     - `canceling your registration` dialog trigger: `cancel-registration-dialog.tsx:46-49` (`inline` button, 13px).
     - Inline About link: `event-about-section.tsx:28-33`.
     - Visible in `mobile-390x844.png`.
   - **Impact**: Violates "On `< 768px`, ensure interactive controls have at least a `44×44 px` tap target". The cancel trigger is the only entry to the cancel flow.

### Low
1. **QR code corners are cropped** (`src/features/ticket-pass/ticket-pass-dialog.tsx:66`)
   - **Evidence**: The QR wrapper uses `overflow-hidden rounded-lg`. `public/images/ticket-qr.png` is a square-cornered 400×400 image with modules running to the edge. In `ticket-modal-desktop.png` the outer corners of the finder patterns are visibly rounded off.
   - **Impact**: Spec requires framing the QR "without cropping or stretching"; the corner modules are clipped.

2. **Deprecated APIs used** (`src/features/event-detail/event-cover.tsx:31`)
   - **Evidence**: The hero image uses `priority`. The bundled Next 16 docs (`node_modules/next/dist/docs/app/api-reference/components/image.md:297`) say it is deprecated in favour of `preload`, and `AGENTS.md` says to heed deprecation notices. `z.string().trim().email(...)` at `src/features/registration/actions.ts:25-28` is marked `@deprecated Use z.email()` in `zod/v4/classic/schemas.d.ts:113`.
   - **Impact**: Both still work today; this is a maintainability and convention gap against the "prioritize the hero image" guidance for this Next version.

3. **Unused props, return fields and state** (`src/app/page.tsx:61`)
   - **Evidence**:
     - `checkInCode` is passed to the client `TicketPassDialog` and typed at `ticket-pass-dialog.tsx:20` but never rendered.
     - Action return fields are never read by callers: `isSubscribed`, `messageId`, `reportId` (`event-detail/actions.ts:53,78,103`); `reminderChannel`, `summary`, `invitedEmails` (`registration/actions.ts:96-100,135`).
     - `ticket-pass-dialog.tsx:25-28` keeps a controlled `open` state that is only handed straight back to `Dialog`.
   - **Impact**: Dead code, and an unneeded prop crossing the server/client boundary against "pass only minimal serializable props".

4. **Optimistic reminder summary hardcodes API copy** (`src/features/registration/reminder-settings-dialog.tsx:61`)
   - **Evidence**: The optimistic reducer builds `` `${… 'Profile Complete' : 'Profile Incomplete'} · Reminder: ${nextChannel}` `` on the client. This duplicates the server's format for `readiness.summary` (`mock-api/server.ts:228`), and invents a "Profile Incomplete" string the API never produces.
   - **Impact**: Conflicts with "do not hardcode copy … that come from the API"; the text is transient until revalidation.

5. **Copy-pasted dialog and action boilerplate** (`src/features/event-detail/report-event-dialog.tsx:1`)
   - **Evidence**: `contact-host-dialog.tsx` (150 lines) and `report-event-dialog.tsx` (151 lines) are line-for-line the same apart from labels and the action called. The title/description/close-button header block is repeated in five dialogs (also cancel, reminder, invite). The `try/catch … instanceof ApiRequestError ? error.message : '…'` block is repeated seven times across the two `actions.ts` files.
   - **Impact**: Avoidable duplication; any change to dialog chrome or error mapping must be made in many places.

6. **Weak focus indicator on dialog form fields** (`src/features/registration/invite-friend-dialog.tsx:116`)
   - **Evidence**: The email input and both textareas (`contact-host-dialog.tsx:110`, `report-event-dialog.tsx:110`) use `outline-none` with only `focus:border-neutral-400 focus:bg-white`. That is a 1px light-grey border change (about 2.5:1 against white) with no ring.
   - **Impact**: Keyboard focus is hard to see on these fields, short of the spec's 3:1 expectation for interactive controls; operation is not blocked.

7. **Calendar proxy does not guard a failed upstream fetch** (`src/app/api/calendar/route.ts:9`)
   - **Evidence**: `await fetch(upstreamUrl, …)` has no `try/catch`, so a connection failure to the mock API throws out of the handler as an unhandled 500. Only non-OK responses are handled (lines 16-21).
   - **Impact**: Minor defensive gap on the Add to Calendar path; the `download` link would save an error response.

COUNTS: H=0 M=1 L=7
