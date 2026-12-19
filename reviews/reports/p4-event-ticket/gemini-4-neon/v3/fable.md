## Verification
- `npm run typecheck`:通过(exit 0)。`npm run lint`:通过(exit 0,无 warning)。`npm run build`:通过(exit 0,路由 `/`、`/_not-found`、`/api/calendar`)。
- `runtime.json`:`errors: []`,无 console 或 hydration 报错;三个视口都没有横向溢出(1440/834/390 的 scrollWidth 等于 innerWidth);预跑的 13 个 Playwright 用例全过。
- 只读约束:`mock-api/fixture.ts` 和 `package.json` 都在 `unchanged_template_files`,没有新增依赖,也没有 barrel 文件。

## Findings

### High
None.

### Medium
1. **移动端多个可点控件小于 44×44** (`src/features/event-detail/components/event-header.tsx:23`)
   - **Evidence**: 这些控件在 `<768px` 没有补足点击区域:
     - Featured 徽章只有 `min-h-8`(32px),见 `event-header.tsx:23`。
     - 场地链接是 `text-sm` 行内链接,约 20px 高,见 `event-header.tsx:77-81`。
     - `canceling your registration` 触发器是行内 `text-xs` 按钮,约 16px 高,见 `cancel-registration-dialog.tsx:43-46`。
     - 票据弹窗关闭按钮是 `size-9`(36px),见 `ticket-pass-dialog.tsx:47`。
     - Presented by 主链接高 40px,见 `presented-by-card.tsx:17-21`。
     - About 正文里的行内链接,见 `about-event-section.tsx:11-17`。
     - `mobile-390.png` 里能看到徽章和 `ARC 380` 明显偏矮。
   - **Impact**: 违反 SPEC “Touch Targets: On `< 768px` … at least a `44×44 px` tap target”;功能可用但不好点。

### Low
1. **平板视口看不到 `viewer.clockDisplay`** (`src/features/event-detail/components/top-nav.tsx:72`)
   - **Evidence**: 时钟是 `hidden … lg:inline`,而带时钟的移动菜单触发器是 `md:hidden`(`mobile-nav-menu.tsx:47`),所以 768–1023px 两边都不显示。`tablet-834.png` 顶栏右侧确实没有时钟。
   - **Impact**: SPEC 顶栏右侧要求显示 `viewer.clockDisplay`,平板目标视口缺失。

2. **传给 Client Component 的 props 不是最小集** (`src/features/event-detail/components/registration-card.tsx:97`)
   - **Evidence**: 整个 `EventTicket` 传给 `TicketPassDialog`,其中 `ticketId`、`eventSlug`、`checkInCode`、`status` 没用到(`ticket-pass-dialog.tsx:16-18`)。整个 `readiness` 传给 `ReminderDialog`,`profileComplete` 没用到(`registration-card.tsx:131`)。
   - **Impact**: 违反 “Pass only minimal serializable props from Server to Client Components”。

3. **乐观更新里写死了 API 文案** (`src/features/event-detail/components/reminder-dialog.tsx:57`)
   - **Evidence**: ``summary: `Profile Complete · Reminder: ${nextChannel}` `` 照抄了 mock API 的格式,而且不看 `profileComplete`。
   - **Impact**: 违反 “do not hardcode copy … that come from the API”;后端文案一变,pending 期间就会显示错的内容。

4. **用了 Next 16 已弃用的 `priority`** (`src/features/event-detail/components/event-cover.tsx:28`)
   - **Evidence**: 项目自带文档 `node_modules/next/dist/docs/app/api-reference/components/image.md` 写明 “Starting with Next.js 16, the `priority` property is deprecated. Use `preload`”。
   - **Impact**: 现在还能用,但 `AGENTS.md` 要求 “Heed deprecation notices”,应改成 `preload`。

5. **表单弹窗和导航列表重复** (`src/features/event-detail/components/utility-links.tsx:23`)
   - **Evidence**: Contact 和 Report 两套状态(各 5 个 hook)、handler 和 JSX 几乎逐行相同(`utility-links.tsx:23-83`、`87-224`),只有文案和 action 不同。导航项数组在 `top-nav.tsx:19-23` 和 `mobile-nav-menu.tsx:28-32` 各写了一份。
   - **Impact**: 属于可避免的重复,改一处容易漏另一处。

6. **Server Action 里有没用的返回值和多余分支** (`src/features/event-detail/actions.ts:54`)
   - **Evidence**: `getErrorMessage` 的 `ApiRequestError` 分支和后面的 `Error` 分支结果相同(`actions.ts:54-60`)。`isSubscribed`(:79)、`readiness`(:102)、`invitedEmails`(:154)、`id`(:178、:203)没有任何调用方读取。
   - **Impact**: 死代码,增加阅读负担。

7. **几处小的视觉偏差** (`src/features/event-detail/components/ticket-pass-dialog.tsx:55`)
   - **Evidence**:
     - 虚线框包住了整张票(二维码、标题、元数据),标题在框内而不是 “below the QR frame”,见 `ticket-modal-1440.png`。
     - 移动端 **Invite a Friend** 换行后靠左,不是右对齐,见 `mobile-390.png` 和 `registration-card.tsx:83`。
     - 桌面右栏实际约 554px(截图 632→1186),略低于 `~560–590px`,见 `page.tsx:29-30`。
   - **Impact**: 和 SPEC 的 Screen 2 结构、Action row 和桌面列宽有细节出入,影响有限。

8. **读屏会重复播报,订阅按钮状态表达了两遍** (`src/features/event-detail/components/subscribe-toggle.tsx:38`)
   - **Evidence**: 订阅按钮同时切换 `aria-label`(`Subscribed to…` / `Subscribe to…`)和 `aria-pressed`(:38-49)。头像和图标的 `alt` 与紧邻的可见文字相同:`event-header.tsx:27`(region)、`hosted-by-section.tsx:31`、`presented-by-card.tsx:26`。
   - **Impact**: 读屏会念成 “Subscribed…, pressed” 或把名字念两遍;不影响操作。

COUNTS: H=0 M=1 L=8
