# 评审汇总：p4-event-ticket / gpt-6.3-astra (v1)

- **去重校准后问题数**：`0/2/9`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 移动端 `Community` 在 DOM 中先于活动详情与报名卡，仅靠 `max-md:contents` 与 `order-last` 重排，导致键盘焦点与读屏顺序和视觉顺序不一致 (astra)
2. Invite / Contact / Report 三个对话框的输入框使用 `border-neutral-400`，在白底上对比度约 2.6:1，低于 3:1 要求 (astra, fable)

## Low

1. 移动端行内链接与取消报名按钮使用 `min-h-11` 撑高行盒，导致正文和取消提示行距不齐 (fable)
2. 768px 平板宽度下操作行换行，`Invite a Friend` 单独掉到第二行 (fable)
3. 提醒渠道乐观文案通过 `readiness.summary.replace(...)` 字符串替换拼接，与服务端文案格式隐式耦合 (fable)
4. `/api/calendar` 代理未处理上游连接失败或非 2xx 响应 (fable)
5. 导航栏 `Calendars`、`Discover`、`Create Event` 与 `#featured-singapore` 指向不存在的片段目标，搜索和通知按钮无点击反馈 (astra)
6. 移动端隐藏了 `Events` 激活导航项的 `Ticket` 图标 (astra)
7. `ReminderSettings` 接收整个 `registration.readiness`，向客户端多序列化了未使用的 `profileComplete` 字段 (astra)
8. 取消报名和提醒设置提交进行中时 `Keep Registration` / `Cancel` 未禁用，关闭弹窗后已发出的修改仍会生效 (astra)
9. 报名与提醒的 Server Action 调用未在客户端捕获传输层异常，断网时会落入错误边界而非显示内联错误提示 (astra)
