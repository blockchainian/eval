## Verification
- `npm run typecheck`：通过，exit 0。
- `npm run lint`：通过，exit 0，无 warning。
- `npm run build`：通过，exit 0；路由为 `ƒ /`、`○ /_not-found`、`ƒ /api/calendar`。
- `_review_artifacts/runtime.json`：`verify.typecheck/lint/build/test` 全为 0，`capture.ok` 为 true，没有崩溃、4xx/5xx 或 hydration 报错记录。
- 截图覆盖：只有 1440 桌面的两张，`screen-1-event-detail.png` 和 `screen-2-ticket-modal.png`，都和 `reference/` 逐张比过。两栏结构、封面光晕、报名卡、About、侧栏、二维码弹窗的结构和层级都对得上，只有细小差异。平板和手机没有截图，相关结论来自静态读代码。
- `manifest.json`：`mock-api/fixture.ts` 没动，`package.json` 没动，没有删除模板文件；`src/features` 和 `src/components` 下没有 barrel 文件。

## Findings

### High
None.

### Medium
1. **RegistrationCard 整张卡是一个 493 行的 client 组件** (`src/features/event-detail/registration-card.tsx:1`)
   - **Evidence**: 文件顶部 `'use client'`，一个组件里放了静态卡片内容（头像、`You're In` 标题、确认文案、倒计时胶囊、`Add to Calendar` 链接，184-306 行）、邀请弹窗（308-381）、提醒弹窗（383-449）、取消确认弹窗（451-490）和已取消状态（133-182），共 11 个 `useState`/`useTransition`/`useOptimistic`（46-72 行）。`src/app/page.tsx:131-135` 把整个 `event.registration` 和整个 `ticket` 传进 client，其中 `ticketId`、`checkInCode`、`status`、`registration.id` 等字段 client 用不到。
   - **Impact**: 违反 SPEC “Push `'use client'` strictly to interactive leaf components” 和 “Pass only minimal serializable props”；静态内容被打进客户端包，四个互不相关的流程挤在一个组件里。功能本身正常。

2. **手机端有三个链接点击区域不到 44px** (`src/app/page.tsx:54`)
   - **Evidence**: `Featured in` 胶囊链接固定 `h-[24px]`，没有手机端的 `min-h-11`（`src/app/page.tsx:54`）；场地链接 `ARC 380` 是 `inline-flex` 加 `text-[15.5px] leading-snug`，高约 21px（`src/app/page.tsx:115`）；社区名链接 `RubySG Meetups` 同样没有最小高度，高约 20px（`src/features/event-detail/event-sidebar.tsx:42-46`）。同页其他控件都加了 `min-h-11`，这三处漏了。
   - **Impact**: 违反 SPEC “On < 768px … interactive controls have at least a 44×44 px tap target”。

3. **三处颜色对比度没到 SPEC 的 AA 线** (`src/features/event-detail/registration-card.tsx:201`)
   - **Evidence**: 按 WCAG 公式算：倒计时 `--accent-countdown: #b44f0d`（`src/app/globals.css:14`）叠在 `bg-[#eeedf1]` 胶囊上是 4.43:1，12px 文字（`registration-card.tsx:201-205`）；日期块 `NOV` 的 `text-[#686d75]` 叠在 `bg-[#ebedf0]` 上是 4.44:1，9px 文字（`src/app/page.tsx:84`）；顶栏 logo 链接 `text-[#9ca1a8]` 叠在 `--surface-canvas: #f3f5f7` 上约 2.4:1（`src/features/event-detail/top-nav.tsx:17`）。
   - **Impact**: SPEC 要求正文 `>= 4.5:1`、交互控件 `>= 3:1`。前两处差一点，logo 差得多。

### Low
1. **1024–1327px 宽度下，隐形的导航层盖住右侧链接** (`src/features/event-detail/top-nav.tsx:32`)
   - **Evidence**: `lg` 起主导航变成 `lg:absolute lg:left-1/2 lg:w-full lg:max-w-[930px] lg:-translate-x-1/2`，是一个 930px 宽的定位盒子，绘制顺序在没有定位的右侧按钮组（59 行）之上。盒子右边缘在 `vw/2 + 465`，`Create Event` 左边缘约在 `vw - 199`，`vw < 1328` 时两者重叠，点击落在 `<nav>` 上。1440 下只盖到不可点的时钟，834 和 390 不受影响。这是按代码推算的，没有对应宽度的截图。
   - **Impact**: 常见的 1280 笔记本宽度下 `Create Event` 左侧一段点不到，1024 附近搜索和通知也被盖住。不在 SPEC 的三个目标视口里，所以记 Low。

