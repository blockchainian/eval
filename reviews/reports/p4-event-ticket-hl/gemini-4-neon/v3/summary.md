# 评审汇总：p4-event-ticket-hl / gemini-4-neon (v3)

- **去重校准后问题数**：`0/6/8`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Reminder summary copy is hardcoded in client instead of rendering API readiness.summary (astra, fable)
2. Primary navigation Events link overlaps home logo at tablet 834px viewport (astra)
3. Community name link and About inline link fall below 44px mobile tap-target minimum (astra, fable)
4. Dialog input/textarea borders (border-black/15 on white, ~1.4:1) fail WCAG AA 3:1 contrast (astra)
5. Apple Wallet button opens QR dialog and collides with QR button aria-label contract (fable)
6. Ticket modal vertical placement, heavy blurred backdrop, and QR frame proportions diverge noticeably from reference (astra, fable)

## Low

1. Subtle detail-page visual discrepancies vs reference (type scale, email emphasis, column/gutter widths, secondary surface treatments, mobile polish) (astra, fable)
2. Full EventTicket object passed to TicketPassDialog including 3 unused fields (astra, fable)
3. Contact/report E2E tests do not independently verify mock-API persistence via follow-up request (astra)
4. Duplicated dialog form state/JSX across HostActions/InviteFriendDialog and duplicated nav link arrays (astra, fable)
5. Subscription E2E test reloads immediately after optimistic aria-pressed flip without waiting for action completion (astra)
6. Unused Server Action return payloads and redundant ApiRequestError branch in formatActionError (fable)
7. Cover image uses deprecated Next.js 16 priority prop instead of preload (fable)
8. Ticket modal initial focus lands on invisible sr-only close button (fable)
