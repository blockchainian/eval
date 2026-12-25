## Verification
- `npm run typecheck`: 通过，exit 0。
- `npm run lint`: 通过，exit 0，无 warning。
- `npm run build`: 失败，exit 1。Turbopack 报 `Could not find the Next.js package (next/package.json)`，原因是评审目录里的 `node_modules` 是指向工作区外的软链接。`next.config.ts` 是未改动的起始文件，这属于评审环境问题，不计入 findings；候选代码能否构建我没能验证。
- `_review_artifacts/runtime.json`: 只检查了 `/`。console 错误、页面错误、失败请求、hydration 错误均为 0。1512×945、768×1024、390×844 三个视口都没有横向溢出，但这不是 SPEC 指定的 1440×900 和 834×1194。票据弹窗能打开，二维码可见。

## Findings

### High
None.

### Medium
1. **提醒摘要没用接口的 `readiness.summary`，在客户端硬编码拼接** (`src/features/registration/reminder-settings-dialog.tsx:45`)
   - **Evidence**: `formatReadinessSummary()` 在 45-53 行用 `profileComplete` 和 `reminderChannel` 拼出 `Profile Complete · Reminder: X`，还自造了 `Profile Incomplete` 文案。113-115 行只渲染这个拼接结果，整个组件没读过 `readiness.summary`。页面现在显示正确，只是因为拼接格式恰好和 `mock-api/server.ts:228` 一致。
   - **Impact**: 违反 SPEC 的 “do not hardcode copy … that come from the API” 和 Card Footer 要显示 `readiness.summary` 的要求。摘要格式的事实来源变成两份，接口文案一改界面就不同步。

2. **手机端多处可点控件小于 44×44** (`src/features/registration/ticket-pass-modal.tsx:48`)
   - **Evidence**: 涉及三类控件，在 `< 768px` 下都没有补到 44px。
     - 六个弹窗的关闭按钮都是 `size-8`，即 32px：`ticket-pass-modal.tsx:48`、`cancel-registration-dialog.tsx:75`、`invite-friend-dialog.tsx:99`、`reminder-settings-dialog.tsx:138`、`contact-host-dialog.tsx:73`、`report-event-dialog.tsx:73`。
     - Contact 和 Report 弹窗的底部按钮用 `size: 'sm'`，高 32px：`contact-host-dialog.tsx:118,122`、`report-event-dialog.tsx:118,122`。
     - 社区名链接和 `canceling your registration` 触发器没有 `min-h-11`，高约 20px：`community-card.tsx:35`、`cancel-registration-dialog.tsx:54`。
   - **Impact**: 违反 SPEC 的 Touch Targets 要求，即 `< 768px` 时可点控件至少 `44×44 px`。

### Low
1. **多处可避免的重复** (`src/features/event-overview/report-event-dialog.tsx:1`)
   - **Evidence**: 共四处。
     - `report-event-dialog.tsx` 和 `contact-host-dialog.tsx` 各 130 行，状态、处理函数和 JSX 几乎逐行相同，只差文案和调用的 action。
     - `top-nav-bar.tsx:18-37` 和 `mobile-nav-menu.tsx:28-47` 是同一份导航数组。
     - `registration-actions.ts:30-40` 和 `event-overview-actions.ts:31-37` 是两个错误格式化函数，行为还不一致：前者会把任意 `Error.message`，比如 `fetch failed`，直接显示给用户。
     - `invite-friend-dialog.tsx:27,35,63` 用 `sentEmails` 状态镜像 `invitedEmails` prop，而 `revalidatePath('/')` 已经会刷新这个 prop。
   - **Impact**: 局部重复和重复状态，改一处容易漏另一处，不影响当前行为。

2. **Server Action 里有没人用的返回值和可选参数** (`src/features/registration/registration-actions.ts:14`)
   - **Evidence**: 返回的 `readiness`、`isSubscribed`、`messageId`、`reportId` 没有调用方读取，分别在 `registration-actions.ts:108` 和 `event-overview-actions.ts:58,88,118`。`slug` 和整个 `input` 都声明成可选，但所有调用方都传了。`event-overview-actions.ts:53,84,114` 的 `?? DEFAULT_EVENT_SLUG` 又重复了 `client.ts` 已有的默认值。
   - **Impact**: 死代码和多余的灵活性。

3. **订阅切换失败时没有任何提示** (`src/features/event-overview/subscribe-toggle-button.tsx:30`)
   - **Evidence**: `await toggleSubscriptionAction(...)` 的返回值被丢弃。返回 `{ ok: false }` 时乐观状态悄悄回滚，界面没有错误反馈。
   - **Impact**: 这条写入路径没有错误反馈，用户会以为点击没生效。

4. **把整个 `EventTicket` 传给客户端组件** (`src/features/registration/registration-card.tsx:97`)
   - **Evidence**: `<TicketPassModal ticket={ticket} />` 只用到 `qrCodeImageUrl`、`eventTitle`、`attendeeName`、`attendeeEmail`。`ticketId`、`eventSlug`、`checkInCode`、`status` 也被序列化到了客户端。
   - **Impact**: 违反 SPEC 的 “Pass only minimal serializable props from Server to Client Components”，影响很小。

5. **两处视觉细节和 SPEC 有小出入** (`src/features/event-overview/event-header.tsx:54`)
   - **Evidence**: `schedule.displayDate` 在 54 行没加 `tabular-nums`，`going-summary.tsx:34` 里带人数的 `summaryText` 也没加。`src/app/page.tsx:29-30` 的 `max-w-[980px]`、`lg:px-8`、330px 左栏和 `gap-x-10` 算下来右栏是 546px，`screen-1-event-detail.png` 实测也是约 546px。
   - **Impact**: SPEC 要求日期和人数用 `tabular-nums`，桌面右栏约 `560–590px`；偏差都很小。

6. **提醒渠道的单选组是手写的，不支持方向键** (`src/features/registration/reminder-settings-dialog.tsx:155`)
   - **Evidence**: 147-191 行用 `<button role="radio">` 加 `role="radiogroup"` 自己实现，没有 roving tabindex 和方向键切换，三个选项都是独立的 Tab 停靠点。原生 `<input type="radio">` 或 Base UI 的 RadioGroup 自带这些行为。
   - **Impact**: 键盘和读屏用户的操作方式和 `radio` 语义不符，Tab 加空格仍能操作，不阻塞流程。

COUNTS: H=0 M=2 L=6
