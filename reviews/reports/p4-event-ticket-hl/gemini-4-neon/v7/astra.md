## Verification

- `npm run typecheck` 通过，退出码 0。
- `npm run lint` 通过，退出码 0，无警告。
- `npm run build` 通过，退出码 0，成功生成 `/` 和 `/api/calendar`。
- `runtime.json` 显示页面正常，票券弹窗成功打开，无控制台错误、页面异常或失败请求。1440×900、834×1194、390×844 均无横向溢出。
- 已对照两张参考图与全部五张预录截图，覆盖桌面、平板、手机和票券弹窗。手机内容顺序符合要求。
- `manifest.json` 确认只读 fixture、图片和依赖文件均未修改。按审查限制未运行 `npm test`，预录数据也没有 CLS 测量结果。

## Findings

### High

1. **提醒摘要硬编码，绕过 API 文案** (`src/features/event-detail/components/reminder-channel-dialog.tsx:77-78`)
   - **Evidence**: 组件自行拼接 `Profile Complete · Reminder: ${optimisticChannel}`。`registration-card.tsx:135-140` 未传入 API 提供的 `readiness.summary`，`actions.ts:102-106` 返回的更新后摘要也未使用。
   - **Impact**: 违反 SPEC 明确禁止硬编码 API 文案的要求。服务端调整摘要或本地化文案后，页面仍显示客户端拼接的旧格式。

2. **Apple Wallet 按钮下载了日历文件** (`src/features/event-detail/components/registration-card.tsx:82-86`)
   - **Evidence**: 标注为 `Add pass to Apple Wallet` 的链接与 Add to Calendar 使用完全相同的 `/api/calendar` 地址。`src/app/api/calendar/route.ts:26-32` 明确返回 `text/calendar`。
   - **Impact**: 用户点击钱包图标得到 `.ics` 文件，无法完成按钮承诺的添加票券操作。SPEC 没有要求实现钱包后端，但当前实现提供了错误的实际操作。

3. **提交期间的新输入会被旧请求清空** (`src/features/event-detail/components/host-contact-dialog.tsx:43-51`)
   - **Evidence**: 提交时只禁用提交按钮，文本框仍可编辑。请求成功后无条件执行 `setMessageInput('')`。`report-event-dialog.tsx:43-51` 和 `invite-friend-dialog.tsx:46-54` 有相同逻辑。
   - **Impact**: 用户在请求返回前继续编辑，或者关闭后重新打开并输入新内容，旧请求成功时会直接删除尚未提交的新输入。

### Medium

1. **桌面主标题换行错误，右栏整体上移** (`src/features/event-detail/components/event-header.tsx:41-48`)
   - **Evidence**: 对照 `screen-1-event-detail.png` 和 `desktop-1512x945.png`，参考图将 Meetup 单独放在第二行，实际 `44px` 标题挤在一行。注册卡顶部从参考图约 362 CSS px 上移到约 299 CSS px，About Event 也随之上移。
   - **Impact**: 主标题比例、上下留白和右栏内容层级明显偏离参考图。

2. **票券弹窗位置、比例和遮罩明显不符** (`src/components/ui/dialog.tsx:20-39`)
   - **Evidence**: `screen-2-ticket-modal.png` 中弹窗顶部约为 142 CSS px，`ticket-modal-desktop.png` 中约为 277 CSS px。实际采用视口垂直居中和黑色半透明遮罩，参考图采用更靠上的位置和浅灰淡化效果。`ticket-qr-dialog.tsx:44-65` 的二维码外框更宽、更矮，内边距及分隔线也不同。
   - **Impact**: 弹窗的视觉重心、票券比例及背景层次均明显不同，背景红色封面仍然过于突出。

3. **多个手机链接未达到 44×44 点击区域** (`src/features/event-detail/components/event-header.tsx:79-84`)
   - **Evidence**: 场地链接只有约 21px 行高，`community-sidebar.tsx:39-44` 的社区名称链接约 20px，`event-about.tsx:12-18` 的正文链接也没有扩大点击区域。手机截图可见这些链接仍为普通文字高度。
   - **Impact**: 违反 SPEC 对小于 768px 视口的最小点击区域要求。

4. **倒计时文字对比度未达到 AA** (`src/app/globals.css:14`)
   - **Evidence**: `registration-card.tsx:44-48` 使用 `#b85214` 在浅灰背景上显示 12px 倒计时文字。根据声明的背景色和透明度计算，对比度约为 4.3:1。
   - **Impact**: 低于 SPEC 要求的普通文字 4.5:1。

