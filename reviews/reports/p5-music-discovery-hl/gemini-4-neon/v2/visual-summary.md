# Visual Fidelity Summary — `p5-music-discovery-hl` (`gemini-4-neon`, `v2`)

## Reviewer Raw Counts
- **Astra (`gpt-6.3-astra` high)**: `H=0, M=8, L=7`
- **Fable (`claude-fable-5-2` high)**: `H=0, M=5, L=11`
- **Calibrated**: **`H=0, M=5, L=11`**

## Component-by-Component Calibration (16 Components)

### High (0)
None.

### Medium (5)
1. **Browse all** — Both M. Solid flat fills instead of dark downward gradient; `2025` artwork heavily cropped/repositioned; cards ~8% shorter.
2. **Bottom tab bar** — Both M. Upward fade starts too late (row 5 bleeds brightly behind icons on Screens 2 & 3); icons sit ~`9 pt` too low; icon silhouettes differ (`Home`, `Your Library`, `Search`).
3. **Sticky search header & filter chips** — Both M. Header panel is `10 pt` taller (`y=165` vs `155`), pushing Screen 2 down; search input `298×36 pt` vs `307×32 pt`; `Cancel` ~15–18% larger.
4. **Full-bleed artist hero** — Both M. Lower portrait darkened 21–34% melting into `#111111`; `<` back chevron sits `16–18 pt` too low and thicker.
5. **Listener count & action row** — Both M. `Follow` and `•••` shifted left `12–14 pt`; shuffle icon `20–28%` smaller; clip preview frame `30×38 pt` vs `32×40 pt`.

### Low (11)
1. **Screen 1 layout & canvas** — Fable L. Minor `4–6 pt` vertical section rhythm drift and system font fallback.
2. **Top bar & avatar** — Both L. Camera icon smaller (`20×16 pt` vs `24×20 pt`) and shifted right; slightly wider `Search` title and bolder `A`.
3. **Search entry bar** — Both L. Smaller magnifying glass (`17 pt` vs `21 pt`), slightly bolder placeholder text.
4. **Start browsing grid** — Astra M, Fable L → Calibrated **L**. Card `64 pt` vs `66 pt`, slightly larger label padding, rotated artwork cropped/smaller.
5. **Discover something new** — Astra M, Fable L → Calibrated **L**. Cards `112×195 pt` vs `110×191 pt`, gap `12 pt` vs `15–16 pt`, slightly darker bottom scrim.
6. **Top artist result row** — Both L. Bolder `Laufey`, slightly larger verified badge (`12.7 pt`), slightly wider/darker `Follow` border.
7. **Upcoming event row** — Both L. Rounder `6 pt` date badge corners, wider `12` and subtitle spacing, slightly larger `+` circle.
8. **Featuring Laufey carousel** — Both L. Slightly tighter `12 pt` gap, `4 pt` cover corner radius, slightly wider caption truncating 1 char earlier.
9. **Mixed results list** — Both L. `62 pt` vs `64 pt` row spacing, `4 pt` cover corners, slightly heavier titles.
10. **Artist content tabs** — Astra M, Fable L → Calibrated **L**. Tabs shifted down `~7 pt` with slightly thicker rounded green underline.
11. **Popular tracks list** — Both L. `62 pt` row height, `4 pt` rightward shift on covers/text, brighter/smaller `•••`, wider play counts.

COUNTS: H=0 M=5 L=11
