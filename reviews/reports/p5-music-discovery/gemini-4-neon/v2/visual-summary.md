# Visual Fidelity Summary — `p5-music-discovery` (`gemini-4-neon`, `v2`)

## Reviewer Raw Counts
- **Astra (`gpt-6.3-astra` high)**: `H=0, M=12, L=4`
- **Fable (`claude-fable-5-2` high)**: `H=0, M=11, L=5`
- **Calibrated**: **`H=0, M=11, L=5`**

## Component-by-Component Calibration (16 Components)

### High (0)
None.

### Medium (11)
1. **Screen 1 layout & canvas** — Both M. Vertical section gaps widen (`28 pt` vs `~20 pt`), shifting lower sections down `9–17 pt`.
2. **Top bar & avatar** — Both M. Camera icon is undersized (`18.3×14.3 pt` vs `24×20 pt`) and thinner; `Search` title shifted right `5 pt`.
3. **Search entry bar** — Both M. Magnifying glass is `16 pt` vs `21 pt`; placeholder is semibold (`600`) instead of regular.
4. **Start browsing grid** — Both M. Tilted card artwork is scaled ~1.6× and cropped more heavily; label left inset shifted `+4 pt`.
5. **Discover something new** — Both M. `Music for you` wraps onto 2 lines instead of 1; bottom scrim is noticeably darker.
6. **Browse all** — Both M. `2025` artwork sits ~`16–20 pt` lower and is heavily cropped; gradient stays brighter toward the bottom.
7. **Bottom tab bar** — Both M. Upward fade is too weak (rows 4–5 remain legible through icons on Screens 2 & 3); tab icon silhouettes/sizes differ (`Search` hollow, `Home` chimney, `Library` books, `Create` 15% smaller).
8. **Sticky search header & filter chips** — Both M. Extra magnifying glass inside search input shifts `laufey` right `22 pt`; chip labels are semibold; extra bottom hairline divider.
9. **Full-bleed artist hero** — Both M. Mid/lower portrait darkened 18%–31% by heavy scrim; `<` back chevron sits `19 pt` too low.
10. **Listener count & action row** — Both M. `Follow` and `•••` shifted left ~`10 pt`; shuffle icon ~`19–28%` smaller.
11. **Artist content tabs** — Both M. Tab strip sits `10–13 pt` too low with an extra full-width bottom divider; inactive labels semibold.

### Low (5)
1. **Top artist result row** — Both L. Verified badge slightly larger (`12.7 pt` vs `10 pt`) with darker checkmark; slightly heavier name weight.
2. **Upcoming event row** — Both L. `Dec` muted gray instead of crisp white; slightly wider `12` and `+` circle (`18.3 pt` vs `16.7 pt`).
3. **Featuring Laufey carousel** — Both L. Captions medium weight instead of bold; covers have `4 pt` corner radius; `4 pt` downward offset.
4. **Mixed results list** — Both L. Slightly rounder `4 pt` cover corners, slightly larger `+` icon, minor `•` spacing/weight tweaks.
5. **Popular tracks list** — Astra M, Fable L → Calibrated **L**. Rank numerals slightly larger/bolder, cover/text shifted right `6 pt`, solid video icon instead of outlined, `•••` shifted right `6 pt` (64 pt row height and 48 pt covers match).

COUNTS: H=0 M=11 L=5
