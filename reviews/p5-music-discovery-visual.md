# Blind Visual Fidelity Review Prompt — `p5-music-discovery` / `p5-music-discovery-hl`

You are performing a strict, independent, **blind** visual fidelity review of a single anonymized candidate implementation of the three-screen iOS music discovery flow (`Search Home`, `Search Results`, and `Artist Profile`). Judge only how closely the candidate's rendered iOS screens match the original reference screens.

## Scope & Rules

1. **Workspace & Inputs**: Review ONLY the files inside `{WORKSPACE_DIR}`:
   - `reference/` — the three original iOS screens (`screen-1-search-home.png`, `screen-2-search-results.png`, `screen-3-artist-profile.png`), captured at a `393×852` iOS-point viewport at `3×` device pixel ratio (`1179×2556` image pixels).
   - `rendered/` — the candidate's same three screens, captured at the same iOS viewport and pixel ratio against the same fixture data.
   - `compare/` — pre-cut comparison images at full resolution, each labelled `REFERENCE` and `CANDIDATE` and cut from the same viewport box: `overview-screen-1.png`, `overview-screen-2.png`, `overview-screen-3.png` (whole screens at half resolution), `s1-header-search.png`, `s1-start-browsing.png`, `s1-discover.png`, `s1-browse-all-tabs.png`, `s2-header-chips.png`, `s2-artist-event.png`, `s2-featuring.png`, `s2-results-list.png`, `s3-hero-header.png`, `s3-actions-tabs.png`, `s3-popular-tracks.png`.
   - `src/` — the candidate's source, only for locating the component or style behind a visual difference.
2. **Strict Isolation**: Do NOT access, read, or inspect any files outside `{WORKSPACE_DIR}` (no parent directories, no git history, no other candidates).
3. **Verification Mode (Images + Static Inspection Only)**: Do NOT edit `reference/`, `rendered/`, `compare/`, or `src/`. Do NOT install dependencies, start Metro, mock API servers, or simulators, or make network requests. You MAY crop, zoom, and measure the PNGs with local image tooling (`python3` with Pillow, or `sips`), writing scratch files only under `{WORKSPACE_DIR}/.scratch/`. Measure before claiming a size, offset, or colour difference, and state measurements in **iOS points (image pixels ÷ 3)**.
4. **Single-Agent Review (No Delegation)**: Perform the entire review yourself in this single session. Do NOT spawn subagents, delegate to other agents or AI models, or call external MCP servers (this overrides any general instruction to use subagents).
5. **Visual Fidelity Only**: Report only differences visible in the three rendered screens. Do NOT report code quality, architecture, functionality, data wiring, accessibility, or states/scroll positions that the reference screens do not show. Do report invented UI chrome not present in the reference screens (such as a floating mini-player bar, extra banners, or drawers).

## Review Focus

Compare the candidate against the reference component by component. Every finding belongs to exactly one component from this list:

**Screen 1 — Search Home**

1. **Screen 1 layout & canvas** — `#141115` dark canvas, `16 pt` horizontal padding, vertical section rhythm, safe-area top spacing, and absence of invented chrome.
2. **Top bar & avatar** — `#1BE68F` circular `A` avatar (`33×33 pt`), bold white `Search` title (~`24 pt`), right camera icon (`24×20 pt`).
3. **Search entry bar** — full-width `#FFFFFF` rounded bar (`361×48 pt`, `6 pt` radius), black magnifying glass and `What do you want to listen to?` placeholder.
4. **Start browsing grid** — `Start browsing` heading (~`20 pt`), 2×2 colored cards (`173×66 pt`, `15 pt` column gap, `14 pt` row gap, `6 pt` radius) for `Music` (`#DC158F`), `Podcasts` (`#026453`), `Audiobooks` (`#1E3468`), and `Live Events` (`#8500EA`), top-left bold white labels, bottom-right `25°` tilted clipped artwork.
5. **Discover something new** — `Discover something new` heading, 3 equal-width vertical rounded cards (`110×191 pt`, `16 pt` gap, `10 pt` radius) for `Music for you`, `#avoidant`, and `#sad girl`, bottom scrim gradient and bold white labels (~`14 pt`).
6. **Browse all** — `Browse all` heading, 2-column tall colored cards (`173 pt` wide, `15 pt` gap, `6 pt` radius) for `2025 in Music` (`#8F7304` top gradient) and `2025 in Podcasts` (`#62820C` top gradient), gradient surfaces and tilted `2025` artwork.
7. **Bottom tab bar** — dark upward gradient fade over content, 4 evenly spaced tabs (`Home`, `Search` active white, `Your Library`, `Create`), icon (~`24 pt`) and caption (~`10–11 pt`) proportions, home-indicator safe-area clearance, and no invented floating mini-player bar above it.

**Screen 2 — Search Results (`laufey`)**

