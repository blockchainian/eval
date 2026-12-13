# Specification: Event Detail & Ticket Pass Web App (`p4-event-ticket`)

## Overview

Build a production-grade Next.js App Router web application for an event detail and digital ticket experience (**Ruby SG November Meetup**). The application consists of two core screens backed by the included local mock API server and pre-extracted image assets:

1. **Event Detail & Registration Confirmation Page (`/`)**: Displays the event artwork, community presenter, hosts, attendee social proof, schedule, venue, confirmed registration card ("You're In") with ticket actions, and the full event description.
2. **Ticket QR Code Pass Modal**: Opened from the QR ticket button on the registration card, presenting a scannable digital pass card with the QR code, event title, attendee name, and attendee email over a calm dimmed backdrop.

This benchmark evaluates **UX craftsmanship and frontend engineering quality** across three pillars:

1. **Professional Look & Feel (No AI Slop)**: Clean hierarchy, disciplined spacing, restrained surfaces, crisp typography, accessible contrast, and realistic tactile polish.
2. **Responsiveness**: Genuine cross-device adaptation from desktop (`1440px+`) through tablet (`768px–1024px`) down to mobile (`375px–430px`) with zero horizontal overflow, legible density, and ergonomic tap targets.
3. **Performance**: Server-first React Server Components architecture, minimal client JavaScript boundaries, optimized image and font loading, zero layout shift (CLS), and instant interaction feedback (INP).

> **Important Constraint**: Use **only** this specification, the provided boilerplate, the local mock API server (`mock-api/server.ts`), and the pre-extracted images in `public/images/`. Do **not** recreate or modify the mock API's initial fixture data, do **not** generate replacement images, and do **not** render any third-party showcase chrome or footer.

---

## Runtime, Tooling & Provided Boilerplate

- **Runtime**: Node.js 26+ with Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, and shadcn/ui on Base UI (`@base-ui/react`).
- **Commands**:
  - `npm run dev` — starts the local mock API server (`http://127.0.0.1:4010`) and `next dev` together.
  - `npm run api` — starts only the mock API server (`MOCK_API_PORT` defaults to `4010`).
  - `npm run typecheck` — `tsc --noEmit` (must pass with zero errors).
  - `npm run lint` — `eslint .` with Next.js Core Web Vitals, TypeScript, and architecture boundary guardrails (must pass with zero errors).
  - `npm run build` — production `next build` (must succeed cleanly without requiring external internet access).
  - `npm test` — runs automated tests.
- **Provided Assets (`public/images/`)**:
  - `/images/event-cover.png` — `658×658` square event cover artwork (`RubySG November Meetup`).
  - `/images/community-logo.png` — `64×64` square community emblem (`RubySG Meetups`).
  - `/images/singapore-badge.png` — `34×34` square green badge (`Featured in Singapore`).
  - `/images/apple-wallet.svg` — vector Apple Wallet pass icon.
  - `/images/ticket-qr.png` — `400×400` high-contrast event check-in QR code.
  - `/images/avatars/` — `256×256` crisp, unoccluded square portraits:
    - `alex-smith.png` (current signed-in viewer & attendee)
    - `ted-johansson.png` (host)
    - `onur-ozer.png` (host)
    - `elisha-tan.png`, `ryan-teo.png`, `mei-lin.png`, `marcus-lim.png`, `rajesh-nair.png` (featured attendees)
- **Provided Infrastructure**:
  - `mock-api/server.ts` & `mock-api/fixture.ts` — complete stateful local HTTP API server.
  - `src/config/env.ts` — `DEFAULT_EVENT_SLUG` and `getMockApiBaseUrl()` (`MOCK_API_URL`, defaults to `http://127.0.0.1:4010`).
  - `src/types/event.ts` — exact TypeScript contracts for all API responses.
  - `src/lib/api/client.ts` — `server-only` native `fetch` client with `React.cache` reads and typed mutation helpers.
  - `src/components/ui/button.tsx` & `src/components/ui/dialog.tsx` — starter Base UI primitives.
  - `src/app/fonts/inter-var.woff2` — local self-hosted Inter variable font already wired via `next/font/local` in `src/app/layout.tsx`.

