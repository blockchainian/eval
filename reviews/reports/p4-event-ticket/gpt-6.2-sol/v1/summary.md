# Calibrated Review Summary — `p4-event-ticket` / `gpt-6.2-sol` / `v1`

- **Astra (high)**: H=0, M=3, L=4
- **Fable (high)**: H=0, M=1, L=5
- **Calibrated**: **H=0, M=2, L=8**

## Findings

### High
None.

### Medium
1. **平板导航栏挤在一起且操作行换行错位** (`src/features/event/site-header.tsx:10-30`, `src/features/event/registration-card.tsx:42`) — Astra M1 + Fable M1。`768px` 下 Discover 紧贴时钟，时钟与 Create Event 均折成两行；同视口下 Invite a Friend 掉到单独一行并左对齐。
2. **表单输入框边界对比度不足 3:1** (`src/features/event/event-message-dialogs.tsx:9`, `src/features/event/reminder-preference.tsx:55`, `src/features/event/header-tools.tsx:38`) — Astra M2。白底弹窗内使用 `border-neutral-300`，对比度约 1.5:1。

### Low
1. **校验或提交失败后清空用户输入** (`src/features/event/event-message-dialogs.tsx:86`) — Astra L1 + Fable L1。非受控表单在 Server Action 正常返回 `{ error }` 后被 React 19 重置。
2. **`event-detail.spec.ts` 未重置 mock-API 状态** (`tests/event-detail.spec.ts:4-5`) — Astra L3 + Fable L4。复用已有服务时依赖初始 `going` 状态，削弱测试隔离。
3. **订阅失败提示悬浮遮挡社区介绍且无关闭按钮** (`src/features/event/subscription-toggle.tsx:35`, `src/features/event/event-community.tsx:28`) — Astra M3（降级至 Low：仅在订阅接口失败时触发，重试可清除）。
4. **提醒更新期间触发器仅设 `aria-disabled` 未真正禁用** (`src/features/event/reminder-preference.tsx:39`) — Astra L2。更新在途时仍可重新打开弹窗。
5. **客户端收到未使用的 `profileComplete` 字段** (`src/features/event/registration-card.tsx:71`, `src/features/event/reminder-preference.tsx:12`) — Astra L4。`Pick` 仅作用于类型，运行时仍序列化了多余字段。
6. **搜索、通知和移动端菜单弹窗缺少关闭按钮** (`src/features/event/header-tools.tsx:30-73`) — Fable L2。只能靠 Escape 或点击遮罩关闭。
7. **导航与徽章链接目标牵强且导航列表重复定义** (`src/features/event/site-header.tsx:16-30`, `src/features/event/header-tools.tsx:68-71`, `src/features/event/event-overview.tsx:67`) — Fable L3。Calendars 直接下载 `.ics`，Create Event 硬编码外链，导航项在两处重复。
8. **乐观更新提醒文案硬编码了 API 文本格式** (`src/features/event/reminder-preference.tsx:18`) — Fable L5。依赖 `Reminder: ${channel}` 字符串替换。

COUNTS: H=0 M=2 L=8
