# 评审汇总：p4-event-ticket-hl / gemini-4-neon (v5)

- **去重校准后问题数**：`0/6/5`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Ticket QR image loads late: lazy next/image mounted on open leaves the QR frame blank in the captured modal (astra, fable)
2. No side gutters between 768px and 927px: content touches both viewport edges at the 834px tablet viewport (fable)
3. Mobile tap targets under 44px: featured chip, venue/community links, cancel trigger and all dialog footer buttons (astra, fable)
4. Secondary text and controls below WCAG AA contrast (reminder summary, nav clock, countdown, home icon) (astra, fable)
5. Reminder channel radios have no visible keyboard focus indicator (astra)
6. ContactHostDialog and ReportEventDialog duplicate ~110 lines of identical state and markup (astra, fable)

## Low

1. Optimistic reminder summary hard-codes API-owned copy (astra, fable)
2. Whole EventTicket passed to the client TicketModalTriggers although three fields are unused (astra, fable)
3. Playwright tests race async state: one-shot QR load check and reload right after the optimistic subscription toggle (astra)
4. Subtle visual discrepancies vs reference: text size/weight on the event page, and padding, border weight and shadow of the ticket modal (astra)
5. Redundant and unused code in actions.ts, invite validation and globals.css (fable)