---

## Mock API Contract

The mock API server (`http://127.0.0.1:4010` or `process.env.MOCK_API_URL`) exposes the following endpoints. All application data must come from these endpoints rather than hardcoded UI strings where API fields exist.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check (`{ status: "ok" }`) |
| `GET` | `/api/viewer` | Signed-in viewer profile (`Alex Smith`, email, avatar, `clockDisplay`, unread notifications) |
| `GET` | `/api/events/ruby-sg-november-meetup` | Full event detail, community, hosts, `going` count & 6 featured attendees, viewer registration state, and rich `about.blocks` |
| `GET` | `/api/events/ruby-sg-november-meetup/ticket` | Ticket QR pass payload (`ticketId`, `eventTitle`, `attendeeName`, `attendeeEmail`, `qrCodeImageUrl`, `checkInCode`, `status`) |
| `GET` | `/api/events/ruby-sg-november-meetup/calendar.ics` | Downloadable `text/calendar` `.ics` file for "Add to Calendar" |
| `POST` | `/api/events/ruby-sg-november-meetup/subscription` | Toggles (or sets `{ subscribed: boolean }`) `presentedBy.isSubscribed` |
| `POST` | `/api/events/ruby-sg-november-meetup/registration/cancel` | Cancels viewer registration (`status: "cancelled"`, decrements `going.totalCount` to `36`, invalidates ticket) |
| `POST` | `/api/events/ruby-sg-november-meetup/registration/restore` | Restores viewer registration (`status: "going"`, increments `going.totalCount` back to `37`, re-validates ticket) |
| `PATCH` | `/api/events/ruby-sg-november-meetup/registration/reminder` | Updates `{ reminderChannel: "Email" \| "SMS" \| "None" }` and returns updated `readiness` |
| `POST` | `/api/events/ruby-sg-november-meetup/invite` | Invites a friend (`{ email: string }`) with validation |
| `POST` | `/api/events/ruby-sg-november-meetup/contact-host` | Sends a host inquiry (`{ message: string }`) |
| `POST` | `/api/events/ruby-sg-november-meetup/report` | Submits an event report (`{ reason: string }`) |
| `POST` | `/api/reset` | Resets in-memory mock state back to the exact initial fixture |

---

## UX Design Principles (HIG + Material Design 3, First-Principles Resolution)

Follow Apple Human Interface Guidelines (HIG) and Material Design 3 (M3) as the UX foundation. Where the two guidelines diverge, apply the first-principles resolution below:

1. **Calm Content-First Surface Hierarchy** *(HIG flatness + borders vs. M3 layered tonal shadows)*:
   - Use a cool, quiet light canvas (`#f3f5f7`) so the event artwork and typography carry focus.
   - Structural cards (such as the registration confirmation card) use subtle tonal lift (`#f8f8fa` / `#ffffff`) with a crisp hairline border (`1px solid rgba(19, 21, 23, 0.08)`), **not** heavy drop shadows.
   - Reserve genuine drop shadow plus a soft dimmed/blurred scrim strictly for transient modal overlays (the Ticket QR Pass modal and secondary dialogs) so elevation unambiguously signals focus capture and z-depth.
2. **Restrained Color & Ambient Artwork Echo** *(HIG single semantic accent vs. M3 dynamic color extraction)*:
   - Let the crimson square cover artwork be the visual anchor. Echo its hue (`#d9132d`) *only* as a subtle, diffused ambient radial glow directly behind the cover image—never wash out text readability or color unrelated controls.
   - Use semantic accent colors sparingly and meaningfully: warm amber (`#c85d17`) for the imminent countdown (`4h 34m`), neutral ink hierarchy (`#131517` / `#5c6168` / `#878c94`) for text, and destructive red only inside the explicit cancellation confirmation action.
   - Maintain WCAG AA contrast (`>= 4.5:1` for body copy, `>= 3:1` for large headings and UI controls).
