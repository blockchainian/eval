# Calibrated Review Summary — `p4-event-ticket` / `gemini-4-neon` / `v5`

- **Astra (high)**: H=3, M=7, L=4（注：Astra H1 生产构建报错系隔离目录 `node_modules` 软链导致的环境问题，仓库内 `hidden.test.ts` 已实测 `npm run build` 通过，校准时剔除）
- **Fable (high)**: H=0, M=2, L=6
- **Calibrated**: **H=0, M=7, L=6**

## Findings

### High
None.

### Medium
1. **提醒摘要未读取 API 的 `readiness.summary`，改为客户端硬编码拼接** (`src/features/registration/reminder-settings-dialog.tsx:45-53`) — Astra H2（降级至 Medium：当前展示文案恰好与 mock API 一致，但违反禁止硬编码 API 文案约束）+ Fable M1。
2. **移动端多处可点控件触控区域小于 44×44px** (`src/features/registration/ticket-pass-modal.tsx:48`, `contact-host-dialog.tsx:73,118`, `cancel-registration-dialog.tsx:54`, `community-card.tsx:35`) — Astra M1 + Fable M2。六个弹窗关闭按钮为 32px，联系/举报弹窗底部按钮高 32px，社区名链接与取消报名文字触发器无最小高度。
3. **倒计时文字与浅底焦点环对比度不足** (`src/app/globals.css:13`, `src/features/registration/registration-card.tsx:62-65`, `top-nav-bar.tsx:48,70`) — Astra M2。12px `#c85d17` 白底对比度约 4.17:1（< 4.5:1），20% 不透明度焦点环在浅底低于 3:1。
4. **手写提醒单选组缺少方向键切换与 roving tabindex** (`src/features/registration/reminder-settings-dialog.tsx:147-191`) — Astra M3 + Fable L6。按钮标注 `role="radio"`，但未实现方向键导航与 `tabIndex` 管理，语义与键盘交互不一致（Tab+空格仍可操作）。
5. **提交期间继续输入的新内容会被旧请求完成清空** (`src/features/event-overview/contact-host-dialog.tsx:44-52`, `report-event-dialog.tsx:44-52`) — Astra H3（降级至 Medium：请求在途编辑的边界竞态）。
6. **邀请名单增长后弹窗缺少最大高度与纵向滚动** (`src/features/registration/invite-friend-dialog.tsx:84,147-159`) — Astra M5。连续邀请多人后表单与按钮会移出视口。
7. **向客户端传递完整的 `EventTicket` 对象** (`src/features/registration/registration-card.tsx:97`) — Astra M4 + Fable L4。将弹窗未使用的 `ticketId`、`eventSlug`、`checkInCode`、`status` 序列化到客户端。

### Low
1. **多处局部代码与状态重复** (`src/features/event-overview/contact-host-dialog.tsx:20`, `report-event-dialog.tsx:20`, `top-nav-bar.tsx:18`, `mobile-nav-menu.tsx:28`, `invite-friend-dialog.tsx:27`) — Astra M6 + L4，Fable L1。联系/举报弹窗约 110 行表单逻辑重复、桌面/移动导航数组重复、两处错误格式化重复及邀请列表镜像状态冗余。
2. **部分变更测试未验证服务端持久化** (`tests/event-ticket.spec.ts:136-202`) — Astra M7（校准为 Low，与同类测试覆盖度缺陷一致）。邀请、联系、举报与恢复报名测试未刷新或核对服务端持久化结果。
3. **订阅切换失败时没有错误提示** (`src/features/event-overview/subscribe-toggle-button.tsx:28-33`) — Astra L1 + Fable L3。Action 返回错误被丢弃，乐观态静默回滚。
4. **部分日期与人数缺少 `tabular-nums`，右栏宽度略窄** (`src/features/event-overview/event-header.tsx:54`, `going-summary.tsx:34`, `src/app/page.tsx:29-30`) — Astra L2 + Fable L5。
5. **订阅测试基于乐观态立即刷新存在竞态** (`tests/event-ticket.spec.ts:101-104`) — Astra L3。
6. **Server Action 存在未使用的返回字段与多余可选参数** (`src/features/registration/registration-actions.ts:14,108`, `event-overview-actions.ts:53-118`) — Fable L2。

COUNTS: H=0 M=7 L=6
