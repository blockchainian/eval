## Verification
- `npm run typecheck`：通过（exit 0）。`npm run lint`：通过（exit 0，无警告）。`npm run build`：通过（exit 0，`/` 和 `/api/calendar` 均为动态路由）。
- `runtime.json`：`build_ok: true`；`/` 返回 200 HTML，`/api/calendar` 返回 200 `text/calendar`；`page_errors` 为空，无 hydration 错误；控制台只有浏览器扩展 `contentscript.js` 的警告，与应用无关；1440、834、390 三个视口都没有横向溢出，也没有坏图；`qr_modal_opened: true`。
- `manifest.json`：`mock-api/fixture.ts` 未改动，`package.json` 未新增依赖，没有删除模板文件。

## Findings

### High
None.

### Medium
None.

### Low
1. **移动端用 `inline-flex` 加 `min-height: 44px` 撑行内链接，段落行距不齐** (`src/app/globals.css:682`)
   - **Evidence**: `globals.css:682` 的 `.text-control` 和 `globals.css:686` 的 `.about-copy a` 在 `<768px` 下都变成 44px 高的行内盒。`mobile-390x844.png` 里，“No longer able to attend? … canceling your registration.” 两行间距约 31px；About 里带 “The One Person Framework” 链接的那段行距约 34px，相邻段落约 23px。
   - **Impact**: 触控目标达标，但破坏了 SPEC 的 “clear typographic hierarchy”，正文节奏不一致，属于轻微视觉问题。

2. **平板区间下限（约 768–793px）头部右侧控件挤出内边距** (`src/app/globals.css:43`)
   - **Evidence**: 这条是静态推算，产物里没有 768px 的截图。`.header-inner` 的内边距是 `clamp(20px, 3.35vw, 48px)`，子项都不可收缩（`white-space: nowrap`、`flex: none`）。按 `tablet-834x1194.png` 量，左簇约 356px，右簇约 369px，加 16px 间距共需约 741px；768px 宽时内容区只有约 716px，右簇向右溢出约 25px，头像离视口右边约 1px。
   - **Impact**: SPEC 要求 Tablet `768px–1023px` “without cramped controls”；常见的 768 宽竖屏下头部左右留白明显不对称，但不产生横向滚动。

3. **移动菜单不能点外面关闭，从菜单里打开 Create Event 后菜单仍开着** (`src/features/event/header-controls.tsx:66`)
   - **Evidence**: 菜单是原生 `<details>`，`close()` 只在点三个锚点链接和按 Escape 时调用（`header-controls.tsx:76-86`）；第 87 行的 `<CreateEvent mobile />` 没有接 `close`，也没有任何外部点击或失焦处理。
   - **Impact**: SPEC 要求次级导航折叠进 “accessible menu”；浮层会一直盖在封面上，直到再点一次汉堡按钮，属于轻微交互缺陷。

4. **七种写操作塞进一个入参为 `unknown` 的 `updateEvent`，调用处没有类型约束** (`src/features/event/actions.ts:26`)
   - **Evidence**: `updateEvent(input: unknown)` 用 `kind` 判别联合加 `switch` 分发订阅、取消、恢复、提醒、邀请、联系、举报。调用方直接传对象字面量（`message-dialog.tsx:42-47`、`registration-controls.tsx:16`、`reminder-dialog.tsx:27`、`subscription-toggle.tsx:18`），`kind` 或字段名写错也能通过编译，只会在运行时变成一条校验错误。
   - **Impact**: SPEC 的 Zod 校验、`'use server'`、`revalidatePath('/')` 都满足，行为正确；问题是内部类型安全缺口和不相关职责被合并。

5. **绕开模板 `Button`，另写一套按钮样式，`buttonVariants()` 只是挂名** (`src/features/event/registration-card.tsx:44`)
   - **Evidence**: 所有按钮都是原生 `<button>` 加全局类 `.event-button`、`.primary-button`、`.danger-button`、`.icon-control`（`globals.css:108-117`、`383-405`），与 `src/components/ui/button.tsx` 的 default、secondary、destructive、icon 变体重复，`Button` 组件全程未用。唯一一处 `buttonVariants()` 用在 Add to Calendar 链接上，它的背景、内边距、圆角、字号都被未分层的 `.event-button.primary-button` 覆盖；同一行的 `calendar-button` 类没有对应样式。
   - **Impact**: 按钮样式有两个来源，SPEC 的 “style links directly with `buttonVariants()`” 只在形式上满足；不影响功能。

6. **提醒摘要的乐观更新靠对 API 文案做字符串替换** (`src/features/event/reminder-dialog.tsx:18`)
   - **Evidence**: `readiness.summary.replace(readiness.reminderChannel, optimistic)` 假设 `summary` 里恰好含渠道字面量且第一次出现就是它。当前 mock 的格式 `Profile Complete · Reminder: ${channel}` 下能工作；格式一变，要么没有乐观反馈，要么替换错位置。
   - **Impact**: SPEC 要求 reminder 更新用 `useOptimistic` 给即时反馈；现在的实现依赖文案格式，属于次要的防御性问题。

COUNTS: H=0 M=0 L=6
