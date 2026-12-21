## Verification
- `npm run typecheck`: pass (exit 0). `npm run lint`: pass (exit 0, no warnings). `npm run build`: pass (exit 0; routes `/`, `/_not-found`, `/api/calendar`).
- `runtime.json`: all four gates exit 0, 13/13 Playwright tests pass, `errors: []`, and no horizontal overflow at 1440/834/390.
- Screenshots: `desktop-1440.png` and `ticket-modal-1440.png` compared against the two references; `tablet-834.png` and `mobile-390.png` have no reference, so I checked them against `SPEC.md` only. Desktop matches the reference closely: 330px cover column, 566px content column, title, card and sidebar all line up.
- No read-only file or dependency was touched: `mock-api/fixture.ts` and `package.json` are in `unchanged_template_files`.
- One deviation from the rules: I redirected the three command logs to `/tmp/fable-*.log`, which is outside the workspace.

## Findings

### High
None.

### Medium
1. **QR code is blank in the captured ticket modal** (`src/features/event-detail/ticket-modal.tsx:56`)
   - **Evidence**: `ticket-modal-1440.png` shows an empty dashed box where `reference/screen-2-ticket-modal.png` shows the QR code; title, Name and Email render. The `<Image>` uses default lazy loading and only mounts when the dialog opens, with no `preload`, `loading="eager"` or placeholder. `runtime.json` has no request errors and the candidate's own test asserts `naturalWidth > 0`, so the image does load, only late.
   - **Impact**: The modal's main content is missing on open in the rendered evidence. I rated it Medium rather than High because the evidence points to late loading, not a broken asset.

2. **No side gutters between 768px and 927px** (`src/app/page.tsx:26`)
   - **Evidence**: `<main>` has `md:max-w-[928px] md:px-0`, so below 928px the content spans the full viewport. In `tablet-834.png` the cover, sidebar text and avatars sit at x=0 and the registration card's right border sits on the viewport edge.
   - **Impact**: Clear layout defect at the spec's tablet viewport (`834×1194`). The `overflow-x: clip` on `html`, `body` and the page wrapper keeps the overflow check green regardless.

3. **Several mobile controls are under the 44×44 tap target** (`src/features/event-detail/event-header.tsx:22`)
   - **Evidence**: Other controls get `min-h-11`, but these do not:
     - The "Featured in" chip is `h-[27px]` (`event-header.tsx:22`).
     - The venue link (`event-header.tsx:73`) and community name link (`community-sidebar.tsx:44`) are text-height, about 20px.
     - Every dialog footer button uses the template `Button` default `h-9` (36px): `cancel-registration-dialog.tsx:67-77`, `reminder-dialog.tsx:165-170`, `invite-friend-dialog.tsx:127-132`, `host-action-dialogs.tsx:118-125` and `:229-236`.
   - **Impact**: Violates the spec's `< 768px` rule that interactive controls have at least a `44×44 px` tap target.

4. **Body text below WCAG AA 4.5:1** (`src/features/event-detail/top-nav.tsx:60`)
   - **Evidence**: The clock text is `#848990` on `#f3f5f7`, about 3.2:1 at 13.5px. The countdown value is `#c85d17` on `#efeff2`, about 3.6:1 at 12.5px (`registration-card.tsx:60`). The candidate darkened `--text-tertiary` to `#6b7078` in `globals.css:10`, but no component uses that variable.
   - **Impact**: Violates the spec's `>= 4.5:1` requirement for body text; operation is not blocked.

5. **Contact and Report dialogs are copy-pasted** (`src/features/event-detail/host-action-dialogs.tsx:134`)
   - **Evidence**: `ContactHostDialog` (lines 23-132) and `ReportEventDialog` (lines 134-243) are about 110 lines each with identical state, open/submit handlers and markup. They differ only in copy, field name, action and button variant.
   - **Impact**: Non-trivial duplicated logic; any fix to validation, pending or success handling must be made twice.

### Low
1. **Deprecated `priority` prop on the hero image** (`src/features/event-detail/event-cover.tsx:27`)
   - **Evidence**: `node_modules/next/dist/docs/app/api-reference/components/image.md:297` says `priority` is deprecated from Next.js 16 in favour of `preload`. `AGENTS.md` says to heed deprecation notices.
   - **Impact**: Hero prioritisation still works today but relies on a deprecated API.

2. **Optimistic reminder summary hard-codes API copy** (`src/features/event-detail/reminder-dialog.tsx:56`)
   - **Evidence**: The `useOptimistic` reducer rebuilds `'Profile Complete' | 'Profile Incomplete' · Reminder: ${nextChannel}`, duplicating the format in `mock-api/server.ts:228`. "Profile Incomplete" does not exist in the API at all.
   - **Impact**: Goes against "do not hardcode copy that comes from the API"; it only shows during the pending transition.

3. **Redundant and unused code in the action layer and styles** (`src/features/event-detail/actions.ts:24`)
   - **Evidence**:
     - `slugSchema.default(...)` is wrapped in `.optional()` and followed by `?? DEFAULT_EVENT_SLUG` at every call site, so the default never applies.
     - `formatActionError` has two branches that both return `error.message` (`actions.ts:64-70`).
     - No caller reads the `data` returned by the toggle, reminder, contact and report actions, or `invitedEmails`.
     - `invite-friend-dialog.tsx:47` re-implements the email check that Zod already does.
     - The `--text-tertiary` edit in `globals.css:10` has no consumer.
     - `overflow-x: clip` is declared three times (`globals.css:16-19`, `page.tsx:23`).
   - **Impact**: Localised dead code and minor duplication; behaviour is unaffected.

4. **Whole `ticket` object passed to a client component** (`src/features/event-detail/registration-card.tsx:107`)
   - **Evidence**: `TicketModalTriggers` receives the full `EventTicket` but never uses `ticketId`, `eventSlug` or `status`.
   - **Impact**: Minor departure from "pass only minimal serializable props" to client components.

COUNTS: H=0 M=5 L=4
