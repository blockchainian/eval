## Verification
- `npm run typecheck`: PASS (exit 0). `npm run lint`: PASS (exit 0, no warnings). `npm run build`: PASS (exit 0; routes `/`, `/_not-found`, `/api/calendar`).
- `_review_artifacts/runtime.json`: `ok: true`, `modalOpened: true`; `consoleErrors`, `pageErrors`, `failedRequests` and `hydrationErrors` are all empty; no horizontal overflow at 1512, 768 or 390.
- Screenshot coverage: `desktop-1512x945.png` against `reference/screen-1-event-detail.png`, and `ticket-modal-1512x945.png` against `reference/screen-2-ticket-modal.png`. Tablet and mobile have no reference, so they were checked against the SPEC responsive rules and the code.
- `npm test` is outside the allowed commands, so the Playwright suite was reviewed statically only.
- Manifest: `mock-api/fixture.ts` and `package.json` are unchanged; no barrel files or disallowed dependencies were added.

## Findings

### High
None.

### Medium
None.

### Low
1. **Muted tones, email emphasis and logo differ from the reference** (`src/features/event/site-header.tsx:21`)
   - **Evidence**: In `desktop-1512x945.png` the header nav and clock, `Get Ready for the Event`, and `Contact the Host` / `Report Event` all use the darker `--text-secondary`; the reference shows them in a lighter grey (`site-header.tsx:21`, `reminder-dialog.tsx:61`, `message-dialogs.tsx:17`). The countdown is `#a34b12` (`registration-card.tsx:33`) against the reference's bright orange. The confirmation line renders in one grey (`registration-card.tsx:42-44`), while the reference shows the email darker and heavier. The logo is a `Gem` icon (`site-header.tsx:23`) where the reference has a four-point sparkle.
   - **Impact**: The reference's secondary/tertiary tonal hierarchy is flattened and small details drift, though layout and structure match. The darkening does satisfy the SPEC's WCAG AA rule, so this stays Low.

2. **Inline links forced to 44px distort paragraph rhythm on mobile** (`src/features/event/event-details.tsx:68`)
   - **Evidence**: The about link uses `inline-flex min-h-11` and the `canceling your registration` trigger uses `inline-flex min-h-11` (`registration-controls.tsx:30`). In `mobile-390x844.png` the lines around both are visibly further apart than neighbouring lines. The globe link is a centred `size-11` box (`event-sidebar.tsx:37`), so its icon sits indented from the left edge.
   - **Impact**: Uneven line spacing and misaligned icon at 390px; nothing is clipped or overflowing.

3. **Hero cover bypasses image optimisation** (`src/app/page.tsx:28`)
   - **Evidence**: The cover `Image` sets `unoptimized` alongside `preload` and `sizes`. With `unoptimized` no `srcset` is generated, so `sizes` (line 26) is dead and the `formats: ['image/avif', 'image/webp']` setting in `next.config.ts` is not applied.
   - **Impact**: The LCP image always ships as the 126 KB source PNG, which works against the SPEC's Media & Core Web Vitals intent. It still uses `next/image` with explicit dimensions, so no explicit rule is broken.

4. **Calendar route contains a no-op replacement with a false comment** (`src/app/api/calendar/route.ts:7`)
   - **Evidence**: `replaceAll('\\r\\n', '\r\n')` targets literal backslash sequences, justified by a comment saying the mock API emits escaped separators. `mock-api/server.ts:39` joins with real CRLF, so the replacement never matches.
   - **Impact**: Dead code and a misleading comment; the response is buffered for nothing. The download itself works.

5. **Subscription toggle changes its accessible name along with `aria-pressed`** (`src/features/event/subscription-toggle.tsx:27`)
   - **Evidence**: `aria-label` flips between `'Subscribed'` and `'Subscribe'` while `aria-pressed` also flips (lines 27-28).
   - **Impact**: State is encoded twice, so a screen reader announces "Subscribe, not pressed" for the unsubscribed state. This is a minor ARIA semantics flaw; the control remains operable.

6. **Three near-identical dialog forms** (`src/features/event/message-dialogs.tsx:45`)
   - **Evidence**: `InviteFriendForm` (45-76), `ContactHostForm` (91-121) and `ReportEventForm` (136-166) repeat the same `useActionState` + controlled field + feedback + buttons structure. Contact and Report differ only in the action, field name and two labels; the three dialog wrappers (24-43, 78-89, 123-134) repeat likewise.
   - **Impact**: Avoidable local duplication; any change to form behaviour must be made three times.

COUNTS: H=0 M=0 L=6
