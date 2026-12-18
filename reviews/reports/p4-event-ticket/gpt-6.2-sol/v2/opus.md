## Verification
- `npm run typecheck`: **pass** (exit 0, `tsc --noEmit` clean).
- `npm run lint`: **pass** (exit 0, no ESLint warnings or errors).
- `npm run build`: **pass** (exit 0). `/` and `/api/calendar` are dynamic routes, and `/_not-found` is static.
- `runtime.json`: `build_ok: true`. `/` returns 200 `text/html` and `/api/calendar` returns 200 `text/calendar`. No page errors and no hydration errors. The console warnings (`MaxListenersExceededWarning`, `ObjectMultiplex`) all come from a browser extension's `contentscript.js`, not the app. There's no horizontal overflow and no broken images at 1440×900, 834×1194 or 390×844. The QR modal opened when "Ticket QR Code" was clicked.
- Screenshots:
  - Desktop has the two-column layout at about 968px wide (left rail 328px, right column about 584px), and the registration card sits above the fold.
  - Tablet has a balanced two-column layout.
  - Mobile has a single-row header with a menu, and the content follows the order the spec asks for.
  - The QR modal shows a dashed frame, the title, a dashed divider, and the truncated email.

## Findings

### High
None.

### Medium
1. **The starter Button primitive is bypassed and button styling is rebuilt in global CSS** (`src/app/globals.css:376`)
   - **Evidence**: No feature file uses the starter `Button` from `src/components/ui/button.tsx`. Every control is a raw `<button>` styled with new global classes: `.event-button`, `.primary-button`, `.danger-button`, `.icon-control`, `.ticket-action` and `.text-control` (`globals.css:376-404`, `:105-115`). Those classes copy what the starter's `buttonVariants` already provides: default, secondary, destructive and icon variants, plus hover and disabled states. In one spot both systems are stacked on the same element: `` className={`${buttonVariants()} event-button primary-button calendar-button`} `` (`src/features/event/registration-card.tsx:44`). There, the Tailwind layer classes (`h-9`, `bg-neutral-900`, `hover:bg-neutral-800`, `whitespace-nowrap`) are silently overridden by the unlayered CSS. All component styling, about 700 lines, sits in `globals.css` rather than next to the feature code.
   - **Impact**: This reinvents a primitive the starter already provides and leaves two competing sources of truth for button styling. A change to the starter variants won't reach these controls, and the calendar link's final look depends on CSS cascade order.

### Low
1. **The Subscribe/Subscribed toggle shows only an icon** (`src/features/event/subscription-toggle.tsx:27`)
   - **Evidence**: The button shows only a `Bell`/`BellRing` icon. The words "Subscribe" and "Subscribed" appear only in `aria-label`/`title`. The desktop, tablet and mobile screenshots all show just a bell in a circle.
   - **Impact**: The spec asks for a circular **Subscribe / Subscribed** toggle button. Sighted users can't easily tell whether they are subscribed.
2. **The mobile 44px rule breaks line spacing in About Event** (`src/app/globals.css:676`)
   - **Evidence**: `.about-copy a { display: inline-flex; align-items: center; min-height: 44px; }` applies under 768px. In `mobile-390x844.png`, the lines in the paragraph with "The One Person Framework" are spaced far wider than the other paragraphs. Inline-flex also stops the link text from wrapping naturally.
   - **Impact**: This is a minor visual and readability problem in the About Event copy on mobile.
3. **Navigation anchors are faked and misleading** (`src/features/event/event-details.tsx:25`)
   - **Evidence**:
     - The venue row's `id` comes from the API's `featuredIn.href` (`#featured-singapore` → `id="featured-singapore"`), so the Featured badge scrolls to the venue row.
     - In the top nav, **Calendars** links to `#calendar` (the date row) and **Discover** links to `#about` (`event-header.tsx:19-20`, repeated in `header-controls.tsx:85-86`).
   - **Impact**: The nav items and the badge go to unrelated parts of the page, and the venue element is tied to the badge's link data.
4. **The optimistic reminder summary is built by editing API text** (`src/features/event/reminder-dialog.tsx:18`)
   - **Evidence**: `readiness.summary.replace(readiness.reminderChannel, optimistic)` swaps the channel name inside the server-formatted string `Profile Complete · Reminder: Email`.
   - **Impact**: This is brittle. It only works while the API copy contains the channel name exactly once, so it can show wrong interim text if the copy changes.
5. **One catch-all Server Action dispatches seven unrelated writes** (`src/features/event/actions.ts:16`)
   - **Evidence**: `updateEvent(input: unknown)` handles subscription, cancel, restore, reminder, invite, contact and report through a Zod discriminated union plus a `switch`. Every client component calls this one entry point with a hand-built `{ kind, ... }` object (`message-dialog.tsx:42-43`, `registration-controls.tsx:16,56`, `reminder-dialog.tsx:27`, `subscription-toggle.tsx:18`).
   - **Impact**: This adds a small home-grown RPC layer on top of Server Actions. The writes are coupled in one function, and each call site loses a typed per-action signature.

COUNTS: H=0 M=1 L=5
