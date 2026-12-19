npm run typecheck, npm run lint, and npm run build all passed. runtime.json reports 12 passing Playwright tests, no runtime errors, and no overflow at the three target viewports. Both reference screenshots were inspected, but the rendered screenshot directory was empty, preventing direct visual comparison. COUNTS: H=0 M=0 L=1

Review comment:

- [P3] Enable image optimization for small avatar thumbnails — /tmp/eval-all-reviews/ws/p4-event-ticket-visual/gpt-6.3-astra/astra/src/features/event/community.tsx:31-31
  The host and attendee images use `unoptimized` despite rendering at only 24×24 px. The eight supplied avatar PNGs total approximately 812 KB, so browsers download the full-resolution assets for these thumbnails. The same pattern occurs in `navigation.tsx:26` and `registration.tsx:30`. Let `next/image` resize and compress these photographic assets while retaining the explicit dimensions.