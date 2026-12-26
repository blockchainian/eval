类型检查、Lint 和构建均通过，预录证据显示页面及票券弹窗正常渲染，三个视口均无横向溢出。主要问题是订阅按钮的无障碍状态语义以及取消报名期间仍可选择保留票券。按评审限制未运行 npm test。

Full review comments:

- [P2] 保持订阅切换按钮的无障碍名称稳定 — src/features/event/subscription.tsx:24-25
  当前已订阅时，读屏软件会得到 `Unsubscribe` 和 `aria-pressed=true`，即“取消订阅，已按下”，容易被理解为当前已经取消订阅。切换后名称又变为 `Subscribe`，使按下状态所描述的动作发生变化。应保持切换按钮名称固定，例如 `Subscribe`，仅通过 `aria-pressed` 表达订阅状态。

- [P3] 取消报名请求提交后禁用保留票券操作 — src/features/event/registration-status.tsx:46-47
  确认取消报名后，只有 `Cancel Registration` 被禁用，`Keep Ticket` 仍可点击。请求响应较慢时，用户点击保留票券会关闭弹窗，但已经发出的取消请求仍会生效，最终页面显示报名已取消。应在请求等待期间禁用保留票券操作，避免提供无法兑现的选择。

- [P3] 校准注册卡片操作图标及倒计时强调色 — src/features/event/registration.tsx:37-38
  `visual-screen-1.jpg` 中，参考图的倒计时为鲜亮橙色，实现使用了偏暗的棕橙色；二维码入口也由参考图的四格图案变为扫描框，邀请入口由弯曲分享箭头变为直角转发箭头（`ticket-pass.tsx:25`、`message-dialogs.tsx:85`）。建议在满足规定对比度的前提下调整强调色，并采用更接近参考图轮廓的图标。
