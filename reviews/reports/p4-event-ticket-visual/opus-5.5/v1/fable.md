## Verification
- `npm run typecheck`: pass (exit 0). `npm run lint`: pass (exit 0, no warnings). `npm run build`: pass (exit 0; `/` and `/api/calendar` are dynamic routes).
- `runtime.json`: `build_ok: true`; `/` returns 200 HTML and `/api/calendar` returns 200 `text/calendar`; `page_errors` is empty; the only console messages are browser-extension warnings; none of the three viewports has horizontal overflow or broken images; `qr_modal_opened: true`.
- Screenshot coverage: desktop 1440×900 and the QR modal were compared against the two reference screens. Column widths (330/566), card position, and modal size (about 340×428, QR 200px) match within a few pixels. Tablet and mobile have no reference, so they were checked against the SPEC only; mobile order and the collapsed menu comply.
- `mock-api/fixture.ts` and `package.json` are both in `unchanged_template_files`; there are no deleted template files and no barrel files.
- While running typecheck I wrote a temporary log file into the workspace root and deleted it straight after; no source files were touched.

## Findings

### High
None.

### Medium
1. **Whole API objects passed from Server to Client Components** (`src/features/registration/components/registration-card.tsx:74`)
   - **Evidence**: The server-side `RegistrationCard` passes the full `ticket` to the client `TicketPassDialog` (line 74) and the full `registration.readiness` to the client `ReadinessReminder` (line 97). The client props are only narrowed at type level with `Pick<>` (`ticket-pass-dialog.tsx:16-19`, `readiness-reminder.tsx:21`). At runtime `ticketId`, `eventSlug`, `status` and `profileComplete` are still serialized into the RSC payload and never used.
   - **Impact**: Violates the SPEC's "Pass only minimal serializable props from Server to Client Components". Behaviour is unaffected and the scale is small: four unused scalar fields.

### Low
1. **Heading type scale slightly smaller than the reference** (`src/features/event/components/event-heading.tsx:28`)
   - **Evidence**: In the reference, the first title line is about 418px wide with a 55px line pitch (roughly 48px type). The candidate uses `lg:text-[44px]`, giving about 402px and 51px. "You're In" is about 85px wide in the reference and 80px in the candidate (`registration-card.tsx:62`, 20px). The site logo is also darker than the reference's light grey.
   - **Impact**: Subtle typography difference against `reference/screen-1-event-detail.png`; layout and hierarchy match.

2. **Viewer clock unreachable between 768 and 1023px** (`src/features/site-header/components/site-header.tsx:55`)
   - **Evidence**: The clock is `hidden … lg:block`, while the `MobileMenu` that also shows it is `md:hidden` (`mobile-menu.tsx:41`). `tablet-834x1194.png` shows no clock in the header and there is no menu to open.
   - **Impact**: At the tablet target viewport the API-supplied `viewer.clockDisplay` is not shown anywhere.

3. **User input is cleared when a server-side validation or API error comes back** (`src/components/form-dialog.tsx:94`)
   - **Evidence**: The form uses `<form action={formAction}>` with uncontrolled `input`/`textarea` and no value echoed back. React 19 resets uncontrolled fields once the action resolves, and an `error` result still counts as resolved. This is from reading the code, not from the captured evidence.
   - **Impact**: On the invite, contact-host and report paths, a server rejection (whitespace-only text, over 2000 characters, `a@b`-style addresses, or an API failure) shows the error but wipes what the user typed.

4. **Small pieces of dead code** (`src/lib/actions/run-api-action.ts:7`)
   - **Evidence**: `runApiAction` requires a `successMessage`, but the cancel, restore, reminder and subscription callers only read the `error` branch (`cancel-registration-dialog.tsx:35-41`, `register-again-button.tsx:17-18`, `readiness-reminder.tsx:43-44`, `subscribe-button.tsx:25-26`), so four success strings are never displayed. Separately, the `session` counter and `key={session}` in `form-dialog.tsx:50-56,64` are redundant: Base UI's `Dialog.Portal` defaults to `keepMounted = false`, so the form body already unmounts and resets on close.
   - **Impact**: Localized unnecessary complexity; no behavioural effect.

COUNTS: H=0 M=1 L=4
