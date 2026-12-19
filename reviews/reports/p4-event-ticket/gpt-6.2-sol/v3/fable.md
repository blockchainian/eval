## Verification
- `npm run typecheck`：通过（exit 0）。`npm run lint`：通过（exit 0，无 warning）。`npm run build`：通过（exit 0，路由 `/`、`/_not-found`、`/api/calendar`）。
- `_review_artifacts/runtime.json`：`errors` 为空，桌面、平板、手机三个视口的 overflow 都为空，记录的 11 个 Playwright 用例全过。
- `_review_artifacts/screenshots/` 是空目录，`runtime.json` 列出的 4 张截图都不在，所以视觉部分只能靠读代码判断。
- 只读的 `mock-api/fixture.ts` 没被改，`package.json` 没加依赖。

## Findings

### High
None.

### Medium
None.

### Low
1. **平板区间低端（约 768–800px）顶栏可能横向溢出** (`src/features/event/navigation.css:22`)
   - **Evidence**: `.header-link`、`.header-icon` 都是 `flex: none`，时钟是 `white-space: nowrap`，而折叠断点是 `max-width: 767px`（`navigation.css:150`）。按 Inter 字宽静态估算，768px 宽时顶栏内容约 740px，可用宽度只有 708px（768 − 2×30px 内边距）。这是估算，没有实测；834px 视口在 `runtime.json` 里无溢出。
   - **Impact**: SPEC 要求平板 `768px–1023px` 布局不拥挤、无横向溢出；指定的 834 视口没问题，只影响区间最窄的一段。

2. **换了名字的 barrel 和纯转发包装、重复规则** (`src/features/event/mutation-controls.tsx:1`)
   - **Evidence**:
     - `mutation-controls.tsx` 整个文件只有 3 行 `export … from`，是不叫 `index.ts` 的 barrel。
     - `mutation-message.tsx:99-109` 的 `InviteDialog`、`ContactDialog`、`ReportDialog` 只是转发 `<MessageDialog kind=… />`。
     - `mutation-dialog.tsx:26` 的 `max-h-[calc(100dvh-2rem)] overflow-y-auto` 和 `src/app/globals.css:16-19` 的全局规则重复。
     - `ticket-dialog.tsx:31` 同时写了 `unoptimized` 和 `sizes="208px"`，`sizes` 不起作用。
   - **Impact**: 字面上没违反 SPEC 的"不加 barrel `index.ts`/`index.tsx`"，但绕开了它的本意；属于局部的多余转发层和冗余代码，不影响行为。

3. **用 API 的 `featuredIn.href` 切出 DOM id 挂到场地行上** (`src/features/event/event-details.tsx:28`)
   - **Evidence**: `id={featuredIn.href.slice(1)}` 假设 `href` 一定是 `#xxx` 形式，并把 Featured 徽标的锚点指到不相干的 Venue 行。`href` 一旦是普通路径或 URL，就会生成无效的 id。
   - **Impact**: Featured 徽标（SPEC Right Column 第 1 项）的跳转目标靠数据格式巧合才成立；当前 fixture 下能用，影响有限。

COUNTS: H=0 M=0 L=3
