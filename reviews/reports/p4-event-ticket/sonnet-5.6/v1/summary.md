# Calibrated Review Summary — `p4-event-ticket` / `sonnet-5.6` / `v1`

- **Astra (high)**: H=2, M=6, L=3
- **Fable (high)**: H=0, M=2, L=4
- **Calibrated**: **H=0, M=3, L=9**

## Findings

### High
None.

### Medium
1. **平板视口封面图 `sizes` 声明与单列布局不符，主图发糊** (`src/features/event/event-cover.tsx:20`) — Astra M4 + Fable M1。`lg` 以下为 `max-w-[640px]` 单列（封面宽约 592px），但平板 `sizes` 声明为 `40vw`（约 307–409px），导致平板截图封面放大发虚。
2. **`lg` 以下仅用 CSS `order` 重排，键盘焦点与读屏顺序和视觉顺序不一致** (`src/app/page.tsx:23-55`) — Astra M1 + Fable M2。移动端和平板 DOM 仍先排社区与反馈区，再排标题和报名卡，仅靠 `contents` + `order-*` 调整视觉顺序。
3. **多个表单输入框边框及焦点环对比度不足 3:1** (`src/features/event-feedback/contact-host-dialog.tsx:73`, `report-event-dialog.tsx:73`, `invite-friend-dialog.tsx:64`) — Astra M2。白底上使用 `border-neutral-200`/`border-neutral-300` 及 `outline-none focus-visible:ring-neutral-900/20`，均低于 3:1 控件对比度要求。

### Low
1. **`prefers-reduced-motion` 未覆盖主要弹窗、遮罩及部分按钮过渡** (`src/features/registration/ticket-dialog.tsx:34`, `reminder-dialog.tsx:73`, `invite-friend-dialog.tsx:25`, `cancel-registration-dialog.tsx:32`) — Astra M3 + Fable L1。
2. **两条持久化 E2E 测试在 reload 前未等待 Server Action 完成，部分写入测试未独立核对持久化** (`tests/mutations.spec.ts:20-68`) — Astra M6 + Fable L3。
3. **反馈弹窗表单及 Server Action 错误处理样板重复** (`src/features/event-feedback/contact-host-dialog.tsx:30-89`, `report-event-dialog.tsx:30-89`, `actions.ts:20-56`) — Astra L1 + Fable L4。
4. **无参取消/恢复报名 Server Action 未经过 Zod 校验** (`src/features/registration/actions.ts:39-45`) — Astra M5（降级至 Low：无用户输入参数）。
5. **提交进行中仍可点击保留/关闭或编辑输入框** (`src/features/registration/cancel-registration-dialog.tsx:45`, `invite-friend-dialog.tsx:51-63`) — Astra H1（降级至 Low：请求进行中的边缘交互态）。
6. **Server Actions 未捕获非 HTTP 的网络连接异常** (`src/features/registration/actions.ts:26-32`, `src/lib/api/client.ts:27`) — Astra H2（降级至 Low：服务断连边缘态）。
7. **`viewer.clockDisplay` 在 1024px 以下完全隐藏** (`src/features/navigation/top-navigation.tsx:55`) — Fable L2。
8. **多个 E2E 测试文件重复 `beforeEach`/`afterAll` 初始化与清理逻辑** (`tests/event-page.spec.ts:4-12`, `tests/mutations.spec.ts:4-12`, `tests/ticket.spec.ts:4-12`) — Astra L2。
9. **订阅按钮采用横向胶囊而非规格要求的圆形** (`src/features/event/subscribe-toggle.tsx:27-35`) — Astra L3。

COUNTS: H=0 M=3 L=9
