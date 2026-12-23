## Verification
- `npm run typecheck`:通过(exit 0)。`npm run lint`:通过(exit 0,无警告)。`npm run build`:通过(exit 0,Next.js 16.5.1,路由 `/`、`/api/calendar` 均为动态)。
- `runtime.json`:`ok: true`,`consoleErrors`、`pageErrors`、`failedRequests` 均为空,三个视口都没有横向溢出,`modalOpened: true`。
- 截图覆盖:`reference/screen-1-event-detail.png` 对比 `rendered/screen-1-event-detail.png` 与 `screenshots/desktop-1440x900.png`;`reference/screen-2-ticket-modal.png` 对比 `rendered/screen-2-ticket-modal.png`;另看了 `tablet-834x1194.png` 和 `mobile-390x844.png`(这两个没有参考图,只按 SPEC 判)。
- 清单:`mock-api/fixture.ts` 未改动,`package.json` 未改动,没有新增依赖,`src/features/` 与 `src/components/` 下没有 barrel 文件。

## Findings

### High
None.

### Medium
1. **准备状态摘要文案在客户端硬编码,没用 API 字段** (`src/features/event-detail/components/reminder-channel-dialog.tsx:77`)
   - **Evidence**: 第 77–78 行用 `'Profile Complete' / 'Profile Incomplete'` 加 `· Reminder: ${optimisticChannel}` 自己拼字符串。API 返回的 `registration.readiness.summary`(`mock-api/fixture.ts:241`)没有传进组件(`registration-card.tsx:135-140`)。`actions.ts:105` 返回的 `summary` 也没人用。
   - **Impact**: 违反 SPEC "do not hardcode copy or counts that come from the API";后端改了摘要文案,页面不会跟着变。

2. **移动端有独立链接的点击区域不足 44×44** (`src/features/event-detail/components/event-header.tsx:79`)
   - **Evidence**: 场地链接 `ARC 380`(`event-header.tsx:79-90`)和社区名链接 `RubySG Meetups`(`community-sidebar.tsx:39-50`)只有 `inline-flex` 加文字行高,没有 `min-h-11`。`mobile-390x844.png` 里两者高度约 20px。同文件其它控件都加了 `min-h-11` / `size-11`,这两个漏了。
   - **Impact**: 违反 SPEC "`< 768px` … interactive controls have at least a `44×44 px` tap target"。

3. **活动详情页字号整体比参考图小,标题没有折成两行** (`src/features/event-detail/components/event-header.tsx:43`)
   - **Evidence**: 都按 1512 宽对比 `reference/screen-1-event-detail.png` 和 `rendered/screen-1-event-detail.png`。
     - 标题:参考图约 48px,折成 "Ruby SG November / Meetup" 两行;候选是 `md:text-[44px]` 加 `tracking-[-0.025em]`,单行刚好占满 566px 列宽,右列日期、场地和报名卡整体上移约 55px。
     - 确认文案:参考图约 16px 且邮箱加粗;候选是 14px 纯文本(`registration-card.tsx:57-59`)。
     - "Get Ready for the Event":参考图约 16px、分隔线在卡片内边距里;候选 14px、分隔线通栏(`registration-card.tsx:134`)。
     - 侧栏:主持人名和社区名参考图约 16px,候选 `text-sm`;社区 logo 36 对 32,报名卡头像 44 对 40。
     - 其它:"Featured in" 徽标参考图是圆角矩形,候选是 `rounded-full`;About 里小标题和下一段参考图紧贴,候选隔了 `gap-4`(`event-about.tsx:45`)。
   - **Impact**: 页面结构和分栏对得上,但字号层级和右列纵向节奏与 `reference/screen-1-event-detail.png` 有明显偏差。

