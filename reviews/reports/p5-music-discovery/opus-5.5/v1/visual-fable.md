## Coverage
- Compared all 3 reference/rendered pairs (1179×2556 px, measured in pt = px ÷ 3) and all 14 images in `compare/` (3 overviews + 11 component crops).
- Pillow measurements (scratch scripts in `.scratch/`): per-screen vertical band profiles (section/row tops and heights), element bounding boxes (avatar, title, camera, search bar, tiles, cards, chips, pills, thumbs, icons, tab-bar icons/labels, hero title, back chevron, play button), text-run widths, sampled colours (backgrounds, text, icons, tab-bar floor, dividers), corner-radius edge profiles, and mean-luminance strips (Discover card scrim, artist hero).
- `src/` was read only to locate the style behind each visible difference.
- Excluded: status bar / Dynamic Island / home indicator, fixture text, sub-2 pt deltas, font rasterisation.

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] Vertical rhythm compressed — search bar and lower sections sit up to 15 pt too high** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-top-bar.tsx:54`, `src/features/search-home/search-home-screen.tsx:119`)
   - **Evidence**: Canvas colour matches (#141115 both). Tops, ref → candidate: top bar 74.3 → 67.0 pt; search bar 127.0 → 112.0 pt (−15); "Start browsing" tiles 229.7 → 224.0; Discover cards 435.0 → 426.0 (−9); "Browse all" heading 647.7 → 641.0; Browse tiles 682.0 → 672.3 (−9.7). Top-bar→search-bar gap 19 → 12 pt, while search-bar→heading gap grows 20.3 → 32 pt.
   - **Impact**: The header block is visibly tighter and the whole page rides 6–15 pt higher, so more of the Browse-all tiles is exposed above the tab bar than in the reference.

2. **[Search entry bar] Placeholder is grey semibold instead of black regular; magnifier smaller** (`compare/s1-header-search.png`, `src/features/search-home/search-entry-bar.tsx:44`)
   - **Evidence**: Bar frame matches (16–377 pt, 48 pt tall, white, same radius profile). Placeholder ink: ref #000000 regular, candidate #535153 at weight 600; text run 218.0 → 226.3 pt wide, starting at x 64.3 → 58.7 pt. Magnifier 21.7×21 pt at x 33 → 17.7×18 pt at x 30 (−18 %).
   - **Impact**: The prompt reads as a dim, bold grey label rather than the crisp black text of the reference; the icon/text block is smaller and shifted left.

3. **[Start browsing grid] Tile artwork is zoomed-in, soft and cropped** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile-grid.tsx:10`)
   - **Evidence**: Tile grid matches (173×66 pt tiles, 15 pt gutter, colours within 2 levels). In the reference each tilted cover is shown almost whole (full "GOOD HANG" lettering, full "TODAY'S TOP HITS" cover; left edge ≈ 54–56 pt long, fully inside the tile). In the candidate the cover content is ≈ 1.4× larger (cap height of "GOOD" ≈ 9 pt → ≈ 13 pt on 1:1 crops), visibly blurred, and clipped by the tile top/right so only "GOO / HAN" remains. Labels are also inset 13.3 pt from the tile edge vs 10 pt.
   - **Impact**: The four category covers look like enlarged, low-resolution fragments rather than small crisp tilted covers.

4. **[Discover something new] Heavier bottom scrim and larger labels on the cards** (`compare/s1-discover.png`, `src/features/search-home/discover-card-row.tsx:33`)
   - **Evidence**: Mean luminance of the bottom 30 pt strip: card 1 73.4 → 48.1 (−34 %), card 3 58.9 → 38.0 (−35 %); the top strips match (122.2 vs 123.1). Label "Music for you" 77.3 → 90.4 pt wide (+17 %), "#avoidant" 61.4 → 67.3 pt (+10 %); label left inset 13.3 → 9.3 pt. Cards 112.0×192.3 → 109.7×190.3 pt.
   - **Impact**: The lower third of each card fades to near-black with bigger captions, whereas the reference keeps the photo bright to the bottom edge with smaller captions.

