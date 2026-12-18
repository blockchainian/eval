## Verification
- `npm run typecheck` (`tsc --noEmit`) passed with 0 errors.
- `npm run lint` (`eslint .`) passed with 0 errors and 0 warnings.
- `npm run build` (Next.js 16.5.1, Turbopack) passed. `/` and `/api/calendar` build as dynamic routes, and `/_not-found` is static.
- `runtime.json`:
  - The build succeeded.
  - `/` returned 200 `text/html`, and `/api/calendar` returned 200 `text/calendar`.
  - No page errors or hydration errors were logged. The console shows only browser-extension warnings (MaxListeners, ObjectMultiplex).
  - `scrollWidth` equals `innerWidth` at 1440, 834 and 390, so there is no horizontal overflow, and no images are broken.
  - The QR modal opened when the "Ticket QR Code" button was clicked.
- Screenshots:
  - Desktop has two columns, about 336px and 584px wide inside a 980px container, and the registration card is above the fold.
  - Tablet uses a balanced two-column layout.
  - Mobile follows the task-first order: Cover → Featured/Title/Date/Venue → Registration → About → Presented By → Hosted By → Going → Contact/Report.
  - The QR modal shows the dashed frame, the title, a dashed divider, and a truncated email.

## Findings

### High
None.

### Medium
None.

### Low
1. **Placeholder and misleading navigation/action targets** (`src/features/event/navigation.tsx:11`)
   - **Evidence**:
     - **Calendars** links to `#schedule` (`navigation.tsx:11`), and **Discover** links to `event.featuredIn.href` (`navigation.tsx:12`).
     - The Presented By `<aside>` gets its id from `event.featuredIn.href.slice(1)` (`community.tsx:10`), so the Featured badge and Discover both jump to the community section.
     - **Create Event** (`navigation.tsx:27`) and **Apple Wallet** (`registration.tsx:52`) are rendered as permanently `disabled` buttons. Their `title` tooltips can't be reached by keyboard.
   - **Impact**: The nav items and badge in the SPEC send users to unrelated in-page spots, and two of the listed controls do nothing. The effect on users is small.

2. **Thrown Server Action errors are not handled in three client leaves** (`src/features/event/subscribe.tsx:14`)
   - **Evidence**:
     - `Subscribe` (`subscribe.tsx:14-18`), `ChangeRegistration` (`preferences.tsx:13-16`) and `Reminder` (`preferences.tsx:55-61`) `await mutateEvent(...)` inside `startTransition` with no `try/catch`.
     - `MessageForm` (`message-dialog.tsx:58-70`) does guard this case.
   - **Impact**: If the action rejects because of a network or transport failure, the error goes to the nearest error boundary instead of showing the inline `role="alert"` message. This is a minor defensive gap on the subscription, reminder and cancel/restore paths.

3. **Mobile About links are forced to `inline-flex` with a 44px minimum height** (`src/features/event/responsive.css:40`)
   - **Evidence**:
     - `.about a { display: inline-flex; align-items: center; min-height: 44px; }` turns inline prose links into atomic boxes.
     - In `mobile-390x844.png`, the line containing "The One Person Framework" has a visibly larger leading than the rest of the paragraph.
     - The link text also can't wrap across lines.
   - **Impact**: Paragraph rhythm and readability in About Event on mobile are slightly degraded.

4. **Minor ARIA semantics issues** (`src/features/event/subscribe.tsx:24`)
   - **Evidence**:
     - The Subscribe toggle changes its `aria-label` ("Subscribe"/"Subscribed") and also sets `aria-pressed`, so screen readers announce "Subscribed, pressed", which is redundant and confusing.
     - The header renders two unlabeled `<nav>` landmarks with the same links, one inline and one in the `#menu` popover (`navigation.tsx:22,24`).
   - **Impact**: Moderate-to-minor screen-reader confusion. The controls still work.

5. **Duplicated button styling and global element selectors in feature CSS** (`src/features/event/message-dialog.tsx:43`)
   - **Evidence**:
     - `message-dialog.tsx:41-44` hard-codes Tailwind `buttonStyle`/`inputStyle` strings that copy the `.control.primary` rules in `registration.css`.
     - `registration.tsx` merges `buttonVariants()` with `control primary` overrides.
     - The feature CSS files style bare global elements: `body` (`event.css:1`), `svg` (`event.css:13`), `aside` (`event.css:75`), `h1` (`event.css:132`), and `button, a`.
   - **Impact**: The same button look is defined in several places, and the feature styles leak to the whole app. This is a minor maintainability issue.

COUNTS: H=0 M=0 L=5
