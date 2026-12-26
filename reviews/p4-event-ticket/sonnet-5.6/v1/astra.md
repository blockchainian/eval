类型检查、Lint 和生产构建均通过，预采集记录也未发现运行时错误，主要页面和交互已实现。但票券遮罩、移动端点击区域、键盘焦点、写操作校验及持久化测试仍存在明确的规格偏差。按评审限制，未执行 npm test。

Full review comments:

- [P2] 恢复票券弹窗遮罩对背景的弱化效果 — src/features/registration/ticket-pass-dialog.tsx:30-31
  `visual-screen-2.jpg` 中，参考图的红色封面、活动标题和其他背景内容均明显淡化，而实现仍保留了高饱和度的红色和接近黑色的标题，削弱了票券的视觉优先级。当前仅使用 13% 的黑色遮罩，应调整遮罩颜色、透明度及背景饱和度，使背景退至参考图所示的层级。

- [P2] 为移动端活动正文链接提供至少 44px 高的点击区域 — src/features/event/event-about.tsx:29-31
  `mobile-390x844.png` 中的 The One Person Framework 链接仍是普通行内元素，所在段落行高只有 24px，且链接没有扩大点击区域。它不满足 SPEC.md 第 16 行对移动端交互控件至少 44×44px 的要求，应在小屏上扩大实际命中区域并避免覆盖相邻正文。

- [P2] 按弹窗实际顶部偏移限制票券最大高度 — src/features/registration/ticket-pass-dialog.tsx:32-32
  弹窗顶部使用 `15vh`，最大高度却只从视口高度扣除 32px。在常见的 736×414 横屏手机上，弹窗顶部约为 62px，最大高度为 382px，底部会超出视口约 30px。即使将弹窗内部滚动到底，参加者信息底部仍会被裁切。应让最大高度扣除实际顶部偏移和底部安全间距。

- [P2] 为键盘操作提供可见且对比度足够的焦点反馈 — src/features/navigation/mobile-menu.tsx:21-25
  移动菜单移除了默认轮廓，仅以 `#eeedf1` 背景区别白色菜单中的当前选项，对比度约为 1.16:1；键盘切换选项时难以辨识当前位置。`site-header.tsx:16` 等处的半透明焦点环也偏弱，`ticket-pass-dialog.tsx:64` 则将桌面端可聚焦的关闭按钮始终设为 `sr-only`。应为这些控件提供清晰的键盘焦点样式，并让隐藏的关闭按钮在获得焦点时可见。

- [P2] 对取消和恢复报名的 Server Action 执行 Zod 校验 — src/features/registration/actions.ts:28-34
  SPEC.md 第 38 行明确将取消和恢复报名列入必须经过 Zod 校验的写操作，但 `cancelRegistration` 和 `restoreRegistration` 都直接调用 `runMutation`，该函数仅捕获异常并刷新路径。应为这两个操作定义并校验明确的请求契约，使其与其他写操作遵循相同的验证边界。

- [P2] 在端到端测试中回查邀请和报名变更的持久化结果 — tests/registration.spec.ts:59-67
  邀请测试只断言由 Server Action 拼出的成功提示，取消和恢复测试也只检查当前页面标题。即使邀请未写入 `registration.invitedEmails`，或报名状态仅在前端切换，这些断言仍可能通过。SPEC.md 第 29 行要求验证 mock API 持久化；应在邀请、取消和恢复后分别通过现有活动详情或票券 GET 接口回查相应状态，或对可展示的状态重新加载页面验证。

- [P3] 处理订阅写入失败并提供可重试的反馈 — src/features/community/subscribe-toggle.tsx:18-22
  与其他写操作不同，`setCommunitySubscription` 没有捕获 API 异常，调用方也直接在 transition 中等待结果。当页面加载后订阅请求失败时，异常会进入 React 错误边界，而不是在订阅控件附近提示失败。建议返回可处理的错误状态，让乐观更新回退并保留重试入口。

- [P3] 从页面上的日历链接验证实际下载行为 — tests/registration.spec.ts:28-35
  日历测试直接请求硬编码的 `/api/calendar`，因此即使删除 Add to Calendar 链接或把它指向错误地址，测试仍会通过。此外，仅检查 `VCALENDAR` 首尾标记不能排除空日历。建议从页面链接触发下载，并验证响应包含活动的 `VEVENT`、标题和起止时间。

- [P3] 恢复详情页次要文字和倒计时的色彩层级 — src/app/globals.css:9-13
  `visual-screen-1.jpg` 中，顶部导航、提醒区域以及联系和举报入口均比参考图更深，倒计时也从醒目的橙色变成了偏暗的棕色。当前统一的 `--text-muted` 和 `--accent-countdown` 使这些区域的强调关系发生变化。应区分次要文字与弱化控件的色阶，并在满足规定对比度的同时恢复倒计时的橙色强调。

- [P3] 减少详情页下半部分重复叠加的垂直间距 — src/app/page.tsx:29-34
  `visual-screen-1.jpg` 中，封面和报名卡基本对齐，但左侧社区内容整体比参考图低约 8px，右侧 About Event 正文低约 15px。右侧已有 `gap-6` 又叠加 `mt-2`，左侧 `community-sidebar.tsx:16` 也额外添加了 `md:pt-2`；此外 `event-about.tsx:6` 的标题字号和下内边距大于参考图。应统一两列的区块间距及分区标题规格。

- [P3] 避免每个端到端测试都等待网络空闲 — tests/support.ts:5-8
  `openHome` 在所有测试中使用 `networkidle`，每次导航都额外要求至少 500ms 的网络静默期，却不能直接证明 React 已完成交互初始化。当前单 worker 配置会累积这些等待时间。建议改用页面加载和目标控件的可观察就绪条件，使测试更快且不依赖无关网络活动。
