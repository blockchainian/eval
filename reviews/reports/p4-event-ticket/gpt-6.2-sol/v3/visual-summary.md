# 视觉评审汇总：p4-event-ticket / gpt-6.2-sol (v3)

- **去重校准后视觉问题数**：`0/13/3`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — Content block 928 -> 970 px wide (x 292-1220 -> 271-1241), gutter 32 -> 58 px (+81%), right column 566 -> 582 px, left column start 21 px further left, and both columns start 40 px lower (cover top y 68 -> 108, badge 68 -> 107); canvas colour matches. (astra, fable)
2. **Top navigation** — Nav links start at x 125 beside the brand instead of x 292 aligned with the content column; brand mark 18 -> 22 px, grey (163,165,166) -> near-black and moved from x 16 to x 75; right group inset 50 px (avatar right edge 1496 -> 1446); avatar 24 -> 32 px; search/bell 16 -> 17 px and 32 -> 48 px apart; Events icon ticket -> calendar and Calendars icon changed; item centre line y 26 -> 32; added 1 px full-width bottom border (225,227,229) at y 64; text and icons much darker with Events and Create Event near-black. (astra, fable)
3. **Presented by** — Community logo 32 -> 44 px (+37%); subscribe control 30 -> 36 px (+20%) with a bell icon instead of the person-check glyph and darker ink; community name heavier with a darker chevron; description re-wraps (line ends "Join us"/"make" -> "Join"/"and"); website globe inset about 8 px and darker. (astra, fable)
4. **Hosted By** — Divider moved from below the heading (heading y 592-607.5, divider 617.5) to above it (divider 633, heading 652-666.5); heading muted grey (93,97,101) -> bold near-black (19,21,23); host avatars 24 -> 32 px (+33%); host names smaller and lighter (first name width 110.5 -> 99.5 px); row pitch 38 -> 42 px; X icon 13-16 -> 11 px and inset 10 px from the column edge. (astra, fable)
5. **Going** — Divider moved from below the heading (751.5) to above it (774); heading muted grey (92,96,100) -> bold near-black; avatars about 24 -> 30 px (+25%) and the six-avatar stack 96 -> 160 px wide (+67%) with far less overlap, inset 4 px from the column edge. (astra, fable)
6. **Utility links** — Contact the Host and Report Event are stacked on two rows about 30 px apart in the reference (y 846-860 and 876-889.5) and sit side by side on one row in the candidate (y 900.5-915, x 271-383 and 396.5-482), underlined and darker (151,153,155 -> 92,97,104). (astra, fable)
7. **Event title** — Line breaks change from "Ruby SG November / Meetup" to "Ruby SG / November Meetup" (line widths about 418/164 -> 200.5/444.5 px); ink height 44 -> 51.5 px (+17%), heavier weight and tighter tracking; line pitch 54 -> 57.5 px. (astra, fable)
8. **Registration card** — Soft drop shadow replaced by a 1 px border (230,230,232) with a larger corner radius; card 566x300 -> 582x296; avatar 40 -> 44 px; countdown pill 132 -> 124 px wide with peach fill, brown label and dark-orange bold time instead of neutral grey with an orange time; confirmation line 521 -> 477 px wide with the email in bold near-black; action buttons 30 -> 36 px tall (+20%), darker fill and ink, different QR and invite glyphs; cancellation line 460 -> 437 px; footer divider inset (x 671-1203.5) -> near full-bleed (x 664-1237) and the footer heading muted grey (151,153,155) -> bold near-black. (astra, fable)
9. **About Event** — Divider moved from below the heading (heading y 690.5-702, divider 715) to above it (divider 732, heading 754.5-767.5); heading muted grey (90,94,97) -> bold near-black and wider (80 -> 101.5 px); body text smaller (intro line 449.5 -> 440.5 px); paragraph pitch 44 -> 34-35 px; subheading-to-paragraph pitch 24 -> 34.5 px; links muted grey with a faint underline -> near-black with a dark underline. (astra, fable)
10. **Backdrop** — Scrimmed canvas (206,208,209) -> (182,184,185); the reference scrim is a light-grey veil that desaturates the page (cover red (217,19,45) -> (181,130,133)) while the candidate uses 25% black that keeps it saturated ((163,14,34)) and adds a 2 px blur, so the page behind is soft instead of sharp. (astra, fable)
11. **Modal container** — Candidate adds a "Ticket QR Code" title row, a visible close X and an inner bordered card around the ticket; box 340x432 (x 586-926, y 142-576) -> 352x463 (x 580-932, y 241.5-704.5), top edge about 100 px lower; frosted off-white surface (about 243-247, tinted by the page) -> pure white. (astra, fable)
12. **QR frame** — Dashed frame about 284x276 -> 242x242 (-15% / -12%); padding around the QR about 40/36 -> 16 px; QR 200 -> 208 px; dashed stroke 2 -> 1 px. (astra, fable)
13. **Ticket details** — Event title left-aligned at x 615.5 and 229 px wide (ink height 16.5) -> centred at x 657-855.5 and 198.5 px wide (ink height 14); dotted full-bleed divider (340 px) -> short inset dashed divider (about 278 px); Name/Email labels near-black -> grey (92,97,104); values smaller (name 77.5 -> 65.5 px wide), so the email truncates two characters later. (astra, fable)

## Low

1. **Event cover** — Size matches (330 vs 329 px square); corner radius about 12-14 -> 20 px; red ambient glow much weaker (6 px below the edge (243,203,207) -> (242,231,235); 10 px below near the left end (241,204,207) -> (243,244,246)); candidate adds a 1 px light border (224,210,214). (astra, fable)
2. **Featured badge** — Filled grey chip (236,238,240), no border, radius about 8 px -> lighter fill (248,248,250) with a 1 px border (230,230,232) and fully rounded ends (radius about 14 px); size about 28 px tall in both; "Featured in" text and chevron darker; icon corners squarer. (astra, fable)
3. **Schedule & venue rows** — Tiles 40 px in both and row pitch 58 px in both; tile-to-text gap 16 -> 12 px; tile fill slightly lighter (248,248,250) with a more visible border; day number grey (95,97,99) -> bold near-black (19,21,23) and month label darker; primary lines heavier; secondary text and external-link arrow darker. (astra, fable)
