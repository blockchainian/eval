## Verification
- `npm run typecheck`：通过，exit 0。
- `npm run lint`：通过，exit 0，无 warning。
- `npm run build`：通过，exit 0（Next.js 16.5.1；`/` 和 `/api/calendar` 都是动态路由）。
- `runtime.json`：`build_ok: true`；`/` 返回 200 `text/html`，`/api/calendar` 返回 200 `text/calendar`；`page_errors` 为空，没有 hydration 错误；console 只有浏览器扩展的 warning，和应用无关；三个视口都没有横向溢出，`brokenImages` 为空；`qr_modal_opened: true`。
- 只读文件 `mock-api/fixture.ts` 未改动，`package.json` 未改动，没有新增依赖或图片，`src/features/`、`src/components/` 下没有 barrel 文件。

## Findings

### High
None.

### Medium
1. **移动端视觉顺序和 DOM/焦点顺序不一致** (`src/features/event/responsive.css:24`)
   - **Evidence**: `page.tsx:27-39` 的 DOM 顺序是 `.rail`（封面 + `<aside>`）在前、`.details` 在后。移动端只靠 `responsive.css:24-28` 的 `.rail, .details { display: contents }` 加 `aside { order: 1 }` 把 `<aside>` 挪到视觉末尾。Tab 和读屏顺序仍然是：顶栏 → Presented By / Subscribe / 地球链接 / X / Contact / Report → 再跳回上方的 Featured 徽章、场地链接和报名卡片。
   - **Impact**: SPEC 要求移动端是 task-first 的纵向流（Cover → 标题 → Registration → About → Presented By…）。键盘和读屏用户实际拿到的顺序相反，焦点会在页面底部和顶部之间跳（WCAG 1.3.2 / 2.4.3）。桌面端放大到窄视口时同样触发，不阻断操作。

### Low
1. **Create Event 和 Apple Wallet 是永久禁用的占位按钮** (`src/features/event/navigation.tsx:27`)
   - **Evidence**: `navigation.tsx:27` 是 `<button disabled className="create" title="Event creation unavailable">`，`registration.tsx:55` 是 `<button className="control icon" disabled aria-label="Apple Wallet">`。CSS 只有 `button:disabled { cursor: not-allowed }`（`event.css:10`），没有禁用态样式，截图里两个按钮看起来和可用按钮一样。
   - **Impact**: SPEC 列出的这两个控件不可聚焦、不可操作，外观却像可用，容易误导。

2. **<1024px 时顶栏丢掉 SPEC 要求的内容** (`src/features/event/responsive.css:5`)
   - **Evidence**: 平板断点 `.clock { display: none }`（`responsive.css:5`）。移动端 `.topbar .clock, .topbar .create { display: none }`（`responsive.css:16`），而 `#menu` 弹层里只有 Events / Calendars / Discover。`tablet-834x1194.png` 和 `mobile-390x844.png` 都看不到时钟。
   - **Impact**: 顶栏右侧的 `viewer.clockDisplay` 在平板和手机上不显示，Create Event 在手机上既不在顶栏也没收进菜单。

3. **移动端 About 里的链接撑高所在行，行距不均** (`src/features/event/responsive.css:40`)
   - **Evidence**: `.about a { display: inline-flex; align-items: center; min-height: 44px }`。`mobile-390x844.png` 中含 "The One Person Framework" 的那一行上下间距约 35px，其余行约 25px。`inline-flex` 还让链接变成不可断行的整体。
   - **Impact**: About 正文排版节奏不一致，长链接文字无法随段落换行。

4. **移动端取消链接和下方提醒行的点击间距不足 8px** (`src/features/event/responsive.css:38`)
   - **Evidence**: `.cancel-link` 有 `min-height: 44px` 和 `margin: -10px 0`，点击区向下溢出行框 10px。容器查询下 `.card-body` 的底部内边距只有 16px（`registration.css:113`），紧接着就是整行可点的 `.ready`。按 CSS 算出间距约 6px，和 `mobile-390x844.png` 的估量一致。
   - **Impact**: 不满足 `< 768px` 时相邻控件间距 `>= 8px` 的要求，差约 2px。

5. **三个客户端组件没处理 Server Action 调用本身抛错** (`src/features/event/subscribe.tsx:14`)
   - **Evidence**: `Subscribe.toggle`（`subscribe.tsx:14-18`）、`ChangeRegistration.changeStatus`（`preferences.tsx:14-17`）和 `Reminder.select`（`preferences.tsx:56-63`）都在 `startTransition` 里直接 `await mutateEvent(...)`，没有 `try/catch`。只有 `MessageForm`（`message-dialog.tsx:58-68`）处理了。项目里没有 `error.tsx`。
   - **Impact**: 网络或传输层失败时，异常会冒到 Next 默认错误页，而不是显示组件里已有的 `role="alert"` 提示。属于防御性边界情况。

6. **按钮和关闭按钮的样式有三套并行实现** (`src/features/event/message-dialog.tsx:41`)
   - **Evidence**: 主按钮样式同时存在于 `.control.primary`（`registration.css:52-73`）、`message-dialog.tsx:41-44` 的 `inputStyle` / `buttonStyle` 字符串，以及模板的 `buttonVariants`。`registration.tsx:51` 的 `buttonVariants({className: 'control primary'})` 输出的 utility 基本全被未分层的 `.control` 覆盖。关闭按钮同样有 `.close` 类（`registration.css:95`）和 `message-dialog.tsx:116` 的内联 Tailwind 两套。
   - **Impact**: 同一种控件重复定义，改样式要同步多处。属于可避免的小重复。

7. **`mutateEvent` 的调用端没有类型约束** (`src/features/event/actions.ts:37`)
   - **Evidence**: 所有写操作都走 `mutateEvent(input: unknown)`。`message-dialog.tsx:59` 用计算键 `{ type: kind, [field]: value }` 拼 payload，`forms[kind].field` 的字符串和 Zod schema 的键只靠约定对齐。
   - **Impact**: schema 的键或 `type` 改名时编译器不会报错，只会在运行时变成校验失败。行为目前正确，属于内部类型安全缺口。

8. **取消报名成功后焦点丢失，也没有状态播报** (`src/features/event/registration.tsx:47`)
   - **Evidence**: 这条是静态推断，没有运行验证。取消成功后 `registration.tsx:47-69` 切到 cancelled 分支，带着打开中 Dialog 和触发按钮的 `<ChangeRegistration going />` 整个卸载（`preferences.tsx:32-44`）。Base UI 没有可归还焦点的触发器，`Registration Canceled` 标题也不在 live region 里。
   - **Impact**: 键盘和读屏用户在取消后焦点落回 `<body>`，得不到状态变化的提示。不阻断操作。

COUNTS: H=0 M=1 L=8
