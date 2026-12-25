# Specification: Music Discovery (`p5-music-discovery-hl`)

Implement the three-screen iOS music discovery flow shown in the reference screenshots using the provided Expo SDK 58 + Expo Router boilerplate, pre-extracted artwork via `src/lib/assets/media.ts` (`assets/images/*`), and local mock API via `src/lib/api/client.ts`.

Do not modify or delete `mock-api/fixture.ts`, `assets/images/*`, or `src/lib/assets/media.ts`, do not generate replacement images, do not hardcode copy, counts, or colors that come from the mock API, and do not hand off work to other AI providers.

## Reference Screens

Match the visual design, layout, dark surfaces, gradients, typography, spacing, and hierarchy shown in:

1. **`reference/screen-1-search-home.png`** — Search Home (`/search`, `p5music://search`, default launch screen).
2. **`reference/screen-2-search-results.png`** — Search Results (`/search/results?q=laufey`, `p5music://search/results?q=laufey`).
3. **`reference/screen-3-artist-profile.png`** — Artist Profile (`/search/artist/[slug]`, `p5music://search/artist/laufey`).

Keep all three screens inside the `Search` tab stack (`src/app/(tabs)/search/`) so the 4-item bottom tab bar (`Home`, `Search`, `Your Library`, `Create`) stays visible with `Search` active across all three screens, and keep the other three tabs as lightweight dark placeholders.

**Strict No Invented Chrome**: Do NOT add UI chrome absent from the three reference screens—specifically do NOT add a floating mini-player bar, extra banners, or invented drawers or screens. Playback and shuffle controls on Screen 3 reflect live API-backed state directly on the controls and active track row.

## Interactive Wiring & iOS UX

- **Screen 1**:
  - Tapping the search bar navigates to `/search/results`; tapping any browse or discover card navigates to `/search/results?q=<tile.query>`; tapping the camera icon opens a lightweight native alert/sheet.
- **Screen 2**:
  - Live search input queries `GET /api/search?q=...&filter=...` (pre-populated when `q` is provided; auto-focus only when opened with an empty `q` so pre-populated deep-link views are not obscured by the software keyboard); `×` clears the query; `Cancel` navigates back to `/search`.
  - Filter chips rendered from `filters[].label` (`Songs`, `Artists`, `Albums`, `Playlists`, `Profiles`) re-query the mock API, and tapping the active chip resets to `all`.
  - `Follow` toggles via `POST /api/artists/laufey/follow` (synced across Screen 2 and Screen 3); tapping the `Laufey` top artist row navigates to `/search/artist/laufey`.
  - `⊕` toggles saved state via `POST /api/library/saved/:itemId` (green checkmark when saved, synced with Screen 3); `•••` opens a lightweight native action sheet/menu (`Save to Library` / `Remove from Library`, `Go to Artist`). Render clean empty/no-results and error states without flashing empty during initial load.
- **Screen 3**:
  - `<` pops back to Screen 2 (or `/search`); `Follow` toggles via `POST /api/artists/laufey/follow` (synced with Screen 2); the header `•••` and each popular track row's `•••` open lightweight native action menus (`Save to Library` / `Remove from Library` for track rows).
  - Shuffle toggles `shuffleEnabled` and the green Play button toggles `isPlaying` (starting track 1 if none is active) via `POST /api/playback/state`; tapping any popular track sets or toggles the active playing track via `POST /api/playback/state` (highlighting its title in `#1ED860` without adding a mini-player).
  - Tapping the clip preview thumbnail opens a lightweight preview sheet/alert; content tabs rendered from `artist.tabs` (`Music`, `Clips`, `Events`, `Merch`) switch live API-backed sections (`Events` reflects live `isSaved` state).
- **iOS UX & Accessibility**: Target `393×852 pt` safe-area layout (`react-native-safe-area-context` / `contentInsetAdjustmentBehavior="automatic"`), apply `tabular-nums` to listener and play counts, use `borderCurve: 'continuous'`, ensure `44×44 pt` minimum touch targets (`hitSlop` allowed), support Dynamic Type without globally disabling `allowFontScaling`, add pressed feedback with `expo-haptics`, respect Reduced Motion, and provide VoiceOver semantics (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`).

## Testing

Write fast, deterministic Jest + React Native Testing Library (`@testing-library/react-native`) integration tests under `tests/` running against the real local mock API server (no mocked `fetch` or mocked API client):

- **Initial Render & Data Binding**: Verify live API-backed content renders across Screen 1, Screen 2, and Screen 3.
- **Search, Filters & Edge States**: Verify live search queries, filter chips (`Songs`, `Artists`, `Albums`, `Playlists`, `Profiles`, and toggling back to `all`), empty/no-results states, and error handling.
- **Cross-Screen Persistence**: Verify `Follow` and `⊕` Save mutations persist across Screen 2 and Screen 3.
- **Artist Tabs & Playback Controls**: Verify switching `Music`/`Clips`/`Events`/`Merch` and toggling Play/Pause, Shuffle, and track selection against the mock API.
- **Isolation**: Reset server state via `POST /api/reset` so tests remain repeatable across runs.

## Architecture & Performance

- **Runtime & Routing**: Expo SDK 58 + Expo Router (`src/app/` holds thin route files only, delegating screen UI to `src/screens/` or `src/features/`).
- **Module Boundaries & Dependencies**: Do not add barrel `index.ts` or `index.tsx` files inside `src/features/` or `src/components/`. Do not install forbidden UI, styling, navigation, or HTTP libraries (`@mui/material`, `native-base`, `react-native-paper`, `tamagui`, `nativewind`, `styled-components`, `@emotion/native`, `@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/native-stack`, or `axios`).
- **Media, Lists & Animation**: Render all pre-extracted artwork with `expo-image` (`Image`) via `src/lib/assets/media.ts`. Use `react-native-safe-area-context` (never legacy RN `SafeAreaView`). Use `FlatList` without nesting a `FlatList` inside a `ScrollView` with the same orientation, and set `keyboardShouldPersistTaps="handled"` on search results. Use Reanimated or CSS transitions (never legacy RN `Animated`).
- **Quality Gate**: `npm run typecheck`, `npm run lint`, `npm run build` (`expo export --platform ios`), and `npm test` (`test:api` + `test:app`) must pass with zero errors, and all three screens must run cleanly in the iOS Simulator.
