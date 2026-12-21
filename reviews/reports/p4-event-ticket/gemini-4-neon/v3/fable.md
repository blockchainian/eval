## Verification
- `npm run typecheck`：通过，exit 0。`npm run lint`：通过，exit 0，无警告。`npm run build`：通过，exit 0，路由为 `ƒ /`、`○ /_not-found`、`ƒ /api/calendar`。
- `_review_artifacts/runtime.json`：`verify` 里 typecheck、lint、build、test 全部为 0，`capture.ok` 为 true，没有记录路由失败、控制台报错、水合错误或横向溢出。两张桌面截图 `screen-1-event-detail.png` 和 `screen-2-ticket-modal.png` 与规格一致：两栏布局，报名卡片在首屏内，票券弹窗有虚线框、虚线分隔和截断的邮箱。产物里没有平板和手机截图，这两个视口只做了静态检查。
- `manifest.json`：只读的 `mock-api/fixture.ts` 未改动，`package.json` 未改动，没有新增依赖，`src/features/` 和 `src/components/` 下没有 barrel 文件。

## Findings

### High
None.

### Medium
1. **整张报名卡片是一个 644 行的客户端组件** (`src/features/event-detail/registration-card.tsx:1`)
   - **Evidence**: 文件首行是 `'use client'`，`RegistrationCard` 在 114–644 行同时渲染静态内容和五个弹窗。静态内容包括头像、倒计时胶囊、`You're In` 标题、确认文案和取消后的文案，见 207–337 行。五个弹窗是票券、Apple Wallet、邀请、取消确认和提醒渠道，见 362–641 行。组件里有七个 `useState`、两个 `useTransition`、一个 `useOptimistic` 和一个 `useActionState`，见 119–140 行。取消、提醒和恢复三条流程共用一个 `actionError`，见 127 行。`src/app/page.tsx:52` 把整个 `event.registration` 对象传过客户端边界。
   - **Impact**: 违反 Architecture 里“`'use client'` 只下沉到交互叶子组件”和“只传最小可序列化 props”两条。静态卡片内容进了客户端包，五个互不相关的流程挤在一个组件里，属于规格点名的 god component。

2. **手机端多个可点控件小于 44×44 px 或间距小于 8px** (`src/features/event-detail/event-header.tsx:24`)
   - **Evidence**: Featured 徽章链接是 `min-h-8`，高 32px，见 `event-header.tsx:24`。场馆链接是 `inline-flex ... text-sm`，没有最小高度，高约 20px，见 `event-header.tsx:81-85`。Presented By 的 logo 加名称链接高度由 `size-9` 决定，高 36px，见 `event-sidebar-sections.tsx:24-28`。**Contact the Host** 和 **Report Event** 两个 44px 高的按钮之间是 `gap-1`，只有 4px，见 `utility-dialogs.tsx:47`。这些类都没有 `<768px` 的放大规则，而同文件其他控件用了 `min-h-11 md:min-h-*`。
   - **Impact**: 违反 Responsive Behavior 的 Touch Targets 要求：`<768px` 时交互控件至少 44×44 px，相邻控件间距至少 8px。

### Low
1. **表单弹窗重新打开时还显示上一次的成功或错误提示** (`src/features/event-detail/registration-card.tsx:137`)
   - **Evidence**: `useActionState` 放在常驻的父组件里，见 `registration-card.tsx:137` 和 `utility-dialogs.tsx:31-38`，弹窗的 `onOpenChange` 只切换开关，不重置状态。发完一次邀请后关掉再打开，仍显示 `Invitation sent to ...`。校验失败后关掉再打开，空输入框仍带 `role="alert"` 的错误和 `aria-invalid`。联系主办方和举报两个弹窗同样如此。
   - **Impact**: 邀请、联系主办方、举报三条流程的反馈会过期，用户会误以为刚刚又发送了一次或者输入有误。

2. **校验失败后输入内容被清空** (`src/features/event-detail/registration-card.tsx:435`)
   - **Evidence**: 三个表单都是 `<form action={...FormAction}>` 加非受控输入，见 `registration-card.tsx:435-454`、`utility-dialogs.tsx:82-104` 和 `utility-dialogs.tsx:163-181`。React 19 在执行函数型表单 action 前会调用 `requestFormReset`，action 返回错误状态时表单同样被重置。Server Action 的错误状态里也没有回传已输入的值，见 `actions.ts:155-160`。
   - **Impact**: 输入 `not-an-email` 提交后，错误出现的同时邮箱被清空。超过 2000 字的留言被拒绝后整段文字丢失，用户只能重新输入。

