# 视觉评审汇总：p4-event-ticket / gpt-6.3-astra (v3)

- **去重校准后视觉问题数**：`0/13/3`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — Gutter 32 -> 56 px (+24), content block 928 -> 960 px, left column x 292 -> 276, right column x 654 -> 662 and 566 -> 574 px wide, both columns start at y 68 -> 104 (+36 px); canvas #f3f5f7 matches. (astra, fable)
2. **Top navigation** — Header is inset about 113 px on both sides (brand x 17 -> 130, right cluster ends 1496 -> 1392), brand mark 18 -> 25 px and grey #989a9c -> black, Events rendered black as an active item, other items #9a9c9e -> #525252 / #5c6168, avatar 24 -> 30 px, content centre line about 6 px lower. (astra, fable)
3. **Presented by** — Community logo 32 -> 44 px (+37%), subscribe control changes from a person-check glyph in a 30 px circle to a bell in a 36 px circle, chevron light grey -> near-black, description line pitch 21 -> 23 px with breaks moved to after "Join" and "and", website icon #989a9c -> #5c6168 and 15 -> 16 px. (astra, fable)
4. **Hosted By** — Divider moved from 11 px under the heading to 21 px above it, host avatars 24 -> 28 px (+17%), names smaller ("Ted Johansson" row 142.5 -> 139 px with a larger avatar, name start 32 -> 38 px from the column edge), X icon light grey -> dark grey and about 6 px further from the right edge. (astra, fable)
5. **Going** — Avatar stack 24 -> 32 px tall (+33%) and 95.5 -> 152 px wide (+59%) with much less overlap, divider moved from under the heading to above it. (astra, fable)
6. **Event title** — Title renders on one line (y 153-196.5, 562 px wide) instead of wrapping after "November" into two lines (y 114-157.5 and 169.5-212.5), with tighter tracking ("Ruby SG November" 416 -> 396 px) and colour #02080d -> #131517. (astra, fable)
7. **Schedule & venue rows** — Secondary text is larger (time line 173.5 -> 206.5 px, +19%; "Singapore" 64.5 -> 75 px, +16%), primary date 191 -> 204 px, calendar tile month and day turn from grey regular to near-black bold, external-link arrow #a6aaab -> dark, tile-to-text gap 16 -> 12 px. (astra, fable)
8. **Registration card** — Card 300 -> 339 px tall (+13%) with a 1 px #e6e6e8 border and no shadow instead of a soft shadowed edge and a larger radius, padding 19 -> 25 px, countdown pill grey -> peach #fcf1e3 and 26 -> 32 px tall, heading 85 -> 98 px wide, confirmation line 520 -> 474 px with near-black email, buttons 30 -> 36 px tall with different QR and share glyphs, cancellation line 460 -> 435 px with a dark underline, footer divider inset (671-1203) -> edge to edge and footer title #97999b -> #131517. (astra, fable)
9. **About Event** — Divider moved from 14 px under the heading to 21 px above it, subheading-to-paragraph pitch 24 -> 41 px (extra paragraph gap), link changes from muted grey with a faint underline to body-coloured near-black with a solid underline, body line 448.5 -> 467.5 px wide, body colour #03070a -> #131517. (astra, fable)
10. **Backdrop** — Scrim is black at about 25% with a blur (canvas #b6b8b9, cover #a30e22, page text out of focus) instead of a light grey wash that leaves the page sharp (canvas #ced0d1, cover #b58285). (astra, fable)
11. **Modal container** — Modal top edge y 142 -> 252.5 (110 px lower, vertically centred), size 340 x 432.5 -> 352 x 441 px, corner radius about 16 -> 24 px, surface translucent off-white #f6f6f6-#f8f8f8 -> opaque #ffffff, and an extra visible close "x" in the top-right corner. (astra, fable)
12. **QR frame** — Dashed frame 284 x 276 -> 248 x 248 px (-13% width), inset 28 -> 52 px from the modal sides and 28 -> 44 px from the top, dash stroke 2 -> 1 px, QR 200 -> 206 px so padding drops from 42 / 38 px to about 21 px, QR modules near-black -> pure black. (astra, fable)
13. **Ticket details** — Title is centred (74.5 px from the modal edge, 204 px wide) instead of left-aligned with the frame (28 px, 230 px wide), divider changes from a full-bleed 2 px dotted line to a 1 px dashed line inset 24 px, labels #0a0a0a -> #5c6168, values smaller ("Alex Smith" 78 -> 70 px), columns start 28 / 174 -> 24 / 184 px, email truncates two characters later. (astra, fable)

## Low

1. **Event cover** — Size matches (330 px) but corner radius about 12 -> 20 px (corner cut 9.5 -> 15 px), glow much fainter (10 px below #f2cfd4 -> #f2eaed, 10 px left #f1dce1 -> #f2eaed), and a 1 px #e5dade ring is added around the cover. (astra, fable)
2. **Utility links** — "Contact the Host" is darker, #97999b -> #5c6168, at the same text width (111.5 vs 112 px). (astra, fable)
3. **Featured badge** — Pill is fully rounded instead of a small-radius rounded rectangle, fill #eceef0 -> #e7e9eb, icon changes from an 18 px rounded square to a 20 px circle, "Featured in" label about #999 -> #5c6168 and the chevron light grey -> near-black. (astra, fable)
