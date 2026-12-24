## Coverage
- Compared `reference/screen-1-event-detail.png` and `reference/screen-2-ticket-modal.png` against the same files in `rendered/` at full 2× resolution, and read all ten `compare/*.png` images (both overviews, `s1-header-left`, `s1-header-right`, `s1-left-column-top`, `s1-left-column-bottom`, `s1-right-column-title`, `s1-right-column-card`, `s1-right-column-about`, `s2-modal`).
- Measured with Pillow scripts in `.scratch/`: a per-tile pixel-diff map of both screens, bounding boxes and row/column extents of every text line, icon, avatar, pill, button and divider, pixel scans across component edges, and stroke/fill colours. All values below are CSS px (image px ÷ 2) or sRGB.
- Components measured and found matching within 2 CSS px and a few colour levels, so not reported: **Page layout** (canvas `rgb(243,245,247)`, cover 292–622, right column 654–1220, same vertical starts), **Event cover** (330×330, same radius and glow), **Going**, **About Event**, **Backdrop** (canvas under scrim `rgb(206,208,209)` vs `rgb(206,208,210)`), **Ticket details**.
- **Hosted By** and **Utility links** differ from the reference only through the muted-grey colour token reported once under Top navigation, so they have no finding of their own.

## Findings

### High
None.

### Medium
1. **[Top navigation] Muted grey is much darker, flattening the nav hierarchy** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/app/globals.css:14`, `src/features/navigation/components/site-header.tsx:21`)
   - **Evidence**: Brand mark, Events / Calendars / Discover labels and icons, clock, search and bell render at `rgb(107,110,117)` in the candidate versus about `rgb(152,154,156)` in the reference. Create Event is `rgb(92,97,104)` versus `rgb(88,90,92)`, so the reference's clear step between muted links and Create Event almost disappears. The brand mark is 16×16 versus 19.5×19 (about 18% smaller). The Events, Calendars and bell glyphs are different drawings (Events icon 15×11 versus 16×14). The clock text is 108 wide versus 111.5 and starts 4.5 px further right. The same token (`--text-tertiary: #6b6f76`) is the single cause of the darker Presented-by chevron and website globe, host X icon, Contact the Host / Report Event links (`rgb(107,111,118)` versus `rgb(151,153,155)`), Featured badge label and chevron, venue arrow, and the registration card's "Get Ready for the Event" row and chevron (`rgb(107,111,118)` versus `rgb(151,153,155)`).
   - **Impact**: The header and every tertiary element read noticeably heavier than the reference; nav links compete with Create Event, the utility links no longer recede, and the card's readiness row looks active instead of muted.

### Low
1. **[Presented by] Subscribe glyph and chevron spacing differ** (`compare/s1-left-column-top.png`, `src/features/community/components/subscribe-toggle.tsx:47`, `src/features/community/components/community-card.tsx:27`)
   - **Evidence**: The subscribe icon is a different drawing: 15×13 with a roughly 2 px stroke versus the reference's 13×14 thinner-stroke person-with-check. The chevron after "RubySG Meetups" sits 9.5 px from the name versus 7 px. Logo, label, name, button circle (30 px at x 592–622) and description match within 1.5 px.
   - **Impact**: The subscribe control looks bolder and slightly different in shape, and the chevron floats a little further from the community name.

2. **[Featured badge] Text and pill slightly larger** (`compare/s1-right-column-title.png`, `src/features/event/components/event-headline.tsx:16`)
   - **Evidence**: "Featured in" spans 70 px versus 66.5 and "Singapore" 65 px versus 61.5 (about 5% larger, x-height 11 versus 10). The pill is 197 px wide (x 654–851) versus 192 (x 653–845), same 27 px height and fill. The chevron sits 5.5 px further right (834.5 versus 829).
   - **Impact**: The badge is marginally wider and its text slightly bigger than the reference.

3. **[Event title] Glyphs are taller with deeper descenders** (`compare/s1-right-column-title.png`, `src/features/event/components/event-headline.tsx:32`)
   - **Evidence**: Line 1 ink spans y 114.5–160 versus 114–157.5 and line 2 y 170–215 versus 169.5–212.5: descenders of "y" and "p" are 2.5–3 px deeper, cap height is 35.5 versus 34.5, and strokes are slightly heavier. Width (405.5 versus 407.5), line breaks, line pitch (55.5) and left edge match.
   - **Impact**: The title looks a touch heavier and taller side by side; breaks and position are unchanged.

4. **[Schedule & venue rows] Tile contents differ slightly in size** (`compare/s1-right-column-title.png`, `src/features/event/components/event-logistics.tsx:18`, `src/features/event/components/event-logistics.tsx:43`)
   - **Evidence**: The "NOV" label is 20 px wide versus 17.5. The map-pin icon is 15×19 versus 17×20. The external-link arrow is 7×7 versus 8×8. Tiles (40 px), primary and secondary text lines match within 1 px.
   - **Impact**: The month label reads slightly wider and the pin slightly narrower than the reference.

5. **[Registration card] Wallet and QR icons, countdown pill and cancel underline differ** (`compare/s1-right-column-card.png`, `src/features/registration/components/confirmed-registration.tsx:57`, `src/features/registration/components/registration-card.tsx:30`, `src/features/registration/components/cancel-registration-dialog.tsx:37`, `src/app/globals.css:17`)
   - **Evidence**: The wallet icon is 15×12 with a dark outline and saturated stripes versus the reference's 18×11.5 flat, outline-free pastel icon. The QR button glyph shows four round dots inside the brackets versus four small squares. The countdown pill starts at x 1067 versus 1072.5 (131 wide versus about 126) because its text is 118 px wide versus 112.5; the countdown value is `rgb(180,77,14)` versus a lighter orange near `rgb(208,114,62)`. The underline of "canceling your registration" sits at y 565 versus 562.5 (2.5 px lower) and is darker (`rgb(211,213,216)` versus `rgb(231,230,233)`). Card bounds (x 654–1220), surface `rgb(248,248,250)`, avatar, heading, message, button boxes and divider match.
   - **Impact**: The wallet button looks darker and more saturated, the countdown is a browner orange in a slightly wider pill, and the cancel link's underline hangs lower.

6. **[Modal container] Drop shadow is shorter and the surface less translucent** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/registration/components/ticket-qr-dialog.tsx:40`)
   - **Evidence**: Size, position and radius match (340×432 at x 586, y 142). Below the modal the reference shadow darkens the page by 25 levels at 25 px, 15 at 45 px, 12 at 65 px and 7 at 105 px; the candidate darkens it by 15 at 25 px, 4 at 45 px and 0 from 65 px. The reference surface picks up the cover's red behind its left edge (`rgb(246,239,239)`) and has a faint darker inner edge (`rgb(240,240,240)` over the last 2–6 px); the candidate is a flat `rgb(247,246,246)`.
   - **Impact**: The candidate modal looks slightly flatter, with a tighter shadow and no tint from the page behind it.

7. **[QR frame] Dash pattern is coarser and the QR is pure black** (`compare/s2-modal.png`, `src/features/registration/components/ticket-qr-dialog.tsx:43`)
   - **Evidence**: The dashed border uses about 6 px dashes with 4 px gaps versus the reference's 4 px dashes with 2 px gaps; border position, 2 px thickness and colour `rgb(232,232,233)` match. QR modules are `rgb(0,0,0)` versus `rgb(19,22,21)`. The QR is 200 px at x 656, y 208 in both.
   - **Impact**: The frame's dashes look sparser and the code marginally harsher than the reference.

COUNTS: H=0 M=1 L=7
