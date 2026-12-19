**总体结论**：实现基本达标，功能、数据接线、架构和测试都对得上 `SPEC.md`，没有 P0/P1；主要问题是参考图里的几个可见控件没做。只读文件（`SPEC.md`、`mock-api/fixture.ts`、`reference/*`、`public/images/*`）未被改动。

**验证结果**（来自 `_review_artifacts/verify.json`）：
- `typecheck` exit 0，`lint` exit 0，`build` exit 0。
- `test` exit 0，Playwright `13 passed (8.1s)`。
- runtime `errors: []`，desktop/tablet/mobile 三个 overflow 字段都是空字符串。
- `_review_artifacts/screenshots/` 是空目录，`verify.json` 列出的 4 张截图都不在。所以视觉部分只能拿样式和标记对照两张参考图，没法看渲染结果。

**发现**

- [P2] 参考图里的可见控件缺失 — src/features/event/site-header.tsx:15-29, src/features/event/registration.tsx:30-38
  - 头部右侧少了 `Create Event`、搜索和通知铃铛，只剩时钟和头像。
  - 左上角标志做成了带底色方块的票券图标，参考图是无底色的星形标志。
  - 报名卡片的操作行少了 QR 按钮旁的 Apple Wallet 按钮，`public/images/apple-wallet.svg` 全仓库没被引用。
  - 票券弹窗多了一个参考图没有的关闭按钮（src/features/event/ticket-dialog.tsx:20）。
  - 修法：补齐这几个控件，钱包按钮用现成的 SVG；弹窗关闭按钮改成视觉隐藏或去掉，Escape 已经能关。
  - 文字颜色比参考图深是为了满足 AA 对比度，不算问题。

- [P3] 取消后不刷新直接恢复的路径没测到 — tests/event.spec.ts:173-181, src/features/event/registration-status.tsx:30-42
  - 取消成功后没有先关弹窗，整棵树被 `revalidatePath` 换成已取消状态，弹窗在打开状态下被卸载，触发按钮也没了。
  - 测试在点 **Register Again** 前先 `page.reload()`，所以同一页面内的焦点归还和后续可点击性没人验证。
  - 修法：成功后先受控关闭弹窗，再补一条不刷新的断言。

- [P3] 测试依赖改过的 mock API — mock-api/server.ts:254-257, 277-280, tests/event.spec.ts:153-160
  - 为了断言联系主办方和举报的持久化，给 mock 服务加了两个只读 `GET` 端点。
  - 换回原版 `server.ts` 这两条测试会 404，`mock-api/server.test.ts` 也没覆盖新端点。
  - 修法：改用原有接口可观察的结果来断言，或者给新端点补 API 测试。

- [P3] 规格外的开发和测试工具改动 — scripts/dev.mjs:9-15, playwright.config.ts:21-27
  - `npm run dev` 被改成 `next dev --webpack` 并默认开 `WATCHPACK_POLLING`，和 `dev:web` 的 `next dev` 不一致，规格没要求。
  - Playwright 的 `webServer` 把 `npm run build` 塞进 60 秒启动超时，又设了 `reuseExistingServer: false`；机器慢或 3000/4010 端口已被占时 `npm test` 会直接失败。
  - 修法：还原 dev 脚本，把构建挪出 `webServer` 或放宽超时。

- [P3] 提醒渠道的乐观更新靠改写 API 文案 — src/features/event/reminder-dialog.tsx:42-44
  - 用 `endsWith` 加 `slice` 把 `readiness.summary` 的结尾换成乐观值；接口文案格式一变，乐观更新就悄悄失效。
  - 弹窗要等服务端返回才关，这个乐观值实际只在遮罩后面显示。
  - 修法：点保存后立即关弹窗，摘要里的渠道直接用乐观的 `reminderChannel` 渲染。

- [P3] 移动端菜单不会自动收起，导航目标是占位锚点 — src/features/event/site-header.tsx:5-13, 24-27, src/features/event/community.tsx:13
  - `<details>` 菜单点链接、点外面或按 Escape 都不会关，跳到页内锚点后浮层还盖在内容上。
  - `Events`、`Calendars`、`Discover` 指向 `#event`、`#schedule`、`#about`。
  - 接口给的 `#featured-singapore` 是靠把 id 挂在社区侧栏上凑出来的，点 "Featured in Singapore" 会跳到侧栏。
  - 修法：点链接或按 Escape 后收起菜单，占位链接别指向不相关的区块。

- [P3] 全局样式盖掉了 starter 的按钮变体 — src/app/globals.css:94-95, 129, src/features/event/ticket-dialog.tsx:16
  - 全部样式写在一份 240 行的未分层全局 CSS 里，`.registration-action`、`.ticket-trigger`、`.subscribe-button` 靠层级优先级压过 `buttonVariants` 的尺寸和颜色。
  - 传进去的 `size: 'icon'`（`size-9`）实际不生效，以后在这些元素上用工具类覆盖也不会生效。
  - 修法：给 `buttonVariants` 加一个对应尺寸的变体，或者把这些规则放进 `@layer components`。
