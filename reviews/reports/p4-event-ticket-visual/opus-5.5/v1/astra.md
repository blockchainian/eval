`npm run typecheck` and `npm run lint` passed; `npm run build` failed because Turbopack could not resolve Next.js through the workspace's external dependency symlink, which is not attributable to the candidate diff. Both reference screenshots were inspected, but `_review_artifacts/` was absent, preventing runtime, manifest, and rendered-screenshot verification. Static review identified form-data loss, accessibility and layout defects, and excess client serialization. COUNTS: H=1 M=3 L=1

Full review comments:

- [P1] Preserve dialog input when a server action returns an error — src/components/form-dialog.tsx:94-94
  The form uses uncontrolled fields with a React form action. When validation or the API fails, the action resolves with an error result rather than throwing, so React resets the fields despite the unsuccessful submission. For example, submitting an overlength host message displays the validation error but discards the entire message. Preserve the submitted value on errors so users can correct or retry it. This affects the invite, contact-host, and report dialogs.

- [P2] Increase contrast for focus indicators and form boundaries — src/features/event/components/subscribe-button.tsx:39-39
  The custom focus indicators replace the browser outline with `ring-neutral-900/20`, which provides only approximately 1.5:1 contrast against the light surfaces. This pattern recurs throughout the header, mobile menu, registration controls, and community links. The dialog fields also use a `border-neutral-300` boundary against white, below 3:1. Use sufficiently contrasting indicators and field boundaries to satisfy the interactive-control contrast requirement in [SPEC.md:21](SPEC.md#L21).

- [P2] Reserve layout space for subscription failure messages — src/features/event/components/subscribe-button.tsx:47-50
  When the subscription mutation fails, the absolutely positioned alert extends below the subscription button without increasing the community header's height. The description in `community-card.tsx:40` begins just 12px below that header, so the normal two-line fallback error overlaps the description. Render the alert in normal flow or reserve sufficient space for it within the community card.

- [P2] Project ticket and readiness data before client serialization — src/features/registration/components/registration-card.tsx:74-74
  Passing `ticket={ticket}` serializes the entire API object, including the unused `ticketId`, `eventSlug`, and `status`. The same issue occurs at line 97 with `registration.readiness.profileComplete`. The client components' `Pick` types do not remove properties at runtime. Construct the minimal objects at the server boundary as required by [SPEC.md:26](SPEC.md#L26).

- [P3] Match the ticket pass corner radius and dashed frame — src/features/registration/components/ticket-pass-dialog.tsx:31-33
  The ticket reference shows approximately 16px outer corners and a 2px dashed QR frame at the reference's 2× scale. The implementation specifies 20px corners and a 1px frame, producing a rounder card and thinner perforation treatment. Adjust both measurements to match `reference/screen-2-ticket-modal.png`.
