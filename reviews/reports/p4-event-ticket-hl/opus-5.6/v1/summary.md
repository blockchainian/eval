# 评审汇总：p4-event-ticket-hl / opus-5.6 (v1)

- **去重校准后问题数**：`0/1/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Ticket QR modal shows an extra circular close button beneath the card when focused on open (`lg:not-focus-visible:sr-only`), overlapping the background readiness row and absent from `reference/screen-2-ticket-modal.png` (astra, fable)

## Low

1. `Keep Registration` and feedback-form `Cancel` buttons stay enabled while mutations are in-flight, closing the dialog while submission completes (astra)
2. Server actions coerce `formData.get(...)` via `String(...)` before Zod validation, accepting `File` inputs as `"[object File]"` (astra)
3. Inline `canceling your registration` trigger (`inline-flex min-h-11` below `lg`) creates an uneven 33px line gap on tablet (fable)
4. `errorMessage` in `CancelRegistrationDialog` is not cleared when the dialog closes and reopens (fable)
5. Optimistic reminder summary relies on hardcoded `Reminder: ` substring matching in `readiness.summary` (fable)
6. Registration card QR and Invite button icons (`ScanQrCode`, `Forward`) differ slightly in weight and glyph shape from the reference (astra, fable)
