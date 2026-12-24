## Verification
- `npm run typecheck`:通过(exit 0,无错误)。
- `npm run lint`:通过(exit 0,无错误无警告)。
- `npm run build`:通过(exit 0;`/` 和 `/api/calendar` 均为动态路由)。
- `runtime.json`:`ok: true`,`consoleErrors`、`pageErrors`、`failedRequests`、`hydrationErrors` 全空,`modalOpened: true`;1512、768、390 三个宽度都没有横向溢出。
- 截图覆盖:`desktop-1512x945.png` 对比 `screen-1-event-detail.png`,`ticket-modal-1512x945.png` 对比 `screen-2-ticket-modal.png`,布局、列宽(330 + 566)、弹窗位置和结构基本一致。平板和手机没有参考图,按 `SPEC.md` 检查,手机端纵向顺序符合要求。
- 未覆盖:证据截图是 1512×945 和 768×1024,不是 SPEC 写的 1440×900 和 834×1194;Playwright 测试按规则没跑,只做了静态阅读。
- 只读约束:`mock-api/fixture.ts` 和 `package.json` 都在 `unchanged_template_files` 里,没有新增依赖。

## Findings

### High
None.

### Medium
None.

### Low
1. **弱化文字和强调色整体比参考图深** (`src/app/globals.css:14`)
   - **Evidence**: `--text-tertiary: #6b6f76` 用在导航链接(`src/features/navigation/components/site-header.tsx:32`)、时钟(`:41`)、`Get Ready for the Event` 整块(`src/features/registration/components/reminder-dialog.tsx:56`)和 `Contact the Host` / `Report Event`(`src/features/support/components/contact-host-dialog.tsx:15`)。参考图里这些都是很浅的灰,渲染图里是中深灰。倒计时 `--accent-countdown: #b44d0e`(`globals.css:17`,`registration-card.tsx:32`)是锈棕色,参考图是亮橙色。
   - **Impact**: 偏离 `screen-1-event-detail.png` 的色调层级和强调色。部分加深是 SPEC 的 AA 对比度要求逼出来的,但导航和触发按钮属于交互控件,只需 3:1,却被加深到约 4.6:1。

2. **`Featured in` 标签对比度略低于 4.5:1** (`src/features/event/components/event-headline.tsx:16`)
   - **Evidence**: 14px 常规字重的 `text-[var(--text-tertiary)]`(`#6b6f76`)放在 `bg-[#edeff1]` 上,按色值算约 4.38:1;hover 底色 `#e4e6e9` 时更低。
   - **Impact**: 不满足 SPEC 的正文 `>= 4.5:1`,差距很小,不影响操作。

3. **手机端 `Create Event` 直接消失,没有收进菜单** (`src/features/navigation/components/site-header.tsx:47`)
   - **Evidence**: 触发按钮带 `max-md:hidden`;`src/features/navigation/components/mobile-menu.tsx:35-47` 的菜单只有 `Events`、`Calendars`、`Discover` 和时钟。`mobile-390x844.png` 的页头只剩搜索、通知、头像和菜单按钮。
   - **Impact**: SPEC 要求 `< 768px` 时把次级导航收进可访问菜单,这一项被丢掉了,手机上点不到。它本身只是个占位弹窗,影响小。

4. **取消或恢复报名后键盘焦点丢失** (`src/features/registration/components/registration-card.tsx:37`)
   - **Evidence**: 取消成功后 `revalidatePath('/')` 让 `ConfirmedRegistration` 整体换成 `CancelledRegistration`,打开着的 `CancelRegistrationDialog`(`cancel-registration-dialog.tsx:22-32`)连同触发按钮一起卸载。`RegisterAgainButton`(`register-again-button.tsx:14-25`)成功后同样被卸载。两处都没有把焦点移到新状态,也没有 live region 播报。
   - **Impact**: 键盘和读屏用户在取消、重新报名后焦点回到 `<body>`,要从头 Tab;不阻断操作。

5. **样式字符串重复** (`src/features/support/components/contact-host-dialog.tsx:15`)
   - **Evidence**: `contact-host-dialog.tsx:15` 和 `report-event-dialog.tsx:15` 的 `triggerClassName` 逐字相同。次级药丸按钮样式 `h-[30px] gap-1.5 bg-[var(--surface-control)] px-[11px] text-[var(--text-secondary)] max-md:h-11` 在 `confirmed-registration.tsx:38` 和 `invite-friend-dialog.tsx:24` 各写一遍。
   - **Impact**: 局部可避免的重复,改样式要同步两处。

COUNTS: H=0 M=0 L=5
