# Code Review Summary — `p5-music-discovery-hl` (`gemini-4-neon`, `v2`)

## Reviewer Raw Counts
- **Astra (`gpt-6.3-astra` high)**: `H=5, M=4, L=5`
- **Fable (`claude-fable-5-2` high)**: `H=1, M=4, L=3`
- **Calibrated**: **`H=1, M=6, L=5`**

## Calibrated Findings

### High (1)
1. **Hardcoded API search placeholder on Search Results screen** (`src/features/search/search-results-screen.tsx:204`) — Astra H1, Fable H1. `TextInput` hardcodes `"What do you want to listen to?"` instead of reading `searchPlaceholder` from the mock API, violating the explicit rule against hardcoding API copy.

### Medium (6)
1. **No error feedback when Follow, Save, or Playback mutations fail** (`src/lib/queries/music-queries.ts:53-218`) — Astra H4, Fable L2. All three mutations omit `onError` and UI error display, silently swallowing failures.
2. **Artist Profile loading and error states lack a back control** (`src/features/artist/artist-profile-screen.tsx:152-179`) — Astra H5, Fable L2. Deep-linking to a failed or unknown artist slug renders only "Try again" with no way to navigate back.
3. **Undersized `< 44×44 pt` touch targets on clear button, clip preview, and filter chips** (`src/features/search/search-results-screen.tsx:344`, `src/features/artist/artist-action-bar.tsx:178`) — Astra M1, Fable M3. Clear button is `34×34 pt` with no `hitSlop`, clip preview is `42 pt` wide with `hitSlop`, and filter chip vertical hit area is clipped by the `32 pt` `ScrollView`.
4. **Filter bar unmounts and list flashes spinner on every query or filter change** (`src/lib/queries/music-queries.ts:39`, `src/features/search/search-results-screen.tsx:51,244`) — Fable M1, Astra L3. Missing `placeholderData` and debounce causes filter chips to disappear/reset scroll and results to blank to a spinner on every keystroke or uncached filter tap.
5. **Inline `ListHeaderComponent` functions remount hero and carousel on state updates** (`src/features/search/search-results-screen.tsx:289`, `src/features/artist/artist-profile-screen.tsx:306`) — Fable M2, Astra L4. Passing component-body functions to `ListHeaderComponent` forces full remounts on Follow/Save/Play state changes, resetting carousel scroll and remounting the artist hero.
6. **Bottom tab bar fade too transparent and Artist hero scrim overly dark** (`src/app/(tabs)/_layout.tsx:13-16`, `src/features/artist/artist-hero-header.tsx:39-42`) — Astra M3, Fable M4. Row 5 bleeds brightly behind tab icons on Screens 2 & 3, while the Artist hero portrait is heavily darkened in its lower third.

### Low (5)
1. **Rapid consecutive taps on a track row can drop Play/Pause toggles** (`src/features/artist/artist-profile-screen.tsx:104-114`) — Astra H2 (downgraded to L as rapid-tap race edge case).
2. **Action sheet menu can invert toggle if opened during an in-flight save/follow mutation** (`src/features/search/search-result-row.tsx:25-32`) — Astra H3 (downgraded to L as concurrent-tap edge case).
3. **Artist tab strip and action row can overflow horizontally under large Dynamic Type** (`src/features/artist/artist-tab-strip.tsx:52-68`, `src/features/artist/artist-action-bar.tsx:168-176`) — Astra M2 (downgraded to L as extreme Dynamic Type edge case).
4. **Subtle visual discrepancies across screens (category artwork crop, SF Symbol silhouettes, minor spacing/weight offsets)** (`src/features/discover/browse-category-tile.tsx:47-56`, `src/app/(tabs)/_layout.tsx:40,67`) — Astra M4/L1/L2, Fable L1.
5. **Duplicated event-row / error-state markup and unused starter `pill-button.tsx`** (`src/features/search/search-upcoming-event-row.tsx:13`, `src/features/search/search-results-screen.tsx:255`) — Astra L5, Fable L3.

COUNTS: H=1 M=6 L=5
