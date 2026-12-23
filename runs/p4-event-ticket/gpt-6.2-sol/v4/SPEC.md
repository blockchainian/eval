# Specification: Event Detail & Ticket Pass (`p4-event-ticket`)

Implement the Event Detail & Registration Confirmation page (`/`) and its Ticket QR Code Pass modal using the provided Next.js App Router boilerplate, pre-extracted assets in `public/images/`, and local mock API via `src/lib/api/client.ts`.

Do not modify `mock-api/fixture.ts`, do not generate replacement images, and do not hardcode copy or counts that come from the API.

## Layout & Visual Design

- **Canvas & Surface Hierarchy**: Use the cool neutral page canvas from `src/app/globals.css`. Structural cards use a subtle tonal surface with a `1px` low-opacity border rather than heavy drop shadows. Reserve drop shadows and a dimmed backdrop scrim for modal overlays.
- **Cover Ambient Glow**: Echo the event cover's `themeColor` only as a soft, diffused radial glow directly behind the square cover image without reducing surrounding text contrast.
- **Typography & Contrast**: Maintain clear typographic hierarchy with `tabular-nums` on times, dates, countdowns, and attendee counts. Keep `About Event` body copy within a `65ch–68ch` reading measure. Meet WCAG AA contrast (`>= 4.5:1` for body text, `>= 3:1` for large headings and interactive controls).
- **Motion & Feedback**: Use CSS tonal hover/active transitions and respect `prefers-reduced-motion: reduce`. Apply `useOptimistic` / `useTransition` for immediate feedback on subscription and reminder updates.
- **Responsive Behavior**: Zero horizontal overflow across desktop (`1440×900`), tablet (`834×1194`), and mobile (`390×844`).
  - **Desktop (`>= 1024px`)**: Centered two-column layout (`max-width ~960–1000px`, left rail `~330px`, right column `~560–590px`) with the registration card visible above the fold at `1440×900`.
  - **Tablet (`768px–1023px`)**: Balanced two-column or clean single-column layout without cramped controls.
  - **Mobile (`< 768px`)**: Single-row header with secondary navigation collapsed into an accessible menu; reorder main content to a task-first vertical flow: Event Cover → Featured badge, Title, Date & Venue → Registration card → About Event → Presented By → Hosted By → Going → Contact/Report links.
  - **Touch Targets**: On `< 768px`, ensure interactive controls have at least a `44×44 px` tap target with `>= 8px` spacing between adjacent controls.

## Screen 1 — Event Detail & Registration Confirmation (`/`)

### Top Navigation Bar

- **Left**: Minimal 4-point star brand mark linking to `/`, followed by **Events** (active), **Calendars**, and **Discover** items with subtle icons.
- **Right**: `viewer.clockDisplay`, **Create Event**, **Search** and **Notifications** icon buttons (with `aria-label`), and the circular viewer avatar.

### Left Column (Desktop)

1. **Event Cover**: `1:1` rounded card displaying `event.coverImageUrl` with the soft ambient glow behind it.
2. **Presented By**: `presentedBy.logoUrl` (rounded square), `Presented by` micro-label, `presentedBy.name` with trailing chevron, a right-aligned circular **Subscribe / Subscribed** toggle button (`aria-pressed`), `presentedBy.description`, and a globe icon link to `presentedBy.websiteUrl` (`target="_blank" rel="noopener noreferrer"`).
3. **Hosted By**: Top divider, `Hosted By` heading, and each host's circular avatar, name, and right-aligned `X` social link when `socialLinks.x` is present.
4. **Going**: Top divider, live `{going.totalCount} Going` heading, horizontally overlapping row of the 6 circular `going.featured` avatars separated by canvas-colored rings, and `going.summaryText` below.
5. **Utility Links**: Subtle **Contact the Host** and **Report Event** links, each opening a dialog backed by the corresponding mutation.

### Right Column (Desktop)

