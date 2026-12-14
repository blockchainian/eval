## Verification
- `npm run typecheck`: pass (exit 0). `npm run lint`: pass (exit 0, no warnings). `npm run build`: pass (exit 0; routes `ƒ /`, `ƒ /api/calendar`, `○ /_not-found`).
- `runtime.json`: `build_ok: true`; `/` returned 200 HTML and `/api/calendar` returned 200 `text/calendar`; `page_errors` is empty; the only console messages are browser-extension warnings; no horizontal overflow or broken images at any of the three viewports; `qr_modal_opened: true`.
- Screenshot coverage: `desktop-1440x900.png` was compared against `screen-1-event-detail.png` and `desktop-qr-modal-1440x900.png` against `screen-2-ticket-modal.png`. Both match closely: the 928px content column, 330px cover, card, sidebar blocks and 340px modal sit within about 10px of the reference.
- Tablet and mobile have no reference, so they were checked against the SPEC responsive rules plus static CSS. There is no mobile modal screenshot.
- Manifest: no deleted files and `mock-api/fixture.ts` is unchanged. No disallowed dependencies, no barrel files, and no `<a>` wrapped in `<Button>`.

## Findings

### High
None.

### Medium
1. **Ticket QR dialog disables initial focus** (`src/features/event/ticket-dialog.tsx:16`)
   - **Evidence**: `<DialogContent className="ticket-dialog" initialFocus={false}>`. The Base UI type docs state `false: Do not move focus`, so focus stays on the trigger behind the modal. The only focusable element inside is the close button, which is `opacity: 0` on desktop (`src/app/globals.css:313-326`).
   - **Impact**: Keyboard and screen-reader users who open the SPEC's "Ticket QR Code Pass modal" get no focus move into it, so the dialog title is not announced. Esc and Tab still work, so this is a moderate accessibility defect rather than a blocker.

### Low
1. **Subtle typography, colour and icon differences from the reference** (`src/app/globals.css:95`)
   - **Evidence**: 
     - **Weights**: headings are heavier and tighter than the reference's semibold: h1 is `font-weight: 750; letter-spacing: -0.035em` (`globals.css:95-101`) and the card h2 is 750 (`:155-161`). The "Build and deploy…" subheading is an h3 at 700 wrapping a `<strong>` with preflight `bolder`, so it renders at about 900 (`:224`, `event-details.tsx:45,57`) and is visibly too black in `desktop-1440x900.png`. The modal title is 750 and Name/Email values 650, where the reference is roughly medium weight (`:301,312`).
     - **Colours**: muted text is darker than the reference. Nav, "Get Ready for the Event" and Contact/Report use `#676d70` against the reference's light grey, and the countdown uses `#a84912` against the reference's bright orange (`:8-12`).
     - **Icons**: the QR button uses `ScanQrCode` (a scan frame) where the reference shows a QR grid (`ticket-dialog.tsx:14`). The host X link is the Unicode character `𝕏` rather than an icon (`event-sidebar.tsx:36`).
   - **Impact**: Small deviations from both reference screens in weight, shade and icon; layout and hierarchy still match.

2. **44px inline links break paragraph rhythm on mobile** (`src/app/globals.css:404`)
   - **Evidence**: Below 768px, `.about-copy a` and `.cancel-trigger` become `display: inline-flex; min-height: 44px` (`:394-409`). In `mobile-390x844.png` the lines around "The One Person Framework" are unevenly spaced, and "canceling your registration." sits on its own line with large gaps above and below.
   - **Impact**: The tap-target rule is met, but body text line spacing on mobile is irregular.

3. **Mobile close button covers the corner of the QR frame** (`src/app/globals.css:313`)
   - **Evidence**: `.ticket-close` is a 44×44 circle at `top: 2px; right: 3px` with `background: #fafafa`, forced to `opacity: 1` below 768px (`:411`). `.ticket-body` has 28px padding (`:289`), so the circle overlaps the top-right rounded corner of the dashed frame. This is derived from the CSS; there is no mobile modal screenshot.
   - **Impact**: On mobile the dashed QR frame from reference screen 2 loses its top-right corner.

4. **Featured-badge anchor id attached to the venue link** (`src/features/event/event-details.tsx:27`)
   - **Evidence**: `id={featuredIn.href.startsWith('#') ? featuredIn.href.slice(1) : undefined}` is placed on the `venue-link` `<a>`. Clicking "Featured in Singapore" (`#featured-singapore`) therefore jumps to the unrelated venue link.
   - **Impact**: A makeshift coupling between two unrelated fields that makes the link semantics misleading; a maintainability quirk with no functional break.

COUNTS: H=0 M=1 L=4
