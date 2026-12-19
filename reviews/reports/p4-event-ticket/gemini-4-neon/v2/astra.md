Verification: `npm run typecheck` and `npm run lint` passed; `npm run build` failed because Turbopack could not resolve Next.js through the workspace's external dependency symlink, which is not attributable to the patch. The manifest, runtime.json, and screenshots were absent, so routes, console/hydration errors, and rendered overflow could not be verified. Static inspection identified accessibility, visual, and client-boundary violations. COUNTS: H=0 M=6 L=2

Full review comments:

- [P2] Restore the cover's visible ambient glow — src/features/event-detail/event-cover.tsx:11-14
  The glow uses `-z-10`, but its relatively positioned wrapper does not establish a stacking context. Consequently, the glow paints behind the opaque canvas in `src/app/page.tsx:26`, hiding the required theme-colored effect. Establish an isolated stacking context on the cover wrapper so the gradient remains behind the image but above the page background (`SPEC.md:10`).

- [P2] Meet the mobile minimum tap target requirement for links — src/features/event-detail/about-event-section.tsx:11-16
  The About Event external link remains an unpadded inline anchor in 15px text with a roughly 25px line height. The community link in `src/features/event-detail/presented-by-card.tsx:22` similarly has a 36px logo and no minimum height. Both fall short of the 44px mobile target required by `SPEC.md:17`. Give these links adequate mobile hit areas while preserving the desktop presentation.

- [P2] Increase countdown text contrast to meet WCAG AA — src/features/registration/registration-card.tsx:64-67
  The countdown renders 12px text using `--accent-countdown` (`#c85d17`) against `--surface-elevated` (`#ffffff`). This produces approximately 4.17:1 contrast, below the 4.5:1 minimum for normal-sized text in `SPEC.md:11`. Use a darker warm amber that meets the threshold while retaining the requested countdown emphasis.

- [P2] Implement keyboard navigation for the reminder radio group — src/features/registration/reminder-preference-dialog.tsx:153-159
  The reminder choices advertise `radiogroup` and `radio` semantics, but each is an independently tabbable button with only an `onClick` handler. Arrow keys do not move between choices, and Tab visits every option instead of entering the group at the selected choice. Use native radio inputs, Base UI RadioGroup, or implement the corresponding keyboard and focus behavior so the announced semantics match the interaction.

- [P2] Pass only the fields consumed by client-side dialogs — src/features/registration/registration-card.tsx:103-108
  Passing the entire `EventTicket` to `TicketQrModal` serializes `ticketId`, `eventSlug`, `checkInCode`, and `status` despite the modal only reading the image URL, title, name, and email. Similarly, `readiness` at line 150 includes an unused `profileComplete` field. Project these objects to the fields actually consumed by their client components to satisfy the minimal serializable props requirement in `SPEC.md:63`.

- [P2] Consolidate the duplicated contact and report dialog logic — src/features/event-detail/event-utility-links.tsx:29-39
  The two utility dialogs duplicate their five state hooks, open/reset handlers, submission transitions, error handling, success rendering, textarea forms, and action controls (`event-utility-links.tsx:29–97`, `101–185`, and `187–272`). The differences are predominantly copy, the mutation, and the destructive variant. Extract a shared message-dialog implementation with separate instances so fixes to submission and dismissal behavior do not need to be repeated across both flows.

- [P3] Keep the viewer clock accessible at tablet widths — src/features/navigation/top-nav-bar.tsx:62-64
  The clock is hidden until `lg`, while its alternative in `src/features/navigation/mobile-nav-menu.tsx:29` is hidden starting at `md`. At the specified 834px tablet viewport, neither clock is available, so the required `viewer.clockDisplay` disappears from navigation (`SPEC.md:24`). Show it in the tablet header or provide an accessible collapsed alternative.

- [P3] Prevent pending submissions from overwriting newer drafts — src/features/registration/invite-friend-dialog.tsx:59-60
  The invite input remains editable while the action is pending, but a successful response unconditionally clears the input. If the user starts entering another address before the first response arrives, that new draft is lost. The contact and report forms repeat this pattern in `src/features/event-detail/event-utility-links.tsx:74–75,94–95`, and their late responses can also restore a success screen after dismissal. Disable editing during submission or reconcile results with the submitted draft and current dialog session.
