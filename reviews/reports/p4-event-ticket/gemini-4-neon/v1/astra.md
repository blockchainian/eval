The captured typecheck, lint and build gates pass, and the main registration, ticket and mutation flows are wired correctly. However, the implementation misses explicit visual, accessibility, responsive and API-copy requirements, including the invisible cover glow, undersized mobile controls and insufficient countdown contrast.

Full review comments:

- [P2] Keep the cover glow above the opaque page canvas — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/event-cover.tsx:15-18
  The glow uses `-z-10`, but its parent does not establish a stacking context. Consequently, the gradient is painted behind the opaque canvas in `src/app/page.tsx:26`, and no ambient glow is visible in any of the three page screenshots. Establish a local stacking context on the cover wrapper so the gradient stays behind the image but above the canvas, as required by `SPEC.md:10`.

- [P2] Enforce the mobile minimum tap target on text controls — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/cancel-registration-dialog.tsx:46-49
  The cancellation trigger inherits approximately 21px line height without any minimum height or padding, leaving its tap target well below the required 44px on the 390px mobile layout. The presenter link in `presented-by-card.tsx:25` is similarly only 40px tall, and the inline About link in `about-event-section.tsx:31` has no expanded hit area. Give these controls mobile hit areas of at least 44×44px while preserving the required spacing (`SPEC.md:17`).

- [P2] Increase the countdown text contrast to WCAG AA — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/registration-card.tsx:58-61
  The countdown renders 12px text using `--accent-countdown` (`#c85d17`) against `--surface-elevated` (`#ffffff`). This combination has a contrast ratio of approximately 4.17:1, below the 4.5:1 required for normal-sized text by `SPEC.md:11`. Darken the amber token sufficiently to meet AA while retaining the specified warm highlight.

- [P2] Preserve API-provided copy during optimistic reminder updates — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/reminder-preference-dialog.tsx:54-58
  The optimistic reducer hardcodes `Profile Complete · Reminder:` instead of preserving the API-provided readiness summary. This duplicates the mock server's formatting and unconditionally claims the profile is complete while a change is pending, contrary to the prohibition on hardcoding API copy in `SPEC.md:5`. Keep the server summary authoritative and apply optimistic feedback to the selected channel without reconstructing that copy.

- [P2] Implement keyboard navigation for the reminder radio group — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/reminder-preference-dialog.tsx:136-142
  The reminder options declare `role="radio"` but are ordinary buttons with only click handlers. Every option is independently tabbable, and arrow keys cannot move between options as expected for a radio group. Use native radio inputs or a radio-group primitive with appropriate focus management and arrow-key navigation so keyboard users receive the interaction advertised by the accessibility roles.

- [P2] Consolidate the duplicated contact and report dialog logic — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/utility-links.tsx:25-35
  `UtilityLinks` maintains two nearly identical sets of form state, open-change handlers, transition handlers and dialog markup (`utility-links.tsx:25–93`, `97–185`, and `187–276`). The differences are principally copy, field identity, submit styling and the mutation invoked. Extract a shared message-dialog implementation so pending, validation, success and dismissal behavior can be maintained in one place without duplicating an entire form lifecycle.

- [P3] Keep the viewer clock available at tablet widths — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/top-nav-bar.tsx:79-81
  The clock is hidden below `lg`, while the mobile menu containing its alternative presentation is hidden at `md` and above. This leaves the entire 768–1023px range without `viewer.clockDisplay`, as confirmed by `tablet-834.png`. Show the clock in the tablet header or provide an accessible alternative at that breakpoint to retain the navigation content required by `SPEC.md:24`.

- [P3] Pass only the fields needed by the ticket modal — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/registration-card.tsx:96-96
  Passing the complete `EventTicket` across the client boundary serializes `ticketId`, `eventSlug`, `checkInCode` and `status` even though `TicketQrModal` only reads the QR image URL, event title, attendee name and email. Select those four fields on the server and narrow the modal's prop type to satisfy the minimal-client-props requirement in `SPEC.md:63`.