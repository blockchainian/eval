# Specification: Event Detail & Ticket Pass (`p4-event-ticket-visual`)

Implement the UI shown in the two reference screenshots using the provided Next.js App Router boilerplate, pre-extracted assets in `public/images/`, and local mock API via `src/lib/api/client.ts`.

Do not modify `mock-api/fixture.ts`, do not generate replacement images, and do not hardcode copy or counts that come from the API.

## Reference Screens

Match the visual design, layout, typography, spacing, surfaces, and hierarchy shown in:

1. **`reference/screen-1-event-detail.png`** — Event Detail & Registration Confirmation page (`/`).
2. **`reference/screen-2-ticket-modal.png`** — Ticket QR Code Pass modal, opened via Base UI `Dialog` (`src/components/ui/dialog.tsx`) when activating the QR code icon button (`aria-label` containing `QR` or `ticket`) in the registration card.

## Responsive & Interactive Behavior

- **Responsive Layout**: Zero horizontal overflow across desktop (`1440×900`), tablet (`834×1194`), and mobile (`390×844`). On `< 768px`, collapse secondary navigation into an accessible menu, keep a task-first vertical order (cover → header/date/venue → registration card → about event → community/hosts/going/links), and ensure interactive controls have at least a `44×44 px` tap target with `>= 8px` spacing between adjacent controls.
- **Interactive Wiring**:
  - Subscribe toggle (`aria-pressed`), reminder channel dialog from `Get Ready for the Event` (`Email`, `SMS`, or `None`), invite friend dialog, contact host dialog, and report event dialog must call the matching mutations in `src/lib/api/client.ts` (use `useOptimistic` / `useTransition` for subscription and reminder updates).
  - `canceling your registration` opens a confirmation dialog before canceling; when `registration.status === 'cancelled'`, show a cancelled state with a **Register Again** button that restores registration.
  - **Add to Calendar** downloads the `.ics` file via `GET /api/calendar`.
  - Respect `prefers-reduced-motion: reduce` and meet WCAG AA contrast (`>= 4.5:1` for body text, `>= 3:1` for large headings and interactive controls).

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
