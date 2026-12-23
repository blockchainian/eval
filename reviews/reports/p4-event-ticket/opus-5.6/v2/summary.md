# Calibrated Review Summary — `p4-event-ticket` / `opus-5.6` / `v2`

- **Astra (high)**: H=0, M=5, L=5
- **Fable (high)**: H=0, M=1, L=3
- **Calibrated**: **H=0, M=4, L=7**

## Findings

### High
None.

### Medium
1. **票券弹窗接收完整 API 对象而非最小序列化 props** (`src/app/page.tsx:56`) — Astra M3 + Fable M1。`Pick` 仅做类型约束，运行时仍下发 `ticketId`、`eventSlug`、`checkInCode`、`status`。
2. **倒计时文字对比度不足 4.5:1** (`src/app/globals.css:13`, `registration-card.tsx:76-77`) — Astra M1。`#c85d17` 在白底约 4.17:1。
3. **订阅失败浮层遮挡社区介绍，且提醒弹窗错误未在关闭时清除** (`src/features/community/components/subscribe-button.tsx:55-62`, `reminder-dialog.tsx:39-54`) — Astra M4/L3 + Fable L2。
4. **较宽手机宽度下取消按钮负边距压缩触控间距** (`src/features/registration/components/cancel-registration-dialog.tsx:44`) — Astra M5。`max-md:-my-3` 将与上方邀请按钮间距压至约 4px（低于 8px）。

### Low
1. **无参取消/恢复报名 Server Action 未经过 Zod 校验** (`src/features/registration/actions/cancel-registration.ts:7`, `restore-registration.ts:7`) — Astra M2（降级至 Low：无用户输入参数）。
2. **联系主办方与举报测试未验证持久化** (`tests/community-and-feedback.spec.ts:52-72`) — Astra L1。
3. **多处占位控件无实际交互或指向不存在锚点** (`src/features/navigation/components/site-header.tsx:58-66`) — Astra L2。
4. **E2E 测试普遍使用 `waitUntil: 'networkidle'`** (`tests/support/fixtures.ts:50-57`) — Astra L4。
5. **联系与举报弹窗/Action 存在重复实现** (`src/features/event/components/contact-host-dialog.tsx:16-60`) — Astra L5。
6. **手机端 About 正文行内链接触控高度略低于 44px 且被测试排除** (`src/features/event/components/about-event.tsx:16`) — Fable L1。
7. **提醒渠道乐观更新通过字符串替换拼接服务端文案格式** (`src/features/registration/components/reminder-dialog.tsx:23-32`) — Fable L3。

COUNTS: H=0 M=4 L=7
