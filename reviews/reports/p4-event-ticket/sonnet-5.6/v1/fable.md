## Verification
- `npm run typecheck`：通过（exit 0）。`npm run lint`：通过（exit 0，无 warning）。`npm run build`：通过（exit 0，Next.js 16.5.1，路由 `/` 和 `/api/calendar` 为动态，无告警）。
- `runtime.json`：`ok: true`，路由 `/` 正常，`consoleErrors`、`pageErrors`、`failedRequests`、`hydrationErrors` 全为空，`modalOpened: true`。三个视口（1512×945、768×1024、390×844）都没有横向溢出。
- 预采集视口不是 SPEC 的 1440×900 和 834×1194，这两个尺寸靠静态代码推断。
- 只读约束：`mock-api/fixture.ts` 在 `unchanged_template_files` 里，没被改；`package.json` 未改，没有新增依赖。
- `npm test` 按规则没跑。

## Findings

### High
None.

### Medium
1. **平板视口封面图 `sizes` 写错，主图发糊** (`src/features/event/event-cover.tsx:20`)
   - **Evidence**: `sizes="(min-width: 1024px) 330px, (min-width: 768px) 40vw, 100vw"`。但 `src/app/page.tsx:22` 在 `lg` 以下是单列 `max-w-[640px]`，768–1023px 时封面实际宽约 592px，而 `40vw` 只有 307–409px。`screenshots/tablet-768x1024.png` 里封面文字和 logo 明显被放大发虚，桌面和手机截图是清晰的。
   - **Impact**: 违反 "Media & Core Web Vitals" 对 `sizes` 的要求，目标平板视口的 hero 图清晰度不够。

2. **`lg` 以下用 CSS `order` 重排，键盘焦点和读屏顺序与视觉顺序不一致** (`src/app/page.tsx:23-55`)
   - **Evidence**: 两个栏容器用 `contents`，子块靠 `order-1…order-8` 排序。DOM 顺序是 Cover → PresentedBy → HostedBy → Going → FeedbackLinks → Heading → Registration → About；视觉顺序是 Cover → Heading → Registration → About → PresentedBy → …。手机和平板上 Tab 从页头直接跳到页面底部的 Subscribe、网站、X、Contact、Report，再跳回顶部的 Featured 徽章和报名卡。
   - **Impact**: SPEC 要求手机端重排为 task-first 流程，但只做了视觉重排；键盘和读屏用户拿到的仍是旧顺序，焦点顺序受损（不阻断操作）。

### Low
1. **`prefers-reduced-motion` 只覆盖了一部分** (`src/features/registration/ticket-dialog.tsx:34`)
   - **Evidence**: `motion-reduce:transition-none` 只逐个加在部分元素上，`globals.css` 没有全局规则。漏掉的有：
     - 四个弹窗的 `DialogContent`（缩放加透明度过渡）：`ticket-dialog.tsx:34`、`reminder-dialog.tsx:73`、`invite-friend-dialog.tsx:25`、`cancel-registration-dialog.tsx:32`。
     - 所有弹窗的 backdrop。
     - 报名区的按钮和链接：`registration-card.tsx:68`、`ticket-dialog.tsx:28`、`wallet-button.tsx:12`、`register-again-button.tsx:20`。
   - **Impact**: SPEC "Motion & Feedback" 要求 respect `prefers-reduced-motion: reduce`，这些过渡在减少动效模式下照常播放。

2. **`viewer.clockDisplay` 在 1024px 以下完全隐藏** (`src/features/navigation/top-navigation.tsx:55`)
   - **Evidence**: `hidden … lg:inline`。`tablet-768x1024.png` 和 `mobile-390x844.png` 的页头都没有时钟，手机菜单 `mobile-nav-menu.tsx:26-42` 里也没有；平板页头明显还有空位。
   - **Impact**: SPEC 顶部导航右侧要求显示 `viewer.clockDisplay`，平板和手机上缺这项 API 数据。

3. **两条持久化 E2E 用例在 reload 前没等 Server Action 完成** (`tests/mutations.spec.ts:23`)
   - **Evidence**: 订阅用例用 `toBeEnabled()` 当等待，但 `subscribe-toggle.tsx:27-33` 的按钮从不 `disabled`，只设 `aria-busy`，这个断言立刻通过，随后直接 `page.reload()`。提醒用例（`:33-37`）同理：`reminder-dialog.tsx:46` 在发请求前就关了弹窗，`toBeHidden()` 立刻通过。reload 的 GET 可能先于 mutation 落到 mock API。
   - **Impact**: SPEC 要求测试 fast、deterministic，这两条存在竞态，可能偶发失败。

4. **反馈表单和 action 错误处理样板重复** (`src/features/event-feedback/report-event-dialog.tsx:30`)
   - **Evidence**: `contact-host-dialog.tsx:30-89` 和 `report-event-dialog.tsx:30-89` 除文案、id 和 action 外逐行相同。"try → `ApiRequestError` 转 `{ok:false}` → `revalidatePath('/')`" 在 `event/actions.ts:16-26`、`event-feedback/actions.ts:26-36`、`:45-55` 各写一遍，而 `registration/actions.ts:23-37` 已有同逻辑的 `runRegistrationMutation`，没有复用。
   - **Impact**: 可避免的重复，改错误处理或表单行为要同步多处。

COUNTS: H=0 M=2 L=4
