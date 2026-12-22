## Coverage
- Compared all three `reference/` vs `rendered/` screens (1179×2556 px, 3×) plus every `compare/` image: `overview-screen-1..3`, `s1-header-search`, `s1-start-browsing`, `s1-discover`, `s1-browse-all-tabs`, `s2-header-chips`, `s2-artist-event`, `s2-featuring`, `s2-results-list`, `s3-hero-header`, `s3-actions-tabs`, `s3-popular-tracks`.
- Measured with Pillow (px ÷ 3 = pt): vertical content bands per screen, bounding boxes of avatar/title/camera/search bar, section headings, browse tiles and labels, discover cards and labels, tab-bar icons and labels, search field, chips, artist/event rows, Follow pills, featuring covers and titles, result/track thumbnails, text and icon extents, hero title, action-row controls, tab labels and underline; sampled surface, text, icon and border colours; estimated tile-artwork magnification by multi-scale template matching.
- Extra full-resolution zooms were cut to `.scratch/` for tile artwork, thumbnail corners, date badge, hero title, shuffle icon and track subtitles.
- No finding for 4 components, all within ~1 pt and matching colours: Screen 1 layout & canvas, Search entry bar, Sticky search header & filter chips, Artist content tabs.

## Findings

### High
None.

### Medium
1. **[Start browsing grid] Tile artwork is magnified and cropped** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile.tsx:67`)
   - **Evidence**: Tile geometry matches (64 pt tall, same x extents, same colours), but the tilted cover content renders about 1.4× larger than the reference (template match: Podcasts 1.4–1.5×, Audiobooks 1.4×). Reference Podcasts art shows the full "GOOD HANG" lettering; candidate shows "GOO / HAN" cut by the tile edge. Reference Music art shows the whole face and the logo corner; candidate cuts the face at the right edge. Live Events loses the raised arm and most of the performer. Candidate art is also visibly softer.
   - **Impact**: All four category thumbnails read as zoomed-in fragments instead of recognisable covers; visible at a glance.
2. **[Browse all] Tall-tile artwork is magnified and tiles sit 2 pt low** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile.tsx:73`)
   - **Evidence**: Reference art shows the complete "2025" numerals plus the arc/stripe pattern below them; candidate shows only an enlarged "20" fragment (numeral ring roughly 1.5–1.7× the reference size) and no arcs or stripes. Tile top is 684.0 pt vs 682.0 pt in the reference.
   - **Impact**: The two "2025 in …" tiles show different-looking artwork from the reference; noticeable without side-by-side comparison.

### Low
1. **[Top bar & avatar] Camera icon is a different glyph** (`compare/s1-header-search.png`, `src/features/search-home/search-home-header.tsx:33`)
   - **Evidence**: Reference camera is a plain body with a lens ring, 24.0×20.0 pt; candidate adds a flash dot at top right and has a rounder body, 24.3×19.0 pt. Avatar (32 pt, same green) and title position match.
   - **Impact**: The header action icon looks slightly different in shape on close comparison.
2. **[Discover something new] Cards and labels sit ~2 pt low; label text is wider** (`compare/s1-discover.png`, `src/features/search-home/discover-carousel.tsx:75`)
   - **Evidence**: Card top 436.7 pt vs 435.0 pt, height 191 pt vs 192 pt. Label bottom 615.0 pt vs 613.0 pt. "Music for you" is 80.7 pt wide vs 77.3 pt. Card widths, gaps, radius and image framing match.
   - **Impact**: Card captions sit closer to the card bottom and look slightly larger.