### Low
1. **票据弹窗的位置、留白和字重与参考图有细微差异** (`src/features/event-detail/components/ticket-qr-dialog.tsx:44`)
   - **Evidence**: 对比 `reference/screen-2-ticket-modal.png` 和 `rendered/screen-2-ticket-modal.png`。
     - 位置和高度:参考弹窗偏上(顶部约 142px,高约 431px);候选垂直居中(顶部约 277px,高约 392px)。
     - 留白:二维码虚线框参考图内缩约 28px,候选 `p-4` 为 16px。
     - 分隔线:参考图虚线通栏到弹窗边缘,候选缩在内边距里(第 63 行)。
     - 字重:Name/Email 标签参考图是深色,值是约 16px 常规字重;候选标签灰色、值 14px `font-semibold`(第 67–79 行)。
     - 遮罩:参考图是浅灰半透明,背景被洗淡;候选是 `bg-black/15`,背景被压暗(`src/components/ui/dialog.tsx:20`)。
   - **Impact**: 弹窗结构一致,细节与 `reference/screen-2-ticket-modal.png` 不符。

2. **Apple Wallet 按钮实际下载的是日历 .ics** (`src/features/event-detail/components/registration-card.tsx:82`)
   - **Evidence**: 第 82–99 行是 `<a href="/api/calendar" download aria-label="Add pass to Apple Wallet">`,和第 63 行的 Add to Calendar 指向同一个下载。
   - **Impact**: 可访问名称和实际行为不符,点 Wallet 得到 `ruby-sg-november-meetup.ics`。SPEC 没规定这个按钮的行为,所以算低。

3. **倒计时文字对比度约 4.3:1,略低于 AA** (`src/features/event-detail/components/registration-card.tsx:46`)
   - **Evidence**: `--accent-countdown: #b85214`(`globals.css:14`)的 12px 文字,叠在 `bg-[var(--surface-control)]/80` 与卡片底色混出的约 `#f0eff3` 上,算出来约 4.31:1。
   - **Impact**: SPEC 要求正文对比度 `>= 4.5:1`,差一点。

4. **提醒渠道单选组和订阅按钮的 ARIA 模式不完整** (`src/features/event-detail/components/reminder-channel-dialog.tsx:110`)
   - **Evidence**: 第 110–151 行用 `role="radiogroup"` 加三个 `role="radio"` 的 `<button>` 手写,没有方向键切换,也没有 roving tabindex,三个都在 Tab 序列里。`subscribe-toggle-button.tsx:46-51` 同时切换 `aria-pressed` 和 `aria-label`,状态被读两遍。
   - **Impact**: 键盘和读屏体验不符合单选组与切换按钮的惯例,但不影响操作。

5. **首图用了 Next 16 已弃用的 `priority`** (`src/features/event-detail/components/event-cover.tsx:27`)
   - **Evidence**: 项目内文档 `node_modules/next/dist/docs/app/api-reference/components/image.md:297` 写明 "Starting with Next.js 16, the `priority` property is deprecated",应改用 `preload`。
   - **Impact**: 目前仍生效,但 `AGENTS.md` 要求 "Heed deprecation notices"。

6. **重复代码和没人用的返回值** (`src/features/event-detail/components/mobile-nav-menu.tsx:28`)
   - **Evidence**:
     - 导航项数组写了两份:`mobile-nav-menu.tsx:28-32` 的 `NAV_ITEMS` 和 `top-navigation.tsx:10-14` 的 `PRIMARY_NAV_ITEMS` 完全相同。
     - `host-contact-dialog.tsx` 和 `report-event-dialog.tsx` 各 125 行,只有文案、action 和按钮 variant 不同。
     - `actions.ts` 返回的 `isSubscribed`、`reminderChannel`、`summary`、`status`、`invitedEmails`、`messageId`、`reportId` 没有调用方读取。
     - `extractErrorMessage` 里 `ApiRequestError` 分支(`actions.ts:49-51`)和下面的 `Error` 分支等价。
   - **Impact**: 局部的可维护性问题,不影响行为。

7. **移动端取消报名那句话被断成两行** (`src/features/event-detail/components/cancel-registration-dialog.tsx:48`)
   - **Evidence**: 触发按钮在 `< md` 是 `inline-flex min-h-11`。`mobile-390x844.png` 里 "No longer able to attend? Notify the host by" 之后空了一段,"canceling your registration." 单独落在下一行。
   - **Impact**: 点击区域达标,但句子排版在移动端不连贯。

COUNTS: H=0 M=3 L=7