3. **Ergonomic Hit Targets & Spacing** *(HIG 44pt minimum vs. M3 48dp minimum)*:
   - On touch viewports (`< 768px`), every interactive control must have an effective tap target of at least `44×44 px` (using invisible hit-area expansion if the visual pill is sleeker) with clear separation (`>= 8px`) between adjacent controls (e.g., Calendar, QR Ticket, Apple Wallet).
   - On desktop fine-pointer viewports, maintain compact optical balance (`36–40px` control height) with crisp hover/active tonal shifts and visible keyboard `:focus-visible` rings.
4. **Adaptive Navigation & Sheet Presentation** *(HIG top bar & inline sheets vs. M3 drawer & bottom sheets)*:
   - Desktop (`>= 1024px`): single uncluttered horizontal top utility bar (`56–60px` height) and centered two-column content grid (`max-width ~960–1000px`: narrower left rail `~330px` for cover & social metadata, wider right column `~560–590px` for event header, registration card, and About Event).
   - Tablet (`768px–1023px`): comfortable scaled two-column or clean single-column layout without cramped controls or squished text.
   - Mobile (`< 768px`): collapse secondary top-bar navigation into an accessible menu trigger while keeping brand identity and primary actions clean; reorder content into a **task-first vertical reading flow**—Event Cover → Featured badge, Title, Date & Venue → Registration ("You're In") & Ticket actions → About Event → Presented By → Hosted By → Going → Contact/Report links—so mobile attendees reach their ticket QR code without scrolling past community metadata.
5. **Reversible Feedback & Accessible Motion** *(HIG instant spring continuity vs. M3 ripple overlays)*:
   - Use clean CSS tonal transitions (no JS ripple overlays) and honor `prefers-reduced-motion: reduce`.
   - Apply optimistic UI feedback (`useOptimistic` / `useTransition`) for quick toggles (community subscription, reminder channel) and explicit confirmation before destructive actions (canceling registration).
6. **Strict Anti-AI-Slop Standard**:
   - No neon/purple/rainbow gradients, no decorative glowing card outlines, no marketing hero banners, no invented KPI stat cards, no emojis added outside the API text, no bloated vertical padding that pushes the registration card below the fold on a `1440×900` desktop viewport, and no unaligned icon-to-text pairs.
   - Use `tabular-nums` on times, countdowns, dates, and attendee counts so numerals stay optically steady.

---

## Screen & Functional Requirements

### 1. Top Navigation Bar (Global Header)

- **Left**: Minimal 4-point star brand mark (linking to `/`) plus primary navigation items with crisp subtle icons: **Events** (active), **Calendars**, and **Discover**.
- **Right**:
  - Viewer local time label from `viewer.clockDisplay` (`12:55 PM GMT+7`), rendered with `tabular-nums` in muted secondary tone.
  - **Create Event** subtle link/button.
  - Icon buttons for **Search** and **Notifications** (each with accessible `aria-label`; opening a lightweight popover or clean informational feedback rather than dead unlabelled buttons).
  - Circular viewer avatar (`/images/avatars/alex-smith.png`) with `alt="Alex Smith"`.
- **Responsive behavior**: On narrow viewports (`< 768px`), keep the header single-row without wrapping or horizontal overflow; move secondary links (`Events`, `Calendars`, `Discover`, `Create Event`, clock) into an accessible mobile navigation menu/sheet while keeping the brand mark, menu toggle, and viewer avatar cleanly aligned.

### 2. Screen 1 — Event Detail & Registration Confirmation (`/`)

#### Left Rail (Desktop) / Secondary Sections (Mobile)

