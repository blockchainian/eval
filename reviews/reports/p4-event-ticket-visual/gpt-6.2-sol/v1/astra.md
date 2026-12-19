Mobile target sizing, form contrast and ticket-dialog focus management require correction. `npm run typecheck` and `npm run lint` passed; `npm run build` failed because Turbopack could not resolve Next.js within the workspace, which is not demonstrably caused by this patch. Both reference screenshots were inspected, but the manifest, runtime telemetry and rendered screenshots were absent, limiting visual and runtime verification to static inspection. COUNTS: H=0 M=3 L=0

Full review comments:

- [P2] Enforce 44px mobile targets for registration and invite controls — src/app/globals.css:401-403
  The mobile sizing rules omit the **Register Again** button (`registration-controls.tsx:48`), which retains the starter Button's 36px height, and the invitation email input (`message-dialog.tsx:53`), whose 14px text, padding and borders produce a height of approximately 41px. Both controls fall below the 44×44px minimum required by `SPEC.md` on mobile. Extend the mobile minimum-height rules to cover these controls.

- [P2] Increase dialog input border contrast to at least 3:1 — src/app/globals.css:333-339
  The `#9da1a4` border has approximately 2.6:1 contrast against the white dialog background. Because the fields have no contrasting fill, this border is the visual boundary identifying the editable area in the invite, contact and report dialogs. Use a darker border that meets the 3:1 interactive-control contrast requirement in `SPEC.md`.

- [P2] Move keyboard focus into the ticket dialog when it opens — src/features/event/ticket-dialog.tsx:16-17
  Setting `initialFocus={false}` explicitly suppresses Base UI's initial focus management when the QR dialog opens. Keyboard and screen-reader users consequently receive no focus transition into the modal, whose only interactive element is also visually hidden until focused or hovered on desktop. Restore initial focus management, targeting the dialog title or close button so opening the pass establishes an accessible focus location.
