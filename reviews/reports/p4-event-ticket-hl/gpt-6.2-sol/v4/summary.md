# 评审汇总：p4-event-ticket-hl / gpt-6.2-sol (v4)

- **去重校准后问题数**：`0/0/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Desktop icon-only controls are 36x30 instead of square/circular (astra)
2. Dialog dismiss/reopen controls remain active while mutations are pending (astra)
3. Cover image E2E assertion checks complete instead of naturalWidth > 0 (astra)
4. Two registration-card triggers match SPEC's QR/ticket aria-label convention (fable)
5. Modified mock-api/server.ts to add test-only GET endpoints (fable)
6. Hardcoded local macOS sandbox workarounds in Playwright and dev script config (fable)
7. Unlayered .event-control class overrides most buttonVariants styles (fable)
