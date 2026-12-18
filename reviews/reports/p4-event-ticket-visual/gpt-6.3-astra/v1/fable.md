## Verification
- `npm run typecheck`: 通过（exit 0）。`npm run lint`: 通过（exit 0，无 warning）。`npm run build`: 通过（Next.js 16.5.1，路由 `/`、`/_not-found`、`/api/calendar`）。
- `runtime.json`：`build_ok: true`；`/` 和 `/api/calendar` 都是 200（后者 `text/calendar`）；`page_errors` 为空；console 只有浏览器扩展的 warning；三个视口都没有横向溢出和坏图；`qr_modal_opened: true`。
- 截图对比：`desktop-1440x900.png` 对 `screen-1-event-detail.png`，`desktop-qr-modal-1440x900.png` 对 `screen-2-ticket-modal.png`；平板和手机没有参考图，按 `SPEC.md` 和 CSS 静态核对。
- 只读文件：`mock-api/fixture.ts`、`package.json`、`src/lib/api/client.ts`、`src/components/ui/*` 都在 `unchanged_template_files`，没加依赖，`src/features/` 下没有 barrel 文件。
- 偏离规则的地方：除三条命令外，我还跑了一次 `find` 列文件，并把 typecheck 输出重定向到工作区里的一个临时日志，读完已删除；源码、测试、资源和配置没动。

## Findings

### High
None.

### Medium
1. **所有 `next/image` 都加了 `unoptimized`** (`src/app/page.tsx:22`)
   - **Evidence**: 8 处 `<Image>` 全带 `unoptimized`：`page.tsx:22`（首屏封面）、`registration.tsx:18,44`、`navigation.tsx:26`、`community.tsx:18,28,36`、`details.tsx:11`。候选人自己在 `next.config.ts:5-7` 加的 `images.formats: ['image/avif','image/webp']` 因此成了无效配置。
   - **Impact**: `SPEC.md` 的 "Media & Core Web Vitals" 要求用 `next/image` 渲染位图。现在它退化成普通 `<img>`：没有 srcset、不缩放、不转格式，24px 的头像和 330px 的封面都直接下发原始 PNG。功能和 CLS 不受影响。

2. **手机端 DOM 顺序和视觉顺序不一致** (`src/features/event/event.css:191`)
   - **Evidence**: DOM 顺序是封面 → `<aside>` 社区/主办/参加者/联系举报 → 标题/报名卡/简介（`page.tsx:20-30`）。`<768px` 时只靠 `.left-column { display: contents }` 加 `aside { order: 1 }`（`event.css:191-193`）把社区区块挪到最下面。
   - **Impact**: `SPEC.md` 要求的任务优先顺序只在视觉上成立。键盘 Tab 和读屏会先走完页面底部的社区链接、Subscribe、Contact/Report，再跳回上面的 `h1`、Add to Calendar、二维码按钮。不阻断操作，但违反焦点顺序和有意义的阅读顺序。

### Low
1. **报名卡的字重和颜色与参考图有细微差别** (`src/features/event/registration.css:20`)
   - **Evidence**: 参考图里 "A confirmation email has been sent to alexsmith.mobbin+1@gmail.com." 是一行，`desktop-1440x900.png` 里折成两行，卡片高约 325px，参考约 299px。"About Event" 最后一段的换行位置也不同。倒计时用 `#ad480c`，比参考的亮橙色深；"Contact the Host / Report Event" 和 "Get Ready for the Event" 比参考的浅灰深（`event.css:4`、`registration.css:18,57`）。
   - **Impact**: 对 `screen-1-event-detail.png` 的细微排版和色调偏差；整体布局、层级和组件结构一致。

2. **票面弹窗外圈有一圈焦点描边** (`src/app/globals.css:31`)
   - **Evidence**: 全局未分层的 `:focus-visible { outline: 2px solid #315d91; outline-offset: 3px }` 盖掉了 `dialog.tsx` 弹层的 `outline-none`。票面弹窗里没有可聚焦元素，焦点落在弹层本身，`desktop-qr-modal-1440x900.png` 里整张票外面有一圈蓝框，`screen-2-ticket-modal.png` 没有。
   - **Impact**: 对参考图 2 的细微视觉偏差；弹窗尺寸、位置、二维码、虚线分隔、Name/Email 排版都对得上。

3. **手机端行内 44px 点击区把行距撑得不均匀** (`src/features/event/event.css:184`)
   - **Evidence**: `.event :is(button, a) { min-height: 44px }` 加上 `.about a { display: inline-flex }`（`event.css:196`）和 `.change-registration button { display: inline-block }`（`registration.css:108`）。`mobile-390x844.png` 里 "of Rails as The One Person Framework by" 那一行上下间距约 34px，其他行 24px；"canceling your registration." 那一行也被撑开。行内链接还因此不能跨行折断。
   - **Impact**: 手机端正文节奏不齐，属于小的视觉瑕疵；点击区要求本身满足。

4. **顶栏的操作是摆设，导航链接行为和名字不符** (`src/features/event/navigation.tsx:10`)
   - **Evidence**: "Calendars" 是 `<a href="/api/calendar" download>`，点了会下载本活动的 `.ics`；"Discover" 指向 `#community`（`navigation.tsx:10-11`）。"Create Event" 是 `<b>`，Search 和 Bell 是只带 `aria-label`、没有 role、不可聚焦的裸 `<svg>`（`navigation.tsx:23-25`）。手机端它们被 `display: none` 直接藏掉，没进菜单（`event.css:170`）。
   - **Impact**: 参考图里看着像控件的东西不可操作，而且语义不完整；主导航点 "Calendars" 触发文件下载会让人意外。`SPEC.md` 没规定这些控件的行为，所以算低。

5. **全局裸选择器和三套样式混用** (`src/features/event/event.css:59`)
   - **Evidence**: `event.css` 和 `registration.css` 是从 `page.tsx:7` 引入的全局样式，里面有裸元素选择器 `h1 {…}`（`event.css:59`）、`aside {…}`（`event.css:106`），还有 `[role="alert"]`（`globals.css:32`）和 `.control`、`.pass`、`.tile`、`.actions` 这类通用类名。`registration.tsx:52` 先套 `buttonVariants({ variant: 'secondary' })`，再靠未分层的 `.control`（`registration.css:29-41`）把高度、内边距、底色、字色几乎全部覆盖。同一个 feature 里同时用了全局 CSS、CSS Module（`message-dialog.module.css`）和 Tailwind 工具类（`preferences.tsx:60,70,93`）。
   - **Impact**: 样式会漏到以后新增的任何 `h1`/`aside`，覆盖关系依赖层叠顺序；属于局部可维护性问题，不影响当前行为。

COUNTS: H=0 M=2 L=5