3. **提醒设置入口的键盘焦点样式几乎看不见** (`src/features/event-detail/registration-card.tsx:344`)
   - **Evidence**: 卡片底部整行按钮的类是 `focus-visible:bg-black/[0.03] focus-visible:outline-none`，去掉了 outline，只留 3% 的黑色底色，而且和 hover 的 `bg-black/[0.025]` 几乎一样。其他控件都有 `focus-visible:ring-2`。
   - **Impact**: 键盘用户看不出焦点落在打开提醒弹窗的这一行上，操作仍可完成。

4. **写死了来自接口的文案** (`src/features/navigation/mobile-nav-menu.tsx:165`)
   - **Evidence**: 搜索框占位符写死活动名 `Search Ruby SG November Meetup...`。`registration-card.tsx:86-93` 的 `formatReadinessSummary` 用字符串替换拼出 `readiness.summary`，兜底分支写死 `Profile Complete · Reminder: ${nextChannel}`，这段文案由 mock API 在 `mock-api/server.ts:228` 生成。
   - **Impact**: 违反规格开头的“不要写死来自 API 的文案”。接口改了活动名或摘要格式后，占位符和乐观更新的摘要会和真实数据不一致。

5. **日期行缺少 `tabular-nums`** (`src/features/event-detail/event-header.tsx:63`)
   - **Evidence**: `schedule.displayDate` 的 `<p>` 类是 `text-sm font-semibold text-[var(--text-primary)] sm:text-[15px]`，没有 `tabular-nums`。相邻的时间段、日历块日期、倒计时和 Going 人数都加了。
   - **Impact**: 不符合 Typography 里“时间、日期、倒计时和人数都用 `tabular-nums`”的要求，视觉影响很小。

6. **导航配置和弹窗表单结构重复** (`src/features/navigation/mobile-nav-menu.tsx:21`)
   - **Evidence**: 同一份导航项数组在 `top-nav.tsx:14-18` 和 `mobile-nav-menu.tsx:21-25` 各写一遍。`INITIAL_FORM_STATE` 在 `registration-card.tsx:73` 和 `utility-dialogs.tsx:23` 各定义一遍。标题加描述加关闭按钮的弹窗头部连同同一长串 `DialogClose` 类名重复了 8 次，例如 `registration-card.tsx:370-383` 和 `utility-dialogs.tsx:67-80`。联系主办方和举报两个弹窗除字段名外逐行相同，见 `utility-dialogs.tsx:65-144` 和 `146-222`。对应的 `contactHostAction` 和 `reportEventAction` 也是同一个模板，见 `actions.ts:178-240`。
   - **Impact**: 可避免的重复。桌面导航和手机菜单容易改一处漏一处，弹窗样式要改八个地方。

7. **订阅失败时没有任何提示** (`src/features/event-detail/subscribe-toggle.tsx:28`)
   - **Evidence**: `await toggleSubscriptionAction(nextSubscribed)` 的返回值被丢弃，`{ ok: false, error }` 分支没人处理，乐观状态在过渡结束后静默回退。`actions.ts:80` 返回的 `isSubscribed` 和 `actions.ts:137` 返回的 `reminderChannel` 也没有调用方读取。
   - **Impact**: 订阅请求失败时按钮自己弹回去，用户不知道原因。另有两个没用到的返回字段。

8. **端到端测试没有验证邀请是否落库** (`tests/event-detail.spec.ts:165`)
   - **Evidence**: 邀请用例在 165–178 行只断言成功提示 `Invitation sent to friend@example.com.`，没有刷新页面后检查弹窗里的 **Invited friends** 列表，也没有查询 mock API。订阅、提醒和取消三个用例都做了刷新后的断言。
   - **Impact**: Testing 要求验证邀请等变更“persist against the mock API”，邀请这一条只覆盖了一半，落库出问题时测试发现不了。

COUNTS: H=0 M=2 L=8
