**结论**：实现基本符合 SPEC，没有 P0/P1；只读文件（`SPEC.md`、`mock-api/fixture.ts`、`public/images/*`）未被改动。验证结果（`_review_artifacts/verify.json`）：typecheck exit 0、lint exit 0、build exit 0、test exit 0（Playwright `21 passed (9.7s)`），runtime `errors: []`，desktop/tablet/mobile overflow 均为空。`_review_artifacts/screenshots/` 是空目录（`verify.json` 列的 4 张图都不在），所以视觉相关结论只来自静态代码。

- [P2] 分节分隔线画在标题下方，不是 SPEC 要求的顶部分隔线 — src/components/section-heading.tsx:15-21
  SPEC 对 Hosted By、Going、About Event 都写的是 "Top divider" 后接标题。`SectionHeading` 用的是 `border-b … pb-2`，线在标题和内容之间，三个区块上方都没有分隔线（src/features/event/components/hosted-by.tsx:8、going-attendees.tsx:10、about-event.tsx:12）。组件注释写的 "sitting under a hairline divider" 也和实现相反。修法：改成 `border-t pt-…`，或把 `border-t` 放到各 `<section>` 上。

- [P3] QR 图的 `quality={100}` 不生效，还会刷警告 — src/features/registration/components/ticket-pass-dialog.tsx:48-56
  `next.config.ts:3-7` 没配 `images.qualities`，Next 16.5.1 会把 100 就近取成 75；`verify.json` 的测试日志里有对应的 `not configured in images.qualities [75]` 警告。QR 实际按有损 q75 输出，和 "crisp high contrast" 的意图不符。修法：在 `next.config.ts` 加 `qualities: [75, 100]`，或给这张图用 `unoptimized`。

- [P3] 提醒渠道点 Save 后弹窗不会立刻关，也没有 pending 态 — src/features/registration/components/reminder-dialog.tsx:28-47
  `save` 是 `<form action>`，本身跑在 transition 里；里面的 `setOpen(false)` 和随后的 `startTransition(async …)` 落在同一条 lane，React 19 会把它压到 Server Action 结束才提交。结果是请求期间弹窗一直开着，Save 按钮（95-97 行）没禁用也没提示，可以重复提交，乐观更新的 summary 被遮在 scrim 后面。这条是读 React 源码推出来的，没跑过；本地 mock API 延迟很低，实际几乎看不出来。修法：改用 `onSubmit` 在 transition 外关弹窗，或保留弹窗并给 Save 加 pending 禁用。

- [P3] 横向溢出测试测不到 `<main>` 里的溢出 — tests/responsive.spec.ts:9-25
  `src/app/page.tsx:33` 给 `<main>` 加了 `overflow-x-clip`（为了裁掉封面光晕），主体内容再宽也只会被裁掉，不会撑大 `documentElement.scrollWidth`。所以这三条断言实际只覆盖 header，主体内容溢出的回归抓不到。修法：把 clip 收窄到封面光晕的容器上，或在测试里另外断言 `main` 内关键元素的 `getBoundingClientRect().right <= innerWidth`。

- [P3] Apple Wallet 按钮其实是 QR 弹窗的第二个触发器 — src/features/registration/components/ticket-pass-dialog.tsx:35-37
  它的可访问名是 "Open Apple Wallet pass"，点开却是同一个 Ticket QR 弹窗，名称和行为对不上。这个按钮还被塞进了 `TicketPassDialog`，靠 `triggerClassName` 从卡片传样式，职责混在一起。修法：把按钮移回 `registration-card.tsx` 做独立控件，或把名称改成和实际行为一致。