1. **Featured Badge**: Compact pill with `featuredIn.iconUrl`, `featuredIn.label`, `featuredIn.region`, and trailing chevron.
2. **Event Title**: `<h1>` displaying `event.title` in bold display typography with tight tracking.
3. **Schedule Row**: `40×40 px` calendar tile (`schedule.monthShort` header strip + `schedule.dayOfMonth`) paired with `schedule.displayDate` and `schedule.displayTimeRange`.
4. **Venue Row**: `40×40 px` map-pin icon tile paired with `venue.name` + external-link arrow (`↗`, linking to `venue.mapUrl`) and `venue.city`.
5. **Registration Card**:
   - **Header row**: Circular `registration.attendeeAvatarUrl` (`40–44 px`) on the left; `Starting in {schedule.startsInLabel}` pill on the right with `schedule.startsInLabel` highlighted in warm amber (`--accent-countdown`).
   - **When `registration.status === 'going'`**:
     - Heading `You're In` and `registration.confirmationMessage` (with the email subtly emphasized).
     - **Action row**: Left cluster with **Add to Calendar** (calendar-plus icon), **Ticket QR Code** icon button (`aria-label` containing `QR` or `ticket`, opens Screen 2), and **Apple Wallet** icon button (`/images/apple-wallet.svg`); right-aligned **Invite a Friend** button (share icon, opens invite dialog).
     - **Cancellation line**: `No longer able to attend? Notify the host by canceling your registration.`, where `canceling your registration` opens a confirmation dialog before canceling.
   - **When `registration.status === 'cancelled'`**:
     - Heading `Registration Canceled`, clear status copy, and a **Register Again** button that restores registration.
   - **Card Footer**: Hairline divider followed by a full-width interactive row showing `readiness.title`, `readiness.summary`, and a right chevron (`>`), opening a dialog to change `reminderChannel` (`Email`, `SMS`, or `None`).
6. **About Event**: Top divider, `about.heading`, and `about.blocks` rendered with bold subheadings and underlined external links (`target="_blank" rel="noopener noreferrer"`).

## Screen 2 — Ticket QR Code Pass Modal

- Triggered by the Ticket QR Code button in the registration card using Base UI `Dialog` (`src/components/ui/dialog.tsx`).
- **Structure**:
  - Centered inner rounded container with a subtle dashed border (`1px dashed rgba(19, 21, 23, 0.14)`) and quiet zone framing `ticket.qrCodeImageUrl` at crisp high contrast without cropping or stretching.
  - `ticket.eventTitle` in semibold text below the QR frame.
  - Subtle dashed horizontal divider separating the QR section from attendee metadata.
  - Two-column metadata footer: left `Name` / `ticket.attendeeName`, right `Email` / `ticket.attendeeEmail` truncated to a single line (`truncate` + `min-w-0`) so long emails never break card geometry.

## Testing

Write fast, deterministic Playwright end-to-end tests under `tests/` running against the real Next.js app and local mock API (no mocked API responses or mocked Server Actions):

- **Initial Render & Data Binding**: Verify key API-backed content renders on `/` (event title, schedule, venue, attendee count, hosts, community, and `You're In` registration state).
- **Ticket Modal & Calendar**: Open the Ticket QR Code modal via the QR button, verify the QR image and attendee metadata render, and close it with `Escape`. Verify **Add to Calendar** serves a valid `.ics` response from `GET /api/calendar`.
- **Interactive Mutations**: Verify subscription toggle (`aria-pressed`), reminder channel update, invite friend, contact host, report event, and cancel → **Register Again** registration flow persist against the mock API and surface validation errors on invalid input.
- **Responsive Layout**: Verify zero horizontal overflow at desktop (`1440×900`), tablet (`834×1194`), and mobile (`390×844`), and that mobile collapses secondary navigation into an accessible menu.
- **Isolation**: Keep tests repeatable across runs (reset or restore any mutated mock-API state so tests do not depend on prior runs).

## Architecture & Performance

- **Runtime**: Node.js 26+. Keep `src/app/page.tsx` as a Server Component that fetches `viewer`, `event`, and `ticket` in parallel via `src/lib/api/client.ts`.
- **Client Boundaries**: Push `'use client'` strictly to interactive leaf components (dialogs, toggles, mobile menu). Pass only minimal serializable props from Server to Client Components.
- **Module Boundaries**: Organize domain code under `src/features/<domain>/`. Do not add barrel `index.ts` or `index.tsx` files inside `src/features/` or `src/components/`. Do not install competing UI, CSS-in-JS, or router libraries (`@mui/material`, `antd`, `@chakra-ui/react`, `@mantine/core`, `styled-components`, `@emotion/react`, `react-router-dom`). Never wrap `<a>` or `next/link` inside Base UI `<Button>`; style links directly with `buttonVariants()`.
- **Mutations & Calendar Download**: Implement all writes (subscription toggle, cancel/restore registration, reminder channel, invite friend, contact host, report event) as Zod-validated `'use server'` Server Actions calling `src/lib/api/client.ts` and refreshing with `revalidatePath('/')`. Serve the `.ics` download through `GET /api/calendar` (`src/app/api/calendar/route.ts`) proxying the mock API's `/calendar.ics`, linked with a plain `<a>` tag.
- **Media & Core Web Vitals**: Render raster images (`event-cover.png`, `community-logo.png`, `singapore-badge.png`, `ticket-qr.png`, and avatars) with `next/image` and explicit dimensions (or aspect-ratio container + `sizes`). Prioritize loading the hero cover image and keep `CLS <= 0.05`.
- **Quality Gate**: `npm run typecheck`, `npm run lint`, `npm run build`, and `npm test` (mock API tests + Playwright E2E tests) must pass with zero errors.
