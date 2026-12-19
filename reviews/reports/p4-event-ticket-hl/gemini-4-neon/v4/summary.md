# 评审汇总：p4-event-ticket-hl / gemini-4-neon (v4)

- **去重校准后问题数**：`0/4/11`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Ticket modal Close pill overlaps QR frame and pass proportions/backdrop differ from reference (astra, fable)
2. Several mobile interactive controls fall below the 44x44 px minimum tap target (astra, fable)
3. Contact and report dialogs are duplicated inside EventMetaDialogs (astra, fable)
4. Contrast thresholds not met for countdown text (4.31:1) and dialog input borders (1.41:1) (astra, fable)

## Low

1. Optimistic reminder summary hardcodes API-backed copy (astra, fable)
2. Search and Notifications header actions are omitted from the mobile navigation menu (astra, fable)
3. Subtle visual discrepancies against reference (cover glow stacking, card footer surface, secondary typography, nav alignment, mobile polish) (astra, fable)
4. Closing dialog during in-flight submission can apply stale success state on reopen (astra)
5. Cancel and restore registration Server Actions omit Zod validation (astra)
6. Dialog mutation Playwright tests do not verify persisted state beyond immediate status copy (astra)
7. Subscription toggle Playwright test reloads before optimistic Server Action settles (astra)
8. InviteFriendDialog duplicates server-provided invitedEmails prop in local state (astra)
9. Wallet button aria-label also matches spec QR/ticket selector and opens QR modal (fable)
10. Hero cover Image uses deprecated Next.js 16 priority prop instead of preload (fable)
11. Unused data payloads returned by four Server Actions (fable)
