# Calibrated Review Summary — `p4-event-ticket-hl` / `gpt-6.2-sol` / `v7`

- **Astra (high)**: H=0, M=2, L=5
- **Fable (high)**: H=0, M=0, L=6
- **Calibrated**: **H=0, M=2, L=7**

## Findings

### High
None.

### Medium
1. **次要信息视觉层级偏重，与普通正文拉平** (`src/app/globals.css:9`, `src/features/event/site-header.tsx:21`, `src/features/event/reminder-dialog.tsx:61`, `src/features/event/message-dialogs.tsx:17`, `src/features/event/registration-card.tsx:33`) — Astra M1 + Fable L1。顶部导航、时钟、报名卡底部提醒（Get Ready for the Event）、Contact the Host 与 Report Event 统一使用较深的 `#5c6168`，倒计时强调色 `#a34b12` 偏暗棕橙，弱化了参考图的次要/三级视觉层级。
2. **移动端邀请邮箱输入框高度不足 44px** (`src/features/event/message-dialogs.tsx:20,56`) — Astra M2。`fieldClassName` 仅设 `py-2 text-base border`，渲染高度为 42px 且无 `min-h-11`，不满足规格移动端交互控件至少 44×44px 的要求。

### Low
1. **部分图标轮廓与确认邮件字重偏离参考图** (`src/features/event/site-header.tsx:23`, `src/features/event/message-dialogs.tsx:33`, `src/features/event/registration-card.tsx:42`) — Astra L1+L2 + Fable L1。左上角品牌标使用空心 `Gem` 而非实心四角星、邀请按钮使用折线箭头，报名确认文案中的邮箱未单独加粗。
2. **移动端行内链接强制 `min-h-11` 破坏段落行距，网站图标左偏** (`src/features/event/event-details.tsx:68`, `src/features/event/registration-controls.tsx:30`, `src/features/event/event-sidebar.tsx:37`) — Fable L2。390px 视口下两处行内链接导致相邻行距明显拉大，社区网站地球图标在 `size-11` 盒内居中而偏离左缘。
3. **主封面图设置 `unoptimized`，绕过 `next/image` 格式优化与 `sizes`** (`src/app/page.tsx:28`) — Fable L3。`unoptimized` 使 `sizes` 失效且跳过 AVIF/WebP 转换，LCP 主图始终下发原始 PNG。
4. **日历代理路由存在无效的字面量 `\r\n` 替换与失实注释** (`src/app/api/calendar/route.ts:7`) — Astra L3 + Fable L4。上游 `mock-api/server.ts:39` 已输出真实 CRLF，`replaceAll('\\r\\n', '\r\n')` 不会命中，徒增响应缓冲。
5. **订阅按钮同时翻转 `aria-label` 与 `aria-pressed`，状态双重编码** (`src/features/event/subscription-toggle.tsx:27`) — Fable L5。
6. **三个弹窗表单存在局部重复实现** (`src/features/event/message-dialogs.tsx:45,91,136`) — Astra L4 + Fable L6。`InviteFriendForm`、`ContactHostForm`、`ReportEventForm` 重复实现受控输入、错误反馈与提交按钮逻辑。
7. **E2E 初始状态测试未先重置报名状态** (`tests/event-detail.spec.ts:25`) — Astra L5。`playwright.config.ts:24` 允许复用已有服务，若前次运行中断在取消报名后，前三个测试会受残留状态影响。

COUNTS: H=0 M=2 L=7
