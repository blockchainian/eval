## Verification
- `npm run typecheck`: pass (exit 0). `npm run lint`: pass (exit 0, no warnings). `npm run build`: pass (exit 0; routes `/` and `/api/calendar` dynamic).
- `_review_artifacts/runtime.json`: `ok: true`, no console, page, hydration or failed-request errors, `modalOpened: true`, and no horizontal overflow at 1512×945, 768×1024 and 390×844.
- Screenshot coverage: `desktop-1512x945.png` against `reference/screen-1-event-detail.png` and `ticket-modal-1512x945.png` against `reference/screen-2-ticket-modal.png` both match closely in layout, card anatomy, typography and modal structure. Tablet and mobile have no reference; mobile order is cover → header → registration → about → community with a hamburger menu.
- Not verified by render: the SPEC viewports 1440×900 and 834×1194 are not in the artifacts, so those were checked from the code only. `npm test` was not run (not permitted).
- Integrity: `mock-api/fixture.ts` and `package.json` are unchanged, there are no barrel files, and no `<a>` is wrapped in `Button`.

## Findings

### High
None.

### Medium
1. **Every raster image bypasses the Next image optimizer** (`src/app/page.tsx:32`)
   - **Evidence**: `unoptimized` is set on all `next/image` raster usages: `src/app/page.tsx:32`, `src/features/event/community.tsx:22,41,54`, `src/features/event/event-details.tsx:11`, `src/features/event/registration.tsx:36`, `src/features/event/navigation.tsx:31`, `src/features/event/ticket-pass.tsx:38`. The avatars are 256×256 PNGs of 77–146 KB each and are drawn at 24–40 px; about eight distinct ones load on `/`, roughly 830 KB, plus the 126 KB cover. The starter's `next.config.ts` sets `formats: ['image/avif', 'image/webp']`, which this makes inert.
   - **Impact**: Violates the intent of SPEC "Media & Core Web Vitals": `next/image` is reduced to a plain `<img>` with no resizing, `srcset` or modern formats. The page renders correctly, but it ships close to 1 MB of images for thumbnails.

2. **Subscribe toggle changes its accessible name together with `aria-pressed`** (`src/features/event/subscription.tsx:24`)
   - **Evidence**: `aria-label={active ? 'Unsubscribe' : 'Subscribe'}` sits next to `aria-pressed={active}`. When subscribed, a screen reader announces "Unsubscribe, toggle button, pressed"; when not, "Subscribe, not pressed".
   - **Impact**: SPEC requires an `aria-pressed` subscribe toggle. Flipping the label as well encodes the state twice, in contradictory terms. The control still works, so this is impaired ARIA semantics, not a blocker.

### Low
1. **Subtle visual discrepancies against the reference** (`src/features/event/ticket-pass.tsx:25`)
   - **Evidence**:
     - The QR button uses `ScanQrCode` (corner brackets) where the reference shows a QR-grid glyph.
     - The host X link is the Unicode character `𝕏` (`src/features/event/community.tsx:44`), which renders smaller and thinner than the reference X logo.
     - Muted text is darker than the reference: nav links and clock (`src/features/event/navigation.tsx:19`), the "Get Ready for the Event" title (`src/features/event/reminder.tsx:30-32`), and "Contact the Host" / "Report Event" (`src/features/event/message-dialogs.tsx:15`). This flattens the muted-versus-primary hierarchy, and appears to be a trade for the SPEC's AA contrast rule.
     - On mobile, the inline 44 px targets (`src/features/event/event-details.tsx:53`, `src/features/event/registration-status.tsx:38`) make their text lines taller, so line spacing is uneven in the About paragraph and the cancel sentence (`mobile-390x844.png`).
   - **Impact**: Minor icon-silhouette, shade and line-rhythm differences; layout, hierarchy and component structure match.

2. **Unused design tokens and repeated hard-coded hex values** (`src/app/globals.css:3`)
   - **Evidence**: `--surface-card`, `--surface-elevated`, `--surface-control`, `--text-secondary`, `--text-tertiary`, `--border-subtle`, `--accent-event` and `--accent-countdown` are never referenced. Components hard-code the same values instead: `#5c6168` about eight times (e.g. `src/features/event/community.tsx:18`, `src/features/event/event-details.tsx:26,34,44`, `src/features/event/registration.tsx:17`), `#131517` four times, and `#f8f8fa`. The control surface also drifts: `#f0eff2` (`src/features/event/registration.tsx:52,57`, `src/features/event/message-dialogs.tsx:84`), `#efeff2` (`src/features/event/ticket-pass.tsx:23`) and the token's `#eeedf1`.
   - **Impact**: Dead tokens and a duplicated source of truth for the palette; no behavioural effect.

3. **Calendar proxy does not handle an upstream fetch failure** (`src/app/api/calendar/route.ts:4`)
   - **Evidence**: `await fetch(...)` has no `try/catch`. Only non-OK responses are handled (line 9); a connection failure to the mock API throws and surfaces as a generic 500.
   - **Impact**: Minor defensive gap on the **Add to Calendar** path; the normal flow works.

COUNTS: H=0 M=2 L=3
