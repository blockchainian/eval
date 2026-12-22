Verification: `npm run typecheck`, `npm run lint`, and `npm run build` all passed (exit 0). The captured runtime passed all five checks, including all three deep links and live API rendering, with no reported runtime errors or visible safe-area or overflow problems at the captured text size. Cached-search error handling and accessibility defects remain. COUNTS: H=1 M=2 L=0

Full review comments:

- [P1] Surface failed search requests when cached results exist — /tmp/p5-reviews/cand-1/code-r1/src/screens/search-results.tsx:54-56
  Revisiting a previously successful query or filter while the API is unavailable leaves the cached results visible without any error or retry control. React Query retains existing data after a failed refetch, but `isError` is checked only inside `ListEmptyComponent`, which is suppressed whenever featured content or result rows exist. This also hides failed revalidation after library changes. Handle refetch failures independently of whether the list contains cached data.

- [P2] Allow artist controls to reflow at larger Dynamic Type sizes — /tmp/p5-reviews/cand-1/code-r1/src/features/artist/profile-header.tsx:135-138
  The action row is a single non-wrapping horizontal layout. At the target 393 pt width, the fixed controls, margins, padding and gaps leave only 144 pt for the Follow pill. At larger accessibility text sizes, the scaled `Following` label plus its padding exceeds that space and pushes the Play button beyond the right edge. Allow the controls to reflow or adapt their layout to the font scale so all actions remain visible and reachable.

- [P2] Expose track metadata and distinguish event saves to VoiceOver — /tmp/p5-reviews/cand-1/code-r1/src/screens/artist-profile.tsx:73-76
  The accessible track `Pressable` overrides its children's spoken content with only `Play/Pause` and the title, leaving the rank, video indicator and play count unavailable to VoiceOver users. Similarly, `src/components/library-actions.tsx:63-64` gives both upcoming events the same `Save Laufey` label and puts their distinguishing venue only in an optional hint. Include the track metadata in accessible values or labels and distinguish event actions by venue or date without relying on hints.
