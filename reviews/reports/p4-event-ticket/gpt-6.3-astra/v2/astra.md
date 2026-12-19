COUNTS: H=1 M=4 L=1. `npm run typecheck` and `npm run lint` passed; `npm run build` failed because Turbopack could not resolve Next.js through the workspace's external dependency symlink, which is not attributable to the patch. The manifest, runtime telemetry and screenshots were absent, so route, console, hydration and rendered-overflow checks remain unverified; static inspection identified mutation error-handling and responsive accessibility defects.

Full review comments:

- [P1] Handle rejected Server Actions in registration and preference controls — src/features/event/preferences.tsx:13-17
  If the browser loses connectivity while submitting a registration change, `mutateEvent()` rejects before the Server Action can return its structured error. The rejection escapes the transition and reaches React's error boundary instead of displaying recoverable feedback. The same problem affects reminder changes at `preferences.tsx:58` and subscriptions at `subscribe.tsx:16`. Handle rejected calls as well as returned errors, as `message-dialog.tsx:58–68` already does.

- [P2] Prevent the cover glow from causing horizontal mobile overflow — src/features/event/responsive.css:24-27
  At a 540px viewport, `.event-layout` is 500px wide with 20px side margins, but the absolutely positioned glow extends 25px beyond each cover edge. Its right edge therefore exceeds the viewport by 5px. This occurs across intermediate mobile widths even though the specified 390px example fits. Constrain the glow's horizontal extent to the available gutter so the responsive layout remains free of horizontal scrolling.

- [P2] Align mobile keyboard navigation with the visual task order — src/features/event/responsive.css:25-28
  The mobile layout moves `aside` below About Event using CSS `order`, but `page.tsx:33–38` still places Community before Overview and Registration in the DOM. Keyboard and screen-reader users consequently encounter subscription, host, contact and report controls before the event details and ticket actions, jumping down the page and back up. Preserve the task-first sequence required by `SPEC.md:16` in document order and use desktop grid placement for the two-column presentation.

- [P2] Preserve the required spacing around the cancellation target — src/features/event/responsive.css:37-38
  The mobile cancellation button has a 44px minimum height but negative 10px vertical margins. At 390px, the card body's 16px bottom padding from `registration.css:113` consequently leaves only 6px between the cancellation hit area and the interactive reminder footer when the button occupies the final line. Remove the negative margins or compensate with sufficient surrounding space to meet the 8px minimum in `SPEC.md:17`.

- [P2] Increase contrast of the message and invitation input boundaries — src/features/event/message-dialog.tsx:41-42
  The shared input styling uses a neutral-300 border against a neutral-50 field and white dialog surface, providing approximately 1.4–1.5:1 contrast. The empty fields have no other sufficiently contrasting boundary, making them difficult to identify before focus in all three dialogs. Use a border meeting the 3:1 interactive-control contrast requirement in `SPEC.md:11`.

- [P3] Retain the viewer clock and Create Event item on smaller screens — src/features/event/responsive.css:16-16
  The tablet rules hide `viewer.clockDisplay`, and the mobile rules hide both the clock and Create Event without including either in the collapsed menu. `navigation.tsx:8–13` only supplies Events, Calendars and Discover to that menu. Preserve access to the specified header information and item through the responsive navigation rather than removing them entirely (`SPEC.md:16,24`).