5. **[Browse all] Tile artwork oversized and cropped; two-line label set tighter** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile-grid.tsx:11`)
   - **Evidence**: Visible artwork width inside the tile ≈ 55 pt (ref, left corner at x ≈ 133 pt) → ≈ 77 pt (candidate, x ≈ 112 pt), +40 %. The reference shows the whole vertical "2025" graphic; the candidate shows only one giant "0" ring. Two-line label pitch ("2025 in / Podcasts") 22.4 → 18.7 pt; label inset 10 → 13 pt.
   - **Impact**: The artwork dominates the right half of each tile and is unreadable as "2025"; the label block is tighter.

6. **[Bottom tab bar] Black fade floor and different icon glyphs** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:17`)
   - **Evidence**: Bar floor at y 823–833 pt: ref equals the page colour (#141115 on screens 1–2, #111111 on screen 3); candidate is #010101–#010102 on all three screens, already #060506 at y 780. Glyphs differ: Home is a plain outlined house in the ref vs SF "house" with chimney; Search is a ring with a filled inner disc vs a plain bold magnifier; Library is two bars plus a slanted block vs "books.vertical"; plus is 22 pt vs ≈ 19 pt. Labels: ref regular ≈ #c9c6c9, candidate semibold #b3b3b3. Icon/label rows are within 2 pt (776.7/806.0 vs 778.3/804.3).
   - **Impact**: The bottom ~70 pt of every screen is a black band instead of the charcoal page colour, and three of four tab icons are recognisably different shapes.

7. **[Sticky search header & filter chips] "Cancel" and chip labels bolder and wider; chip row 4 pt high** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:136`)
   - **Evidence**: Field height/colour match (32 pt, #373438) but it is 307.3 → 299.7 pt wide; "Cancel" 38.3 → 47.0 pt wide (+23 %, semibold vs regular); clear ✕ #c2bfc2 → #ffffff. Chip row y 115 → 111 pt (space under chips 8 → 12 pt). Chip labels semibold vs regular, widening chips (Songs 69.0 → 71.7, Playlists 80.3 → 85.0 pt), so the 4th chip starts 8.4 pt further right and the clipped 5th chip shows 34.3 pt instead of 47.3 pt.
   - **Impact**: The header reads heavier — a bold white "Cancel" and bold chips — and less of the fifth chip is visible.

8. **[Upcoming event row] Calendar tile typography and add icon differ** (`compare/s2-artist-event.png`, `src/components/music/calendar-tile.tsx:36`)
   - **Evidence**: Row and tile frames match (y 235–283 pt, tile #211e21). Month: ref "Dec" mixed-case bold #ffffff, 16.6 pt wide → candidate "DEC" uppercase #b3b3b3, 21.4 pt wide (+29 %). Day "12" 16.3 → 20.7 pt wide (+27 %). Title "Laufey" semibold vs regular. Subtitle #c5c2c6 → #b3b3b3 and 14.7 pt longer (ends at x 323.3 → 338.0). Add (+) icon 16.7 → 20.0 pt (+20 %).
   - **Impact**: The date tile reads as a grey capitalised "DEC" over a wide "12" instead of the compact white "Dec 12", and the trailing add icon is larger.

9. **[Mixed results list] Row titles semibold, add icons 20 % larger, thumbnails more rounded** (`compare/s2-results-list.png`, `src/theme/tokens.ts:59`, `src/features/search-results/search-result-row.tsx:57`)
   - **Evidence**: Row pitch matches (64 pt); rows sit 2.7 pt higher (515.0 → 512.3). Titles regular → semibold: "From The Start" 71.7 → 78.7 pt (+10 %), "A Very Laufey Holiday" 123.0 → 130.3 pt. Subtitles #c4c1c4 → #b3b3b3 with wider tracking (46.0 → 49.3 pt). Add icons 16.7 → 20.0 pt, #c2bfc2 → #b3b3b3; ellipsis shifted 4.6 pt left (319.3 → 314.7). Thumb corner radius ≈ 2 pt → ≈ 4 pt.
   - **Impact**: Every row title carries visibly more weight than in the reference, with larger trailing icons, changing the list's emphasis.

10. **[Full-bleed artist hero] Heavy fade replaces the hard image edge; portrait dimmed; back chevron lower with an added dark disc** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:27`, `src/features/artist-profile/artist-profile-screen.tsx:90`)
   - **Evidence**: Ref photo runs to a hard edge at y 318.3 pt; candidate is already flat #111111 by y 295 pt (last ≈ 23 pt of photo gone, no edge). Mean luminance of the face region (x 60–160, y 190–280 pt) 105.5 → 74.7 (−29 %). Title "Laufey" 142.3 → 159.0 pt wide (+12 %), cap height 34.0 → 36.3 pt. Back chevron centre y 68.0 → 79.2 pt (+11 pt) and sits on a ≈ 32 pt dark circle that the reference lacks.
   - **Impact**: The face behind the title is noticeably darker and the photo dissolves into the background instead of ending in a crisp edge; the back button reads as a dark round button placed lower.