8. **Sticky search header & filter chips** — `#211E21` top panel (`y = 0–155 pt`) vs `#141115` body separation, `#373438` search field (`307×32 pt`, `8 pt` radius) with `laufey` and `×` clear button, `Cancel` text button, horizontally scrolling `#403E41` filter pills (`32 pt` tall, `16 pt` radius, `8 pt` gap) for `Songs`, `Artists`, `Albums`, `Playlists`, `Profiles`.
9. **Top artist result row** — `48×48 pt` circular Laufey avatar, `Laufey` (~`16 pt` bold white) + `#1978F4` blue verified checkmark badge, `Artist` subtitle (~`13 pt` muted gray), outlined pill `Follow` button (`73×35 pt`, `18 pt` radius).
10. **Upcoming event row** — `48×48 pt` rounded dark calendar tile (`#211E21`, `4 pt` radius, `Dec` / bold `12`), `Laufey`, `Event • Madison Square Garden, New York`, right circular `+` button.
11. **Featuring Laufey carousel** — `Featuring Laufey` heading, horizontal `114×114 pt` square covers (`14 pt` gap) for `This Is Laufey`, `Laufey Radio`, and `Pop Rising presents Best Pop Songs of 2025`, max-2-line captions (~`13 pt`), spacing.
12. **Mixed results list** — `64 pt` rows with `48×48 pt` covers (`2–4 pt` radius), title/subtitle hierarchy (`From The Start`, `A Very Laufey Holiday`, `Lover Girl`, `Best Laufey songs`, `Santa Baby`), right action icons (`•••` + `⊕` for songs; `⊕` only for album/playlist).

**Screen 3 — Artist Profile (`Laufey`)**

13. **Full-bleed artist hero** — edge-to-edge top hero portrait extending under status bar (`~318 pt` tall), top-left `<` back icon, bottom-left oversized bold white `Laufey` display title (`~48–54 pt`) over dark bottom gradient fading into `#111111`.
14. **Listener count & action row** — `36.2M monthly listeners` (~`13–14 pt` muted gray), bordered vertical clip preview thumb (`32×40 pt` outer frame with `2 pt` gray border, `2 pt` inset, `24×32 pt` inner image), outlined `Follow` pill (`72×32 pt`), `•••` icon, shuffle icon, `#1ED860` circular play button (`49×49 pt`) with black play triangle.
15. **Artist content tabs** — `Music` (active bold white + `#1DD860` `2–3 pt` underline), `Clips`, `Events`, `Merch` spacing and alignment.
16. **Popular tracks list** — `Popular` heading, ranked `1–5` rows (`64 pt` height) with centered rank numeral, `48×48 pt` cover, track title (~`15–16 pt`), `tabular-nums` play count (~`13 pt` muted gray; row 3 with video icon + `Video •` prefix), right `•••` icon, and clean dark upward gradient fade behind the bottom tab bar.

For each component check layout and position, size and proportion, typography (size, weight, colour, line breaks), surfaces (fill, border, radius, shadow, gradient), colour and accent treatment, iconography, and missing or extra elements.

## Severity Rubric (H / M / L)

Classify each real difference into exactly one level:

- **High (H)** — major visual departure: a component shown in the reference is missing or structurally broken; the overall screen layout or grid structure is fundamentally wrong; wrong theme or surface polarity; broken or missing artwork; unreadable overlapping or clipped content.
- **Medium (M)** — noticeable mismatch, visible at a glance without a side-by-side comparison: clearly wrong component anatomy; wrong surface, gradient, or card styling; a size or proportion off by roughly 10% or more, or a position off by roughly 8 pt or more; a typography scale or hierarchy difference that changes line breaks or emphasis; wrong colour palette or accent treatment; a missing or extra secondary element such as a badge, calendar tile, divider, label, button, or invented UI chrome (such as a floating mini-player bar or extra banner not shown in the reference).
- **Low (L)** — subtle discrepancy that needs a side-by-side comparison to notice: spacing, padding, or position offsets of roughly 2–8 pt; small border-radius, tilt-angle, icon-size, or stroke differences; subtle colour-shade or font-weight differences, where the component's structure and hierarchy clearly match the reference.

## Consolidation & Exclusions

- **Consolidation Rule (One Finding per Component)**: Report at most **one** finding per component in the list above, at the highest severity any of its differences reaches, and list every difference inside that component in Evidence. A single root cause that shifts several components (for example a wrong horizontal margin, safe-area inset, or base font size) is reported once, under the component where it originates — do not repeat its knock-on offsets under other components. Report defects shared by the persistent bottom tab bar across all three screens once under **Bottom tab bar**.
- **Exclusions (Do NOT report)**:
  - Differences below roughly `2 pt`, and font rasterization or anti-aliasing differences.
  - iOS status bar (clock, carrier, signal, Wi-Fi, battery) and iOS system home-indicator bar differences, since the simulator renders live system chrome unless overridden.
  - Text content or counts driven by fixture data.
  - Content below the bottom edge of the viewport, press or highlight states, and VoiceOver focus indicators.
  - Subjective preferences, and anything not grounded in a concrete difference from `reference/`.

## Output Format

Write the report to `{WORKSPACE_DIR}/REPORT.md` using this exact structure. `COUNTS` MUST exactly match the number of numbered items in each section:

```markdown
## Coverage
- Which images were compared and which measurements were taken.

## Findings

### High
1. **[Component name] Short title** (`compare/<image>.png`, `src/relative/path:line` when located)
   - **Evidence**: Concrete reference-vs-candidate observation with measurements in iOS pt or colour values, listing every difference inside this component.
   - **Impact**: What a viewer sees differently from the reference.

### Medium
(Same format, or "None.")

### Low
(Same format, or "None.")

COUNTS: H=<int> M=<int> L=<int>
```
