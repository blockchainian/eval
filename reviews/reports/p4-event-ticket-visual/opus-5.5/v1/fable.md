**要点**
- 实现整体合格，没有 P0/P1 问题。
- 有 1 个 P2、8 个 P3，主要是无障碍和细节。
- 官方截图目录是空的，视觉结论把握有限。

**验证结果**（`_review_artifacts/verify.json`）
- `typecheck` exit 0，`lint` exit 0，`build` exit 0（路由 `ƒ /`、`○ /_not-found`、`ƒ /api/calendar`）。
- runtime：`captured: true`，`errors: []`，desktop/tablet/mobile 的 overflow 都是空。
- `verify.json` 列了 4 张截图，但 `_review_artifacts/screenshots/` 是空的。视觉比对只能靠代码和候选人留在 `.scratchpad/main/` 的截图；其中桌面、平板、手机三张早于最后几次改动，只有弹窗和已取消状态两张基本对应最终代码。
- 只读文件（`SPEC.md`、`mock-api/fixture.ts`、`reference/*`、`public/images/*`）没被改动，依赖没有新增。

**发现**

- [P2] 手机端只靠 CSS `order` 调顺序，DOM 顺序没变 — src/app/page.tsx:37-69
  两个列容器用 `display: contents` 加 `order-1…5` 排出任务优先的视觉顺序，但 DOM 里社区/主办方/联系/举报仍排在标题和报名卡片之前。键盘和读屏用户在 <768px 下会先走完页面最底部的控件，再跳回顶部的标题和报名卡片。改法：DOM 按 封面 → 右列 → 侧栏 排，桌面用 grid 把侧栏放回左列第二行。

- [P3] 表单出错后用户输入被清空 — src/components/form-dialog.tsx:84-121
  `<form action={formAction}>` 配非受控输入，React 19 在 action 返回后会重置表单，返回错误状态时也一样。邀请邮箱填 `a@b`（浏览器校验通过、Zod 拒绝）或接口失败时，错误提示出来了，但邮箱或写好的留言没了。改法：action 把提交值带回 state 并用 `defaultValue` 回填。

- [P3] 订阅切换失败没有任何提示 — src/features/event/components/subscribe-toggle.tsx:30-36
  `setSubscriptionAction` 返回的错误状态被丢弃，失败时按钮只是悄悄弹回原状态。提醒、取消、重新报名都显示了错误，这里应保持一致。

- [P3] “Add to Apple Wallet” 按钮实际打开的是二维码弹窗 — src/features/registration/components/ticket-pass-dialog.tsx:40-42
  第二个 `DialogTrigger` 的可访问名称说的是加入钱包，行为却是展示票面二维码，名称和行为不符。改成与行为一致的名称，或者不要挂成弹窗触发器。

- [P3] 图标按钮比参考图大一圈 — src/components/ui/button.tsx:22、src/features/registration/components/ticket-pass-dialog.tsx:23-26、src/features/event/components/subscribe-toggle.tsx:25
  `size: 'icon'` 在桌面是 36px，同一行的 Add to Calendar / Invite a Friend 被压到 30px（registration-card.tsx:21-24）。参考图里二维码、钱包、订阅按钮都是 30×30，和旁边的按钮等高。候选人的桌面截图里能看到这两个方块明显高出一截。

- [P3] 票面弹窗的遮罩和参考图不一致 — src/features/registration/components/ticket-pass-dialog.tsx:44（用的是 src/components/ui/dialog.tsx:20 的默认遮罩）
  参考图是不带模糊的浅色遮罩，背景文字清晰；实现沿用了 `bg-black/25 backdrop-blur-[2px]`，候选人的弹窗截图里背景明显发糊、偏暗。给遮罩去掉模糊并调浅即可。

- [P3] 两处对比度略低于 SPEC 的阈值（按色值手算，未实测） — src/features/navigation/components/site-header.tsx:36、src/features/event/components/event-heading.tsx:17-27
  首页链接图标用 `text-ink-tertiary/70`，在画布上约 2.7:1，低于交互控件的 3:1。“Featured in” 13px 文字用 `text-ink-tertiary` 叠在 `bg-ink/[0.04]` 上，约 4.4:1，低于正文的 4.5:1。前者去掉 `/70`，后者换成 `text-ink-secondary`。

- [P3] 手机端两处点击区域不满足 44px / 8px 间距 — src/features/navigation/components/mobile-nav-menu.tsx:10-11,25-35、src/features/event/components/event-about.tsx:13
  菜单项之间间距是 0，SPEC 要求相邻控件间距 ≥ 8px。About 里的行内链接靠 `py-3` 撑高，按 Inter 字体度量估算约 43px 高，差 1px 左右（未实测）。

- [P3] `FormDialog` 的 `session` 计数和 `key` 重挂载是多余的 — src/components/form-dialog.tsx:42-54
  Base UI 的 Dialog Portal 默认关闭即卸载，`FormDialogBody` 每次打开本来就是全新状态。删掉 `session`、`onOpenChange` 和 `key` 行为不变。
