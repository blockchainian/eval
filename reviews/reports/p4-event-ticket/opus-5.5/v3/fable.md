三条命令在后台重跑，跑完我就出完整结论。

## Verification
- `npm run typecheck`: 通过，exit 0。`npm run lint`: 通过，exit 0，无 warning。`npm run build`: 通过，exit 0，路由为 `ƒ /`、`○ /_not-found`、`ƒ /api/calendar`。
- `_review_artifacts/runtime.json`: `errors` 为空，desktop、tablet、mobile 三个 overflow 字段都为空，记录的 16 个 Playwright 测试全过。
- `runtime.json` 列了 4 张截图，但 `_review_artifacts/screenshots/` 是空目录，所以下面的布局结论只来自静态代码。
- 只读文件 `mock-api/fixture.ts` 没被改，`package.json` 没加依赖；删掉的 `tests/smoke.spec.ts` 不在只读范围。
- 我第一次跑命令时把日志写到了工作区外的 `/tmp/p4-fable-*.log`，被别的进程覆盖后作废，上面的结果来自重跑。

## Findings

### High
None.

### Medium
1. **移动端只改了视觉顺序，DOM 和焦点顺序没跟上** (`src/app/page.tsx:39-53`)
   - **Evidence**: 两个列容器在 `< 768px` 用 `contents`，子块靠 `order-1` 到 `order-8` 排序。DOM 顺序仍是 Cover → Presented By → Hosted By → Going → Contact/Report → 标题区 → Registration → About。`tests/responsive.spec.ts:69-90` 只比较了 `boundingBox().y`。
   - **Impact**: SPEC 要求移动端按任务优先的顺序排列。键盘 Tab 和读屏会先走完订阅、主持人 X 链接、Contact/Report，才到 `<h1>` 和报名卡，焦点在页面上下跳。

2. **平板宽度下社区名被截断** (`src/features/community/components/presented-by-card.tsx:23-42`, `src/app/page.tsx:39`)
   - **Evidence**: 平板左栏是 `minmax(0,280px)`。这一行里 logo 占 44px，两个 `gap-3` 占 24px，`Subscribed` 按钮约 123px，名字加箭头只剩约 88px。`RubySG Meetups` 在 15px semibold 下约需 125px，而名字带 `truncate`。这是按字宽估算的；1440 宽度下只差几像素，无法确定。
   - **Impact**: SPEC 要求平板布局不拥挤。834×1194 下 `presentedBy.name` 会显示成省略号形式。

### Low
1. **Apple Wallet 按钮打开的是二维码弹窗** (`src/features/ticket/components/ticket-pass-dialog.tsx:33-39`)
   - **Evidence**: 第二个 `DialogTrigger` 的 `aria-label` 是 `Add to Apple Wallet`，却和 QR 按钮共用同一个 `Dialog`。
   - **Impact**: 按钮名称和实际行为不符，Screen 2 也多了一个 SPEC 没要求的入口。

2. **顶栏的时钟和搜索在小屏直接消失** (`src/features/navigation/components/site-header.tsx:55`, `:71`)
   - **Evidence**: `viewer.clockDisplay` 用 `hidden lg:inline`，834 宽度下不显示。Search 按钮用 `max-md:hidden`，移动菜单 `mobile-nav-menu.tsx:27-43` 里也没有它。
   - **Impact**: SPEC 的顶栏右侧列了时钟和 Search；平板看不到时钟，移动端没有搜索入口。

3. **错误页的 Try Again 不会重新取数** (`src/app/error.tsx:5-10`)
   - **Evidence**: 按钮调的是 `reset()`。Next 16.5 文档 `node_modules/next/dist/docs/app/api-reference/file-conventions/error.md:157` 写明 `reset()` 只重渲染、不重新请求，多数情况应该用 `retry()`。
   - **Impact**: 接口取数失败后点 Try Again 很可能还是同一个错误页，要手动刷新。

4. **移动菜单项间距只有 4px** (`src/features/navigation/components/mobile-nav-menu.tsx:25`)
   - **Evidence**: `Menu.Popup` 用 `gap-1`，Events、Calendars、Discover 三项高 44px，但彼此只隔 4px。
   - **Impact**: SPEC 要求 `< 768px` 时相邻控件间距至少 8px。

COUNTS: H=0 M=2 L=4
