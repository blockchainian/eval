移动端焦点顺序不符合任务优先布局，票券弹窗和移动菜单也缺少可聚焦的关闭控件。预录的类型检查、lint 和构建均通过，但截图目录为空，无法直接核对实际渲染与参考图。

Full review comments:

- [P2] 让移动端的 Tab 顺序跟随页面布局 — /tmp/review-v1/ws/p4-event-ticket-visual/gpt-6.3-astra/src/features/event/event.css:242-244
  在小于 768px 的视口，`order: 1` 把社区栏移到页面底部，却没有改变 DOM 顺序。用 Tab 从顶栏往下走时，焦点会先跳到页面底部的订阅、联系主办方和举报控件，再跳回上方的场地和票券操作。让 DOM 采用移动端的任务优先顺序，再用网格把社区栏放到桌面左列。[SPEC.md:16](SPEC.md#L16)

- [P2] 给票券弹窗和移动菜单添加可聚焦的关闭按钮 — /tmp/review-v1/ws/p4-event-ticket-visual/gpt-6.3-astra/src/features/event/registration.tsx:14-18
  票券二维码弹窗和移动菜单都没有 `DialogClose`。用户可以按 Escape 或点击背景关闭，但没有实体键盘、靠触屏读屏器操作的用户，在弹窗内找不到可聚焦的关闭控件。给两个弹窗都加上带无障碍名称的关闭按钮；移动菜单有同样的问题，见 `navigation.tsx:33–35`。[SPEC.md:12–16](SPEC.md#L12-L16)

- [P3] 不要把没有目标的推荐徽章渲染成链接 — /tmp/review-v1/ws/p4-event-ticket-visual/gpt-6.3-astra/src/features/event/details.tsx:10-14
  默认 API 数据给 **Featured in Singapore** 提供的是 `#featured-singapore`，但页面没有对应的 `id`。点击徽章或按 Enter 只会改变地址栏，不会带用户到任何内容。没有实际目标时，把它渲染成不可交互的徽章；有目标时再渲染链接。