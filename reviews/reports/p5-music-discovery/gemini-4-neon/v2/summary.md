# Code Review Summary — `p5-music-discovery` (`gemini-4-neon`, `v2`)

## Reviewer Raw Counts
- **Astra (`gpt-6.3-astra` high)**: `H=5, M=4, L=3`
- **Fable (`claude-fable-5-2` high)**: `H=1, M=1, L=7`
- **Calibrated**: **`H=1, M=6, L=7`**

## Calibrated Findings

### High (1)
1. **Back / Cancel after a cold deep link lands on the Home tab instead of `/search`** (`src/features/artist-profile/artist-profile-screen.tsx:55`, `src/features/search-results/search-results-screen.tsx:68`, `src/app/(tabs)/_layout.tsx:30`) — Fable H1. `<Tabs>` defaults to `backBehavior="firstRoute"` (`home`), so `router.canGoBack()` is always true on the Search tab, leaving `router.replace('/search')` unreachable and bouncing cold deep-link Back/Cancel out of the Search tab stack.

### Medium (6)
1. **API-derived copy and slug hardcoded in feature code** (`src/features/search-results/search-header.tsx:65`, `src/features/search-results/search-results-screen.tsx:214`) — Astra H1, Fable L1. Search input hardcodes `"What do you want to listen to?"` instead of reading `discover.searchPlaceholder`, and the event row hardcodes `'laufey'`.
2. **Empty search query disables API fetch so filter chips are missing on initial entry** (`src/features/search-results/search-results-screen.tsx:45,58`) — Astra H2, Fable L2. Opening Screen 2 from Search Home hides the filter bar until a query is typed, and maintains redundant `cachedFilters` state.
3. **No error feedback when mutations fail** (`src/hooks/use-music-mutations.ts:27`) — Astra H4. Favorite, follow, and playback mutations silently ignore failures without surfacing error feedback to the user.
4. **Artist Profile loading and error states lack a back control** (`src/features/artist-profile/artist-profile-screen.tsx:67,79`) — Astra H5, Fable L4. Direct deep link to a failed/unknown artist renders only "Try again" with no way to navigate back.
5. **Undersized `< 44×44 pt` touch targets on Artist content tabs and Search filter chips** (`src/features/artist-profile/artist-content-tabs.tsx:71`, `src/features/search-results/search-header.tsx:114-130`) — Astra M1, Fable M1. `Clips` tab is ~35 pt wide with no horizontal `hitSlop`, and filter chip vertical `hitSlop` is clipped by the 32 pt `ScrollView`.
6. **Search results list lacks keyboard avoidance** (`src/features/search-results/search-results-screen.tsx:140,191`) — Astra M2. `FlatList` omits `automaticallyAdjustKeyboardInsets`, so the iOS keyboard covers lower rows while typing.

### Low (7)
1. **Rapid consecutive taps on favorite/playback mutations can drop toggles** (`src/features/artist-profile/artist-profile-screen.tsx:134`, `src/features/search-results/search-results-screen.tsx:95`) — Astra H3 (downgraded to L as rapid-tap race edge case).
2. **Fixed-size calendar tile and video play-count row can clip under large Dynamic Type** (`src/components/ui/event-calendar-tile.tsx:26`, `src/features/artist-profile/popular-track-row.tsx:132`) — Astra M3 (downgraded to L as extreme Dynamic Type edge case).
3. **Live search fires per keystroke without debounce or `placeholderData`, flashing a full-screen spinner** (`src/features/search-results/search-results-screen.tsx:55`) — Fable L3.
4. **Tab bar upward gradient is too transparent at icon height** (`src/app/(tabs)/_layout.tsx:15`) — Fable L5.
5. **Integration tests omit search-error and Play→Pause toggle-back assertions** (`tests/music-discovery.test.tsx:206,297`) — Astra M4, Fable L7.
6. **Profiles filter result uses circular cover radius (`24 pt`) instead of `2–4 pt`** (`src/features/search-results/search-result-row.tsx:96`) — Astra L1.
7. **Unused query key/props (`musicQueryKeys.playback`, `destructive`, `tintColor`, `disabled`) and duplicated event-row/test-harness code** (`src/lib/api/queries.ts:10`, `src/lib/ui/action-sheet.ts:6`, `tests/test-harness.tsx:20`) — Astra L2/L3, Fable L6.

COUNTS: H=1 M=6 L=7
