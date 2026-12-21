## Verification
- `npm run typecheck`:通过(exit 0)。`npm run lint`:通过(exit 0)。`npm run build`:通过(exit 0),路由为 `ƒ /`、`○ /_not-found`、`ƒ /api/calendar`。
- `_review_artifacts/runtime.json`:`errors` 为空,桌面、平板、手机三个视口都没有横向溢出,记录的 `npm test` 8 个 Playwright 用例全过。
- `_review_artifacts/screenshots/` 是空目录,`runtime.json` 里列的 4 张截图都不在,所以没法做参考图和渲染图的逐区对比。视觉部分只能拿两张参考图对照 `globals.css` 和组件标记静态核对:928px 双栏(330 + 566)、52px 页头、票据弹窗 340px 宽且距顶 15dvh、QR 区虚线框这些尺寸都对得上,没发现结构性偏差。
- `mock-api/fixture.ts` 没被改动;SPEC 没有指定其他只读文件。
- 我跑 typecheck 时误把日志写进了工作区(`.next-review-typecheck.log`),已经删掉,`git status` 是干净的。

## Findings

### High
None.

### Medium
None.

### Low
1. **两个按钮都符合 SPEC 对 QR 按钮的命名约定** (`src/features/event/ticket-dialog.tsx:14`)
   - **Evidence**: 同一个 `Dialog` 里放了两个 `DialogTrigger`:`aria-label="Show Ticket QR Code"`(第 14 行)和 Apple Wallet 按钮 `aria-label="Open Ticket Pass"`(第 17 行)。两个都含 `ticket`,都打开同一个弹窗。
   - **Impact**: SPEC 用“`aria-label` 含 `QR` 或 `ticket` 的 QR 图标按钮”来标识触发器,现在报名卡片里有两个匹配项。按这个约定定位(比如 `getByRole('button', { name: /qr|ticket/i })`)会命中两个元素;读屏用户也会听到两个作用相同的票据按钮。

2. **改了 mock API 服务,加了只给测试用的读取端点** (`mock-api/server.ts:254`)
   - **Evidence**: 新增 `GET /api/events/:slug/contact-host`(254–257 行)和 `GET /api/events/:slug/report`(277–280 行)。`tests/event.spec.ts:140-149` 靠这两个端点断言留言和举报已落库。
   - **Impact**: SPEC 要求使用提供的本地 mock API。候选为了让自己的测试能验证,扩了后端契约,这套 E2E 在原版 mock API 上会 404 失败。

3. **把本机沙箱的绕行办法写死进了项目配置** (`playwright.config.ts:14`)
   - **Evidence**: 三处都按 `process.platform === 'darwin'` 分支:
     - `playwright.config.ts:14-15` 给 Chromium 加 `--single-process`。
     - `tests/browser.ts:3-14` 为此改成每个用例重新启动一次浏览器。
     - `scripts/dev.mjs:3-6` 把开发服务器换成 `next dev --webpack` 并开 `WATCHPACK_POLLING`。
   - **Impact**: 所有 macOS 开发者都会用 Chromium 不受支持的单进程模式跑 E2E,开发时的打包器(webpack)也和 `next build`(Turbopack)不一致。这是和 SPEC 无关的环境特例,属于维护性问题,目前不影响功能。

4. **`buttonVariants` 的变体样式被全局类整体覆盖** (`src/app/globals.css:117`)
   - **Evidence**: 四处用 `buttonVariants({ variant: 'secondary', size: 'sm' | 'icon', className: 'event-control' })`:`registration-card.tsx:34`、`message-dialog.tsx:31`、`ticket-dialog.tsx:10`、`subscription-toggle.tsx:16`。`.event-control`(`globals.css:117-127`)又把高度、圆角、间距、背景、文字色、字号、字重和 hover 全部重写了一遍。
   - **Impact**: 同一个控件的外观有两处来源,变体里的值基本成了死样式。改 `button.tsx` 的 `secondary`/`sm` 不会生效,属于局部的重复和维护负担。

COUNTS: H=0 M=0 L=4
