# 评审汇总：p4-event-ticket / opus-5.6 (v1)

- **去重校准后问题数**：`0/0/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. `Keep It` remains clickable while the cancel-registration request is in-flight, closing the dialog while cancellation completes (astra)
2. Event-cover ambient glow extends past very narrow (`< 384px`) viewports and very long invited email strings do not wrap inside the invite confirmation message (astra)
3. Subscription error message inside `shrink-0` column can squeeze the community title and overflow the left column on tablet (fable)
4. Optimistic reminder update relies on hardcoded `Reminder: ` substring matching in `readiness.summary` (fable)
5. Non-implemented navigation items and the Apple Wallet button render as interactive controls with no action or missing anchor targets (astra)
6. Duplicated dialog/form state and server-action boilerplate between `contact-host-dialog.tsx` and `report-event-dialog.tsx` (astra, fable)
7. Internal-only symbols (`NavigationLink`, `MockApi`) are exported unnecessarily (astra)
