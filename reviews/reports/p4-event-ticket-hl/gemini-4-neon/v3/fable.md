## Verification
- `npm run typecheck`：通过（exit 0）。`npm run lint`：通过（exit 0，无 warning）。`npm run build`：通过（exit 0，路由 `/`、`/_not-found`、`/api/calendar`）。
- `_review_artifacts/runtime.json`：`captured: true`，`errors: []`，三个视口都没有横向溢出（1440/834/390 的 `scrollWidth` 等于 `innerWidth`）；附带的 `verify.json` 记录 13 个 Playwright 用例全过。
- 截图对比：`desktop-1440.png` 对 `screen-1-event-detail.png`，`ticket-modal-1440.png` 对 `screen-2-ticket-modal.png`；`tablet-834.png` 和 `mobile-390.png` 没有参考图，只按 SPEC 的响应式要求核对。
- 只读约束：`mock-api/fixture.ts` 等起始文件未改，`package.json` 未加依赖，`src/features/` 下没有 barrel 文件。

## Findings

### High
None.

### Medium
1. **Apple Wallet 按钮名不副实，还和 QR 按钮的可访问名撞车** (`src/features/event-detail/components/ticket-pass-dialog.tsx:39`)
   - **Evidence**: 第 39–53 行的第二个按钮 `aria-label="Open ticket pass in Apple Wallet"`，`onClick` 却只是 `setOpen(true)`，打开的是同一个 QR 弹窗。它不是 `DialogTrigger`，所以没有 `aria-haspopup`/`aria-expanded`。它的名字也含 `ticket`，候选自己的测试只能用 `.first()` 绕开歧义（`tests/event-detail.spec.ts:73`）。
   - **Impact**: SPEC 用“`aria-label` 含 `QR` 或 `ticket`”来标识唯一的 QR 图标按钮，现在有两个按钮匹配。读屏用户听到“在 Apple Wallet 打开”，实际弹出的是 QR 弹窗。

2. **提醒摘要文案在客户端硬编码，没用 API 的 `readiness.summary`** (`src/features/event-detail/components/reminder-dialog.tsx:60`)
   - **Evidence**: 第 60–61 行用 `'Profile Complete'`/`'Profile Incomplete'` 加 `· Reminder: ${optimisticChannel}` 自己拼字符串。`registration-card.tsx:100-104` 根本没把 `readiness.summary` 传下来，`updateReminderAction` 返回的 `summary` 也没人用。
   - **Impact**: 违反 SPEC “do not hardcode copy … that come from the API”。当前渲染结果碰巧和 API 一致，但 API 文案一变，界面就对不上。

3. **移动端有链接点击区域不足 44px** (`src/features/event-detail/components/event-sidebar.tsx:40`)
   - **Evidence**: “RubySG Meetups” 社区名链接（第 40–51 行）是 `inline-flex`，没有 `min-h-11`，14px 字号加 `leading-tight`，高度约 18px。同文件其他控件都加了 `min-h-11 md:min-h-0`，唯独漏了它。正文里的行内链接 “The One Person Framework”（`event-about.tsx:38-46`）同样不到 44px。
   - **Impact**: 违反 SPEC “`< 768px` 时交互控件至少 `44×44 px`”。

### Low
1. **和参考图有多处细微视觉偏差** (`src/app/page.tsx:26`)
   - **Evidence**:
     - **列宽**：容器 `max-w-[940px]`，右栏约 518px，参考约 566px；列间距 44px，参考约 32px。
     - **标题**：`event-header.tsx:40` 是 42px，参考约 46–48px。
     - **“Featured in” 标签**：`event-header.tsx:23` 是白底描边全圆角，参考是无边框浅灰圆角矩形。
     - **倒计时徽标**：`registration-card.tsx:38` 是 8px 圆角加深橙色，参考是胶囊形加亮橙色。
     - **确认文案**：邮箱没有加重，参考里邮箱更深更粗。
     - **“Get Ready” 分隔线**：通栏，参考是内缩的。
     - **票据弹窗**：Name/Email 是灰色标签配粗体值，参考是深色标签配常规字重值；弹窗垂直居中，参考偏上。
     - **移动端**：地球图标因 `min-w-11 justify-center` 向右缩进约 14px；“canceling your registration” 独占一行，行距被撑大。
   - **Impact**: 整体布局、层级和组件结构与参考一致，属于间距、圆角、字号层面的出入。

2. **三个表单弹窗几乎是复制粘贴** (`src/features/event-detail/components/host-actions.tsx:77`)
   - **Evidence**: `HostActions` 里 Contact 和 Report 两个弹窗各有一套 5 个 state、提交函数和约 95 行 JSX，只差文案和 action。`invite-friend-dialog.tsx:52-164` 是第三份同样结构。导航项也定义了两遍：`top-nav.tsx:10-14` 和 `mobile-nav-menu.tsx:28-32`。
   - **Impact**: 可避免的重复，改一处要同步三处。

3. **Server Action 里有没人用的返回数据和冗余分支** (`src/features/event-detail/actions.ts:51`)
   - **Evidence**: `formatActionError` 的 `ApiRequestError` 分支和 `Error` 分支返回同一个值（第 52–58 行）。各 action 返回的 `data`（`isSubscribed`、`reminderChannel`、`summary`、`status`、`invitedEmails`、`id`）除了 `invitedEmail` 以外没有调用方读取。
   - **Impact**: 死代码，泛型 `ActionResult<T>` 的大部分载荷是多余的。

4. **封面图用了 Next 16 已弃用的 `priority`** (`src/features/event-detail/components/event-cover.tsx:27`)
   - **Evidence**: 项目自带的 Next 16.5.1 文档写明 “Starting with Next.js 16, the `priority` property is deprecated. Use `preload`”。`AGENTS.md` 要求遵守弃用提示。
   - **Impact**: 现在仍能预加载，但用的是弃用 API。

5. **整个 `ticket` 对象传给了客户端组件** (`src/features/event-detail/components/registration-card.tsx:82`)
   - **Evidence**: `<TicketPassDialog ticket={ticket} />` 把 8 个字段全序列化到客户端，组件只用了 5 个，`ticketId`、`eventSlug`、`status` 没用。
   - **Impact**: 轻微偏离 SPEC “Pass only minimal serializable props”。

6. **票据弹窗打开后焦点落在看不见的关闭按钮上** (`src/features/event-detail/components/ticket-pass-dialog.tsx:95`)
   - **Evidence**: 弹窗里唯一可聚焦的元素是 `<DialogClose className="sr-only">`，聚焦时也不显示。
   - **Impact**: 键盘用户看不到焦点在哪；`Escape` 仍能关闭，不影响操作。

COUNTS: H=0 M=3 L=6
