The captured checks passed for typecheck, lint, build, and horizontal overflow, and no read-only files changed. Static inspection found that several controls miss the specified accessibility requirements and that some navigation and registration actions promise behavior they do not deliver.

Full review comments:

- [P2] Give mobile links and buttons 44 px tap targets — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/cancel-registration-dialog.tsx:45-49
  The cancellation trigger is only one line of 13 px text with no vertical padding. The organizer name link is 40 px tall, and the About Event link is also only text-height (`presented-by-card.tsx:21–27`, `about-event-section.tsx:26–32`). Expand these hit areas on mobile to meet the 44×44 px minimum while preserving the required spacing ([SPEC.md:17](SPEC.md#L17)).

- [P2] Make the reminder radio group work with arrow keys — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/reminder-preference-dialog.tsx:135-142
  The reminder options announce themselves as a radio group, but they are ordinary buttons with click handlers. Arrow keys do not move between options, and Tab stops on every option rather than entering the group at the selected one. Use native radios or the existing Base UI radio primitives so the required reminder selector behaves as announced ([SPEC.md:48](SPEC.md#L48)).

- [P2] Replace navigation links that point to missing targets — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/top-nav-bar.tsx:15-19
  Calendars, Discover, and Create Event point to fragments that have no matching elements. On desktop they only change the URL; on mobile they also dismiss the menu without taking the user anywhere (`top-nav-bar.tsx:83–90`, `mobile-nav-menu.tsx:22–26, 99–101`). Keep the required labels, but use real destinations where available and mark unavailable items as noninteractive ([SPEC.md:16–24](SPEC.md#L16-L24)).

- [P2] Stop claiming an Apple Wallet pass is ready — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/apple-wallet-button.tsx:65-68
  The control is labeled “Add to Apple Wallet,” and its dialog says the pass is ready for iOS Wallet, but the dialog only displays a text check-in code and has no way to add a pass. Keep the required Wallet icon button, but if Wallet is unavailable in the mock, say so and direct attendees to the working QR pass instead ([SPEC.md:44](SPEC.md#L44)).

- [P2] Keep the invite form usable when the attendee list grows — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/invite-friend-dialog.tsx:131-138
  Each successful invite adds another row to a fixed, vertically centered popup with no height limit or internal scrolling. With ten prior invites on a short landscape phone viewport, the lower form actions fall below the screen while the modal locks page scrolling. Bound the popup to the viewport and make its content or the invite list scrollable ([SPEC.md:13–17](SPEC.md#L13-L17)).

- [P2] Use a higher-contrast keyboard focus indicator — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/reminder-preference-dialog.tsx:83-86
  The readiness trigger suppresses the browser outline and replaces it with a 20%-opacity neutral ring, which is only about 1.5:1 against the card rather than 3:1. The same pattern affects other controls, including the About Event link (`about-event-section.tsx:26–32`). Use a shared focus color that meets the non-text contrast requirement on the relevant surfaces ([SPEC.md:11](SPEC.md#L11)).

- [P3] Keep the cover glow above the page canvas — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/event-cover.tsx:15-20
  The glow uses `-z-10`, but the cover wrapper does not create a stacking context. This puts the glow behind the opaque page wrapper (`page.tsx:26`), so it is not visible in the desktop capture. Isolate the cover wrapper's stacking context so the glow sits behind the image but above the canvas ([SPEC.md:10](SPEC.md#L10)).

- [P3] Darken the amber countdown text to meet AA contrast — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/registration-card.tsx:58-62
  The 12 px countdown uses `#c85d17` on white, which gives 4.17:1 contrast, below the 4.5:1 required for small text. Use a darker warm amber for `--accent-countdown` so the countdown stays highlighted without sacrificing legibility ([SPEC.md:11](SPEC.md#L11), [SPEC.md:41](SPEC.md#L41)).

- [P3] Keep the API authoritative for the reminder summary — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/reminder-preference-dialog.tsx:52-58
  While the reminder update is pending, the optimistic reducer replaces the API-provided `readiness.summary` with a hardcoded copy that always says “Profile Complete.” This duplicates API copy even though it happens to match the current fixture. Optimistically update the selected channel and keep the summary from the API ([SPEC.md:5](SPEC.md#L5), [SPEC.md:48](SPEC.md#L48)).

- [P3] Keep the viewer clock available on tablets — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/top-nav-bar.tsx:78-81
  The clock is hidden below 1024 px, but the menu that also displays it disappears at 768 px. That makes the required clock unavailable throughout the tablet range, including the captured 834 px layout, where the header has room for it. Show it in the tablet header or move it into an accessible control at that breakpoint ([SPEC.md:24](SPEC.md#L24)).

- [P3] Share the contact and report form behavior — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/utility-links.tsx:25-35
  Contact and Report duplicate the same dialog state, submit transition, success/error handling, and textarea form (`utility-links.tsx:53–91, 129–180, 219–273`). A shared text-submission dialog with separate copy and actions would keep future validation, focus, or feedback fixes from having to be made twice.

- [P3] Pass only the data rendered by the QR dialog — /tmp/review-v1/ws/p4-event-ticket/gemini-4-neon/src/features/event-detail/components/registration-card.tsx:96-96
  Passing the whole ticket to `TicketQrModal` serializes unused fields such as `ticketId`, `eventSlug`, `status`, and `checkInCode` into its client props. Pass only the event title, attendee name and email, and QR image URL that the dialog renders, as required by the minimal client-props rule ([SPEC.md:63](SPEC.md#L63)).