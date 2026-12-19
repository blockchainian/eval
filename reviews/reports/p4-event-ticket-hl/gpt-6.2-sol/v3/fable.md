## Verification
- `npm run typecheck`: pass (exit 0). `npm run lint`: pass (exit 0, 无 warning). `npm run build`: pass (exit 0; 路由 `ƒ /`、`ƒ /api/calendar`)。
- `_review_artifacts/runtime.json`: typecheck/lint/build/test 全部 exit 0，Playwright 9 个用例通过，`errors` 为空，三个视口都没有横向溢出。
- `_review_artifacts/screenshots/` 是空目录，`runtime.json` 列出的 4 张截图都不在。所以视觉对比只能拿 `reference/` 两张图对照 CSS 和标记做静态推算，下面的视觉结论都没有渲染截图佐证。
- 静态推算下桌面布局和票面弹窗与参考图吻合：参考图是 1512×945 @2x，内容宽 928、封面 330、弹窗宽 340、顶部 15vh 都对得上。
- 只读约束没破：`mock-api/fixture.ts` 和 `package.json` 都在 `unchanged_template_files`，没有新增依赖，没有 barrel 文件。
- 三条命令的日志我重定向到了 `/tmp/p4-fable-*.log`，在工作区之外，只是我自己的输出。

## Findings

### High
None.

### Medium
None.

### Low
1. **移动端为凑 44px 改了行内链接的 display，文字流被打断** (`src/app/globals.css:276`)
   - **Evidence**: `globals.css:276` 在 `<768px` 把 `.cancellation .cancel-trigger` 设成 `display: flex`（块级）。`src/features/event/registration-actions.tsx:33` 的句号写在按钮后面，于是句号单独落到下一行。`globals.css:282` 把正文链接设成 `inline-flex; min-height: 44px`，该行行高被撑到 44px，链接也不能跨行折断。
   - **Impact**: 390×844 下注册卡片的取消提示和 About 正文排版出现孤立标点和不均匀行距，偏离参考图的文字层级。

2. **移动端丢了搜索、通知和时钟，没有收进菜单** (`src/app/globals.css:265`)
   - **Evidence**: `<768px` 时 `.header-tools` 整体 `display: none`。`src/features/event/site-header.tsx:31` 传给 `MobileMenu` 的只有 Events、Calendars、Discover、Create Event。
   - **Impact**: SPEC 要求把次级导航折叠进可访问菜单；Search 和 Notifications 两个链接在移动端完全够不到。

3. **票面弹窗的 Close 按钮盖住二维码虚线框右上角** (`src/app/globals.css:283`)
   - **Evidence**: 移动端按钮常驻在 `top: 8px; right: 8px`，尺寸 44×44，白底。虚线框从内边距 28px 处开始（`globals.css:240-248`），右上角约 24×24px 被遮住。桌面端键盘打开弹窗时，`globals.css:261` 的 `:focus-visible` 样式造成同样的遮挡。
   - **Impact**: `screen-2-ticket-modal.png` 的虚线圆角框不完整；二维码本身没被挡。

4. **确认文案里的邮箱没有强调** (`src/features/event/registration-card.tsx:27`)
   - **Evidence**: `confirmationMessage` 整段用 `.registration-message` 的次级色输出。参考图 `screen-1-event-detail.png` 里邮箱 `alexsmith.mobbin+1@gmail.com` 是更深更重的字。
   - **Impact**: 注册卡片内的文字层级有细微偏差。

5. **绕开了 starter 的 `Button`，另写一套按钮样式；唯一一处 `buttonVariants()` 实际不生效** (`src/features/event/registration-card.tsx:29`)
   - **Evidence**: `globals.css:123-136` 的 `.soft-control` 和 `globals.css:208-220` 的 `.dialog-button`、`.primary-button`、`.destructive-button` 重复了 `src/components/ui/button.tsx` 已有的 default、secondary、destructive 变体。全仓库没有一处用 `<Button>`。Add to Calendar 链接上的 `buttonVariants({ variant: 'secondary' })` 属于 Tailwind 的 utilities 层，被未分层的 `.soft-control` 把高度、内边距、底色、字色、字重全部覆盖。
   - **Impact**: 小范围重复造轮子；SPEC 要求用 `buttonVariants()` 给链接上样式，这里只是名义上满足。

6. **样式里有死代码** (`src/app/globals.css:6`)
   - **Evidence**: `--surface-elevated`（第 6 行）和 `--accent-event`（第 12 行）定义后没人引用。`.mobile-menu { display: none }`（第 42 行）和 `.mobile-menu.icon-control { display: none }`（第 137 行）重复。
   - **Impact**: 只是可维护性问题，不影响行为。

COUNTS: H=0 M=0 L=6
