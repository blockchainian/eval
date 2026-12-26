# Calibrated Review Summary — `p4-event-ticket` / `gemini-4-neon` / `v1`

- **Astra (high)**: H=1, M=9, L=3
- **Fable (high)**: H=1, M=3, L=8
- **Calibrated**: **H=1, M=8, L=7**

## Findings

### High
1. **测试默认连接 4108，未设置 MOCK_API_URL 时无法重置监听 4010 的服务** (`tests/event-ticket.spec.ts:3`) — Astra H1 + Fable H1。

### Medium
1. **客户端导航和票券组件接收未使用的用户及票券字段** (`src/features/navigation/top-nav.tsx:98`) — Astra M5 + Fable M1。
2. **手机端多处交互目标不足 44×44 px** (`src/features/event-detail/contact-host-dialog.tsx:123`) — Astra M3 + Fable M2。
3. **首页标志、倒计时和多处焦点环对比度不足** (`src/features/navigation/top-nav.tsx:23`) — Astra M4 + Fable M3。
4. **详情页、报名卡和侧栏字号偏小，次要文字偏深，倒计时和地区徽章圆角不符** (`src/features/registration/registration-card.tsx:65`) — Astra M9 + Fable L1。
5. **票券弹窗下移约 121 px，二维码偏大，遮罩未能弱化背景** (`src/components/ui/dialog.tsx:20`) — Astra M1 + Astra M2 + Fable L2。
6. **乐观更新重新拼接服务端提醒摘要，重复定义 API 文案** (`src/features/registration/reminder-dialog.tsx:43`) — Astra M6 + Fable L8。
7. **订阅状态和邀请列表副本未跟随重新获取的服务端数据更新** (`src/features/event-detail/subscribe-toggle.tsx:17-20`) — Astra M7。
8. **邀请、联系和举报测试未验证写入是否持久化** (`tests/event-ticket.spec.ts:129-133`) — Astra M8。

### Low
1. **Wallet 按钮复用同一个票据弹窗，可访问名称有误导** (`src/features/registration/ticket-modal.tsx:28`) — Fable L3。
2. **订阅切换失败时没有任何提示** (`src/features/event-detail/subscribe-toggle.tsx:29`) — Fable L4。
3. **联系、举报弹窗及导航等存在重复实现** (`src/features/event-detail/report-event-dialog.tsx:14`) — Astra L3 + Fable L5。
4. **未使用的 CSS 变量和返回字段** (`src/app/globals.css:6`) — Fable L6。
5. **用了已弃用的 API** (`src/features/event-detail/event-cover.tsx:27`) — Fable L7。
6. **订阅测试在乐观更新后立即刷新，可能早于请求完成** (`tests/event-ticket.spec.ts:91-94`) — Astra L1。
7. **封面光晕过宽，染红了相邻区域** (`src/features/event-detail/event-cover.tsx:16-22`) — Astra L2。

COUNTS: H=1 M=8 L=7
