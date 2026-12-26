页面主体和票证弹窗与参考图高度一致，typecheck、lint、build 均通过，已有运行记录未发现异常。但移动菜单跨断点状态、触控间距、报名操作校验及部分持久化测试仍未满足规格。按要求未运行 npm test。

Full review comments:

- [P2] 跨越移动端断点时关闭已打开的导航弹窗 — src/features/navigation/components/mobile-menu.tsx:29-29
  在 390px 宽度打开菜单后将设备旋转至 844px，`md:hidden` 只会隐藏菜单内容和触发器，`isOpen` 仍为 `true`。`src/components/ui/dialog.tsx:34-36` 独立渲染的遮罩不会随之隐藏，页面仍处于模态状态。应在进入桌面断点时关闭 Dialog，并补充菜单打开期间切换视口的验证。

- [P2] 为取消和恢复报名的 Server Actions 补齐 Zod 校验 — src/features/registration/actions/registration-status.ts:7-13
  `cancelRegistration` 和 `restoreRegistration` 均直接执行写操作，且公共 `runMutation` 也没有进行 Zod 校验。虽然这两个操作没有表单字段，但仍缺少 `SPEC.md:38` 明确要求覆盖所有写操作的校验边界。可对提交的报名操作意图进行显式 schema 校验，再调用对应 API。

- [P2] 验证联系主办方和举报操作真实写入 mock API — tests/mutations.spec.ts:109-114
  联系主办方和举报测试（此处及第 135–140 行）只检查固定成功文案，而 `support-actions.ts:29-32,42` 中的文案不依赖 API 返回的记录。即使移除实际写入并直接返回成功，这两项测试也会通过，未满足 `SPEC.md:29` 的持久化验证要求。可利用 mock API 按已保存记录数量生成的递增 ID，在重置后的测试中验证对应集合确实新增了一条记录。

- [P2] 保留移动端取消报名入口与上方按钮之间的触控间距 — src/features/registration/components/cancel-registration-dialog.tsx:37-37
  在约 600px 宽的移动端布局中，取消说明可以排在一行，`max-md:-my-3` 会抵消 `confirmed-registration.tsx:64` 的 12px 顶部间距，使取消入口扩大的触控区域紧贴上方操作按钮，不满足 `SPEC.md:16` 要求的至少 8px 间距。应在保留 44px 触控高度的同时为相邻控件预留实际间隔，并将间距纳入响应式测试。

- [P3] 调整次级文字与倒计时的色彩层级 — src/app/globals.css:14-17
  对照 `visual-screen-1.jpg`，实现中的顶部导航、地区标签、提醒入口和联系／举报链接均明显比参考图深，倒计时也从亮橙色变为偏棕的深橙色。统一使用加深后的 `--text-tertiary` 和 `--accent-countdown` 削弱了参考图的主次区分，应在满足规定对比度的前提下分别校准这些控件的颜色。

- [P3] 提高活动标题及重点信息的字重以匹配参考图 — src/features/event/components/event-headline.tsx:32-32
  `visual-screen-1.jpg` 中活动主标题的笔画比参考图细，日期、场地、主办人姓名及活动介绍小标题也存在相同偏差；`visual-screen-2.jpg` 中票证姓名和邮箱亦偏轻。应结合实际加载的 Inter 字体校准这些重点文字的字重，保留当前基本匹配的字号和换行位置。
