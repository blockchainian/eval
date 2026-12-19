**结论：实现基本符合 SPEC，没发现 P0–P2 问题，只有 6 条 P3。** 我没有运行任何东西，结论全部来自 `verify.json` 和静态读代码。

验证结果（`_review_artifacts/verify.json`）：
- `typecheck`、`lint`、`build`、`test` 的 exit_code 都是 0。
- Playwright 13 passed (8.8s)。
- 运行时 errors 为空，desktop / tablet / mobile 的 overflow 字段都为空。
- `screenshots/` 目录是空的，`verify.json` 里列的 4 张图都不在，所以视觉效果没法看图确认。
- 只读文件 `SPEC.md`、`mock-api/fixture.ts`、`public/images/*` 没被改动。

发现：

- [P3] 封面主图关掉了图片优化 — src/app/page.tsx:34-42
  封面用了 `next/image`，有明确宽高和 `preload`，字面上满足要求。但加了 `unoptimized`，所有视口都直接下载 126 KB 的原始 PNG，没有 srcset，也用不上 `next.config.ts` 里配的 AVIF/WebP。修法：去掉 `unoptimized`，加 `sizes="(min-width:1024px) 330px, (min-width:768px) 380px, 100vw"`，可再加 `fetchPriority="high"`。二维码那张保留 `unoptimized` 没问题。

- [P3] 为了测试给 mock API 加了后门接口，并改了 Playwright 启动方式 — mock-api/server.ts:107-110, playwright.config.ts:21-22, tests/event.spec.ts:212-218
  Contact / Report 的持久化断言依赖新增的 `GET /api/test/messages`（`E2E=1` 才开）。换回模板原版 mock API 时这两条用例会 404。`reuseExistingServer` 被改成 `false`，本地已经开着 dev 服务时 `npm test` 很可能直接因端口被占而失败。修法：把只读接口放进测试专用的启动包装，或者只断言界面成功状态加接口 201，并恢复 `reuseExistingServer: !process.env.CI`。

- [P3] About Event 的分割线位置和 SPEC 不一致 — src/features/event/event.css:233-241
  SPEC 写的是 “Top divider, `about.heading`, blocks”，Hosted By 和 Going 也都是上边线。这里是标题下面画线，区块顶部没有线。修法：把 `border-bottom` 换成 `.about` 的 `border-top` 加 `padding-top`。

- [P3] 平板宽度下看不到 `viewer.clockDisplay` — src/features/event/header.tsx:44-47,60-66, src/features/event/header-popup.tsx:32
  时钟在顶栏是 `hidden lg:block`，而装着时钟的 Menu 弹层在 `md` 以上被隐藏。所以 768–1023px 之间时钟哪里都不显示，SPEC 要求顶栏右侧有它。修法：改成 `md:block`，834px 宽度放得下。

- [P3] 导航项写死跳到第三方站点 — src/features/event/header.tsx:14-21,28
  Calendars、Discover、Create Event 直接链接到 `https://luma.com/...`，在当前标签页离开应用。这些地址 SPEC 和 fixture 里都没有。修法：改成站内占位路由或不跳转的按钮。

- [P3] 功能样式表里写了全局元素选择器，压过 Tailwind 工具类 — src/features/event/event.css:1-38,254-270,313-319
  `event.css` 是不分层引入的，里面有 `body`、`button, a`、`strong, h2`、`input`、`[role='alert']`、`[data-slot='dialog-content']` 这类全局规则，优先级高于所有工具类。结果只能用 `!` 硬压（src/features/event/preferences.tsx:24 的 `rounded-full!`，header-popup.tsx:32 的 `md:hidden!`），共享的 `Button` / `Dialog` 也被这个功能模块悄悄改了样式；ticket-pass.tsx:25 还重复写了一遍弹层的 max-height 和 overflow。修法：放进 `@layer components` 并限定在 `.event-layout` / `.topbar` 下，全局基础样式挪回 `globals.css`。
