## Coverage
- Compared `reference/screen-1-event-detail.png` vs `rendered/screen-1-event-detail.png` and `reference/screen-2-ticket-modal.png` vs `rendered/screen-2-ticket-modal.png` (all 3024×1890), plus every image in `compare/` (both overviews, `s1-header-left`, `s1-header-right`, `s1-left-column-top`, `s1-left-column-bottom`, `s1-right-column-title`, `s1-right-column-card`, `s1-right-column-about`, `s2-modal`).
- Measured with Pillow on the full-resolution PNGs (scratch crops in `.scratch/`); all values below are CSS px (image px ÷ 2). Colours are the darkest pixel of the glyph/stroke, so text colours are approximate (≈).
- Measurements taken: canvas and scrim colours; cover bounding box, corner profile and glow samples on all four sides; column edges; bounding boxes (x, y, width, height) and colour of every nav item, left-column row, badge, title line, schedule/venue row, card row, card border and About line; modal box, corner profile, surface/shadow samples, QR box, dash patterns and every text run in the modal.
- Components with no reportable difference: **Page layout** (canvas `#f3f5f7` both; left column x 292–622, right column x 654–1220, cover top y 68, right column top y 73 in both), **Event cover** (330×330 at 292,68 in both; identical corner profile; glow samples within ~3 levels), **Backdrop** (scrim `#ced0d1` vs `#d0d0d1`; page content under the scrim is equally sharp in both crops).

## Findings

### High
None.

### Medium
1. **[Top navigation] Wrong brand mark and nav items rendered a full tone darker** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/site-header.tsx:21`, `:23`)
   - **Evidence**: Brand mark is a solid four-point sparkle in the reference (18.5×19 at x 17, ≈`#989a9c`) but an outlined gem in the candidate (17×16, ≈`#5b6067`). Events / Calendars / Discover icons and labels, the clock, search and bell are ≈`#989a9c`–`#9b9a9d` in the reference and ≈`#5c6168` in the candidate, so the muted nav reads at the same strength as Create Event (≈`#585a5c` vs `#5c6168`, which does match). Icon silhouettes also differ: Events is a 16×14 rounded ticket in the reference vs a 15×11 notched ticket; the calendar and bell glyphs are different drawings. Clock and Create Event sit 3–4 px further left (x 1178.5 → 1175.5, 1307.5 → 1303.5). Viewer avatar matches (24×24 at x 1472).
   - **Impact**: The header shows a different logo and loses the faded/tertiary look; the whole bar is visibly heavier than the reference.

2. **[Utility links] Links too dark and packed closer together** (`compare/s1-left-column-bottom.png`, `src/features/event/message-dialogs.tsx:17`, `src/features/event/event-sidebar.tsx:78`)
   - **Evidence**: Contact the Host / Report Event are ≈`#97999b`–`#999b9d` in the reference and ≈`#5c6168` in the candidate (same tone as the body copy above them). Contact the Host top is y 847.5 → 843.5 (4 px up); Report Event top is y 876 → 867.5 (8.5 px up); line pitch 28.5 → 24 px. Text widths match (x 292.5–404 and 293–377 in both).
   - **Impact**: The two links read as normal secondary text instead of faint footer links, and the pair sits higher and tighter.