1. **Event Cover Artwork**:
   - Displays `/images/event-cover.png` as a crisp `1:1` rounded card (`rounded-xl` / `rounded-2xl`) with priority loading (`priority` / eager) and a soft, restrained crimson ambient glow behind the cover.
2. **Presented By**:
   - Displays `/images/community-logo.png` (rounded square), micro-label `Presented by`, community title `RubySG Meetups` with trailing chevron, and a right-aligned circular **Subscribe / Subscribed** icon button (`aria-pressed`, backed by `POST .../subscription` with optimistic update and clear tooltip/label).
   - Displays the community description text and a globe icon link to `presentedBy.websiteUrl` (`target="_blank" rel="noopener noreferrer"`).
3. **Hosted By**:
   - Subtle top divider and `Hosted By` label.
   - Lists each host (`Ted Johansson`, `Onur Ozer`) with their circular avatar (`24–28px`), medium-weight name, and right-aligned social link (`X` icon for `Onur Ozer`, opening `socialLinks.x` in a new tab).
4. **Going Social Proof**:
   - Subtle top divider and live heading (`37 Going`, reflecting `going.totalCount`).
   - Overlapping horizontal row of the 6 circular attendee avatars from `going.featured` (each ringed with a subtle `2px` border matching the canvas color so adjacent avatars separate cleanly, zero clipped or broken crops).
   - Summary caption below (`Elisha Tan, Ryan Teo and 35 others`).
   - Clicking the attendee row opens a clean, lightweight dialog listing the featured attendees and total headcount.
5. **Footer Utility Links**:
   - Subtle muted links for **Contact the Host** and **Report Event**, each opening a minimal accessible dialog with Zod-validated submission to `/contact-host` and `/report`, showing clear confirmation feedback.

#### Right Main Column (Desktop) / Primary Top Flow (Mobile)

1. **Featured Badge**:
   - Compact pill showing `/images/singapore-badge.png`, `Featured in` **Singapore**, and subtle chevron.
2. **Event Title**:
   - `<h1>` rendering `Ruby SG November Meetup` in clean, high-contrast bold display typography with tight tracking and balanced line height.
3. **Date & Time Row**:
   - Left `40×40px` calendar badge tile showing `NOV` in a subtle top header strip and `13` centered below (`tabular-nums`).
   - Right two-line metadata: `Wednesday, November 13` (medium primary ink) and `6:30 PM - 8:30 PM GMT+8` (secondary ink).
4. **Location Row**:
   - Left `40×40px` rounded icon tile with map pin icon.
   - Right two-line metadata: `ARC 380` with subtle external-link arrow (`↗`, linking to `venue.mapUrl`) and `Singapore` below.
