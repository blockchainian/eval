**结论：可以合并，没有 P0/P1；有 2 个 P2、5 个 P3。**

验证结果（来自 `_review_artifacts/verify.json`）：
- `typecheck`、`lint`、`build`、`test` 的 exit_code 全是 0，Playwright 14 passed (10.5s)。
- 三个视口都没有横向溢出：1440 / 834 / 390 的 `scrollWidth` 等于 `innerWidth`。
- runtime 里唯一的报错来自 Chrome 扩展（`chrome-extension://…/content.js`），不是应用的问题。
- 只读文件（`SPEC.md`、`mock-api/fixture.ts`、`public/images/*`）没被改动。

功能、数据绑定、Server Actions（Zod 校验加 `revalidatePath('/')`）、`/api/calendar` 代理、移动端顺序和菜单、票据弹窗结构都符合规范。

- [P2] 移动端多处点击区域小于 44×44 — src/features/event-detail/invite-friend-dialog.tsx:87-99
  - 规范要求 `<768px` 的交互控件至少 44×44，这些控件都没加移动端的 `min-h-11`。
  - 所有弹窗的关闭按钮是 `size-8`（32px）：`reminder-preference-dialog.tsx:123-135`、`cancel-registration-dialog.tsx:66-78`、`apple-wallet-dialog.tsx:55-67`、`event-utility-links.tsx:120-132,205-217`；票据弹窗是 `size-9`（`ticket-qr-dialog.tsx:39-51`）。
  - 弹窗底部按钮都是 `size="sm"`（32px 高）：例如 `invite-friend-dialog.tsx:150-158`、`cancel-registration-dialog.tsx:87-101`、`apple-wallet-dialog.tsx:79-91`。
  - 行内的 `canceling your registration` 触发器（`cancel-registration-dialog.tsx:46-55`）和社区名链接（`presented-by-card.tsx:32-43`）只有约 20px 高。
  - 修法：给这些控件加 `min-h-11 min-w-11 md:…`，和页面上其他按钮一致。

- [P2] 联系主办方和举报两套弹窗整段复制 — src/features/event-detail/event-utility-links.tsx:24-276
  - 一个客户端组件里放了两份几乎一样的弹窗加表单，共 10 个 state hook，只有文案和 action 不同。
  - 同样的表单弹窗骨架在 `invite-friend-dialog.tsx:64-163` 又写了第三遍。
  - 导航项常量也重复定义：`top-nav.tsx:11-15` 和 `mobile-nav-menu.tsx:20-24`。
  - `invite-friend-dialog.tsx:31` 用本地 state 复制了 `initialInvitedEmails`，而 `revalidatePath` 已经会刷新这个 prop，等于两个数据来源。
  - 修法：抽一个带 title、label、action 参数的表单弹窗给联系和举报共用；导航项放到共享模块；邀请列表直接用 prop。

- [P3] 乐观更新里硬编码了 API 文案 — src/features/event-detail/reminder-preference-dialog.tsx:71-75
  - `Profile Complete · Reminder: ${nextChannel}` 是把 mock API 生成 `readiness.summary` 的格式抄到了前端，违反“不要硬编码来自 API 的文案”。
  - `profileComplete` 为 false 或服务端改格式时，会先闪一下错的文案。
  - 修法：只乐观更新 `reminderChannel`，summary 等服务端返回，等待期间显示 pending 状态。

- [P3] 邀请测试没验证持久化 — tests/event-detail.spec.ts:153-171
  - 规范要求验证邀请等变更“persist against the mock API”，这条测试只断言了成功提示。
  - `registration.invitedEmails` 可以回读：刷新后重开弹窗，断言 `Invited (1)` 列表里有 `friend@ruby.sg` 即可。
  - 联系和举报（173-214）在 mock API 里没有读取端点，目前的断言可以接受。

- [P3] 传给客户端组件的 props 不够精简 — src/features/event-detail/ticket-qr-dialog.tsx:16-20
  - `TicketQrDialog` 收了整个 `EventTicket`（`registration-card.tsx:89`），其中 `ticketId`、`eventSlug`、`checkInCode`、`status` 都没用到，不符合“只传最小可序列化 props”。
  - `eventSlug` 还被一路传进每个客户端组件再传回 action，而 action 里已经有 `.default(DEFAULT_EVENT_SLUG)` 加 `?? DEFAULT_EVENT_SLUG` 两层默认值（`actions.ts:22,92`）。
  - 修法：只传 `qrCodeImageUrl`、`eventTitle`、`attendeeName`、`attendeeEmail`；slug 留在服务端。

- [P3] 封面图用了已弃用的 `priority` — src/features/event-detail/event-cover.tsx:28
  - 本项目的 Next 16 文档（`node_modules/next/dist/docs/app/api-reference/components/image.md:297`）写明 `priority` 已弃用，`AGENTS.md` 要求遵守弃用提示。
  - 现在功能还正常，改成 `preload`（可加 `fetchPriority="high"`）即可。

- [P3] 两处小的规范偏差 — src/features/event-detail/event-header-details.tsx:59-61
  - `schedule.displayDate` 没加 `tabular-nums`，规范要求日期也要有。
  - 订阅按钮同时切换 `aria-pressed` 和 `aria-label`（`subscribe-toggle.tsx:46-52`），读屏会读成“Subscribed to …, pressed”这种重复状态；保持固定的 label，只切 `aria-pressed`。
