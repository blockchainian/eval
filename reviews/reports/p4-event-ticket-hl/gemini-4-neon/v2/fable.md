**要点**
- 没有严重问题，可以合。
- 主要差在视觉还原和手机上的点按区域。
- 建议先修下面 5 条 P2。

**验证结果**：typecheck 通过（exit 0）、lint 通过（exit 0）、build 通过（exit 0）、test 通过（exit 0，Playwright 13 passed，6.4s）。三个视口都没有横向溢出（1440/834/390 的 scrollWidth 等于 innerWidth）。运行时唯一的报错来自 chrome 扩展，和应用无关。只读文件（`SPEC.md`、`mock-api/fixture.ts`、`reference/*`、`public/images/*`）没被改动。没有 P0/P1。

- [P2] 桌面端标题和右栏比例跟参考图不一致 — src/features/event-detail/components/event-header.tsx:38-43
  参考图标题约 48px、折成两行，实现是 40px 单行，注册卡片以下整体上移约 45px。右栏约 542px、栏间距 40px，参考图约 566px 和 32px（`src/app/page.tsx:28`）。确认文案是 14px 且邮箱没加粗，参考图约 16px、邮箱加粗（`registration-card.tsx:57-59`）。倒计时标签是 `rounded-md`，参考图是胶囊形（`registration-card.tsx:44`）。`Get Ready` 行的分割线通栏、文字偏深，参考图是内缩分割线加浅灰字（`registration-card.tsx:109`、`reminder-dialog.tsx:72-77`）。修法：标题调到 `lg:text-[48px]`，其余按参考图对齐。

- [P2] 票券弹窗多出一个参考图没有的关闭按钮 — src/features/event-detail/components/ticket-pass-dialog.tsx:55-101
  `DialogClose` 用了 `sr-only focus-visible:not-sr-only`，又是弹窗里唯一可聚焦的元素，打开后拿到焦点就显示出来。`ticket-modal-1440.png` 里能看到带焦点环的整行 `Close ticket modal`，弹窗被撑高。另外虚线分割线没有通栏、内边距 20px（参考图约 28px）、姓名和邮箱是 semibold（参考图是常规字重）。修法：关闭按钮一直保持视觉隐藏，或把初始焦点放到 popup 上，其余按参考图调整。

- [P2] 手机上有几个控件点按区域不到 44px — src/features/event-detail/components/cancel-registration-dialog.tsx:45-48
  `canceling your registration` 是行内按钮，高约 20px。社区名链接没有 `min-h-11`（`event-sidebar-meta.tsx:40-51`）。About 里的行内链接也是（`event-about.tsx:32-40`）。SPEC 要求 `< 768px` 下交互控件至少 44×44。修法：给这些控件加纵向 padding 或 `min-h-11` 撑开点按区域。

- [P2] 两个按钮的 `aria-label` 都含 `ticket` — src/features/event-detail/components/ticket-pass-dialog.tsx:26-52
  SPEC 用「`aria-label` 含 `QR` 或 `ticket`」来定位 QR 按钮。钱包按钮的 `Open wallet ticket pass` 也命中，用严格定位器会匹配到两个元素。钱包按钮点开的也是同一个 QR 弹窗，标签和行为不符。修法：钱包按钮改成不含 `ticket`/`QR` 的标签，比如 `Add to Apple Wallet`。

- [P2] 核心逻辑大段重复 — src/features/event-detail/components/report-event-dialog.tsx:1-146
  这个文件和 `contact-host-dialog.tsx` 只差约 15 行文案和 action，`invite-friend-dialog.tsx` 也是同一套表单外壳。`actions.ts:63-227` 里「校验 → try/catch → `revalidatePath`」的脚手架重复了 7 次，返回的 `data` 只有邀请用到。导航项在 `top-nav.tsx:10-14` 和 `mobile-nav-menu.tsx:30-34` 各写了一份。`invite-friend-dialog.tsx:25` 把 `invitedEmails` 复制成本地 state，其实 `revalidatePath` 后 props 已经是最新的。修法：抽一个共用的文本提交弹窗和一个 action 包装函数，导航项共用一份常量，去掉本地副本和没用到的返回值。

- [P3] 封面的红色光晕实际没渲染出来 — src/features/event-detail/components/event-cover.tsx:10-14
  光晕层是 `-z-10`，但父级没建层叠上下文，被 `#event-top` 的背景盖住了。截图里只有一圈小阴影，参考图是大范围红色光晕。修法：给外层加 `isolate`。

- [P3] 两处对比度不达标 — src/app/globals.css:15
  倒计时文字 `#b54d0f` 在 `#eeedf1` 上是 4.47:1，12.5px 文字需要 4.5:1。导航 logo 链接 `#9ca1a9` 在画布上是 2.38:1，交互控件需要 3:1（`top-nav.tsx:23`）。修法：两个颜色各再加深一点。

- [P3] 乐观更新里硬编码了 API 文案 — src/features/event-detail/components/reminder-dialog.tsx:40-43
  `Profile Complete · Reminder: ${nextChannel}` 是照着 `readiness.summary` 手写的，SPEC 不让硬编码来自 API 的文案。修法：乐观态只更新渠道，摘要等服务端返回。

- [P3] 传给客户端组件的 props 不是最小集 — src/features/event-detail/components/registration-card.tsx:78
  整个 `EventTicket` 传进了 `TicketPassDialog`，包括 `checkInCode`、`ticketId`、`eventSlug`、`status`，实际只用到 4 个字段。修法：只传 `eventTitle`、`attendeeName`、`attendeeEmail`、`qrCodeImageUrl`。

- [P3] 测试有一处竞态和两处覆盖不足 — tests/event-detail.spec.ts:100-111
  订阅测试只等到乐观态的 `aria-pressed="false"` 就 `reload`，Server Action 可能还没落库。修法：先等按钮恢复可用再刷新。邀请测试没有刷新后再验证持久化（149-154 行）。手机端顺序只断言了标题 < About < 社区，没覆盖封面和注册卡片（279-291 行）。
