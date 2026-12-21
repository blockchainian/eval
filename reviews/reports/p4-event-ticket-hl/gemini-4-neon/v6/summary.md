# 评审汇总：p4-event-ticket-hl / gemini-4-neon (v6)

- **去重校准后问题数**：`0/3/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. RegistrationCard is a single 493-line client component that also renders static content and receives the full registration and ticket objects. (astra, fable)
2. Several mobile links (featured pill, venue, community name, inline article link) have tap targets under 44px. (astra, fable)
3. Logo link (2.38:1), countdown text (4.43:1), NOV label (4.44:1) and dialog input borders fall below the WCAG AA contrast thresholds. (astra, fable)

## Low

1. API-derived values are hardcoded: the optimistic readiness summary copy, the .ics download filename and the cover glow color. (astra, fable)
2. Both rendered screens show subtle spacing, typography, inset and icon differences from the references. (astra, fable)
3. Unused code remains: the backdropClassName prop, unreferenced CSS tokens, a dead pointer-events class and unread action return data. (astra, fable)
4. The absolutely positioned 930px desktop nav box covers right-side header links at 1024-1327px viewport widths. (fable)
5. The Apple Wallet button opens the same QR dialog and its label also matches the QR/ticket button locator. (fable)
6. Contact and report form dialogs and the desktop and mobile nav item lists are duplicated. (fable)
7. The Get Ready for the Event button removes its focus outline, leaving a nearly invisible focus state. (fable)