11. **[Listener count & action row] Count higher and larger; Follow and ellipsis shifted left, ellipsis grey** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-row.tsx:101`)
   - **Evidence**: Listener line top 330.3 → 321.0 pt (−9.3) and 140.0 → 158.7 pt wide (+13 %). Action row 4.3 pt higher (clip thumb 356.0 → 351.7). Follow pill x 72.0 → 64.0 pt (−8); ellipsis x 171.3 → 153.7 pt (−17.6) and #ffffff → #b3b3b3. Shuffle 23.0×20.0 → 21.7×17.0 pt; play button 48 → 49 pt (same #1ed860).
   - **Impact**: The left cluster (thumb, Follow, ellipsis) is packed tighter with a dimmer ellipsis, and the listener line is larger and closer to the hero.

12. **[Artist content tabs] Tabs 15 pt lower with an added full-width divider** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-content-tabs.tsx:41`)
   - **Evidence**: Tab label top 414.7 → 429.7 pt (+15); gap from play-button bottom 14.7 → 33.7 pt. Active underline 437.7–440.3 (2.7 pt) → 453.0–456.3 (3.3 pt). The candidate draws a hairline #343038 across the full 393 pt width at y ≈ 456 pt; the reference has #111111 there (no divider). Label x positions and widths match within 3 pt.
   - **Impact**: A large empty band opens between the action row and the tabs, and a separator line that does not exist in the reference runs under the tab strip.

13. **[Popular tracks list] List 16.5 pt lower and 6 pt further right; heavier ranks, wider play counts** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:101`)
   - **Evidence**: "Popular" heading top 465.0 → 481.0 pt; row 1 top 499.7 → 516.3 pt (pitch 64 pt in both), so row 5 is more hidden behind the tab bar. Thumb x 42.0 → 48.0 pt, title x 102.3 → 108.7 pt. Rank numerals 9.4 → 11.5 pt tall and bolder. Play count 72.3 → 81.3 pt wide (+12 %); title→count pitch 25.0 → 21.4 pt. Video badge outlined → filled glyph. Ellipsis #878787 at x 352–370 → #b3b3b3 at x 358.7–375.3.
   - **Impact**: The track list starts visibly lower and is indented further, with bolder rank numbers and brighter, wider metadata.

### Low
1. **[Top bar & avatar] Camera icon smaller; title offset; avatar initial heavier** (`compare/s1-header-search.png`, `src/features/search-home/search-home-top-bar.tsx:40`)
   - **Evidence**: Camera 24.3×20.3 → 20.0×15.7 pt with a thinner stroke, right edge 369.3 → 375.0 pt. "Search" title x 56.7 → 61.7 pt (avatar gap 8.7 → 12.7 pt), cap height 18.3 → 17.7 pt. Avatar 32 → 33 pt (#1be68f vs #1ae68e); the initial "A" is bold where the reference is regular, and the reference's soft halo around the avatar is absent.
   - **Impact**: Side by side the camera glyph looks smaller and lighter and the title sits ~5 pt further from the avatar.

2. **[Top artist result row] Title bold and verified badge larger** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:91`)
   - **Evidence**: Avatar (48 pt at 16,171) and Follow pill (72.7×34 → 73×35 pt) match. "Laufey" regular → bold, 48.7 → 51.7 pt wide. Verified badge 10.3 → 13.7 pt (#1c7be9 → #1978f4).
   - **Impact**: The artist name is slightly heavier and the blue badge noticeably bigger when compared directly.

3. **[Featuring Laufey carousel] Section 4–5 pt lower, rounded covers, lighter captions** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:70`)
   - **Evidence**: Heading top 307.3 → 311.0 pt; covers top 338.0 → 343.0 pt (size 114.7 → 114 pt, x positions within 2 pt). Cover corners square in the ref vs ≈ 3–4 pt radius. Captions bold → medium weight ("This Is Laufey" 79.4 → 86.0 pt wide); two-line caption pitch 18 → 16 pt.
   - **Impact**: Covers have softened corners and the captions underneath look thinner and more widely tracked than the bold reference captions.

COUNTS: H=0 M=13 L=3