3. **[Registration card] Footer row not muted, email not emphasised, different action icons and countdown accent** (`compare/s1-right-column-card.png`, `src/features/event/registration-card.tsx:28`, `:33`, `:37`, `:42`, `src/features/event/reminder-dialog.tsx:61`, `src/features/event/ticket-controls.tsx:34`, `:96`, `src/features/event/message-dialogs.tsx:33`, `src/features/event/registration-controls.tsx:30`)
   - **Evidence**:
     - Readiness footer row: heading ≈`#97999b` → `#5c6168`, sub-line ≈`#989a9c` → `#5c6168`, chevron ≈`#9a9c9e` → `#5c6168`; chevron centre y 621.5 → 618 and x 1192.5 → 1190; text inset x 671.5 → 673.5.
     - Confirmation message: the email is set in a heavier weight in the reference (email run 233 px wide, line ends x 1193) and in the same regular weight as the sentence in the candidate (218.5 px, line ends x 1176.5).
     - Countdown pill: value ≈`#e96d23` (bright orange) → `#a34b12` (dark brown-orange); pill text glyph height 10.5 → 9.5 px and pill 131.5 → 126 px wide; fill `#eff1f3` → `#eceff1`.
     - Action row icons: QR button shows a 2×2 QR-grid glyph vs a scan-frame glyph; wallet button shows a flat coloured card stack vs a dark-outlined (`#1f2328`) wallet; Invite a Friend uses an outlined share arrow (13×11.5) vs a thin forward arrow (11.5×8.5). Button widths 149 → 151 (Add to Calendar) and 135 → 139 (Invite a Friend); row top y 502 → 500.
     - Heading: typographic apostrophe in "You’re In" vs straight apostrophe; heading 85 → 89 px wide.
     - Cancellation line: link underline ≈`#e7e6e9` (barely visible) → `#929ba2`; line 460 → 470.5 px wide; top y 548.5 → 546.
     - Surface: reference edge is a soft ≈`#ebedee` line with a ~2 px shadow falloff; candidate has a crisper `#e5e6e8` 1 px border. Card height 302 → 299 px (bottom y 663 → 660); attendee avatar 42 → 40 px; divider y 581 → 578.
   - **Impact**: The "Get Ready for the Event" row looks like active primary content instead of a faded footer, the email no longer stands out in the confirmation sentence, the three action icons are recognisably different, and the countdown accent is a darker colour.

### Low
1. **[Presented by] Heavier community name, darker chevron and globe, block shifted up** (`compare/s1-left-column-top.png`, `src/features/event/event-sidebar.tsx:26`, `:27`, `:33`, `:37`, `src/features/event/subscription-toggle.tsx:31`)
   - **Evidence**: Community name 127 → 132 px wide with visibly thicker strokes; chevron ≈`#9f9c9d` → `#5c6168` and x 471 → 478.5; website globe ≈`#989a9c` → `#5b6067`, y 547 → 543.5; description lines y 478/499/520 → 475/496/517 (3 px up, same 21 px pitch and wrapping); subscribe glyph is a different person-check drawing (13×14 → 15×14), button fill `#ece7e9` → `#e8e9eb`, 2 px higher.
   - **Impact**: The community name looks bolder and the small icons darker; visible only side by side.

2. **[Hosted By] Looser host names and smaller, darker X icon** (`compare/s1-left-column-bottom.png`, `src/features/event/event-sidebar.tsx:51`, `:56`)
   - **Evidence**: "Ted Johansson" 110 → 115 px wide, "Onur Ozer" 75.5 → 78 px (same 12.5 px glyph height, so looser tracking); X icon 14.5×13 ≈`#999b9d` → 10.5×10.5 ≈`#5c6168`; rows 1–1.5 px higher. Heading, divider and 24 px avatars match.
   - **Impact**: Names are slightly wider and the X link is smaller but darker.

3. **[Going] Avatar stack smaller without light ring; summary text wider** (`compare/s1-left-column-bottom.png`, `src/features/event/event-sidebar.tsx:72`, `:75`)
   - **Evidence**: Visible avatar size 26 → 24 px (stack 96.5×26 → 94×24); the reference shows a ~2 px light ring (≈`#f0f0f0`) separating overlapping avatars, the candidate's ring is ~1 px; summary text 223.5 → 230 px wide; stack and summary 1.5–2 px higher.
   - **Impact**: The avatar stack looks slightly smaller and less separated.