5. **Registration Confirmation Card ("You're In")**:
   - Clean rounded elevated card (`rounded-2xl`, subtle border, calm light surface).
   - **Header row**: Circular viewer avatar (`40–44px`, `Alex Smith`) on the left; compact pill `Starting in 4h 34m` on the right (`4h 34m` highlighted in warm amber `#c85d17` with `tabular-nums`).
   - **Status Heading & Confirmation Copy**:
     - When `registration.status === 'going'`:
       - Heading: `You're In`
       - Subtext: `A confirmation email has been sent to alexsmith.mobbin+1@gmail.com.` (email address styled with subtle emphasis and clean line wrapping on narrow screens).
     - When `registration.status === 'cancelled'`:
       - Heading: `Registration Canceled`
       - Clear message noting the spot was released, plus a prominent **Register Again** button calling `POST .../registration/restore` to restore the active ticket and attendee count.
   - **Action Row** (shown when `status === 'going'`):
     - Left cluster:
       - **Add to Calendar** button/link with calendar-plus icon, wired as a real `.ics` download through a Next.js Route Handler (`/api/calendar`, rendered with a plain `<a>` tag styled with `buttonVariants`, not `next/link`).
       - **Ticket QR Code** icon button (`aria-label="Show ticket QR code"`, visually distinct QR icon) — clicking this opens **Screen 2: Ticket QR Code Pass Modal**.
       - **Apple Wallet** icon button (`aria-label="Add to Apple Wallet"`, rendering `/images/apple-wallet.svg`) — clicking displays a clean feedback dialog or status sheet explaining the Apple Wallet pass details (`checkInCode`, event date/venue) so no control is dead.
     - Right side (wraps cleanly on narrow mobile viewports without clipping):
       - **Invite a Friend** button with share/forward icon, opening a clean invite dialog backed by `POST .../invite` (validates email with Zod, shows inline error on invalid email and confirmation with invited email list on success).
   - **Cancellation Notice**:
     - `No longer able to attend? Notify the host by canceling your registration.` where `canceling your registration` is an interactive button/trigger with underline styling that opens an explicit confirmation dialog before calling `POST .../registration/cancel`.
   - **Card Footer — Get Ready Row**:
     - Separated by a hairline divider inside the card.
     - Full-width interactive row showing `Get Ready for the Event`, subtitle `Profile Complete · Reminder: Email` (live-updated from `registration.readiness.summary`), and a right chevron (`>`).
     - Clicking opens a compact dialog allowing the user to update `reminderChannel` (`Email`, `SMS`, or `None`) via `PATCH .../registration/reminder` with immediate optimistic UI update.
6. **About Event Section**:
   - Subtle top divider and `About Event` label.
   - Renders `event.about.blocks` with comfortable typography (`15–16px`, generous line height, `max-width: 65ch`–`68ch`), preserving bold subheadings (`Build and deploy a Rails 8 app in under 30 mins`) and inline underlined links (`The One Person Framework` opening `https://rubyonrails.org/doctrine` safely in a new tab).

### 3. Screen 2 — Ticket QR Code Pass Modal

- Opened by activating the **Ticket QR Code** button in the registration card (keyboard and pointer accessible).
- Built on Base UI `Dialog` (`src/components/ui/dialog.tsx`) with proper focus trapping, `Escape` key dismissal, backdrop-click dismissal, `aria-labelledby`, and focus restoration to the triggering button upon close.
- **Visual structure & proportions**:
  - Dimmed translucent backdrop scrim over Screen 1 (leaving the event page softly visible behind the pass).
  - Crisp white rounded pass card (`rounded-2xl`, `~320–360px` wide on desktop, responsive with safe horizontal margin on mobile, soft elevation shadow).
  - **QR Container**: Centered inner rounded rectangle with a subtle dashed border (`1px dashed rgba(19, 21, 23, 0.14)`) and generous inner quiet zone framing `/images/ticket-qr.png` at crisp high contrast (never cropped, stretched, or blurred).
  - **Event Title**: `Ruby SG November Meetup` in crisp semibold ink below the QR frame.
  - **Hairline Divider** separating the QR section from attendee metadata.
  - **Attendee Metadata Grid** (2 columns):
    - Left column: muted micro-label `Name` above semibold `Alex Smith`.
    - Right column: muted micro-label `Email` above semibold `alexsmith.mobbin+1@gmail.com`, cleanly truncated to a single line with ellipsis (`truncate` + `min-w-0`) so long emails never overflow or wrap awkwardly, with full email accessible via `title` attribute (or click-to-copy).
  - **Accessible Close Affordance**: Provide an unobtrusive, keyboard-reachable close button (`aria-label="Close ticket dialog"`) that stays visually quiet so the pass face remains clean and focused.

---

## Architecture & Implementation Requirements (`next-style-guide`)

Follow these structural and Next.js App Router rules strictly (several are enforced automatically by `eslint.config.mjs`):

