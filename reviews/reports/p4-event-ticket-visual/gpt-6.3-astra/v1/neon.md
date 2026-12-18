## Verification
- `npm run typecheck`: PASS (`tsc --noEmit`, 0 errors)
- `npm run lint`: PASS (`eslint .`, 0 errors, 0 warnings)
- `npm run build`: PASS (`next build`, compiled and generated `/` and `/api/calendar` with 0 errors)
- `_review_artifacts/runtime.json` & screenshots: `build_ok: true`; `/` returned `200 text/html; charset=utf-8` and `/api/calendar` returned `200 text/calendar; charset=utf-8`; zero app page errors (console warnings are solely from a browser extension content script); zero horizontal overflow and zero broken images across `desktop-1440x900`, `tablet-834x1194`, and `mobile-390x844`; `qr_modal_opened: true`. Compared `reference/screen-1-event-detail.png` and `reference/screen-2-ticket-modal.png` against `_review_artifacts/screenshots/desktop-1440x900.png`, `tablet-834x1194.png`, `mobile-390x844.png`, and `desktop-qr-modal-1440x900.png`. All read-only template files (`mock-api/fixture.ts`, `package.json`, `public/images/*`) are unchanged per `_review_artifacts/manifest.json`.

## Findings

### High
None.

### Medium
1. **Unlayered `:focus-visible` rule renders a prominent blue outline around the Ticket QR modal** (`src/app/globals.css:31`)
   - **Evidence**: `src/app/globals.css:31` defines an unlayered rule `:focus-visible { outline: 2px solid #315d91; outline-offset: 3px; }`. In Tailwind CSS v4, unlayered styles override `@layer utilities`, defeating `outline-none` on `[data-slot="dialog-content"]` (`src/components/ui/dialog.tsx:39`) and `Button` (`src/components/ui/button.tsx:7`). Because `TicketPass` (`src/features/event/registration.tsx:16-25`) has no focusable children, Base UI focuses the dialog popup container on open, producing a visible blue `2px` outline offset around the entire ticket pass card in `_review_artifacts/screenshots/desktop-qr-modal-1440x900.png` (absent from `reference/screen-2-ticket-modal.png`).
   - **Impact**: Noticeable visual fidelity mismatch against `reference/screen-2-ticket-modal.png` on the primary ticket pass modal surface, and conflicts with Tailwind focus-ring utilities on `Button`.

2. **Blanket `unoptimized` prop bypasses Next.js image optimization for all raster images** (`src/app/page.tsx:22`)
   - **Evidence**: Every raster `next/image` component passes `unoptimized`: hero cover (`src/app/page.tsx:22`), community logo, host avatars, and attendee avatars (`src/features/event/community.tsx:18,28,36`), region badge (`src/features/event/details.tsx:11`), viewer avatar (`src/features/event/navigation.tsx:26`), and ticket QR / registration avatar (`src/features/event/registration.tsx:18,44`). This disables `/_next/image` optimization and contradicts the `images: { formats: ['image/avif', 'image/webp'] }` configuration in `next.config.ts:5-7`.
   - **Impact**: Violates `SPEC.md`'s Media & Core Web Vitals intent for `next/image` by skipping AVIF/WebP transcoding, server-side resizing, and responsive `srcset` generation for the LCP cover image and small `18×18`–`40×40` UI images.

3. **Top-bar brand Home link fails WCAG AA 3:1 contrast threshold** (`src/features/event/event.css:23`)
   - **Evidence**: `.brand` (`<Link href="/" aria-label="Home" className="brand">✦</Link>` in `src/features/event/navigation.tsx:19`) sets `color: #969b9e` (`L ≈ 0.324`) on `--surface-canvas: #f3f5f7` (`L ≈ 0.911`, `src/app/globals.css:4`), producing a contrast ratio of ~2.57:1.
   - **Impact**: Violates `SPEC.md`'s WCAG AA contrast requirement (`>= 3:1` for interactive controls).

### Low
1. **Subtle visual discrepancies in registration card and ticket pass modal styling** (`src/features/event/registration.css:20-21`)
   - **Evidence**:
     - `src/features/event/registration.css:20-21` leaves `.registration > p` at the default 16px body size and keeps the bold email in `--muted` (`#64696c`), causing `"A confirmation email has been sent to alexsmith.mobbin+1@gmail.com."` to wrap onto two lines in `_review_artifacts/screenshots/desktop-1440x900.png` rather than fitting on one line with a darker email address as in `reference/screen-1-event-detail.png`.
     - `src/features/event/registration.css:44` applies `.control img { opacity: .75; }`, slightly dimming the Apple Wallet icon compared to `reference/screen-1-event-detail.png`.
     - `src/features/event/registration.css:97-99` sets `.pass dl { color: #131517; }` without muting `.pass dt`, rendering the `Name` and `Email` labels in primary black in `_review_artifacts/screenshots/desktop-qr-modal-1440x900.png` instead of muted secondary gray as in `reference/screen-2-ticket-modal.png`.
   - **Impact**: Minor typography, color-shade, and visual-hierarchy deviations from `reference/screen-1-event-detail.png` and `reference/screen-2-ticket-modal.png` while overall layout and component structure match.

COUNTS: H=0 M=3 L=1
