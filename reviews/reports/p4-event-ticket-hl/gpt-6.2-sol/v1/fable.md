**要点**

- 没有 P0/P1，实现基本达标，可以过。
- 有 1 个 P2、6 个 P3，都是小毛病。
- 截图目录是空的，视觉只能靠读代码判断。

**Verdict:** solid implementation, no requirement breaks found.

Verification from `_review_artifacts/verify.json`:

- `typecheck` exit 0, `lint` exit 0, `build` exit 0 (routes `ƒ /`, `○ /_not-found`, `ƒ /api/calendar`).
- Runtime: `captured: true`, `errors: []`, `desktop_overflow` / `tablet_overflow` / `mobile_overflow` all empty.
- `_review_artifacts/screenshots/` is empty, although `verify.json` lists four PNGs. Visual fidelity below is judged from CSS and markup against the two reference images, not from rendered output.
- No read-only file (`SPEC.md`, `mock-api/fixture.ts`, `reference/*`, `public/images/*`) was modified.

Layout metrics match the reference closely: 928px container, 330px cover, 32px gap, 340px ticket pass at 15dvh, 200px QR, and avatar sizes.

**Findings**

- [P2] Unstyled `<strong>` renders at 700 where the reference uses medium weight — src/features/event/event.css:104-195
  - Tailwind preflight sets `strong { font-weight: bolder }`, and only `.confirmation strong` overrides it.
  - Affected: "Singapore" in the featured badge (`event.css:104`), the date tile day (`event.css:161`), the countdown value (`event.css:195`), the community name (`event.css:306-313`) and the readiness title (`event.css:272-274`).
  - `.event-fact` and `.hosts li` use 600 where the reference looks like 500 (`event.css:125`, `event.css:352`).
  - Impact: visibly heavier hierarchy than `reference/screen-1-event-detail.png` in the heading, registration card and sidebar.
  - Fix: set explicit weights (about 500, and 600 for the readiness title) on these selectors.

- [P3] Header navigation targets are invented or misleading — src/features/event/site-navigation.tsx:6-8, src/features/event/site-header.tsx:15-17, src/features/event/mobile-menu.tsx:39
  - "Calendars" is `<a href="/api/calendar" download>`, so a primary nav item downloads the event `.ics`.
  - "Create Event", search and notifications point to hardcoded `https://luma.com/...` URLs, and the Create Event link is duplicated in two files.
  - Fix: use inert or in-app placeholders and keep the `.ics` download on **Add to Calendar** only.

- [P3] Search and notifications disappear below 768px — src/features/event/event.css:377, src/features/event/mobile-menu.tsx:38-39
  - `.header-icon` is `display: none` on mobile and neither link is added to the collapsed menu, so the unread count is unreachable there.
  - Fix: include them in the mobile menu.

- [P3] Mobile menu is a hand-rolled disclosure with a dismissal gap — src/features/event/mobile-menu.tsx:22-36
  - The Escape handler sits on the `<nav>`, but focus stays on the toggle after opening, so Escape does nothing until the user tabs into the list.
  - There is no outside-click dismissal.
  - Fix: use a Base UI primitive already in the dependency (`Menu`, `Popover` or `Dialog`), or move the key handler to the wrapper.

- [P3] Ticket dialog bypasses the starter `DialogContent` and has two matching triggers — src/features/event/ticket-dialog.tsx:3,29-34, src/features/event/registration-card.tsx:55-56
  - Feature code imports `@base-ui/react/dialog` directly and rebuilds portal, backdrop and popup, losing the starter's open/close transitions.
  - Fix: use `DialogContent` with a `className`, as `.event-dialog[data-slot]` already does.
  - The Apple Wallet button mounts a second identical dialog labelled "View ticket pass". Two buttons now match the spec's "`aria-label` containing `QR` or `ticket`" selector, which is ambiguous for strict locators.
  - Fix: give the wallet button a label without "ticket", or drop the second dialog.

- [P3] Fragile string and anchor hacks on API data — src/features/event/registration-dialogs.tsx:124-130, src/features/event/event-detail.tsx:27
  - `renderSummary` rewrites the API `summary` with `/[^:]+$/` for the optimistic state. If the copy does not end in ": <channel>", the whole summary is replaced.
  - The venue link takes its `id` from `featuredIn.href`, so the "Featured in Singapore" badge scrolls to an unrelated element.
  - Fix: show the optimistic channel in its own element, and render the badge href without the borrowed anchor.

- [P3] Brand glyphs are text characters, not icons — src/features/event/event-sidebar.tsx:38, src/features/event/site-header.tsx:11
  - The X link uses `𝕏` (U+1D54F) and the site mark uses `✦`. Both depend on system fallback fonts and may render inconsistently or as tofu.
  - Fix: use inline SVGs.
