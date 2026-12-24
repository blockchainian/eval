# Calibrated Review Summary — `p4-event-ticket-hl` / `gemini-4-neon` / `v8`

- **Astra (high)**: H=3, M=10, L=3
- **Fable (high)**: H=1, M=3, L=8
- **Calibrated**: **H=1, M=9, L=9**

## Findings

### High
1. **E2E 测试默认连错 mock API 端口（4108 vs 4010），默认 `npm test` 直接失败** (`tests/event-ticket.spec.ts:3`) — Astra H1 + Fable H1。

### Medium
1. **页面重新取数后，订阅状态与邀请列表本地状态不跟随服务端 props 更新** (`src/features/event-detail/subscribe-toggle.tsx:17`, `src/features/registration/invite-friend-dialog.tsx:32`) — Astra H2（降级至 Medium）+ Fable L5。
2. **联系/举报表单关闭后，在途请求返回仍会覆盖重新打开的表单状态或清空新输入** (`src/features/event-detail/contact-host-dialog.tsx:21`, `src/features/event-detail/report-event-dialog.tsx:21`) — Astra H3（降级至 Medium）。
3. **传给 Client Component 的 props 未最小化，包含多余用户与票券字段** (`src/features/navigation/top-nav.tsx:98`, `src/features/registration/registration-card.tsx:93-94`) — Astra M2 + Fable M1。
4. **手机端多处可点击控件高度不足 44×44 px** (`src/features/registration/cancel-registration-dialog.tsx:43`, `src/features/event-detail/community-section.tsx:25-30`, `contact-host-dialog.tsx:123`, `report-event-dialog.tsx:122`) — Astra M3 + Fable M2。
5. **首页 Logo、倒计时文字及键盘焦点环对比度低于 WCAG AA 阈值** (`src/features/navigation/top-nav.tsx:23`, `src/features/registration/registration-card.tsx:65-69`) — Astra M4 + Fable M3。
6. **邀请名单增长后弹窗无最大高度与滚动区，移动端会超出视口** (`src/features/registration/invite-friend-dialog.tsx:150`, `src/components/ui/dialog.tsx:39`) — Astra M5。
7. **邀请、联系主办方和举报测试未验证服务端持久化结果** (`tests/event-ticket.spec.ts:129-163`) — Astra M7。
8. **票券弹窗垂直位置下移约 120 px、遮罩未弱化背景红色封面、二维码占比偏大** (`src/components/ui/dialog.tsx:20,39`, `src/features/registration/ticket-modal.tsx:49-85`) — Astra M8/M9 + Fable L2。
9. **详情页多处字号偏小且强调层次不足（确认邮箱未加粗、主持人姓名与正文偏小、次级文字偏深）** (`src/features/registration/registration-card.tsx:73`, `hosts-and-going-section.tsx:52`, `event-about.tsx:66`) — Astra M10 + Fable L1。

### Low
1. **无参的取消/恢复报名 Server Action 未显式经过 Zod 校验** (`src/features/registration/registration-actions.ts:19,37`) — Astra M1（降级至 Low：无表单入参，仅形式缺失）。
2. **订阅持久化测试在乐观态更新后立即刷新，存在请求时序竞态** (`tests/event-ticket.spec.ts:91-94`) — Astra M6（降级至 Low）。
3. **Apple Wallet 按钮复用同一个二维码弹窗，且 `aria-label` 含 `ticket` 与二维码按钮产生歧义** (`src/features/registration/ticket-modal.tsx:28`, `registration-card.tsx:93-94`) — Fable L3。
4. **订阅切换失败时静默回滚，未展示错误提示** (`src/features/event-detail/subscribe-toggle.tsx:27-29`) — Astra L1 + Fable L4。
5. **提醒渠道乐观更新期间在客户端重新拼接 API 摘要文案** (`src/features/registration/reminder-dialog.tsx:43-50`) — Astra L2 + Fable L8。
6. **联系/举报弹窗、导航列表、邀请 Schema 与卡片样式存在可避免的重复** (`src/features/event-detail/report-event-dialog.tsx:14`, `top-nav.tsx:10-14`) — Fable L5。
7. **存在未使用的 CSS 变量与 `updateReminderAction` 返回字段** (`src/app/globals.css:6`, `src/features/registration/registration-actions.ts:72-76`) — Fable L6。
8. **使用了 Next 16（`priority`）与 Zod 4（`z.string().email()`）已弃用 API** (`src/features/event-detail/event-cover.tsx:27`, `registration-actions.ts:14`) — Fable L7。
9. **详情页双栏间距、封面红色光晕扩散范围与参会者头像间距存在细微偏差** (`src/app/page.tsx:28`, `event-cover.tsx:18`, `hosts-and-going-section.tsx:81`) — Astra L3 + Fable L1。

COUNTS: H=1 M=9 L=9
