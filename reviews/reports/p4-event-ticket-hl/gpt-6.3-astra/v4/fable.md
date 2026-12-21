## Verification
- `npm run typecheck`: pass (exit 0). `npm run lint`: pass (exit 0, no warnings). `npm run build`: pass (exit 0; `/` and `/api/calendar` are dynamic).
- `_review_artifacts/runtime.json`: typecheck, lint, build and test all exit 0, 12 Playwright tests passed, `errors` is empty, and all three overflow fields are empty.
- Screenshot coverage: `runtime.json` lists 4 screenshots, but `_review_artifacts/screenshots/` is empty. Visual comparison is therefore the two reference images against static reading of markup and CSS; no rendered pixels were compared.
- Read-only and dependency constraints: `mock-api/fixture.ts` is unchanged, `package.json` is unchanged, and there are no barrel files.

## Findings

### High
None.

### Medium
1. **Dialog submit button labels become unreadable on hover** (`src/app/globals.css:33`)
   - **Evidence**: `button:hover, a:hover { color: #090b0e; }` sits outside any `@layer`, so it beats Tailwind's layered `text-white`. The submit `Button` in `src/features/event/controls.tsx:137-145` uses the `default` variant (`bg-neutral-900 text-white hover:bg-neutral-800`), so on hover it shows `#090b0e` text on a `#262626` background, about 1.3:1. The `destructive` variant (Cancel Registration) drops to about 3.4:1 on `red-700`.
   - **Impact**: Violates the `SPEC.md` WCAG AA requirement (≥ 3:1 for interactive controls, ≥ 4.5:1 for body text). Mouse users lose the label on Send Invite, Send Message, Submit Report and Save just as they go to click.

2. **Every raster image sets `unoptimized`, bypassing `next/image` optimisation** (`src/app/page.tsx:28`)
   - **Evidence**: 8 occurrences: `src/app/page.tsx:28,43`, `src/features/event/header.tsx:41`, `src/features/event/community.tsx:18,46,70`, `src/features/event/registration.tsx:30,65`. The 8 avatar PNGs are 256×256 and 77–146 KB each, about 832 KB in total, shown in 24–40 px slots. The 126 KB cover PNG is also served as-is. The `formats: ['image/avif', 'image/webp']` setting in `next.config.ts` never takes effect.
   - **Impact**: Works against the `SPEC.md` "Media & Core Web Vitals" requirement. The first view downloads about 0.96 MB of unscaled PNGs, and the preloaded hero cover gets no format or size negotiation.

3. **Subscribe toggle's accessible name flips together with `aria-pressed`** (`src/features/event/controls.tsx:62`)
   - **Evidence**: `label = pressed ? 'Unsubscribe' : 'Subscribe'` feeds both `aria-label` and `title` (lines 75-76), alongside `aria-pressed={pressed}` (line 77). The default subscribed state is announced as "Unsubscribe, toggle button, pressed".
   - **Impact**: `SPEC.md` asks for the subscribe toggle to express state through `aria-pressed`. Changing the name as well makes the state contradictory for screen-reader users; the control still operates.

### Low
1. **Header colour hierarchy and glyph icons differ slightly from the reference** (`src/features/event/header.tsx:23`)
   - **Evidence**: The whole header uses `--text-secondary` (`#5c6168`). In `reference/screen-1-event-detail.png`, Events/Calendars/Discover and the clock are a lighter grey, and Create Event is near-black primary text (`header.tsx:30` gives it no separate colour). The logo and the host's X link are text characters, `✦` (`header.tsx:24-26`) and `𝕏` (`src/features/event/community.tsx:60`), so their shape depends on font fallback.
   - **Impact**: Minor colour and icon deviations from the reference; layout and structure match.

COUNTS: H=0 M=3 L=1
