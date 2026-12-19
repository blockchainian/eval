**要点**
- 没发现大问题，功能和测试都对得上。
- 只有 5 个小毛病，都是 P3。

**结论**：实现符合 SPEC，没有 P0/P1/P2。`verify.json` 结果：typecheck exit 0，lint exit 0，build exit 0（`/` 和 `/api/calendar` 都是动态路由），test exit 0，Playwright 14 passed (7.7s)；运行时 `errors: []`，桌面、平板、手机三档 overflow 都为空。只读文件（`SPEC.md`、`mock-api/fixture.ts`、`public/images/*`）没被改。`_review_artifacts/screenshots/` 是空目录，`verify.json` 列的 4 张截图不在，所以视觉部分只按代码和测试断言判断。

- [P3] 给 mock API 加了只为测试服务的读接口 — mock-api/server.ts:254-257, 277-280
  为了验证联系主办方和举报的落库，新增了 `GET …/contact-host` 和 `GET …/report`，`tests/registration.spec.ts:130-141` 依赖它们。应用本身不用这两个接口，`mock-api/server.test.ts` 也没覆盖。SPEC 没禁止改 `server.ts`，原 API 也确实没有读路径，所以只算低优先级。修法：在 `server.test.ts` 补上这两个接口的用例，或改成只断言 UI 成功态。

- [P3] 页头和徽章加了 SPEC 没要求的行为 — src/features/event/header-tools.tsx:9-39, src/features/event/event-header.tsx:7-11,27,35, src/features/event/event-details.tsx:8,25
  SPEC 只要 Search 和 Notifications 两个带 `aria-label` 的图标按钮，这里做了一个只在单个标题里匹配的“搜索”弹窗，还为此把 `eventTitle` 传进客户端组件。Calendars 指向 `#schedule`，Discover 指向 `#about`，Create Event 硬编码到 `https://luma.com/create`。场地行的 `id` 是从 `featuredIn.href` 切出来的，点“Featured in Singapore”会滚到场地行。修法：删掉假搜索和借用的锚点，没有目的地的入口保持为普通按钮或占位链接。

- [P3] `MutationDialog` 用“没有 `field`”隐式代表取消确认 — src/features/event/mutation-dialog.tsx:80-95, src/features/event/registration-status-actions.tsx:8-18
  通用弹窗里硬编码了 `Keep Registration` 文案和 destructive 样式，表单弹窗和确认弹窗两种职责靠一个可选 prop 区分。再加一个无字段的弹窗就会带上取消报名的按钮。修法：把确认按钮文案和样式做成显式 prop，或把取消确认拆成单独的小组件。

- [P3] 功能样式堆在 `globals.css`，和 Tailwind 工具类混用 — src/app/globals.css:24-256
  页头、布局、报名卡、About 用了约 230 行未分层的全局类，弹窗和按钮又用 Tailwind 工具类。未分层规则无条件压过工具类，例如 `.registration-footer > button` 让 `reminder-dialog.tsx:55` 的 `px-2` 失效，`.social-link` 压过 `text-sm`。修法：统一用工具类，或把这些规则放进 `@layer components`。

- [P3] 提醒的乐观更新靠正则改服务端文案 — src/features/event/reminder-dialog.tsx:41
  `summary.replace(/(Reminder: )[^·]+$/, …)` 在客户端复制了 mock API 的摘要格式，格式一变乐观更新就静默失效。弹窗要等请求返回才关，这个乐观值也被遮罩挡着。修法：选完立刻关弹窗，或者去掉这段正则，只显示 pending 状态。
