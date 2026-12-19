# 评审汇总：p4-event-ticket-hl / opus-5.5 (v4)

- **去重校准后问题数**：`0/3/5`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Mobile task-first order relies on CSS order instead of DOM/focus order (astra, fable)
2. Low contrast (< 3:1) on form input/radio borders and keyboard focus rings (astra)
3. Cancel registration dialog action buttons overflow inner width on narrow mobile viewports (astra)

## Low

1. Desktop navigation shifted ~16px right and attendee avatar overlap looser than reference (astra, fable)
2. Absolutely positioned subscription error alert overlaps community description on API failure (astra)
3. Error page Try Again button uses reset() instead of Next.js 16 retry() (fable)
4. Inline prose link in About Event lacks 44px mobile tap target (astra)
5. E2E tests do not inspect mock-store hostMessages/reports directly for persistence (astra)
