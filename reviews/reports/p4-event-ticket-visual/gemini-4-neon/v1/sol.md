## Verification

- `npm run typecheck` 通过，退出码 0。`npm run lint` 通过，退出码 0。`npm run build` 通过，退出码 0。
- `_review_artifacts/runtime.json` 记录 `/` 和 `/api/calendar` 均返回 200，日历响应类型为 `text/calendar`，二维码弹窗成功打开。页面错误列表为空，控制台记录了内容脚本和消息流警告。三个目标视口均无横向溢出或损坏图片。
- 对照了两张参考图、桌面详情页和二维码弹窗截图，并检查了平板和手机详情页截图。预采集证据未覆盖写入流程或 CLS，相关结论来自静态代码审查。

## Findings

### High

1. **移动导航菜单里的入口无法导航** (`src/features/event-detail/mobile-nav-menu.tsx:84`)
   - **Evidence**: Events、Calendars、Discover 和 Create Event 链接指向页面里不存在的锚点。Search 和 Alerts 的点击处理只关闭菜单。`top-nav.tsx:10` 和 `top-nav.tsx:67` 的桌面入口有同样的问题，`event-header.tsx:20` 的 Featured in Singapore 链接也指向不存在的锚点。
   - **Impact**: `SPEC.md:16` 要求在手机上把次级导航收进可用的菜单。现在选择菜单项只会关闭菜单或改变 URL 片段，用户无法到达对应位置。

2. **Apple Wallet 按钮打开了二维码弹窗** (`src/features/event-detail/ticket-pass-dialog.tsx:38`)
   - **Evidence**: 按钮的无障碍名称是 `Open Apple Wallet ticket pass`，但它和二维码按钮调用同一个 `setOpen(true)`，打开同一个签到二维码弹窗。
   - **Impact**: 注册卡里参考图所示的两个票券入口执行了同一个操作。点击 Wallet 图标无法完成该按钮所标明的操作。

3. **页面重新验证后，邀请名单仍可能显示旧数据** (`src/features/event-detail/invite-friend-dialog.tsx:29`)
   - **Evidence**: 邀请名单用 `useState(initialInvitedEmails)` 初始化，之后只在当前组件发出邀请成功时更新。一个标签页发出邀请后，另一个已打开的标签页即使通过保存提醒触发 `revalidatePath('/')` 并收到最新名单，仍会渲染旧的本地数组。
   - **Impact**: `SPEC.md:28` 要求写入后重新验证页面。页面收到最新数据后，邀请弹窗仍可能漏掉已经发送的邀请并显示错误的计数。

### Medium

1. **票券弹窗的位置和遮罩与参考图明显不同** (`src/features/event-detail/ticket-pass-dialog.tsx:58`)
   - **Evidence**: `desktop-qr-modal-1440x900.png` 的票券垂直居中，参考图 `screen-2-ticket-modal.png` 的票券明显偏上。成品的遮罩更暗、模糊更重，二维码占框面积更大，截图中自动聚焦的关闭按钮还盖住了虚线框的右上角。
   - **Impact**: 票券在视口中的位置、背景处理和二维码留白均偏离 `SPEC.md:9–12` 指定的参考画面。

2. **详情页的封面光晕和注册卡底色偏离参考图** (`src/features/event-detail/event-cover.tsx:18`)
   - **Evidence**: `desktop-1440x900.png` 的红色光晕延伸到顶栏、标题和日期区域，参考图的红色主要集中在封面周围。`registration-card.tsx:32` 和 `registration-card.tsx:78` 使用纯白卡片和偏紫的控件底色，参考图使用浅灰卡面和更中性的控件底色。
   - **Impact**: 改变了 `screen-1-event-detail.png` 中封面、元数据和注册卡之间的色彩层级。

