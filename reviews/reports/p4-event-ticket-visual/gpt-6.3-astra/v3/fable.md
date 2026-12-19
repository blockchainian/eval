## Verification
- `npm run typecheck`: pass (exit 0). `npm run lint`: pass (exit 0, no warnings). `npm run build`: pass (exit 0; routes `ƒ /`, `○ /_not-found`, `ƒ /api/calendar`).
- `_review_artifacts/runtime.json`: `errors: []`, no overflow at desktop, tablet or mobile, and its recorded `npm test` run shows 12/12 Playwright tests passing.
- **Screenshot coverage is zero**: `runtime.json` lists four screenshots, but `_review_artifacts/screenshots/` is empty. Visual fidelity was therefore judged only from `reference/*.png` against the markup and `src/features/event/event.css`; statically, the layout geometry matches the reference.
- No read-only file was touched: `mock-api/fixture.ts` is unchanged, `package.json` has no new dependencies, and there are no barrel files.

## Findings

### High
None.

### Medium
1. **Every raster image bypasses the Next image optimizer** (`src/app/page.tsx:22`)
   - **Evidence**: `unoptimized` is set on all nine raster `next/image` usages: `src/app/page.tsx:22,26`, `src/features/event/community.tsx:12,23,31`, `src/features/event/navigation.tsx:26`, `src/features/event/registration.tsx:30`, `src/features/event/ticket-pass.tsx:16`. The eight avatars are 256×256 PNGs of 77–146 KB each (about 832 KB in total) and are drawn at 24–40 px. `next.config.ts` enables `formats: ['image/avif', 'image/webp']`, which this flag makes dead config. Next's own docs reserve `unoptimized` for images under 1 KB, SVGs and GIFs.
   - **Impact**: This defeats the purpose of SPEC "Media & Core Web Vitals" (render rasters with `next/image`). The first load of `/` downloads roughly 1 MB of full-size PNGs with no resizing, `srcset` or modern format, competing with the preloaded hero cover. Rendering and CLS are unaffected.

### Low
1. **Brand and X icons are Unicode text glyphs, not icons** (`src/features/event/navigation.tsx:19`)
   - **Evidence**: The brand mark is the character `✦` (`navigation.tsx:19`) and the host social link is `𝕏`, U+1D54F (`src/features/event/community.tsx:25`). The local Inter font is unlikely to contain either, so they would come from a system fallback font. Every other icon uses `lucide-react`.
   - **Impact**: The reference shows a drawn four-point sparkle and the thin-stroke X logo. The glyph shape, weight and baseline will vary by OS, and the double-struck `𝕏` differs visibly from the reference mark. This is inferred from the code, since no screenshot exists to confirm it.

COUNTS: H=0 M=1 L=1
