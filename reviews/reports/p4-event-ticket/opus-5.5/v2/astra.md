`npm run typecheck` and `npm run lint` passed; `npm run build` failed because Turbopack could not resolve `next/package.json` within the workspace root, an apparent environment issue rather than a candidate defect. The manifest, runtime telemetry, and screenshots were absent, so rendered routes, console and hydration errors, overflow, and CLS could not be verified. Static review found accessibility and UX discrepancies. COUNTS: H=0 M=2 L=4

Full review comments:

- [P2] Add spacing between mobile navigation tap targets — src/features/navigation/components/mobile-nav-menu.tsx:23-25
  The mobile menu renders Events, Calendars, and Discover as consecutive 44px-high links with no spacing between them. The `gap-3` on each link only separates its icon and label. Add at least 8px between adjacent menu items to satisfy the mobile touch-target requirement in `SPEC.md:17`.

- [P2] Increase contrast of form controls and focus indicators — src/features/registration/components/reminder-settings-dialog.tsx:113-116
  Unchecked reminder radios use `ring-neutral-300` against white, giving approximately 1.5:1 contrast instead of the required 3:1. The same issue affects the input borders in `src/components/text-form-dialog.tsx:113` and the low-opacity focus rings in `src/components/ui/button.tsx:7` and `subscribe-toggle.tsx:39`. Use sufficiently contrasting control boundaries and keyboard focus indicators to meet `SPEC.md:11`.

- [P3] Preserve dialog input when server validation fails — src/components/text-form-dialog.tsx:94-97
  The uncontrolled form fields reset after a normally resolved React form action, including when the action returns `{ok: false}`. For example, an invitation address such as `alex@example` passes native email validation but fails the Zod schema, leaving the user with an error and an empty field. Preserve submitted values on failure so users can correct them rather than retype them across all three text dialogs.

- [P3] Avoid presenting the QR dialog as an Apple Wallet action — src/features/registration/components/ticket-pass-dialog.tsx:39-41
  The Apple Wallet control is a second trigger for the same QR dialog, despite its accessible name promising to add the ticket to Apple Wallet. Activating it therefore performs a different action from the one announced. Keep the required Wallet icon distinct from the QR trigger and communicate its availability accurately without implying an unsupported Wallet integration.

- [P3] Retain the viewer clock at tablet widths — src/features/navigation/components/top-nav.tsx:57-59
  The `hidden lg:inline` classes remove `viewer.clockDisplay` at the specified 834px tablet viewport, even though the full desktop navigation remains visible there. Keep the clock available in the tablet header as required by `SPEC.md:24`, or provide an accessible collapsed alternative where space is insufficient.

- [P3] Make the subscription toggle circular — src/features/community/components/subscribe-toggle.tsx:38-42
  The subscription toggle combines a fixed height with horizontal padding and visible text, producing a wide pill rather than the circular control specified in `SPEC.md:29`. Use equal width and height with the existing state icons, retaining an accessible Subscribe/Subscribed name and `aria-pressed` state.