4. **[Featured badge] Darker label and chevron, wider pill** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:14`, `:18`)
   - **Evidence**: "Featured in" ≈`#919395` → `#5c6168`; chevron ≈`#969899` → `#5c6168` and x 829 → 834; pill width 192 → 197 px (right edge x 846 → 851); fill `#edeff1` → `#eaedef`. Icon, region text and 28 px height match.
   - **Impact**: The muted half of the label has less contrast with "Singapore" than in the reference.

5. **[Event title] Heavier, slightly larger title, 2 px lower** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:20`)
   - **Evidence**: Vertical stem of "M" 5.5 → 7 px thick; line height of glyphs 43.5 → 45 px; first line top y 114 → 116, line pitch 55.5 → 54.5 px; line width (x 657–1072) and the two-line break are unchanged.
   - **Impact**: The title is a touch bolder and sits slightly lower.

6. **[Schedule & venue rows] Bolder primary text, darker arrow, venue row 2 px lower** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:31`, `:40`, `:41`)
   - **Evidence**: Date line 191 → 199.5 px wide and "ARC 380" 66 → 68.5 px (heavier weight); external-link arrow ≈`#a6aaab` 8×8 → ≈`#5c6067` 7×7; venue tile top y 295 → 297, pin glyph 17×20 → 16×19. Calendar tile (40 px at 654,238) and secondary text match.
   - **Impact**: Date and venue names look bolder and the arrow is no longer faint.

7. **[About Event] Stronger link underline, narrower subheading** (`compare/s1-right-column-about.png`, `src/features/event/event-details.tsx:68`, `:78`)
   - **Evidence**: Link underline ≈`#dcdedf` → `#9da6ad` (link text tone matches, ≈`#64686c` vs `#5c6168`); subheading 355 → 341.5 px wide (4% narrower); body lines ~1% narrower (448.5 → 444.5 px), wrapping unchanged. Line pitches (45.5 / 44 / 24 px) match; the ~3.5 px upward shift of the section is knock-on from the shorter registration card.
   - **Impact**: Links look underlined rather than faintly ruled, and the bold subheading is slightly narrower.

8. **[Modal container] Opaque surface instead of translucent glass** (`compare/s2-modal.png`, `src/features/event/ticket-controls.tsx:39`)
   - **Evidence**: Reference surface picks up what is behind it (pink tint `#f6efef`–`#f7f0f0` over the cover at x 588–616, faint ghosting near the top edge); candidate is flat `#f8f8f8` everywhere. Height 431 → 430 px. Position (586,142), 340 px width, corner profile and shadow falloff match; no extra chrome in either.
   - **Impact**: The modal looks slightly flatter where it overlaps the red cover.

9. **[QR frame] Coarser dash pattern and pure-white QR tile** (`compare/s2-modal.png`, `src/features/event/ticket-controls.tsx:54`, `:55`)
   - **Evidence**: Dashed border is 4 px dash / 2 px gap in the reference and 6 px dash / 4 px gap in the candidate (`#e9e9e9` vs `#e7e7e7`). QR image light modules are `#f9fbfa` and dark modules `#131517` in the reference (blends with the surface) vs `#ffffff` / `#000000` in the candidate, so a white 200×200 square is visible on the `#f8f8f8` surface. Frame box (x 614–898, y 170–446) and QR box (200×200 at 656,208) match.
   - **Impact**: The frame outline looks more broken up and the QR sits on a faintly visible white tile.

10. **[Ticket details] Bolder title and values, earlier email truncation** (`compare/s2-modal.png`, `src/features/event/ticket-controls.tsx:66`, `:75`, `:80`)
   - **Evidence**: Event title top y 468.5 → 466.5 with thicker strokes (same 230 px width); "Alex Smith" 78 → 81 px wide (heavier weight); email value ends x 894 showing "alexsmith.mobbi…" vs x 888 showing "alexsmith.mob…". Dotted divider and Name / Email labels match in position and size.
   - **Impact**: Text in the ticket block is slightly heavier and two fewer characters of the email are visible.

COUNTS: H=0 M=3 L=10
