# 评审汇总：p4-event-ticket / gemini-4-neon (v3)

- **去重校准后问题数**：`0/3/13`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Undersized (<44px) mobile touch targets across multiple interactive controls (astra, fable)
2. Low contrast on countdown text and keyboard focus indicators (astra)
3. Mobile DOM and keyboard focus order mismatches CSS visual order (astra)

## Low

1. Hardcoded API copy in optimistic reminder update (astra, fable)
2. Viewer clock missing on tablet (768-1023px) (astra, fable)
3. Unbounded invited-emails list and unwrapped status email in invite dialog (astra)
4. Non-minimal props passed across Server/Client boundary (astra, fable)
5. Subscription E2E test reloads immediately after optimistic aria-pressed change (astra)
6. Duplicated Contact and Report dialog logic in utility-links.tsx (astra, fable)
7. Duplicated desktop and mobile navigation item definitions (astra, fable)
8. Cover image sizes hint omits 360px mobile width cap (astra)
9. QR modal E2E test checks element visibility without verifying image load (astra)
10. Deprecated Next.js 16 priority prop on next/image (fable)
11. Unused Server Action return fields and redundant ApiRequestError branch (fable)
12. Minor visual deviations (dashed ticket border scope, Invite wrap alignment, 554px right column) (fable)
13. Redundant screen-reader announcements on subscribe toggle and avatar alt attributes (fable)
