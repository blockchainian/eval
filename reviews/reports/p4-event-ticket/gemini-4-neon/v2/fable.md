## Verification
- `npm run typecheck`: pass (exit 0). `npm run lint`: pass (exit 0, no warnings). `npm run build`: pass (exit 0; routes `ƒ /`, `ƒ /api/calendar`, `○ /_not-found`).
- `runtime.json`: `build_ok: true`; `/` returns 200 `text/html` and `/api/calendar` returns 200 `text/calendar`; `page_errors` is empty and there are no hydration errors; the only console messages are warnings from a browser extension content script; all three viewports report `horizontalOverflow: false` and `brokenImages: []`; `qr_modal_opened: true`.
- Manifest: `mock-api/fixture.ts`, `public/images/*` and `package.json` are all unchanged; there are no barrel files and no disallowed dependencies.

## Findings

### High
None.

### Medium
1. **封面的主题色光晕实际没渲染出来** (`src/features/event-detail/event-cover.tsx:14`)
   - **Evidence**: 光晕层是 `absolute -inset-3 -z-10`，父级只有 `relative`，没有 `z-index` 或 `isolation`，一路到根都没有新的层叠上下文。负 z-index 的层因此画在 `src/app/page.tsx:26` 那个不透明的 `bg-[var(--surface-canvas)]` 容器背景下面，被完全盖住。三张截图里封面四周都是纯色画布，看不到任何红色晕染。
   - **Impact**: 违反 "Cover Ambient Glow" 和 Left Column 第 1 条 "with the soft ambient glow behind it"，这个指定的视觉元素等于缺失。

2. **手机端 Presented By 的社区链接点击区不到 44px 高** (`src/features/event-detail/presented-by-card.tsx:18`)
   - **Evidence**: 这个 `<a>` 的类是 `group flex min-w-0 items-center gap-3`，没有 `min-h-11`。高度由 `size-9` 的 logo 决定，是 36px；父级用 `items-center`，不会把它拉伸到旁边 44px 按钮的高度。同文件的地球图标链接（第 63 行）和其它控件都加了 `size-11` 或 `min-h-11`，只漏了这一个。
   - **Impact**: 违反 "Touch Targets: On `< 768px` … at least a `44×44 px` tap target"。

3. **把整个 `ticket` 对象传给了 Client Component** (`src/features/registration/registration-card.tsx:103`)
   - **Evidence**: `<TicketQrModal ticket={ticket} />` 传了全部 8 个字段，而 `ticket-qr-modal.tsx` 只用 `eventTitle`、`qrCodeImageUrl`、`attendeeName`、`attendeeEmail`。`ticketId`、`eventSlug`、`checkInCode`、`status` 被多余地序列化到客户端。第 150 行给 `ReminderPreferenceDialog` 传整个 `readiness` 也是同一类问题，`profileComplete` 没人用。
   - **Impact**: 违反 "Pass only minimal serializable props from Server to Client Components"。

4. **核心逻辑大段重复** (`src/features/event-detail/event-utility-links.tsx:29`)
   - **Evidence**:
     - `EventUtilityLinks` 一个组件塞了 Contact 和 Report 两套几乎一样的表单弹窗：10 个并列的 state/transition（29–39 行）、两对 handler（41–97 行）、两段约 85 行的 JSX（101–185 行对 187–272 行）。
     - 同样的弹窗头部加关闭按钮（含同一串 class）在 6 处重复：`apple-wallet-button.tsx:45-62`、`cancel-registration-dialog.tsx:61-79`、`invite-friend-dialog.tsx:77-94`、`reminder-preference-dialog.tsx:129-146`、`event-utility-links.tsx:107-124` 和 `193-210`。
     - `ActionResult`（`event-detail/actions.ts:36`）和 `RegistrationActionResult`（`registration/actions.ts:32`）是两份相同的接口。
     - 7 个 Server Action 各抄了一遍 `try/catch` 加 `ApiRequestError` 转消息的逻辑（如 `event-detail/actions.ts:61-68`、`registration/actions.ts:53-60`）。
   - **Impact**: 属于 "non-trivial duplicated core logic"；改一处校验、错误处理或弹窗样式要同步改多处。

### Low
1. **平板宽度下头部不显示 `viewer.clockDisplay`** (`src/features/navigation/top-nav-bar.tsx:62`)
   - **Evidence**: 时钟是 `hidden … lg:inline`，而带时钟的 `MobileNavMenu` 触发按钮是 `md:hidden`。768–1023px 之间两边都不显示，`tablet-834x1194.png` 头部右侧只有 Create Event、搜索、通知、头像。
   - **Impact**: Top Navigation Bar 的 "Right: `viewer.clockDisplay`" 在平板视口缺失。

2. **Server Action 返回的 `data` 基本没人用** (`src/features/registration/actions.ts:52`)
   - **Evidence**: `cancelRegistration` 和 `restoreRegistration` 返回的 `status`、`saveReminderChannel` 的 `readiness`（106 行）、`sendFriendInvite` 的 `invitedEmails`（137 行）、`toggleSubscription` 的 `isSubscribed`（`event-detail/actions.ts:60`）、`submitHostMessage` 和 `submitEventReport` 的 `id`（87、114 行）都没有调用方读取。唯一被用到的是 `invitedEmail`（`invite-friend-dialog.tsx:59`）。另外结果类型是 `ok: boolean` 加可选字段，不是可辨识联合，调用方只能写 `result.error ?? '…'` 这类兜底。
   - **Impact**: 死代码加一个小的类型安全缺口，不影响行为。

3. **用正则在客户端改写 API 的 `readiness.summary`** (`src/features/registration/reminder-preference-dialog.tsx:45`)
   - **Evidence**: `formatReadinessSummary` 用 `/Reminder:\s*(Email|SMS|None)/` 替换成 `Reminder: ${channel}`，把服务端文案格式写死在客户端。而且乐观值只在弹窗打开并 pending 时才和真实值不同，此时这行字在模糊遮罩后面；弹窗关掉时真实数据已经到了，这段逻辑基本看不到效果。
   - **Impact**: 和 "do not hardcode copy … that come from the API" 的精神不符，属于多余且脆弱的局部复杂度。

4. **手写的 radiogroup 语义不完整** (`src/features/registration/reminder-preference-dialog.tsx:148`)
   - **Evidence**: 用 `<button role="radio">` 加 `role="radiogroup"` 手写，没有方向键切换和 roving tabindex，三个选项各占一个 Tab 位。`@base-ui/react` 自带 RadioGroup 却没用。
   - **Impact**: 读屏会报"单选按钮"，键盘行为却和预期不一致；Tab 加 Enter/Space 仍能操作，不阻断流程。

COUNTS: H=0 M=4 L=4
