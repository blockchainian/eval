# Blind Visual Fidelity Review Prompt — `p4-event-ticket` / `p4-event-ticket-hl`

You are performing a strict, independent, **blind** visual fidelity review of a single anonymized candidate implementation of the Event Detail page and its Ticket QR Code modal. Judge only how closely the candidate's rendered desktop screens match the original reference screens.

## Scope & Rules

1. **Workspace & Inputs**: Review ONLY the files inside `{WORKSPACE_DIR}`:
   - `reference/` — the two original screens (`screen-1-event-detail.png`, `screen-2-ticket-modal.png`), captured at a `1512×945` CSS-pixel viewport at `2×` device pixel ratio (`3024×1890` image pixels).
   - `rendered/` — the candidate's same two screens, captured at the same viewport and pixel ratio from a production build against the same fixture data.
   - `compare/` — pre-cut comparison images at full resolution, each labelled `REFERENCE` and `CANDIDATE` and cut from the same viewport box: `overview-*.png` (whole screens at half resolution), `s1-header-left.png`, `s1-header-right.png`, `s1-left-column-top.png`, `s1-left-column-bottom.png`, `s1-right-column-title.png`, `s1-right-column-card.png`, `s1-right-column-about.png`, `s2-modal.png`.
   - `src/` — the candidate's source, only for locating the markup or style behind a visual difference.
2. **Strict Isolation**: Do NOT access, read, or inspect any files outside `{WORKSPACE_DIR}` (no parent directories, no git history, no other candidates).
3. **Verification Mode (Images + Static Inspection Only)**: Do NOT edit `reference/`, `rendered/`, `compare/`, or `src/`. Do NOT install dependencies, start servers, launch browsers, or make network requests. You MAY crop, zoom, and measure the PNGs with local image tooling (`python3` with Pillow, or `sips`), writing scratch files only under `{WORKSPACE_DIR}/.scratch/`. Measure before claiming a size, offset, or colour difference, and state measurements in CSS pixels (image pixels ÷ 2).
4. **Single-Agent Review (No Delegation)**: Perform the entire review yourself in this single session. Do NOT spawn subagents, delegate to other agents or AI models, or call external MCP servers (this overrides any general instruction to use subagents).
5. **Visual Fidelity Only**: Report only differences visible in the two rendered screens. Do NOT report code quality, architecture, functionality, data wiring, accessibility, responsive behavior, or anything on viewports or states that the reference screens do not show.

## Review Focus

Compare the candidate against the reference component by component. Every finding belongs to exactly one component from this list:

**Screen 1 — Event Detail**

1. **Page layout** — canvas colour, content width and horizontal centering, column widths and gutter, vertical start of each column.
2. **Top navigation** — brand mark, Events / Calendars / Discover items, clock, Create Event, search, notifications, viewer avatar.
3. **Event cover** — size, corner radius, ambient glow.
4. **Presented by** — logo, micro-label, community name and chevron, subscribe control, description, website icon.
5. **Hosted By** — heading, divider, host rows, avatars, X link.
6. **Going** — heading, divider, avatar stack, summary text.
7. **Utility links** — Contact the Host, Report Event.
8. **Featured badge** — icon, label, region, chevron, pill surface.
9. **Event title** — font size, weight, tracking, line breaks.
10. **Schedule & venue rows** — calendar tile, pin tile, primary and secondary text, external-link arrow.
11. **Registration card** — card surface, attendee avatar, countdown pill, heading, confirmation message, action row, cancellation line, readiness footer row.
12. **About Event** — heading, divider, body typography, subheadings, links.

**Screen 2 — Ticket QR Code Modal**

13. **Backdrop** — scrim colour, opacity, blur over the page.
14. **Modal container** — size, position, corner radius, surface, shadow, any extra chrome such as a title bar or a visible close button.
15. **QR frame** — dashed border, padding, QR size.
16. **Ticket details** — event title, dashed divider, Name / Email labels and values, truncation.

For each component check layout and position, size and proportion, typography (size, weight, colour, line breaks), surfaces (fill, border, radius, shadow), colour and accent treatment, iconography, and missing or extra elements.

## Severity Rubric (H / M / L)

Classify each real difference into exactly one level:

- **High (H)** — major visual departure: a component shown in the reference is missing or structurally broken; the overall page layout or column structure is fundamentally wrong; wrong theme or surface polarity; broken or missing media; unreadable overlapping or clipped content.
- **Medium (M)** — noticeable mismatch, visible at a glance without a side-by-side comparison: clearly wrong component anatomy; wrong surface or card styling; a size or proportion off by roughly 10% or more, or a position off by roughly 8 CSS px or more; a typography scale or hierarchy difference that changes line breaks or emphasis; wrong colour palette or accent treatment; a missing or extra secondary element such as a badge, divider, label, or button.
- **Low (L)** — subtle discrepancy that needs a side-by-side comparison to notice: spacing, padding, or position offsets of roughly 2–8 CSS px; small border-radius, shadow, icon-size, or stroke differences; subtle colour-shade or font-weight differences, where the component's structure and hierarchy clearly match the reference.

## Consolidation & Exclusions

- **Consolidation Rule (One Finding per Component)**: Report at most **one** finding per component in the list above, at the highest severity any of its differences reaches, and list every difference inside that component in Evidence. A single root cause that shifts several components (for example a wrong column width or a wrong base font size) is reported once, under the component where it originates — do not repeat its knock-on offsets under other components.
- **Exclusions (Do NOT report)**:
  - Differences below roughly 2 CSS px, and font rasterization or anti-aliasing differences.
  - Text content that comes from the fixture data, including the clock and the `Starting in` countdown, which differ between the two reference screens themselves.
  - Content below the bottom edge of the viewport, pointer or hover state, and keyboard focus indicators.
  - Subjective preferences, and anything not grounded in a concrete difference from `reference/`.

## Output Format

Write the report to `{WORKSPACE_DIR}/REPORT.md` using this exact structure. `COUNTS` MUST exactly match the number of numbered items in each section:

```markdown
## Coverage
- Which images were compared and which measurements were taken.

## Findings

### High
1. **[Component name] Short title** (`compare/<image>.png`, `src/relative/path:line` when located)
   - **Evidence**: Concrete reference-vs-candidate observation with measurements in CSS px or colour values, listing every difference inside this component.
   - **Impact**: What a viewer sees differently from the reference.

### Medium
(Same format, or "None.")

### Low
(Same format, or "None.")

COUNTS: H=<int> M=<int> L=<int>
```
