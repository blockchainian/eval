# Calibrated Review Summary — `p4-event-ticket` / `gemini-4-neon` / `v4`

- **Astra (high)**: H=2, M=5, L=4
- **Fable (high)**: H=0, M=1, L=7
- **Calibrated**: **H=0, M=7, L=6**

## Findings

### High
None.

### Medium
1. **移动端文本链接触控区域不足 44×44px** (`src/features/event-detail/event-header.tsx:86`, `cancel-registration-dialog.tsx:46-49`) — Astra M1 + Fable M1。场地链接、社区名称、取消报名与正文链接均为行高大小。
2. **倒计时文字与表单控件聚焦边框对比度不足** (`src/app/globals.css:13`, `invite-friend-dialog.tsx:116`) — Astra M2 + Fable L6。`#c85d17` 白底约 4.17:1（< 4.5:1），输入框 `neutral-400` 边框/聚焦态低于 3:1。
3. **提醒渠道乐观更新硬编码 API 摘要文案** (`src/features/registration/reminder-settings-dialog.tsx:56-62`) — Astra H2（降级至 Medium：仅在重新验证前短暂显示）+ Fable L4。
4. **提交期间继续输入的新内容会被旧请求完成清空** (`src/features/event-detail/contact-host-dialog.tsx:40-52`) — Astra H1（降级至 Medium：请求在途编辑的边界竞态）。
5. **邀请名单增长后弹窗缺少最大高度与滚动** (`src/features/registration/invite-friend-dialog.tsx:132-147`) — Astra M3。
6. **320px 窄屏下取消确认双按钮横向溢出** (`src/features/registration/cancel-registration-dialog.tsx:86-107`) — Astra M4。
7. **向客户端传递未使用的 `checkInCode` 及冗余 Action 返回字段** (`src/app/page.tsx:55-62`) — Astra M5 + Fable L3。

### Low
1. **二维码容器圆角裁切定位角** (`src/features/ticket-pass/ticket-pass-dialog.tsx:66`) — Astra L1 + Fable L1。
2. **订阅测试基于乐观态立即刷新存在竞态** (`tests/event-ticket.spec.ts:102-112`) — Astra L2。
3. **联系主办方和举报测试未验证服务端持久化** (`tests/event-ticket.spec.ts:169-205`) — Astra L3。
4. **联系/举报弹窗及 Action 存在大量复制粘贴样板** (`src/features/event-detail/contact-host-dialog.tsx:20-146`) — Astra L4 + Fable L5。
5. **使用了已弃用的 `priority` 和 `z.string().email()` API** (`src/features/event-detail/event-cover.tsx:31`, `registration/actions.ts:25`) — Fable L2。
6. **日历代理路由未捕获上游 fetch 网络异常** (`src/app/api/calendar/route.ts:9`) — Fable L7。

COUNTS: H=0 M=7 L=6
