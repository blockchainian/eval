Verification: `npm run typecheck`, `npm run lint`, and `npm run build` all passed (exit 0). Captured runtime evidence reports successful rendering, `/` and `/api/calendar` routes, 13 passing Playwright tests, no recorded console or hydration errors, and zero horizontal overflow at all three target widths; however, the implementation violates the API-copy constraint and several accessibility, responsive, and architecture requirements. COUNTS: H=1 M=8 L=3

Full review comments:

- [P1] Preserve API-provided copy during optimistic reminder updates — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/src/features/event-detail/components/reminder-dialog.tsx:54-58
  The optimistic reducer hardcodes `Profile Complete · Reminder:` instead of preserving the API-provided readiness summary. Every reminder change temporarily replaces that copy and asserts that the profile is complete regardless of `readiness.profileComplete`. This violates the explicit prohibition on hardcoding API copy in `SPEC.md:5`; derive the optimistic display from the supplied readiness data instead.

- [P2] Enforce 44px mobile targets across interactive controls — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/src/features/event-detail/components/cancel-registration-dialog.tsx:43-46
  The cancellation trigger is an inline button with roughly 20px line height and no additional hit area. The same mobile sizing violation affects the featured badge and venue link (`event-header.tsx:23,81`), presenter link (`presented-by-card.tsx:21`), and 36px ticket close button (`ticket-pass-dialog.tsx:47`). `mobile-390.png` confirms the undersized page controls. Extend their hit areas to at least 44×44px while preserving the required spacing from `SPEC.md:17`.

- [P2] Increase countdown and keyboard focus contrast — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/src/features/event-detail/components/registration-card.tsx:63-66
  The 12px countdown uses `#c85d17` on white, which provides approximately 4.17:1 contrast rather than the required 4.5:1 for normal text. The repeated `focus-visible:ring-neutral-900/20` treatment also produces less than 3:1 against the light surfaces, including `top-nav.tsx:33,52,89` and `reminder-dialog.tsx:94`, where the native outline is removed. Use sufficiently contrasting amber and focus indicators to meet `SPEC.md:11`.

- [P2] Align mobile keyboard navigation with the task-first layout — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/src/app/page.tsx:40-45
  CSS places the presenter, hosts, going section, and utility links last on mobile, but their DOM order remains immediately after the cover. Consequently, keyboard navigation jumps from the header to controls near the bottom of `mobile-390.png` before returning to the event details and registration actions, and screen readers encounter the same non-task-first sequence. Put the mobile reading order in the DOM and use desktop grid placement for the two-column presentation required by `SPEC.md:16`.

- [P2] Keep the viewer clock available at tablet widths — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/src/features/event-detail/components/top-nav.tsx:72-74
  The clock is hidden below `lg`, while the mobile menu containing its alternative display is hidden from `md` upward (`mobile-nav-menu.tsx:47`). This leaves the entire 768–1023px range without `viewer.clockDisplay`, as confirmed by `tablet-834.png`. Align the breakpoints so the required navigation information remains available on tablets.

- [P2] Bound the invitation dialog's growing content — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/src/features/event-detail/components/invite-friend-dialog.tsx:109-115
  Every successful invitation adds another row to an unconstrained list inside a fixed, vertically centered dialog. Once the list exceeds the viewport, the input and submission controls move offscreen with no scrollable container; the success message also renders long email addresses without a wrapping rule. Constrain the dialog or list to the available viewport height, enable vertical scrolling, and allow the status address to wrap so repeated invitations remain usable.

- [P2] Pass only the fields used by the ticket client component — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/src/features/event-detail/components/registration-card.tsx:97-102
  Passing the entire `EventTicket` across the client boundary serializes `ticketId`, `eventSlug`, `status`, and `checkInCode` even though `TicketPassDialog` only renders the QR URL, event title, attendee name, and email. The check-in code is separately passed to the wallet component as well. Project the ticket into its four required fields before crossing the boundary, as required by `SPEC.md:73`.

- [P2] Wait for subscription persistence before reloading in the test — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/tests/event-ticket.spec.ts:120-123
  The test reloads immediately after observing the optimistic `aria-pressed` change. `subscribe-toggle.tsx:29–31` updates that attribute before awaiting the Server Action, so a slower action can race the reload and expose the original subscription state. Wait for the button to become enabled again after the optimistic change before reloading to make the persistence check deterministic as required by `SPEC.md:62`.

- [P2] Consolidate the duplicated contact and report dialog logic — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/src/features/event-detail/components/utility-links.tsx:23-33
  The contact and report flows duplicate five state hooks each, open/reset handlers, asynchronous submission handling, and nearly identical form markup (`utility-links.tsx:23–83,87–154,156–224`). Their meaningful differences are the action, field metadata, copy, and destructive styling. A shared text-submission dialog with those parameters would remove the duplicated lifecycle and keep validation, pending-state, and accessibility changes consistent.

- [P3] Match the cover image sizes hint to its mobile width cap — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/src/features/event-detail/components/event-cover.tsx:28-29
  Below 768px the cover is capped at 360px, but the `sizes` hint continues to advertise `100vw - 2rem`. At a 750px viewport this advertises 718px for an image displayed at 360px, causing the browser to select an unnecessarily large resource for the prioritized hero. Include the actual width cap in the mobile sizing hint.

- [P3] Share the desktop and mobile navigation definitions — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/src/features/event-detail/components/mobile-nav-menu.tsx:28-32
  `NAV_ITEMS` duplicates the same three labels, URLs, active states, and icons as `PRIMARY_NAV` in `top-nav.tsx:19–23`. Keeping two sources for identical navigation data makes future destination or active-state changes unnecessarily prone to desktop/mobile divergence. Import one shared definition from both components.

- [P3] Verify the QR image loads rather than only its element — /tmp/eval-all-reviews/ws/p4-event-ticket/gemini-4-neon/astra/tests/event-ticket.spec.ts:73-75
  The modal test checks only that the image element is visible. A broken QR image can still have a visible 200×200px element because its dimensions are explicitly reserved. Assert that the image has completed loading with a nonzero natural width so the test actually verifies the QR rendering required by `SPEC.md:65`.