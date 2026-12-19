The captured typecheck, lint, and build pass, and the protected files are unchanged. The patch still misses explicit mobile accessibility and visual requirements, and the mobile navigation items have no working destinations.

Full review comments:

- [P2] Give the navigation menu working destinations — /tmp/review-v1/ws/p4-event-ticket-visual/gemini-4-neon/src/features/event-detail/mobile-nav-menu.tsx:28-32
  All six mobile menu items point to fragments with no matching element, so selecting an item closes the dialog without taking the user anywhere. The desktop links repeat the same placeholders (`event-top-nav.tsx:10–14,58–76`). Wire the entries to real destinations where available and render unsupported entries as non-interactive rather than exposing a menu full of dead links. See [SPEC.md:16](SPEC.md#L16).

- [P2] Meet the mobile tap-target and spacing minimums — /tmp/review-v1/ws/p4-event-ticket-visual/gemini-4-neon/src/features/event-detail/cancel-registration-dialog.tsx:45-50
  At 390 px, the cancellation button has only a line-height-sized hit area, the venue and community links are also shorter than 44 px (`event-header.tsx:82–93`, `event-sidebar.tsx:31–43`), and the Contact and Report buttons are separated by only 4 px (`event-sidebar.tsx:159–162`). Give these controls at least a 44×44 px hit area and reserve 8 px between adjacent targets below 768 px, as required by [SPEC.md:16](SPEC.md#L16).

- [P2] Raise contrast on field boundaries and focus indicators — /tmp/review-v1/ws/p4-event-ticket-visual/gemini-4-neon/src/features/event-detail/invite-friend-dialog.tsx:93-101
  The white form fields rely on `border-neutral-200` against a white dialog, which provides only about 1.3:1 contrast. Likewise, the readiness and cancellation triggers remove the default focus outline in favor of a 20%-opacity ring (`reminder-dialog.tsx:99`, `cancel-registration-dialog.tsx:49`), which stays below 2:1 on the card. Use stronger boundaries and focus indicators that meet the 3:1 control requirement in [SPEC.md:21](SPEC.md#L21).

- [P2] Keep dialogs scrollable on short mobile viewports — /tmp/review-v1/ws/p4-event-ticket-visual/gemini-4-neon/src/features/event-detail/mobile-nav-menu.tsx:54-55
  On a 667×375 phone in landscape, the mobile menu is over 420 px tall: its six 44 px rows, header, gaps, and padding do not fit. The starter popup centers it without a height limit or internal scrolling, so part of the menu, including the bottom item, is clipped. The ticket popup has the same issue. Constrain the popups to the viewport height and let their contents scroll so the mobile controls remain reachable ([SPEC.md:16](SPEC.md#L16)).

- [P2] Restore the ticket modal's reference placement and scrim — /tmp/review-v1/ws/p4-event-ticket-visual/gemini-4-neon/src/features/event-detail/ticket-pass-dialog.tsx:69-69
  In `ticket-modal-1440.png`, the pass starts around y=244 (27% of the viewport), while the reference starts about 15% from the top. The inherited backdrop also blurs and darkens the red cover instead of giving the background the reference's muted gray wash. Adjust the ticket variant's desktop placement and backdrop while keeping the Base UI dialog behavior ([SPEC.md:9–12](SPEC.md#L9-L12)).

- [P2] Match the reference's desktop column proportions — /tmp/review-v1/ws/p4-event-ticket-visual/gemini-4-neon/src/app/page.tsx:26-27
  With the reference scaled to the same 330 px cover, its desktop content spans about 928 px with a 32 px gutter and a 566 px detail column. In `desktop-1440.png`, the padded max width and 40 px gutter leave an 892 px grid and a 522 px detail column, shifting the heading and registration card about 26 px right and wrapping the About copy sooner. Adjust the desktop max width and gutter without changing the mobile order ([SPEC.md:9–11](SPEC.md#L9-L11)).

- [P2] Support keyboard navigation in the reminder radio group — /tmp/review-v1/ws/p4-event-ticket-visual/gemini-4-neon/src/features/event-detail/reminder-dialog.tsx:124-135
  The reminder choices announce themselves as a radio group, but each is a separate Tab stop and the arrow keys do nothing. A keyboard or screen-reader user following the announced radio semantics cannot move among Email, SMS, and None as expected. Use a radio-group primitive with keyboard handling, or expose the choices as ordinary action buttons if selection should save and close immediately.

- [P3] Use the API's reminder summary after revalidation — /tmp/review-v1/ws/p4-event-ticket-visual/gemini-4-neon/src/features/event-detail/reminder-dialog.tsx:68-71
  The API supplies `registration.readiness.summary` on load and after every reminder mutation (`mock-api/server.ts:227–231`), but the dialog reconstructs that copy locally. It matches the current fixture only because both sides use the same wording. Render the API summary for the settled state and use the local channel only for the pending preview, as required by [SPEC.md:5](SPEC.md#L5).

- [P3] Preserve form edits made while a submission is pending — /tmp/review-v1/ws/p4-event-ticket-visual/gemini-4-neon/src/features/event-detail/contact-host-dialog.tsx:88-96
  On a slow request, the contact form still accepts edits after Send Message is pressed, but a successful response clears the field unconditionally even though it sent only the earlier text. Invite and Report repeat the pattern (`invite-friend-dialog.tsx:38–50`, `report-event-dialog.tsx:35–47`). Make the fields read-only while submitting or clear only the draft that was actually sent.

- [P3] Label the wallet control for what it opens — /tmp/review-v1/ws/p4-event-ticket-visual/gemini-4-neon/src/features/event-detail/ticket-pass-dialog.tsx:47-55
  The control labeled “Open Apple Wallet ticket pass” opens the same in-page QR dialog as the adjacent QR button; it does not open Apple Wallet or download a pass. If Wallet integration is outside this task, keep the reference icon without advertising an unavailable action.