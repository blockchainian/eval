# 视觉评审汇总：p4-event-ticket-hl / opus-5.5 (v3)

- **去重校准后视觉问题数**：`0/1/13`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Top navigation** — Nav text and icons darken from (152,154,156) to (103,108,116) via the shared tertiary colour, which also darkens the tertiary text and icons elsewhere on the page; the right group shifts left (clock 21.5 px, Create Event 17 px, search 12 px, bell 4.5 px); brand mark is a different glyph 2 px to the right; Events icon is a different glyph, 16x14 -> 15x11. (astra, fable)

## Low

1. **Event cover** — Ambient glow is slightly stronger and wider: above the cover the same pink level is reached about 6 px earlier and on the left about 3 px earlier, (243,233,236) -> (241,229,232) at (460,60). (astra)
2. **Presented by** — Description wraps one word earlier on lines 1 and 2 (line widths 328/309/78 -> 311.5/291/117.5); label is 6 px wider; chevron 4 px and globe 2 px to the right; subscribe glyph is a different shape and darker, (88,85,86) -> (22,21,23). (astra, fable)
3. **Hosted By** — Heading sits 4 px and divider 3.5 px lower while host rows stay put; host name starts 2 px further right; X icon grows from 13x13 to 15x14 and sits 3 px in from the column edge. (astra, fable)
4. **Going** — Summary text is 6.5 px wider (223.5 -> 230) and the divider is slightly darker, (229,231,233) -> (225,227,229). (astra)
5. **Featured badge** — Pill is about 8 px wider, icon grows from 18x18 to 20x20, region label sits 3 px and chevron 6.5 px further right. (astra, fable)
6. **Event title** — Title is slightly larger and tighter: line 1 width 415.5 -> 424.5, line 2 161.5 -> 165, first line 3.5 px higher, line pitch 55.5 -> 53.5, colour (2,8,13) -> (19,21,23), same line breaks. (astra, fable)
7. **Schedule & venue rows** — Primary-to-secondary line pitch shrinks from 24 to 20.5 px on both rows, the block starts about 4 px closer to the title, pin icon shrinks from 17x20 to 15x18, external-link arrow sits 2.5 px further right. (astra, fable)
8. **Registration card** — Countdown accent darkens from (233,109,35) to (173,76,14); card is about 5 px taller with a flat 1 px border instead of the soft edge and white highlight; confirmation line is 13 px narrower with a darker email; heading uses a straight apostrophe; buttons are 3 px wider with different QR, wallet and invite glyphs; footer divider and row are inset about 2 px. (astra, fable)
9. **About Event** — Subheading is visibly heavier (+18% ink area), body text is lighter and about 1.8% narrower (448 -> 440), text colour (3,8,11) -> (19,21,23), same line breaks. (astra, fable)
10. **Backdrop** — Page content shows through the scrim brighter and pinker: cover (181,130,133) -> (197,131,141), while the empty canvas matches. (astra, fable)
11. **Modal container** — Modal is 2.5 px taller (432.5 -> 435), its surface is whiter, (248,248,248) -> (252,253,253), without the pink bleed, and the bottom shadow is lighter and shorter. (astra, fable)
12. **QR frame** — Dashes change from 4 on / 2 off to 6 on / 4 off, frame corner radius drops from about 16 to 12, and the frame shows a grey fill with a white QR square where the reference is flush with the surface. (astra, fable)
13. **Ticket details** — Values sit 3 px and labels 1.5 px lower, Email column starts 2 px further left, title is 4.5 px wider, divider dots are square instead of round. (astra, fable)
