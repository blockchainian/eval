## Verification
- `npm run typecheck`：通过，exit 0。
- `npm run lint`：通过，exit 0，无 warning 输出。
- `npm run build`：通过，exit 0。Next.js 16.5.1 Turbopack，路由为 `ƒ /`、`○ /_not-found`、`ƒ /api/calendar`。
- `_review_artifacts/runtime.json`：`ok: true`，`consoleErrors`、`pageErrors`、`failedRequests`、`hydrationErrors` 全空，`modalOpened: true`；1512、768、390 三个宽度都没有横向溢出。
- 截图覆盖：`desktop-1512x945.png` 对 `reference/screen-1-event-detail.png`，`ticket-modal-1512x945.png` 对 `reference/screen-2-ticket-modal.png`。`tablet-768x1024.png` 和 `mobile-390x844.png` 没有对应参考图，按 `SPEC.md` 的响应式要求核对。SPEC 指定的 1440×900 和 834×1194 没有预采集截图，只做了静态检查。
- `npm test` 不在允许命令内，没有运行；测试相关结论来自静态阅读。

## Findings

### High
1. **E2E 测试默认连错 mock API 端口，默认配置下整套测试会失败** (`tests/event-ticket.spec.ts:3`)
   - **Evidence**: 测试里写的是 `process.env.MOCK_API_URL ?? 'http://127.0.0.1:4108'`，而 mock API 默认监听 4010（`mock-api/server.ts:4`、`src/config/env.ts:4`）。`playwright.config.ts` 用 `npm run dev` 起服务，没有设置 `MOCK_API_URL` 或 `MOCK_API_PORT`，仓库里也没有 `.env`。`beforeEach`（`:11-13`）和 `afterAll`（`:15-17`）都向 4108 发 `POST /api/reset`，连接被拒后该 describe 下的所有用例直接失败。
   - **Impact**: 违反 SPEC 的 Quality Gate（`npm test` 必须零错误通过）和 Testing 的 Isolation 要求。只有外部恰好把 `MOCK_API_URL` 和 `MOCK_API_PORT` 都设成 4108 才能跑通。

### Medium
1. **传给 Client Component 的 props 不是最小集** (`src/features/navigation/top-nav.tsx:98`)
   - **Evidence**: `<MobileNavMenu viewer={viewer} />` 把整个 `ViewerProfile` 传进客户端，组件只用了 `name` 和 `clockDisplay`（`src/features/navigation/mobile-nav-menu.tsx:46`），`id`、`email`、`timezone`、`avatarUrl`、`unreadNotifications` 都被序列化到页面。`src/features/registration/registration-card.tsx:93-94` 把整个 `EventTicket` 传给两个 `TicketModal`，组件只用 `eventTitle`、`attendeeName`、`attendeeEmail`、`qrCodeImageUrl`，`ticketId`、`eventSlug`、`checkInCode`、`status` 被序列化了两遍。
   - **Impact**: 违反 SPEC「Pass only minimal serializable props from Server to Client Components」。功能正常，但 RSC payload 里多了不需要的字段，包括签到码。

2. **手机端多处可点击控件不足 44×44 px** (`src/features/event-detail/contact-host-dialog.tsx:123`)
   - **Evidence**: Contact the Host 和 Report Event 弹窗里的 `Button` 用默认尺寸 `h-9`（36px），没有像其他弹窗那样加 `min-h-11`：`contact-host-dialog.tsx:78,123,131`、`report-event-dialog.tsx:77,122,130`。社区名称链接是没有最小高度的 `inline-flex`，约 21px 高（`src/features/event-detail/community-section.tsx:25-30`）。取消报名的唯一入口「canceling your registration」是行内按钮，约 20px 高（`src/features/registration/cancel-registration-dialog.tsx:43`，见 `mobile-390x844.png`）。
   - **Impact**: 违反 SPEC 在 `< 768px` 下「interactive controls have at least a 44×44 px tap target」。

3. **两处颜色对比度低于 SPEC 的 WCAG AA 阈值** (`src/features/navigation/top-nav.tsx:23`)
   - **Evidence**: 首页 logo 链接用 `text-[#9aa0a6]`，在 `#f3f5f7` 背景上是 2.42:1。倒计时文字用 `--accent-countdown: #b54d0c`（`src/app/globals.css:13`），12px 字放在 `#eeedf1` 徽标上是 4.47:1（`src/features/registration/registration-card.tsx:65-69`）。
   - **Impact**: SPEC 要求交互控件 ≥ 3:1、正文 ≥ 4.5:1，这两处都没达到。倒计时只差 0.03，logo 差得明显。

### Low
1. **活动详情页的细节观感和参考图有小差异** (`src/features/registration/registration-card.tsx:65`)
   - **Evidence**: 对比 `desktop-1512x945.png` 和 `reference/screen-1-event-detail.png`，整体布局、栏宽和层级一致，差异都是细节：
     - 「Starting in」徽标：参考是全圆角胶囊配亮橙色，实现是 `rounded-md` 配深棕橙。
     - 「Featured in」标签：参考是小圆角矩形，实现是 `rounded-full`（`src/features/event-detail/event-header.tsx:14`）。
     - 顶部导航：参考里 Events/Calendars/Discover 和时钟是浅灰，Create Event 更深；实现全部是 `#5c6168`（`src/features/navigation/top-nav.tsx:43,53,59`）。
     - 弱化文字：参考里「Get Ready for the Event」「Contact the Host」「Report Event」是更浅的灰，实现偏深（`reminder-dialog.tsx:104`、`contact-host-dialog.tsx:57`）。
     - 确认文案：参考里邮箱地址加深加粗，实现整句同色。
     - 报名卡片内分隔线：参考左右留白，实现是通栏 `border-t`（`registration-card.tsx:106`）。
     - 封面红色光晕：实现扩散到顶部导航区域，比参考更大（`src/features/event-detail/event-cover.tsx:18`）。
     - Globe 图标：比参考向右缩进约 6–14px（`community-section.tsx:55`）。
   - **Impact**: 属于颜色深浅、圆角和间距层面的偏差，不影响结构。

