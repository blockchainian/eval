## Verification
- `npm run typecheck`：通过，退出码 0，无错误无警告。
- `npm run lint`：通过，退出码 0，无错误无警告。
- `npm run build`：通过，退出码 0，Next.js 16.5.1 编译成功，路由为 `ƒ /`、`○ /_not-found`、`ƒ /api/calendar`。
- `_review_artifacts/runtime.json`：`hiddenTest.passed = true`，5 项全过，包含静态架构检查、typecheck/lint/build、生产 SSR 与真实 API 变更、响应式、弹窗和性能检查；`visualCapture.passed = true`，stderr 为空。
- 截图覆盖：`screen1-desktop.png` 对照 `reference/screen-1-event-detail.png`，`screen2-ticket-modal-desktop.png` 对照 `reference/screen-2-ticket-modal.png`；`screen1-tablet.png` 和 `screen1-mobile.png` 没有对应参考图，只按 SPEC 的响应式要求检查。桌面首屏的栏宽、封面尺寸、标题行高、各区块纵向位置与参考图基本一致，弹窗的宽度、高度和顶部位置也一致。
- 只读约束：`mock-api/fixture.ts` 和 `public/images/` 全部在 `unchanged_template_files` 里，`package.json` 未改，没有新增依赖。

## Findings

### High
None.

### Medium
1. **门票弹窗多出一个参考图没有的关闭按钮** (`src/features/registration/components/ticket-qr-dialog.tsx:68`)
   - **Evidence**: `DialogClose` 用 `absolute top-full ... mt-3 size-11 rounded-full bg-elevated shadow-lg` 挂在票面下方，只在 `lg:not-focus-visible:sr-only` 时隐藏。`_review_artifacts/screenshots/screen2-ticket-modal-desktop.png` 里，票面正下方出现一个带深色焦点环的白色圆形 X 按钮，压在 `Get Ready for the Event` 那一行上。`reference/screen-2-ticket-modal.png` 的票面下方没有任何控件。小于 `lg` 的视口里这个按钮一直显示。
   - **Impact**: SPEC 要求门票弹窗匹配 `reference/screen-2-ticket-modal.png`。实际渲染多了一个明显的浮动控件，还遮住了后面的卡片内容。

### Low
1. **取消报名的行内触发器在小于 lg 的视口里把段落撑乱** (`src/features/registration/components/cancel-registration-dialog.tsx:36`)
   - **Evidence**: 触发器是 `inline-flex min-h-11 ... lg:min-h-0`，成了一个 44px 高、不能在词间断行的原子行内块。`screen1-tablet.png` 里 `No longer able to attend? Notify the host by` 之后整句 `canceling your registration.` 被挤到下一行，两行间距约 33px，而同段正文行高是 21px。
   - **Impact**: 平板和手机上这段文字的行距不均匀，和卡片里其他正文的节奏不一致。

2. **取消报名弹窗的错误提示关掉再打开还在** (`src/features/registration/components/cancel-registration-dialog.tsx:20`)
   - **Evidence**: `errorMessage` 状态放在 `<Dialog>` 外层组件里，只在再次点 `Cancel Registration` 时清空。取消失败后点 `Keep Registration` 关掉弹窗，再打开时上一次的 `role="alert"` 错误仍然显示。邀请、联系主办方、举报三个表单的状态都在弹窗内容里，关闭即重置，只有这一处不一致。
   - **Impact**: 用户重新打开确认弹窗会看到一条已经过期的错误，属于轻微的状态残留。

3. **提醒渠道的乐观摘要靠替换 API 文案里的固定前缀拼出来** (`src/features/registration/components/reminder-channel-dialog.tsx:37`)
   - **Evidence**: `readinessSummary.replace(\`Reminder: ${reminderChannel}\`, \`Reminder: ${optimisticChannel}\`)` 把 `Reminder: ` 这个来自 API 的文案格式硬写在客户端。
   - **Impact**: SPEC 要求不硬编码来自 API 的文案。`readiness.summary` 的格式一变，乐观更新就不再生效，摘要要等服务端重新验证后才变，而且不会有任何报错。

4. **二维码按钮的图标和参考图不一样** (`src/features/registration/components/ticket-qr-dialog.tsx:34`)
   - **Evidence**: 用的是 `ScanQrCode`，`screen1-desktop.png` 里显示为四角扫描框。`reference/screen-1-event-detail.png` 同一位置是由小方块组成的二维码图形。
   - **Impact**: 报名卡片里的图标按钮和参考图有细微差别。

COUNTS: H=0 M=1 L=4