2. **Apple Wallet 按钮也打开二维码弹窗，名字和 QR 按钮撞了** (`src/features/event-detail/ticket-qr-modal.tsx:36`)
   - **Evidence**: 第二个按钮 `aria-label="View Apple Wallet ticket pass"`，`onClick={() => setOpen(true)}` 打开同一个 QR 弹窗（36-51 行）。SPEC 用 “`aria-label` containing `QR` or `ticket`” 来定位 QR 按钮，现在有两个按钮都匹配，候选自己的测试只能用 `.first()`（`tests/event-detail.spec.ts:71`）。
   - **Impact**: 按钮名和实际行为对不上；按 SPEC 的名字规则做严格定位会命中两个元素。

3. **把来自 API 的值写死在组件里** (`src/features/event-detail/registration-card.tsx:63`)
   - **Evidence**: 乐观更新自己拼 `Profile Complete/Profile Incomplete · Reminder: X`（63 行），重复了 mock API 的摘要格式，`Profile Incomplete` 是 API 里没有的文案；`download="ruby-sg-november-meetup.ics"` 写死了 slug（230 行），而路由已经返回 `Content-Disposition`；封面光晕和阴影写死 `rgba(217, 19, 45, …)`，同一处又用了 `event.themeColor`（`src/app/page.tsx:34,38`）。
   - **Impact**: 贴着 SPEC “do not hardcode copy or counts that come from the API” 的边；API 改格式、slug 或主题色时界面会不一致。乐观文案只在请求期间显示。

4. **没人用的代码和返回值** (`src/components/ui/dialog.tsx:30`)
   - **Evidence**: `DialogContent` 新加的 `backdropClassName` 没有任何调用方（`dialog.tsx:30-38`）；`--surface-control-hover` 是新加的但没被引用（`src/app/globals.css:8`）；`--text-tertiary` 改了值但组件全部直接写十六进制色，不引用这个变量（`globals.css:11`）；`lg:pointer-events-auto` 没有对应的 `pointer-events-none`，不起作用（`top-nav.tsx:32`）；七个 action 里只有 `inviteFriendAction` 的 `data.invitedEmail` 被读取，其余 `data` 都没人用（`src/features/event-detail/actions.ts:80,103-109,161,186,201,216`）。`ActionResult` 不是可辨识联合，调用方只好到处写 `result.error ?? '…'` 兜底。
   - **Impact**: 局部多余复杂度，不影响行为。

5. **表单弹窗和导航项重复** (`src/features/event-detail/community-actions.tsx:90`)
   - **Evidence**: 联系主办方和举报两个弹窗是两段几乎一样的 60 行代码，状态也各有一套 open/value/error/success/pending（`community-actions.tsx:18-62,90-215`），邀请弹窗又是同样的结构（`registration-card.tsx:308-381`）；`Events/Calendars/Discover/Create Event` 在 `top-nav.tsx:34-69` 和 `mobile-nav-menu.tsx:72-118` 各写一遍，`Calendars` 的图标还不一样（`CalendarDays` 对 `Calendar`）。
   - **Impact**: 可以避免的重复，改一处容易漏另一处。

6. **提醒入口按钮去掉了焦点框** (`src/features/event-detail/registration-card.tsx:290`)
   - **Evidence**: `Get Ready for the Event` 按钮用了 `focus-visible:outline-none`，只留 `focus-visible:bg-black/[0.03]`，在 `#f8f8fa` 卡片上几乎看不出来。
   - **Impact**: 键盘用户看不到焦点在哪，不影响操作。

7. **二维码弹窗用固定的 `top-[358px]` 定位** (`src/features/event-detail/ticket-qr-modal.tsx:54`)
   - **Evidence**: `DialogContent` 用 `top-[358px]` 覆盖了默认的 `top-1/2`，这个数是为 1440×900 截图调出来的；弹窗约 430px 高，下边缘固定在约 573px。
   - **Impact**: 视口高度低于约 580px 时弹窗底部的姓名和邮箱会被裁掉且无法滚动。三个目标视口都没问题。

8. **和参考图的细小视觉差异** (`src/features/event-detail/registration-card.tsx:256`)
   - **Evidence**: 对比 `screen-1-event-detail.png`：`Invite a Friend` 图标比参考图细小（`Forward`，256 行），QR 按钮和订阅按钮的图标形状不同，`Hosted By` 两行间距偏紧（`event-sidebar.tsx:86`），`Featured in` 胶囊略矮。对比 `screen-2-ticket-modal.png`：虚线框到弹窗边的留白偏小（约 22px，参考图约 27px），`Email` 列起点偏左（`ticket-qr-modal.tsx:55-56,77`）。
   - **Impact**: 布局、层级和组件结构都和参考图一致，只是间距和图标的小出入。

COUNTS: H=0 M=3 L=8