3. **多处手机触控区域小于 44×44 像素** (`src/features/event-detail/event-header.tsx:20`)
   - **Evidence**: Featured in Singapore 徽标约 24 像素高，`cancel-registration-dialog.tsx:44` 的取消入口只有一行文字高。两处都能在 `mobile-390x844.png` 中看到。
   - **Impact**: 未达到 `SPEC.md:16` 的最小触控尺寸，手机上更难点中入口。

4. **表单边界和部分焦点指示低于 3:1 对比度** (`src/features/event-detail/contact-host-dialog.tsx:109`)
   - **Evidence**: 联系、举报和邀请表单在白色背景上用 `border-neutral-200` 标出白色输入框，边界对比度约为 1.3:1。提醒选项未选中时的圆圈和多个按钮继承的低透明度焦点环也低于 3:1。代表位置为 `reminder-dialog.tsx:145` 和 `registration-card.tsx:99`。
   - **Impact**: 未达到 `SPEC.md:21` 的交互控件对比度要求，输入区域和键盘焦点更难辨认。

5. **提醒渠道单选组缺少方向键操作** (`src/features/event-detail/reminder-dialog.tsx:108`)
   - **Evidence**: 三个普通按钮被赋予 `role="radio"`，但没有方向键处理或组内焦点管理。用户得逐个按 Tab 才能移动到其他选项。
   - **Impact**: 键盘用户仍可完成选择，但控件的实际操作与公布给辅助技术的单选组语义不一致。

6. **邀请名单变长后会把弹窗操作推出视口** (`src/features/event-detail/invite-friend-dialog.tsx:120`)
   - **Evidence**: 每个地址都向弹窗追加一行，关闭和提交按钮排在名单下方。`invite-friend-dialog.tsx:80` 使用固定居中的弹窗，没有视口高度限制或内部滚动区。
   - **Impact**: 多次发送有效邀请后，手机上的关闭和提交按钮会移出可见区域，用户无法通过滚动弹窗触及它们。

7. **票券客户端组件接收了未使用的字段** (`src/features/event-detail/registration-card.tsx:108`)
   - **Evidence**: `ticket-pass-dialog.tsx:16` 接收完整的 `EventTicket`，其中 `ticketId`、`eventSlug` 和 `status` 均未被组件读取。
   - **Impact**: 这些字段会随服务端渲染结果传给客户端，违反 `SPEC.md:26` 要求只传必要属性的约束。

8. **提醒的乐观更新硬编码了 API 提供的文案** (`src/features/event-detail/reminder-dialog.tsx:49`)
   - **Evidence**: 乐观更新用写死的 `Profile Complete`、`Profile Incomplete` 和 `Reminder` 重建 `readiness.summary`。该摘要由 API 提供，见 `mock-api/fixture.ts:237`。
   - **Impact**: 提交期间会出现一份独立维护的摘要文案，违反 `SPEC.md:5` 对 API 文案的约束。

9. **联系与举报弹窗重复实现了同一套表单流程** (`src/features/event-detail/contact-host-dialog.tsx:24`)
   - **Evidence**: `contact-host-dialog.tsx:24` 和 `report-event-dialog.tsx:24` 分别实现了相同的输入状态、提交过渡、错误处理、关闭时清理和成功确认流程。
   - **Impact**: 两个写入入口的表单行为需要分别维护，修复提交反馈或状态重置时容易出现差异。

### Low

1. **详情页有多处细微的间距和字重偏差** (`src/app/page.tsx:30`)
   - **Evidence**: 按封面尺寸对齐截图比例后，成品的主内容起点稍低、两列间距更宽，顶栏导航也没有与封面左缘对齐。`registration-card.tsx:90` 的确认邮件地址缺少参考图的加粗，`about-event-section.tsx:44` 给演讲小标题和正文之间留下了额外空隙。
   - **Impact**: 页面保留了参考图的双列结构和信息顺序，但局部对齐和文字强调有所偏差。

COUNTS: H=3 M=9 L=1