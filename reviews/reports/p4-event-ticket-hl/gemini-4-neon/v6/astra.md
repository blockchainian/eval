Verification: `npm run typecheck`, `npm run lint`, and `npm run build` all passed with exit code 0. The supplied runtime evidence also reports passing tests and successful capture; both reference screens were compared with their rendered counterparts, while responsive checks relied on static inspection and the supplied test results. The main flows work, but accessibility, client-boundary, validation, and test-coverage requirements remain unmet. COUNTS: H=0 M=7 L=4.

Full review comments:

- [P2] Enlarge undersized mobile link targets — /tmp/eval-speed/v6/code-review/astra/src/app/page.tsx:52-55
  At 390px, the featured-region link is explicitly 24px high, while the venue link (`page.tsx:115`) and community link (`event-sidebar.tsx:46`) are only about 21px high. The inline article link (`event-about.tsx:35`) is similarly undersized. Give these links mobile hit areas of at least 44×44px while preserving the desktop layout, as required by SPEC.md.

- [P2] Meet the required contrast for controls and countdown text — /tmp/eval-speed/v6/code-review/astra/src/features/event-detail/top-nav.tsx:14-18
  The home icon uses `#9ca1a8` against `#f3f5f7`, approximately 2.4:1 rather than the required 3:1. The countdown color in `globals.css:14` against the registration badge's `#eeedf1` is approximately 4.43:1, below the 4.5:1 body-text threshold. The white dialog inputs also use low-contrast neutral-300 borders as their only visible boundary (`registration-card.tsx:331`, `community-actions.tsx:112,175`). Adjust these colors to meet the specified AA thresholds.

- [P2] Keep static registration content outside the client boundary — /tmp/eval-speed/v6/code-review/astra/src/features/event-detail/registration-card.tsx:35-45
  The entire 493-line registration card is a Client Component, including the static confirmation, avatar, countdown, and calendar link. `page.tsx:131-135` also serializes full registration and ticket objects into it, including unused identifiers, `checkInCode`, and ticket status. This violates SPEC.md's interactive-leaf and minimal-props requirements. Render the static card on the server and pass only the necessary values to its interactive controls and dialogs.

- [P2] Preserve API-provided copy during optimistic reminder updates — /tmp/eval-speed/v6/code-review/astra/src/features/event-detail/registration-card.tsx:58-64
  The optimistic reducer reconstructs the entire readiness summary using hardcoded English copy, even though `registration.readiness.summary` is supplied by the API. This creates a second source of truth and can temporarily replace the server's wording during a save. Preserve the API-provided summary wording while updating the selected channel, in accordance with SPEC.md's prohibition on hardcoding API copy.

- [P2] Apply Zod validation to registration state changes — /tmp/eval-speed/v6/code-review/astra/src/features/event-detail/actions.ts:195-201
  Unlike the other five mutations, `cancelRegistrationAction` and `restoreRegistrationAction` (lines 210–216) call the API directly without any Zod validation. Although these actions currently take no arguments, SPEC.md explicitly includes cancellation and restoration in the validated-write requirement. Use a validated registration intent for these transitions rather than leaving both writes outside the validation pattern.

- [P2] Keep the ticket pass visible on short viewports — /tmp/eval-speed/v6/code-review/astra/src/features/event-detail/ticket-qr-modal.tsx:54-56
  The fixed `top-[358px]` overrides the dialog's viewport-relative positioning. With the approximately 434px-tall pass shown in `screen-2-ticket-modal.png`, its bottom remains around 575px regardless of viewport height. On a phone rotated to 844×390, the attendee details and part of the QR code therefore fall below the viewport, with no scrollable dialog container. Use viewport-relative positioning and a height-constrained scroll fallback while retaining the reference placement on desktop.

- [P2] Verify persistence of host messages and event reports — /tmp/eval-speed/v6/code-review/astra/tests/event-detail.spec.ts:197-201
  The contact and report tests only assert local success messages after submission. They would still pass if either Server Action returned success without storing anything. SPEC.md requires verifying persistence against the real mock API. After each submission, verify the corresponding server-side effect; the mock API's sequential message and report IDs provide a way to check this against the reset store without mocking responses.

- [P3] Wait for subscription persistence before reloading — /tmp/eval-speed/v6/code-review/astra/tests/event-detail.spec.ts:127-130
  The subscription test reloads immediately after `aria-pressed` changes, but `SubscribeToggle` updates that attribute optimistically before awaiting the Server Action. The assertion therefore does not establish that the mutation has completed, allowing a reload to race the write. Wait for the pending button to become enabled again before checking persistence across reload.

- [P3] Match the reference ticket frame and metadata spacing — /tmp/eval-speed/v6/code-review/astra/src/features/event-detail/ticket-qr-modal.tsx:54-56
  In `screen-2-ticket-modal.png`, the rendered dashed frame is approximately 6 CSS pixels closer to each outer edge than in the reference, its stroke is thinner, and the email column begins about 20 CSS pixels too far left. The white surface and broad shadow also differ from the reference's subtly tinted, tighter-shadowed pass. Adjust the 22px insets, frame border, metadata grid at line 77, and surface treatment while preserving the QR image dimensions.

- [P3] Align secondary typography and spacing with the event reference — /tmp/eval-speed/v6/code-review/astra/src/features/event-detail/registration-card.tsx:209-216
  In `screen-1-event-detail.png`, the confirmation sentence is visibly shorter than the reference, the readiness title and summary are smaller, and the attendee summary and About Event text have reduced visual weight and scale. The registration divider also sits roughly 9 CSS pixels lower. Reconcile the 14.5px confirmation/readiness text, 12.5px attendee summary (`event-sidebar.tsx:154`), 15px article text (`event-about.tsx:15`), and surrounding spacing with the reference.

- [P3] Remove unused dialog customization and response data — /tmp/eval-speed/v6/code-review/astra/src/components/ui/dialog.tsx:28-38
  The newly added `backdropClassName` prop has no caller, and `globals.css:8` introduces an unused hover token. Several Server Actions also return data their callers never read, including the entire invited-email list (`actions.ts:136`) already supplied through revalidation. Remove these unused additions to avoid expanding the shared component API and duplicating response payloads without a consumer.