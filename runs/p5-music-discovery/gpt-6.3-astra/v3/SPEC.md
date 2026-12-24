# Specification: Music Discovery (`p5-music-discovery`)

Implement the three-screen iOS music discovery flow (`Search Home`, `Search Results`, and `Artist Profile`) using the provided Expo SDK 58 + Expo Router boilerplate, pre-extracted artwork via `src/lib/assets/media.ts` (`assets/images/*`), and local mock API via `src/lib/api/client.ts`.

Do not modify or delete `mock-api/fixture.ts`, `assets/images/*`, or `src/lib/assets/media.ts`, do not generate replacement images, do not hardcode copy, counts, or colors that come from the mock API, and do not hand off work to other AI providers.

## Layout & Visual Design

- **Dark Surfaces & Safe Areas**: Target the `393×852 pt` iOS viewport with `#141115` canvas on Search Home and Search Results body, `#211E21` elevated sticky header on Search Results, and `#111111` canvas on Artist Profile. Handle status bar, Dynamic Island, and home-indicator insets cleanly with `react-native-safe-area-context` or `contentInsetAdjustmentBehavior="automatic"`.
- **Strict No Invented Chrome**: Do NOT add UI chrome absent from these three screens—specifically do NOT add a floating mini-player bar, extra banners, or invented drawers or screens. Playback and shuffle controls on Screen 3 reflect live API-backed state directly on the controls and active track row.
- **Typography, Corners & Dynamic Type**: Maintain clear dark-theme contrast and hierarchy, apply `fontVariant: ['tabular-nums']` to monthly listener counts and track play counts, use `borderCurve: 'continuous'` on rounded surfaces, and support Dynamic Type without globally disabling `allowFontScaling`.
- **Touch Targets, Motion & Accessibility**: Ensure every interactive control meets a minimum `44×44 pt` touch target (using `hitSlop` on compact icons or pills), provide pressed-state feedback with `expo-haptics` on key actions, respect Reduced Motion (`useReducedMotion`), and provide complete VoiceOver semantics (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`).
- **Navigation, Tab Bar & Deep Links**: Keep all three screens inside the `Search` tab stack (`src/app/(tabs)/search/`) so the 4-item bottom tab bar (`Home`, `Search`, `Your Library`, `Create`, with `~24 pt` icons, `~10–11 pt` labels, a dark upward gradient fade over scrolling content, and home-indicator clearance) stays visible with `Search` active across all three screens. Keep `Home`, `Your Library`, and `Create` as lightweight dark placeholders so tab switching never crashes. Support `p5music://` deep links:
  - Default launch & Screen 1: `/search` (`p5music://search`)
  - Screen 2: `/search/results?q=laufey` (`p5music://search/results?q=laufey`)
  - Screen 3: `/search/artist/[slug]` (`p5music://search/artist/laufey`)

## Screen 1 — Search Home (`/search`)

1. **Top Bar**: `16 pt` horizontal padding; circular viewer avatar (`33×33 pt`, filled with `viewer.avatarBgColor`, black `viewer.initial`), bold white `Search` heading (`~24 pt`), and right-aligned camera icon (`~24×20 pt`).
2. **Search Entry Bar**: Full-width `#FFFFFF` rounded bar (`48 pt` tall, `6 pt` radius) with black magnifying-glass icon and `searchPlaceholder` text.
3. **Start browsing**:
   - Bold white section heading (`~20 pt`).
   - `2×2` grid of colored cards (`66 pt` tall, `15 pt` column gap, `14 pt` row gap, `6 pt` radius), each filled with `tile.backgroundColor`, bold white top-left `tile.title`, and bottom-right `25°` clockwise-tilted clipped artwork (`~64 pt` wide).
4. **Discover something new**:
   - Bold white section heading (`~20 pt`).
   - 3-column row of equal-width vertical cards (`~110×191 pt`, `16 pt` gap, `10 pt` radius) displaying full-bleed artwork with a dark bottom scrim gradient and bold white bottom-left `card.title` (`~14 pt`).
5. **Browse all**:
   - Bold white section heading (`~20 pt`).
   - 2-column grid of taller gradient cards (`~107 pt` tall, `15 pt` gap, `6 pt` radius, gradient descending from `tile.backgroundColor`) with bold white top-left `tile.title` and bottom-right `25°` tilted clipped artwork.

## Screen 2 — Search Results (`/search/results`)

1. **Sticky Search Header & Filter Chips**:
   - Elevated `#211E21` top panel separated cleanly from the `#141115` body.
   - Input row with `#373438` rounded search field (`32 pt` tall, `8 pt` radius), live query text (pre-populated from `q` param; auto-focus only when opened with an empty `q` so pre-populated deep-link views are not obscured by the software keyboard), white clear `×` button when non-empty, and right-aligned `Cancel` button.
   - Horizontally scrollable row of `#403E41` filter pills (`32 pt` tall, `16 pt` radius, `8 pt` gap) rendered from `filters[].label` (`Songs`, `Artists`, `Albums`, `Playlists`, `Profiles`), highlighting the active filter cleanly.
2. **Top Artist Result Row**: When `topArtist` is present, render a `48×48 pt` circular avatar, bold white `topArtist.name` (`~16 pt`) with `#1978F4` blue verified checkmark badge when `verified`, muted `topArtist.subtitle` (`~13 pt`), and right-aligned outlined `Follow` / `Following` pill (`~73×35 pt`, `18 pt` radius).
3. **Upcoming Event Row**: When `upcomingEvent` is present, render a `48×48 pt` dark calendar tile (`#211E21`, `4 pt` radius) showing `monthShort` over bold `dayOfMonth`, event `title` and muted `subtitle`, and a right-aligned circular `⊕` save button.
4. **Featuring Carousel**: When `featuring` is present, render `featuring.heading` (`~20 pt` bold) above a horizontal list of `114×114 pt` square covers (`14 pt` gap) with max-2-line white titles (`~13 pt`).
5. **Mixed Results List**: `64 pt` rows with `48×48 pt` covers (`2–4 pt` radius), title and muted subtitle, and right actions (`•••` overflow + `⊕` save button when `hasOverflowMenu` is true; `⊕` only otherwise). Set `keyboardShouldPersistTaps="handled"` and render clean empty/no-results and error states without flashing empty while the initial request is in flight.

## Screen 3 — Artist Profile (`/search/artist/[slug]`)

1. **Full-Bleed Hero Header**: Edge-to-edge portrait (`~318 pt` tall, extending beneath the status bar) with a dark bottom gradient fading into `#111111`, top-left `<` back chevron inside safe area, and oversized bold white `artist.name` (`~48–54 pt`) at bottom-left.
2. **Monthly Listeners & Action Row**:
   - Muted `monthlyListenersLabel` (`~13–14 pt`, `tabular-nums`).
   - Action row with left cluster—bordered vertical clip preview thumbnail (`32×40 pt` outer frame with `2 pt` gray border, `2 pt` inset, `24×32 pt` inner image), outlined `Follow` / `Following` pill (`~72×32 pt`), and `•••` menu button—and right cluster—Shuffle toggle icon and `#1ED860` circular Play/Pause button (`49×49 pt`) with black icon.
3. **Content Tabs**: Horizontal tab strip rendered from `artist.tabs` (`Music`, `Clips`, `Events`, `Merch`) where the active tab is bold white with a `#1ED860` `2–3 pt` underline.
4. **Popular Tracks & Secondary Tabs**:
   - Under `Music`: `Popular` heading (`~20 pt` bold) above ranked `1–5` rows (`64 pt` tall) with centered `rank` numeral, `48×48 pt` cover, track `title` (`~15–16 pt`, highlighted in `#1ED860` when actively playing—without adding a mini-player), `tabular-nums` `playCountDisplay` (`~13 pt` muted gray; video icon + `Video •` prefix when `hasVideo`), and right `•••` button.
   - Under `Clips`, `Events`, and `Merch`: live API-backed content, with `Events` reflecting live `isSaved` state.

## Interactive Wiring

- **Screen 1**:
  - Tapping the search bar navigates to `/search/results`.
  - Tapping any `Start browsing`, `Discover something new`, or `Browse all` card navigates to `/search/results?q=<tile.query>`.
  - Tapping the camera icon opens a lightweight native alert/sheet.
- **Screen 2**:
  - Live search input queries `GET /api/search?q=...&filter=...` (pre-populated when `q` is provided); `×` clears the query; `Cancel` navigates back to `/search`.
  - Horizontal filter chips toggle the active filter and re-query the mock API; tapping the active chip resets to `all`.
  - `Follow` toggles via `POST /api/artists/laufey/follow` (synced across Screen 2 and Screen 3); tapping the `Laufey` top artist row navigates to `/search/artist/laufey`.
  - `⊕` toggles saved state via `POST /api/library/saved/:itemId` (showing a green checkmark when saved, synced with Screen 3).
  - `•••` opens a lightweight native action sheet/menu (`Save to Library` / `Remove from Library`, `Go to Artist`).
- **Screen 3**:
  - `<` pops back to Screen 2 (or `/search`); `Follow` toggles via `POST /api/artists/laufey/follow` (synced with Screen 2); the header `•••` and each popular track row's `•••` open lightweight native action menus (`Save to Library` / `Remove from Library` for track rows).
  - Shuffle toggles `shuffleEnabled` via `POST /api/playback/state`; the green Play button toggles `isPlaying` (starting track 1 if none is active) via `POST /api/playback/state`.
  - Tapping any popular track sets or toggles the active playing track via `POST /api/playback/state` (highlighting its title in `#1ED860` without adding a mini-player).
  - Tapping the clip preview thumbnail opens a lightweight preview sheet/alert; content tabs switch live API-backed sections (`Events` reflects live `isSaved` state).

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
