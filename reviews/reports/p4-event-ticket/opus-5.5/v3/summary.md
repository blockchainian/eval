# 评审汇总：p4-event-ticket / opus-5.5 (v3)

- **去重校准后问题数**：`0/2/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Low contrast on form field borders, unchecked radios, and keyboard focus rings (astra)
2. Mobile DOM and keyboard focus order mismatches CSS visual order (astra, fable)

## Low

1. Mobile menu item spacing is 4px instead of 8px (plus undersized error retry button and inline About link) (astra, fable)
2. Unbounded invited-emails list in non-scrolling dialog and unwrapped status email (astra)
3. Subscription control is a text pill instead of circular, truncating presenter name on tablet (astra, fable)
4. Viewer clock missing on tablet/mobile and Search hidden on mobile (astra, fable)
5. Apple Wallet button opens QR dialog with misleading Add to Apple Wallet label (astra, fable)
6. Unconditional setValue('') on form success can wipe edits typed while pending (astra)
7. Error page Try Again calls reset() instead of retry() in Next.js 16.5 (fable)