3. **[Bottom tab bar] Icon glyphs, sizes and vertical spacing differ (all 3 screens)** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:34`)
   - **Evidence**: Home is a house with chimney and filled door, 18.7 pt tall at y 779.0, vs the reference's plain outline house, 20.7 pt tall at y 775.7. Create plus is 19.3 pt vs 22.0 pt. Icon tops are 1.4–3.4 pt lower and labels 1.3 pt higher (805.0 vs 806.3), so the icon-to-label gap is about 7 pt vs about 10 pt. Inactive tint is (179,176,179) vs about (191–201). On Screen 3 the bar base is (20,17,21) over a (17,17,17) page.
   - **Impact**: Tab items look tighter and the Home icon has a different silhouette.
4. **[Top artist result row] Follow pill is shorter and its outline is dimmer** (`compare/s2-artist-event.png`, `src/components/catalog/follow-button.tsx:36`)
   - **Evidence**: Pill is 72.3×32.0 pt (y 179.0–211.0) vs 72.3×34.0 pt (y 178.0–212.0). Outline peaks at (124,121,124) vs (138,135,138) and looks thinner. Verified badge is 11.0 pt vs 9.7 pt. Avatar and text positions match.
   - **Impact**: The Follow button looks slightly slimmer and fainter.
5. **[Upcoming event row] Date numeral is smaller and lighter; subtitle is wider** (`compare/s2-artist-event.png`, `src/components/catalog/event-row.tsx:70`)
   - **Evidence**: "12" is 11.3 pt tall and 18.3 pt wide with open tracking, bottom at 270.0 pt, vs 13.0 pt tall and 16.0 pt wide, bottom at 272.7 pt, in a heavier face. "Dec" is 18.0 pt wide vs 16.3 pt. Subtitle is 249.7 pt wide vs 246.0 pt because the bullet has wider gaps. Badge box (48×47 pt, same colour) matches.
   - **Impact**: The date badge reads less bold and the day number sits about 2 pt higher.
6. **[Featuring Laufey carousel] Card titles are wider, changing truncation** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:70`)
   - **Evidence**: "This Is Laufey" is 84.0 pt wide vs 79.3 pt (+6%). The third title's second line ends "Best P…" vs the reference's "Best Po…". Covers are 112 pt vs 113 pt; heading and positions match.
   - **Impact**: Playlist titles look slightly larger and the third title cuts one character earlier.
7. **[Mixed results list] Cover thumbnails have rounded corners; secondary text and icons are dimmer** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:91`)
   - **Evidence**: Reference 48 pt covers have square corners; candidate corners are rounded by about 3–4 pt (the cover style at this line sets no radius, so the source of the rounding was not located in `src/`). Subtitle, ellipsis and add-icon colour peaks at (179,176,179) vs (194,191,194). Bullet separators have wider gaps. Row pitch (64 pt) and thumbnail size match.
   - **Impact**: List artwork looks softer-cornered and the metadata and trailing icons slightly greyer.
8. **[Full-bleed artist hero] Hero title is wider and heavier; bottom scrim is darker** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:53`)
   - **Evidence**: "Laufey" is 149.0 pt wide vs 142.3 pt (+4.7%) with a heavier, tighter face; cap height matches (42.7 vs 43.7 pt). Mean luminance at the hero's bottom edge (y≈310 pt) is 9 vs 15. Image framing, hero height (318 pt) and back chevron match within 1.5 pt.
   - **Impact**: The artist name looks bulkier and the rug detail behind it is slightly more crushed.
9. **[Listener count & action row] Shuffle icon is a different glyph** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-actions.tsx:81`)
   - **Evidence**: Reference shuffle has ribbon-style crossing strokes with open chevron arrowheads, 22.7×20.0 pt, peak (196,196,196). Candidate has a flatter crossing with solid arrowheads, 23.3×18.3 pt, peak (179,176,179). Listener count, preview thumbnail, Follow pill (72.3×32 pt), more dots and play button (48 pt, same green) match.
   - **Impact**: The shuffle control looks flatter and slightly dimmer.
10. **[Popular tracks list] Play-count text is wider and row ellipses are brighter** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:144`)
    - **Evidence**: Counts are wider from digit tracking: "937,554,546" 77.3 pt vs 72.3 pt, "172,661,391" 74.3 pt vs 64.7 pt. "Video • 126,318,780" is 142.3 pt vs 129.3 pt (+10%) with a wider bullet gap. Row ellipses peak at (179,176,179) vs (135,135,135) and span 16.7 pt vs 18.0 pt. Rank, 48 pt thumbnails, titles and row pitch match within 1 pt.
    - **Impact**: Stream counts look more spread out and the overflow dots stand out more than in the reference.

COUNTS: H=0 M=2 L=10