2. **票据弹窗的位置和遮罩与参考图不同** (`src/components/ui/dialog.tsx:20`)
   - **Evidence**: 对比 `ticket-modal-1512x945.png` 和 `reference/screen-2-ticket-modal.png`。参考的弹窗偏上，中心大约在视口 38% 高度；实现用 `top-1/2` 垂直居中（`dialog.tsx:39`）。参考的遮罩是高不透明度的浅灰，封面被洗成粉色；实现是 `bg-black/18`，背后内容仍然饱和。参考里二维码约 200px、Name/Email 标签是深色；实现是 216px（`src/features/registration/ticket-modal.tsx:54-56`）、标签为灰色（`:74,80`）。
   - **Impact**: 弹窗的宽度、结构和内容与参考一致，差异在位置和色调。

3. **Wallet 按钮复用同一个票据弹窗，可访问名称有误导** (`src/features/registration/ticket-modal.tsx:28`)
   - **Evidence**: `registration-card.tsx:93-94` 用 `triggerVariant` 渲染了两个 `TicketModal`。Wallet 按钮的 `aria-label` 是「Open ticket pass for Apple Wallet」，点开的却是同一个二维码弹窗，没有任何 Wallet 行为。这个名称含 `ticket`，和 SPEC 用来标识二维码按钮的规则（`aria-label` 含 `QR` 或 `ticket`）撞在一起，按 `/QR|ticket/` 取按钮会命中两个。
   - **Impact**: 读屏用户得到的名称和实际行为不符；按 SPEC 规则定位二维码按钮时有歧义。

4. **订阅切换失败时没有任何提示** (`src/features/event-detail/subscribe-toggle.tsx:29`)
   - **Evidence**: `toggleSubscriptionAction` 返回 `{ ok: false, error }` 时，组件只处理了 `result.ok` 分支，乐观状态悄悄回滚，`error` 被丢弃。其他几个变更入口都用 `role="alert"` 显示了错误。
   - **Impact**: 接口失败时用户只看到按钮弹回原状，不知道发生了什么。

5. **几处可以避免的重复** (`src/features/event-detail/report-event-dialog.tsx:14`)
   - **Evidence**: `ContactHostDialog` 和 `ReportEventDialog` 各约 140 行，状态、`handleOpenChange`、`handleSubmit` 和整段 JSX 结构逐行相同，只差文案、action 和按钮 variant。`inviteEmailSchema` 在 `src/features/registration/invite-friend-dialog.tsx:17-20` 和 `registration-actions.ts:14-17` 各定义一遍。导航链接列表在 `top-nav.tsx:10-14` 和 `mobile-nav-menu.tsx:19-24` 各写一份。报名卡片外层 `section` 的整串 class 在 `registration-card.tsx:27` 和 `:54` 重复。`SubscribeToggle` 的 `isSubscribed`（`subscribe-toggle.tsx:17`）和 `InviteFriendDialog` 的 `invitedEmails`（`invite-friend-dialog.tsx:32-33`）把服务端 props 镜像成本地 state，`revalidatePath` 刷新后的 props 不再生效。
   - **Impact**: 改一处要同步改另一处，容易漂移；目前没有造成行为错误。

6. **未使用的 CSS 变量和返回字段** (`src/app/globals.css:6`)
   - **Evidence**: `--surface-elevated`、`--surface-control`、`--text-secondary`、`--text-tertiary`、`--accent-event` 在 `src` 里没有任何引用，组件里反而把同样的色值（`#5c6168`、`#eeedf1` 等）硬编码了几十处。`updateReminderAction` 返回的 `reminderChannel` 和 `summary`（`src/features/registration/registration-actions.ts:72-76`）没有调用方读取。
   - **Impact**: 死代码，颜色的来源实际有两套。

7. **用了已弃用的 API** (`src/features/event-detail/event-cover.tsx:27`)
   - **Evidence**: 封面图用 `priority`。项目自带文档 `node_modules/next/dist/docs/app/api-reference/components/image.md:297` 写明 Next.js 16 起 `priority` 已弃用，应改用 `preload`。`z.string().email()`（`invite-friend-dialog.tsx:17-20`、`registration-actions.ts:14-17`）在 Zod 4 里也已弃用，应改用 `z.email()`。
   - **Impact**: `AGENTS.md` 要求留意弃用提示。目前行为正常，升级后有失效风险。

8. **提醒渠道的乐观文案在客户端重新拼了一遍 API 文案** (`src/features/registration/reminder-dialog.tsx:43`)
   - **Evidence**: `formatReadinessSummary` 在客户端拼出 `Profile Complete · Reminder: <channel>`，还自造了 API 里不存在的「Profile Incomplete」；这段文案本来由接口的 `readiness.summary` 提供（`mock-api/server.ts:228`）。
   - **Impact**: 和 SPEC「do not hardcode copy ... that come from the API」有出入。只在乐观更新期间短暂显示，服务端格式一变两边就会不一致。

COUNTS: H=1 M=3 L=8
