## Verification

- `npm run typecheck` 通过，退出码 `0`。`npm run lint` 通过，退出码 `0`。`npm run build` 通过，退出码 `0`。
- `_review_artifacts/runtime.json` 记录 `/` 和 `/api/calendar` 均返回 `200`，日历响应类型为 `text/calendar`。三个目标视口均无横向溢出或破损图片，二维码弹窗成功打开。未记录页面或 hydration 错误。控制台有两条带浏览器扩展脚本堆栈的 `MaxListenersExceededWarning`，以及四条 `ObjectMultiplex` 警告。预录未提供 CLS 数据或写操作回放。

## Findings

### High

1. **导航控件点了没有结果** (`src/features/navigation/top-nav-bar.tsx:43`)
   - **Evidence**: Calendars、Discover 和 Create Event 指向页面上不存在的锚点。移动菜单里的同名链接只会关闭菜单。Search 和 Notifications 没有处理函数。Featured 徽章也链接到不存在的 `#featured-singapore`。另见 `src/features/navigation/mobile-nav-menu.tsx:62`、`src/features/event-detail/event-header.tsx:22` 和 `mock-api/fixture.ts:149`。
   - **Impact**: 规格中的桌面导航和移动菜单提供了可操作的链接与按钮，但这些入口无法完成导航或打开对应功能。

2. **Apple Wallet 按钮无法保存票券** (`src/features/registration/apple-wallet-button.tsx:28`)
   - **Evidence**: 按钮名为 **Add to Apple Wallet**，弹窗也提示保存票券，但弹窗只展示签到码和关闭按钮，没有票券文件、下载链接或保存动作。
   - **Impact**: 用户从报名卡进入 Apple Wallet 流程后，无法完成界面承诺的保存操作。

3. **Server Action 请求失败会中断当前操作** (`src/features/registration/invite-friend-dialog.tsx:48`)
   - **Evidence**: 七个写操作的客户端都直接在 transition 中 `await` Server Action，只处理已返回的 `{ ok: false }`。浏览器到 Next.js 的请求一旦断线，抛出的异常会离开处理函数，服务端捕获上游 API 错误的逻辑也无法处理这类失败。另见 `src/features/event-detail/community-subscribe-button.tsx:29`、`src/features/event-detail/event-utility-links.tsx:63` 和 `src/features/registration/reminder-preference-dialog.tsx:73`。
   - **Impact**: 提交过程中失去连接会触发框架错误边界，用户无法在原控件或弹窗里看到错误并重试。

### Medium

1. **移动端部分链接的触控区不足 44 px** (`src/features/event-detail/presented-by-card.tsx:18`)
   - **Evidence**: 主办方名称链接的高度由 `36px` 标志图决定。About Event 的外链仍是跟随正文行高的行内链接。两处都可以在 `mobile-390x844.png` 中定位，另见 `src/features/event-detail/about-event-section.tsx:11`。
   - **Impact**: 这两类链接低于规格规定的 `44×44 px` 最小触控区。

2. **倒计时和部分键盘焦点提示对比度不足** (`src/features/registration/registration-card.tsx:64`)
   - **Evidence**: 白底上的 `12px` 倒计时使用 `#c85d17`，按源码色值计算约为 `4.17:1`。提醒入口和选项去掉默认轮廓后，使用 `20%` 不透明度的深色焦点环，在浅色背景上低于 `3:1`。另见 `src/app/globals.css:6`、`src/app/globals.css:13` 和 `src/features/registration/reminder-preference-dialog.tsx:103`。
   - **Impact**: 倒计时低于 `4.5:1` 的正文门槛，键盘用户也更难看清提醒设置的焦点位置。

3. **提醒单选组缺少方向键操作** (`src/features/registration/reminder-preference-dialog.tsx:148`)
   - **Evidence**: 三个普通按钮分别声明 `role="radio"`，但只处理点击，没有单选组的方向键行为，每个选项也都是独立的 Tab 停靠点。
   - **Impact**: 键盘仍可用 Tab 和空格设置提醒，但界面声明的单选组行为与实际操作不符。

4. **邀请名单能把弹窗撑出视口** (`src/features/registration/invite-friend-dialog.tsx:76`)
   - **Evidence**: 所有已邀请邮箱都渲染在会换行的列表中，弹窗只限制宽度。候选代码没有为列表或弹窗设置基于视口的高度与滚动区。另见 `src/features/registration/invite-friend-dialog.tsx:128` 和 `src/components/ui/dialog.tsx:36`。
   - **Impact**: 连续邀请较多长邮箱地址后，弹窗可在移动端超出视口，关闭或提交按钮被裁出可见范围。

5. **二维码弹窗缺少可聚焦的关闭控件** (`src/features/registration/ticket-qr-modal.tsx:34`)
   - **Evidence**: 弹窗内部只有标题、图片和票券信息。`desktop-qr-modal-1440x900.png` 也显示没有关闭控件。退出依赖 Escape 或点击遮罩。
   - **Impact**: 通过触屏读屏浏览模态内容的用户，在弹窗内没有可聚焦并激活的退出入口。

6. **联系与举报提交成功后缺少读屏通知** (`src/features/event-detail/event-utility-links.tsx:126`)
   - **Evidence**: 成功后两处都卸载表单，以普通 `<p>` 显示结果。没有 live region，也没有把焦点移到结果或 **Done**。另见 `src/features/event-detail/event-utility-links.tsx:212`。
   - **Impact**: 读屏用户提交后可能失去原先的焦点，却听不到发送或举报成功的反馈。

7. **传给客户端的票券和提醒数据超过实际需要** (`src/features/registration/registration-card.tsx:103`)
   - **Evidence**: 二维码组件只读取标题、二维码地址、姓名和邮箱，但接收整个 `EventTicket`，其中还包含票券 ID、活动 slug、状态和签到码。提醒组件接收整个 `RegistrationReadiness`，也没有使用 `profileComplete`。另见 `src/features/registration/registration-card.tsx:148` 和 `src/features/registration/ticket-qr-modal.tsx:34`。
   - **Impact**: 违反了规格中只向客户端叶组件传递必要可序列化属性的要求。

8. **联系与举报弹窗重复实现了同一套表单流程** (`src/features/event-detail/event-utility-links.tsx:29`)
   - **Evidence**: 同一组件维护两套打开状态、文本输入、待提交状态、错误和成功状态，并重复实现关闭重置、提交处理、表单和成功页。两套流程的主要差异是文案和调用的 Server Action。另见同文件第 `59`、`79`、`101` 和 `187` 行。
   - **Impact**: 修正提交状态、焦点或错误反馈时需要同步修改两套代码，容易让两个流程的行为出现偏差。

### Low

1. **封面背后的主题色光晕被页面背景盖住** (`src/features/event-detail/event-cover.tsx:11`)
   - **Evidence**: 光晕使用 `-z-10`，封面容器没有建立独立的层叠上下文。光晕因此被页面的实色画布层盖住。另见 `src/app/page.tsx:26` 和 `desktop-1440x900.png`。
   - **Impact**: 规格要求的封面主题色光晕没有出现在渲染结果中。

2. **平板导航没有显示时钟** (`src/features/navigation/top-nav-bar.tsx:62`)
   - **Evidence**: 顶栏时钟只在 `lg` 及以上显示，带时钟的移动菜单又从 `md` 开始隐藏。`tablet-834x1194.png` 确认该宽度下没有时钟。
   - **Impact**: 在 `768–1023px` 之间，用户无法看到规格要求的 `viewer.clockDisplay`。

COUNTS: H=3 M=8 L=2