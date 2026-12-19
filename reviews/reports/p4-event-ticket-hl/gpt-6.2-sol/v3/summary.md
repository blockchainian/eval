# 评审汇总：p4-event-ticket-hl / gpt-6.2-sol (v3)

- **去重校准后问题数**：`0/1/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Dialog input/textarea/select border contrast (#aeb3b8 on white, ~2.07:1) fails WCAG AA 3:1 minimum (astra)

## Low

1. Stale 'Reminder preference saved.' message remains visible after changing the select without saving (astra)
2. Mobile header hides Search and Notifications links without including them in the mobile menu (astra, fable)
3. Mobile inline link CSS orphans the cancellation period on a new line and forces 44px inline-flex line height on About links (astra, fable)
4. Confirmation email address lacks semibold emphasis shown in reference (astra, fable)
5. Ticket modal Close button overlaps top-right corner of the QR dashed border on mobile and desktop focus (fable)
6. Custom button CSS duplicates starter Button variants and unlayered .soft-control overrides buttonVariants() (fable)
7. Unused CSS variables and duplicate .mobile-menu hide rule in globals.css (fable)
