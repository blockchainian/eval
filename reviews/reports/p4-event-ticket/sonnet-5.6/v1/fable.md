## Verification
- `npm run typecheck`:通过(exit 0)。`npm run lint`:通过(exit 0,无警告)。`npm run build`:通过(exit 0,路由 `/`、`/api/calendar` 均为动态)。
- `runtime.json`:`ok: true`,`consoleErrors`、`pageErrors`、`failedRequests`、`hydrationErrors` 全为空,`modalOpened: true`,三个视口都没有横向溢出。
- 截图覆盖:`desktop-1512x945.png` 对 `reference/screen-1-event-detail.png`,`ticket-modal-1512x945.png` 对 `reference/screen-2-ticket-modal.png`;`tablet-768x1024.png` 和 `mobile-390x844.png` 没有参考图,只按 `SPEC.md` 的响应式要求检查。
- `manifest.json`:`mock-api/fixture.ts` 和 `package.json` 未改动,没有新增依赖;被删的 `tests/smoke.spec.ts` 不是只读文件。
- 按规则没有运行 Playwright 测试,测试只做了静态阅读。

## Findings

### High
None.

### Medium
1. **灰阶和强调色整体比参考图深,次要层级被压平** (`src/app/globals.css:9`)
   - **Evidence**: `--text-secondary: #5c6168` 和 `--text-muted: #6b7078` 几乎同色,`--accent-countdown: #a94b0d` 是棕色。参考图里以下元素是明显更浅的灰,候选截图里都接近正文次级色:
     - 导航 Events / Calendars / Discover(`src/features/navigation/site-header.tsx:36`)和时钟(`:48`)
     - `Get Ready for the Event` 标题和摘要(`src/features/registration/reminder-dialog.tsx:44`)
     - `Contact the Host` / `Report Event`(`src/features/community/community-sidebar.tsx:10`)
     - 倒计时 `4h 34m`:参考是亮橙,候选是棕色(`src/features/registration/registration-card.tsx:33`)
     - 票据弹窗遮罩 `bg-black/[0.13]`(`src/features/registration/ticket-pass-dialog.tsx:31`):参考图背后页面被明显洗淡,候选里几乎保持原对比度
   - **Impact**: 违反 `SPEC.md` “Match the visual design … surfaces, and hierarchy” 和两张参考图的色调层级。这是为满足 AA 对比度做的取舍(参考图的浅灰本身不达 4.5:1),但把 secondary 和 muted 两档压成了一档。

### Low
1. **细微的字号和间距偏差** (`src/features/event/event-about.tsx:6`)
   - **Evidence**:
     - `About Event` 标题用 `text-base font-semibold`,参考图与 `Hosted By` 同级,约 14px medium。
     - `src/app/page.tsx:32` 的 `mt-2` 让该区块比参考低约 10px。
     - `src/features/community/community-sidebar.tsx:16` 的 `md:pt-2` 让 `Presented by` 低约 8px。
     - 报名卡 `border border-line`(`src/features/registration/registration-card.tsx:26`)的描边比参考明显。
     - 社区简介在 `Join` 后换行,参考在 `Join us` 后换行。
   - **Impact**: 与 `reference/screen-1-event-detail.png` 有轻微排版差异,整体布局和结构一致。

2. **图标轮廓与参考不符** (`src/features/navigation/site-header.tsx:26`)
   - **Evidence**: Logo 用实心 `Sparkle`,渲染成深色粗十字,参考是浅灰细四角星。`Invite a Friend` 用 `Forward` 细箭头(`src/features/registration/registration-card.tsx:72`),参考是更大的描边分享箭头。
   - **Impact**: 与参考图的图标形状和填充风格有细微出入。

3. **订阅切换失败时没有错误处理** (`src/features/community/community-actions.ts:12`)
   - **Evidence**: `setCommunitySubscription` 直接 `parse` 加 `await`,失败就抛出。`src/features/community/subscribe-toggle.tsx:19-22` 的 transition 里没有捕获,项目也没有 `error.tsx`。其他 action 都返回 `ActionState`。
   - **Impact**: mock API 出错时整页落到 Next 默认错误页,用户看不到针对这次操作的反馈。属于防御性边界情况。

4. **票据弹窗在桌面端把焦点放到不可见的关闭按钮上** (`src/features/registration/ticket-pass-dialog.tsx:62`)
   - **Evidence**: 关闭按钮在 `md` 及以上是 `md:sr-only`,但它是弹窗里唯一可聚焦的元素,所以弹窗打开时的初始焦点会落在它上面,焦点环被裁成 1px。
   - **Impact**: 键盘用户在桌面和平板上看不到焦点位置。不影响 `Escape` 关闭。

5. **Apple Wallet 按钮没有任何行为** (`src/features/registration/registration-card.tsx:61`)
   - **Evidence**: `<button type="button" aria-label="Add to Apple Wallet">` 没有 `onClick`,也没有禁用状态。
   - **Impact**: 读屏和键盘用户会遇到一个可点但无反应的控件。`SPEC.md` 没有定义它的功能,所以只算轻微。

6. **局部多余代码和重复** (`src/components/form-dialog.tsx:28`)
   - **Evidence**:
     - `FormDialog` 的 `isOpen` 状态只是原样传给 `open` / `onOpenChange`,等同于非受控 `<Dialog>`。
     - `src/features/community/community-actions.ts:23-30` 和 `:39-46` 手写了两遍 try/catch、`revalidatePath`、返回状态的逻辑,而 `src/features/registration/actions.ts:17-26` 已经有同样的 `runMutation`。
     - 取消、恢复、提醒三个 action 的成功文案(`src/features/registration/actions.ts:29`、`:33`、`:42`)没有任何地方显示。
   - **Impact**: 不影响功能,属于可以避免的冗余。

COUNTS: H=0 M=1 L=6
