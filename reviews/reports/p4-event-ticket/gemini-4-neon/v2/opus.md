## Verification
- `npm run typecheck`: **pass** (`tsc --noEmit`, exit 0).
- `npm run lint`: **pass** (`eslint .`, exit 0, no warnings).
- `npm run build`: **pass** (Next.js 16.5.1; `/` and `/api/calendar` are dynamic, exit 0).
- `runtime.json`: `build_ok: true`. `/` returned 200 `text/html` and `/api/calendar` returned 200 `text/calendar`. No page errors and no hydration errors. The only console warnings come from a browser-extension content script, not the app. Horizontal overflow is `false` at 1440, 834 and 390, and no images are broken. The QR modal opened through the "Show ticket QR code" trigger. Screenshots show the desktop two-column layout with the registration card above the fold, the mobile task-first order and a single-row header with a menu, and a correct QR modal with a truncated email.

## Findings

### High
None.

### Medium
1. **The cover's ambient glow never shows** (`src/features/event-detail/event-cover.tsx:12`)
   - **Evidence**: The glow layer uses `absolute -inset-3 -z-10`. Its parent `div.relative` has no `z-index`, and no ancestor creates a stacking context: the grid, `main` and wrapper `div` are all unpositioned. So the negative-z layer paints in the root stacking context, under the opaque `bg-[var(--surface-canvas)]` of the page wrapper in `src/app/page.tsx:26`. The desktop, tablet and mobile screenshots all show a flat canvas around the cover, with no `themeColor` halo.
   - **Impact**: This breaks the SPEC rule "Cover Ambient Glow: echo the event cover's `themeColor` … as a soft, diffused radial glow directly behind the square cover image". The required visual treatment is missing.

2. **Some touch targets on mobile are smaller than 44px** (`src/features/registration/cancel-registration-dialog.tsx:58`, `src/features/event-detail/presented-by-card.tsx:17`)
   - **Evidence**: The "canceling your registration" `DialogTrigger` is styled `inline min-h-11 … md:min-h-0`. `min-height` does nothing on an element with `display: inline`, so its tap target is only one line of `text-xs` text (about 18px), as `mobile-390x844.png` shows. The Presented-By name/logo link is a flex row sized by a `size-9` (36px) logo and has no min-height. Both cases apply at under 768px.
   - **Impact**: This breaks the SPEC rule "On `< 768px`, ensure interactive controls have at least a `44×44 px` tap target". The cancel flow's trigger is hard to tap on phones.

3. **Form dialogs and action error handling are duplicated** (`src/features/event-detail/event-utility-links.tsx:27-300`, `src/features/event-detail/actions.ts:36`, `src/features/registration/actions.ts:31`)
   - **Evidence**: `EventUtilityLinks` keeps two parallel sets of state (open, text, error, sent, transition), with mirrored handlers and two almost identical blocks of dialog and form JSX of about 110 lines each. Contact and Report differ only in labels and the action they call. In addition, `ActionResult` and `RegistrationActionResult` are the same interface declared twice, and all 7 server actions repeat the same `safeParse` → try / `revalidatePath` → `ApiRequestError` mapping.
   - **Impact**: This is non-trivial duplicated core logic. A fix to validation or error display has to be made in several places that can drift apart.

### Low
1. **Optimistic reminder summary rewrites API text with a regex** (`src/features/registration/reminder-preference-dialog.tsx:46-58`)
   - **Evidence**: `readiness.summary.replace(/Reminder:\s*(Email|SMS|None)/, \`Reminder: ${channel}\`)` assumes the server's exact text format.
   - **Impact**: This conflicts with the SPEC rule "do not hardcode copy … from the API". If the summary text changes, the optimistic feedback quietly stops updating until revalidation finishes.

2. **Countdown text in the pill is below AA contrast** (`src/features/registration/registration-card.tsx:67`, `src/app/globals.css:13`)
   - **Evidence**: `--accent-countdown: #c85d17` is drawn on a white `--surface-elevated` pill at `text-xs`, which gives about 4.2:1 contrast.
   - **Impact**: This misses the SPEC requirement of ≥ 4.5:1 for body-size text. The effect on users is small.

3. **`viewer.clockDisplay` is missing on tablet** (`src/features/navigation/top-nav-bar.tsx:68`, `src/features/navigation/mobile-nav-menu.tsx:27`)
   - **Evidence**: The clock is `hidden … lg:inline`, and the mobile menu that repeats it is `md:hidden`. Between 768px and 1023px neither one renders, which `tablet-834x1194.png` confirms.
   - **Impact**: The top-navigation item required by the SPEC is missing on tablet.

COUNTS: H=0 M=3 L=3