1. **Three-Layer Feature Architecture**:
   - `src/app/` — App Router routes (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`), Route Handlers (`src/app/api/calendar/route.ts`), and page composition.
   - `src/features/<domain>/` — isolated business slices (e.g., `src/features/event-detail/`, `src/features/ticket-pass/`), containing colocated `components/`, `actions.ts`, and `queries.ts` as needed. No cross-feature imports; compose features in `src/app/`.
   - Shared layer (`src/components/`, `src/config/`, `src/lib/`, `src/types/`, `src/utils/`) — never imports from `src/features/` or `src/app/`.
   - **No barrel `index.ts` files**, **no circular dependencies**, **no parent-directory relative imports (`../*`)** (always use `@/*`), and **strict `kebab-case`** file and non-route folder naming.
2. **Server-First RSC & Minimal Client JS**:
   - Fetch `viewer`, `event`, and `ticket` in parallel (`Promise.all`) inside Server Components via `src/lib/api/client.ts`. Never call your own Next.js Route Handlers with `fetch` from Server Components.
   - Push `'use client'` strictly to small interactive leaf components (dialogs, subscription button, mobile nav drawer). Keep static display sections (cover, event header, venue, hosts, About Event) as Server Components.
   - Pass only minimal serializable props across the Server → Client boundary.
3. **Mutations & Route Handlers**:
   - Perform all mutations (subscription toggle, cancel/restore registration, reminder preference, invite friend, contact host, report event) through `'use server'` Server Actions validated with `zod`, delegating to `src/lib/api/client.ts`, and refreshing via `revalidatePath('/')`.
   - Serve the `.ics` calendar download via a thin Route Handler (`src/app/api/calendar/route.ts`) proxying `/api/events/ruby-sg-november-meetup/calendar.ics`, linked with a plain `<a>` element (not `next/link`).
4. **Base UI & Tailwind CSS v4**:
   - Use Tailwind CSS v4 utilities and `cn()` / `cva` (no runtime CSS-in-JS, no competing UI libraries like MUI/Ant Design/Chakra).
   - Use Base UI's `render` prop for element composition (never Radix's `asChild`).
   - Never render an `<a>` or `next/link` through Base UI `<Button render={<a />} />`; style links directly with `buttonVariants()`.
5. **Performance & Media**:
   - Render all raster images (`event-cover.png`, `community-logo.png`, `singapore-badge.png`, `ticket-qr.png`, and all avatars) with `next/image` and explicit dimensions (or aspect-ratio container + `sizes`) so Cumulative Layout Shift stays near `0`.
   - Give the hero cover image priority loading for fast LCP.
   - Keep `src/app/layout.tsx` using the pre-bundled `next/font/local` Inter variable font (no external blocking font stylesheets).
   - Provide clean `src/app/loading.tsx` (dimension-matched skeleton) and `src/app/error.tsx` (graceful retry state when the API is temporarily unreachable).

---

## Verification & Quality Checklist

Before considering the implementation complete, verify:

1. `npm run typecheck`, `npm run lint`, `npm run build`, and `npm test` all pass cleanly with zero errors.
2. Both screens render exact data from the live mock API server with all provided assets loaded cleanly (zero broken images, zero console errors, zero hydration mismatches).
3. Opening the Ticket QR Code modal displays the crisp QR code, event title, attendee name, and single-line truncated email, traps keyboard focus, and closes cleanly via `Escape`, backdrop click, or close button.
4. Interactive flows work end-to-end against the mock API: community subscribe toggle, `.ics` calendar download, invite friend (with validation), reminder preference update, cancel registration (with confirmation) & restore registration, contact host, and report event.
5. Responsive layouts at `1440×900` (desktop), `834×1194` (tablet), and `390×844` (mobile) have zero horizontal overflow (`scrollWidth <= innerWidth`), clear visual hierarchy, accessible contrast, and ergonomic tap targets.
6. Production build (`npm run build && npm run start`) achieves fast initial SSR render, minimal client JS bundle, zero layout shift (`CLS <= 0.05`), and snappy interaction latency.
