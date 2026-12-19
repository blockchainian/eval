**要点**
- 质量不错，能过，没有严重问题
- 两处中等问题：封面图没走优化、提交后没反馈
- 其余都是小问题

**验证结果**：`typecheck` exit 0、`lint` exit 0、`build` exit 0；运行时 `captured: true`、`errors: []`，桌面、平板、手机三档横向溢出都为空。只读文件（`SPEC.md`、`mock-api/fixture.ts`、`reference/*`、`public/images/*`）没被改动。

`verify.json` 列了 4 张截图，但 `_review_artifacts/screenshots/` 是空的。视觉部分是拿 CSS 和标记对着参考图量的，另外看了候选自己留在 `.scratchpad/main/` 的两张桌面截图（比最后一次 CSS 改动早约两分钟）。桌面布局和票面弹窗的尺寸、间距基本对得上；平板和手机没有渲染证据。

- [P2] 封面图跳过了图片优化 — src/app/page.tsx:22-24
  封面是首屏最大的图，却加了 `unoptimized`，所有设备都直接下 658×658、约 126KB 的原始 PNG。`next.config.ts` 配的 AVIF/WebP 和 srcset 都没生效，`next/image` 只剩 preload。去掉 `unoptimized`，补上 `sizes`（如 `(width < 768px) 100vw, 330px`），保留 `preload`。二维码保留 `unoptimized` 没问题。

- [P2] 邀请、联系主办方、举报提交后没有任何反馈 — src/features/event/actions.ts:26-63, src/features/event/controls.tsx:18-38,121-129
  `mutateEvent` 只返回布尔值。成功后弹窗直接关掉，页面没有任何变化，用户不知道发没发出去。校验失败和接口报错也都显示同一句 “Unable to save. Please try again.”，比如 `a@b` 能过浏览器校验但过不了 Zod，纯空格的留言同理。让 action 返回带原因的结果，成功后给一条 `role="status"` 的确认，校验错误显示在对应字段上。

- [P3] DOM 顺序和视觉顺序不一致，取消或恢复后焦点丢失 — src/app/page.tsx:21-32, src/features/event/event.css:242-244, src/features/event/registration.tsx:35-41
  手机上靠 `display: contents` 加 `order: 1` 把社区栏挪到最后，但 Tab 顺序仍然先走社区栏的订阅、联系、举报，再到标题和报名卡。所有视口下 `<h1>` 都排在三个 `<h2>` 后面。取消或恢复报名后触发按钮被卸载，焦点掉到 `body`，也没有状态播报。DOM 改成封面 → article → aside，桌面用 grid 定位，状态切换后把焦点移到新卡片。

- [P3] 三套样式并存，靠层叠顺序盖掉模板样式 — src/features/event/event.css:1-252, src/features/event/registration.tsx:58, src/features/event/controls.module.css:1-87
  Tailwind 工具类、全局的 `event.css` 和 CSS Module 混用。`event.css` 用了 `.detail`、`.action`、`.cover`、`.menu`、`aside h2` 这类通用全局选择器，靠“未分层样式压过 Tailwind 层”来覆盖模板组件。例如 `buttonVariants({ variant: 'secondary', className: 'action' })` 的高度、内边距、背景、字号全被 `.action` 盖掉，`.ticket-pass` 盖掉了 `DialogContent` 的宽度、内边距和位移。统一成一套，或者至少把选择器限定在本功能内。

- [P3] `EventAction` 和 `mutateEvent` 用 `kind` 塞了太多职责 — src/features/event/controls.tsx:100-170, src/features/event/actions.ts:16-63
  一个组件管邀请、联系、举报、取消确认、恢复按钮五种情况。`restore` 提前返回，完全不用弹窗；`prompts.cancel.label` 被拿来当描述文案；里面有四处按 `kind` 分支。七种写操作共用一个 action，也是上面“只能返回布尔值”的来源。拆成表单弹窗、取消确认、恢复按钮三个组件，各配自己的 action。

- [P3] 删掉了静态 metadata，改成页面里写 `<title>` — src/app/layout.tsx:1-11, src/app/page.tsx:18
  description 没了，`/_not-found` 也没有标题。用 `generateMetadata` 配合已经带 `cache()` 的 `fetchEventDetail` 就行。

- [P3] 几处小的视觉偏差 — src/features/event/community.tsx:29, src/features/event/event.css:97-103,184
  X 图标用的是文字字符 `𝕏`，Inter 没有这个字形，实际效果取决于系统后备字体。标题第一行在参考图里约 419px 宽，候选约 409px。About 正文比参考图宽约 1.6%，最后一段换行位置不一样。后两条是从候选自己的截图量的。

- [P3] 读数据失败没有兜底 — src/app/page.tsx:12-14
  三个请求任何一个失败，整页就是 Next 默认的 500，没有 `error.tsx`。SPEC 没明确要求，加一个带重试的错误页即可。

**另外**：`package.json` 的 `typecheck` 被改成了 `next typegen && tsc --noEmit`，`next.config.ts` 加了 `devIndicators: false`。两处都不算缺陷，但前者改了质量门的命令。
