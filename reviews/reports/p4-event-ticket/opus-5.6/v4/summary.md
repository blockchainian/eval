# Calibrated Review Summary — `p4-event-ticket` / `opus-5.6` / `v4`

- **Astra (high)**: H=1, M=2, L=1
- **Fable (high)**: H=0, M=0, L=1
- **Calibrated**: **H=0, M=1, L=2**

## Findings

### High
None.

### Medium
1. **部分移动端控件未达到触控尺寸或间距要求** (`src/features/registration/components/cancel-registration-dialog.tsx:28`, `src/features/registration/components/registration-card.tsx:23`, `src/components/ui/submission-form.tsx:9`) — Astra M1 + Fable L1。取消报名触发按钮使用 `max-md:-my-3 max-md:py-3` 向下延伸 12px，在 `p-4`（16px）容器底部与提醒入口之间只剩约 5px（低于 8px 要求）；弹窗输入框使用 `py-2 text-base border`，移动端高度约 42px（低于 44px）。

### Low
1. **取消报名提交中仍可点击 Keep Registration 关闭弹窗** (`src/features/registration/components/cancel-registration-dialog.tsx:45-53`) — Astra H1 降级。提交取消请求期间仅禁用 **Cancel Registration**，未同步禁用 **Keep Registration**；属于请求进行中的边界态交互瑕疵，请求完成后页面仍会正确同步服务端状态。
2. **所有 E2E 测试均使用 `waitUntil: 'networkidle'`** (`tests/support/mock-api.ts:39-40`) — Astra L1。

COUNTS: H=0 M=1 L=2
