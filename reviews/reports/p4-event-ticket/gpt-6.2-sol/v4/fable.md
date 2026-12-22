## Verification
- `npm run typecheck`: 通过 (exit 0)。`npm run lint`: 通过 (exit 0，无 warning)。`npm run build`: 通过 (exit 0，路由 `/`、`/_not-found`、`/api/calendar`)。
- `runtime.json`: `ok: true`，`consoleErrors`、`pageErrors`、`failedRequests` 均为空，无 hydration 错误；desktop 1440、tablet 834、mobile 390 的 `hasOverflow` 均为 false；`modalOpened: true`。
- 只读约束：`mock-api/fixture.ts` 和 `public/images/*` 都在 `unchanged_template_files`，`package.json` 未改，无新增依赖。
- 截图核对：桌面两栏 330px + 约 582px，报名卡在 900px 首屏内；移动端顺序符合 SPEC；票据弹窗结构符合 Screen 2。

## Findings

### High
None.

### Medium
1. **Search / Notifications / 移动菜单用 `<details><summary>` 实现，不是按钮** (`src/features/event/event-navigation.tsx:49`)
   - **Evidence**: `:31-34`、`:49-55`、`:56-61` 都是 `<summary aria-label="…">` 套 `buttonVariants` 样式，没有 button 角色。候选自己的测试只能用 `getByLabel('Menu')` 定位 (`tests/event-detail.spec.ts:89`)。三个浮层不能用 Escape 或点外部关闭，Search 和 Notifications 可同时展开并重叠（都是 `absolute right-0 top-full`）。Search 表单还硬编码提交到外部站点 `https://luma.com/discover` (`:51`)。
   - **Impact**: 违反 SPEC "Search and Notifications icon buttons (with `aria-label`)"。键盘和读屏仍能操作，属于语义和交互反馈受损，不阻断流程。

### Low
1. **平板宽度下 `viewer.clockDisplay` 被隐藏** (`src/features/event/event-navigation.tsx:47`)
   - **Evidence**: `hidden … lg:inline`，`tablet-834x1194.png` 顶栏右侧没有时钟。
   - **Impact**: SPEC 顶栏右侧要求显示 `viewer.clockDisplay`，只允许移动端折叠次级导航；768–1023px 少了一项 API 数据。

2. **导航占位链接指向误导性目标** (`src/features/event/event-navigation.tsx:10`)
   - **Evidence**: `Calendars` 指向 `/api/calendar`，点击直接下载 `.ics`。`Discover` 指向 `#featured-singapore`，而这个 id 被挂在社区侧栏 `<aside>` 上 (`src/features/event/event-community.tsx:9`)，Featured 徽章也因此跳到无关区块。
   - **Impact**: 导航项行为和标签不符，属于轻微 UX 问题。

3. **左栏封面和 Presented By 的间距随右栏高度被拉大** (`src/app/page.tsx:20`)
   - **Evidence**: 右栏 `md:row-span-2` 跨两个 auto 行，多出的高度被平分到两行。`desktop-1440x900.png` 里封面底到 "Presented by" 约 70px（设定 gap 40px），平板截图同样。`about.blocks` 越长间距越大。
   - **Impact**: SPEC 左栏应是连续堆叠（Cover → Presented By → …）；当前数据下只是轻微视觉偏差。

4. **移动端用行内块撑 44px 点击区，导致正文行距不齐** (`src/features/event/event-overview.tsx:55`)
   - **Evidence**: About 链接用 `max-md:inline-block max-md:min-h-11`，取消链接用 `inline-flex … max-md:min-h-11` (`src/features/event/registration-controls.tsx:127`)。`mobile-390x844.png` 里含链接的段落行距明显大于其他段落，"canceling your registration." 整体掉到下一行并留出大空隙。
   - **Impact**: 移动端排版层级受损，属于轻微视觉问题。

5. **Server Action 返回 UI 不用的原始 API 结果，测试靠嗅探 Next 内部响应体断言持久化** (`src/features/event/event-actions.ts:20`)
   - **Evidence**: `mutate` 返回 `{ ok, result }`，客户端只读 `ok` 和 `error`。`tests/event-mutations.spec.ts:85-92` 拦截 POST 到页面 URL 的 action 响应文本，匹配 `msg_1` / `rpt_1`。
   - **Impact**: 多余的返回数据，加上测试和框架线格式耦合，是可维护性小问题。

6. **`playwright.config.ts` 自造浏览器查找，`webServer` 超时偏紧** (`playwright.config.ts:8`)
   - **Evidence**: `findLocalHeadlessShell()` (`:8-28`) 手写平台和架构路径拼接，重复了 Playwright 自带的浏览器解析。`webServer.command` 是 `npm run build && npm run dev -- --production`，`timeout` 只有 60s (`:49-52`)；本次评审的 `next build` 编译用了 3.8 分钟。
   - **Impact**: 局部不必要的复杂度；冷启动或机器较慢时 `npm test` 可能超时，影响 Quality Gate 的稳定性。

COUNTS: H=0 M=1 L=6