5. **提醒单选组缺少标准键盘行为** (`src/features/event-detail/components/reminder-channel-dialog.tsx:110-149`)
   - **Evidence**: 三个普通按钮被赋予 `role="radio"`，只有 `onClick` 和 `aria-checked`，没有方向键处理或组内焦点管理，所有选项均独立进入 Tab 顺序。
   - **Impact**: 辅助技术识别为单选组，但用户无法通过标准方向键切换选项。仍可使用 Tab 和空格操作，因此不属于完全阻断。

6. **邀请名单增长后弹窗会超出视口** (`src/features/event-detail/components/invite-friend-dialog.tsx:110-123`)
   - **Evidence**: 邀请名单逐条纵向展开，没有高度限制或滚动区域。`src/components/ui/dialog.tsx:39` 将整个弹窗固定居中，也未设置最大高度或纵向滚动。API 会持续保存不同的受邀邮箱。
   - **Impact**: 连续邀请多人后，弹窗顶部输入框或底部操作按钮会移出手机视口，无法通过正常页面滚动访问。

7. **联系主办方和举报测试未验证持久化** (`tests/event-detail.spec.ts:185-223`)
   - **Evidence**: 两个流程只断言客户端成功提示，未验证实际持久化的消息或举报记录。相比之下，订阅、提醒、邀请和注册流程均在刷新后检查了状态。
   - **Impact**: 未满足 SPEC 对所有交互写入持久化的测试要求。即使服务端没有保存内容，只要返回成功，这两项测试仍会通过。

8. **联系和举报弹窗重复实现整套表单逻辑** (`src/features/event-detail/components/host-contact-dialog.tsx:24-123`)
   - **Evidence**: 与 `report-event-dialog.tsx:24-124` 对照，状态声明、打开处理、提交生命周期、错误与成功反馈、文本框和操作区几乎逐行重复。邀请弹窗也重复了相同的提交生命周期。
   - **Impact**: 同一套异步表单行为存在多份实现，提交期间输入丢失的问题已经在三处重复出现，后续修复容易遗漏。

### Low

1. **次级文字及控件的视觉权重偏重** (`src/app/globals.css:9-11`)
   - **Evidence**: 对照 `screen-1-event-detail.png` 和 `desktop-1512x945.png`，顶部导航、提醒区域、侧栏底部操作文字整体更深。`registration-card.tsx:57-59` 的确认邮件文字更小，邮箱也失去了参考图中的强调字重。
   - **Impact**: 次要信息与主要操作之间的视觉层级有所减弱。

2. **封面光晕范围过大** (`src/features/event-detail/components/event-cover.tsx:16-21`)
   - **Evidence**: `-inset-4`、`opacity-25` 和 `blur-2xl` 使红色光晕扩散到顶部导航及右侧日期区域。参考图的光晕更集中在封面周围和下方。
   - **Impact**: 页面背景出现参考图中没有的大片红色染色。

3. **头像堆叠和正文间距存在偏差** (`src/features/event-detail/components/community-sidebar.tsx:136-145`)
   - **Evidence**: 实际参会者头像组宽约 126 CSS px，参考图约 96 CSS px。`event-about.tsx:45-51` 对所有内容块统一使用 16px 间距，导致演讲小标题与紧随其后的正文之间多出一段空白。
   - **Impact**: 局部信息密度及分组关系与参考图不一致。

4. **订阅持久化测试存在竞态** (`tests/event-detail.spec.ts:120-126`)
   - **Evidence**: 测试观察到 `aria-pressed` 变化后立即刷新。`subscribe-toggle-button.tsx:31-34` 在服务器请求完成前就通过 `useOptimistic` 改变该属性。
   - **Impact**: 刷新可能早于写入完成，测试结果依赖请求时序，削弱了 SPEC 要求的确定性。

5. **重复维护导航配置并返回未使用的数据** (`src/features/event-detail/components/top-navigation.tsx:10-14`)
   - **Evidence**: `mobile-nav-menu.tsx:28-32` 重复定义了相同的导航项。`actions.ts:102-106,168-172` 还返回客户端未消费的摘要和完整邀请名单，其中名单已经通过重新验证后的组件属性传递。
   - **Impact**: 增加维护同步成本，并产生不必要的响应数据传输。

COUNTS: H=3 M=8 L=5
