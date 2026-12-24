## Verification

- `npm run typecheck`：通过，退出码 0。
- `npm run lint`：通过，退出码 0，无警告。
- `npm run build`：通过，退出码 0，成功构建 `/` 和 `/api/calendar`。
- `_review_artifacts/runtime.json`：`/` 渲染成功，票券弹窗成功打开。控制台错误、页面异常、请求失败和水合错误均为 0。
- 预录的 `1512×945`、`768×1024`、`390×844` 均无横向溢出。规格指定的桌面和平板尺寸未直接采集，CLS 也没有实测数据。
- `manifest.json` 确认只读 fixture、原始图片及依赖清单均未修改。按审查限制，未运行 `npm test`。

## Findings

### High

1. **提交期间仍可执行与实际结果冲突的操作** (`src/features/registration/cancel-registration-dialog.tsx:45`)
   - **Evidence**: 取消报名时只有确认按钮受 `isCanceling` 控制，**Keep Registration** 仍可点击，且只关闭弹窗。邀请表单同样允许请求期间修改邮箱，成功返回后无条件清空输入框，见 `src/features/registration/invite-friend-dialog.tsx:51-52,62-63`。联系和举报表单也允许继续编辑，成功后直接替换整个表单。
   - **Impact**: 用户确认取消后，在请求完成前点击保留报名，最终仍会被取消。其他表单中，请求期间新增的内容也可能被静默丢弃。

2. **API 连接失败会产生未处理异常** (`src/features/registration/actions.ts:26-32`)
   - **Evidence**: Server Actions 仅处理 `ApiRequestError`，其他异常直接重新抛出。`src/lib/api/client.ts:27` 的 `fetch` 在连接失败时会直接拒绝，绕过 HTTP 状态错误转换。相同模式见 `src/features/event/actions.ts:16-22`、`src/features/event-feedback/actions.ts:26-32,45-51`。客户端调用也没有捕获这些异常。
   - **Impact**: API 在页面加载后失去连接时，订阅、报名、提醒和反馈操作都会跳过已有的错误提示逻辑，触发未处理的 Server Action 异常。

### Medium

1. **移动端键盘焦点顺序与视觉顺序不一致** (`src/app/page.tsx:23-54`)
   - **Evidence**: DOM 先排列社区、主持人、参与者和反馈链接，再排列活动标题、报名卡和介绍。移动端只通过 `display: contents` 和 CSS `order` 改变显示顺序。`mobile-390x844.png` 中报名卡已经排在社区之前。
   - **Impact**: 键盘用户从页头继续导航时，会先跳到页面下方的订阅和反馈控件，再返回上方的报名操作。读屏顺序也没有遵循规格要求的任务优先流程。

2. **多个控件的边界和焦点对比度不足** (`src/features/event-feedback/contact-host-dialog.tsx:73`)
   - **Evidence**: 联系和举报输入框使用白色背景、`border-neutral-200`、`outline-none` 和透明度 20% 的深色焦点环，见 `src/features/event-feedback/report-event-dialog.tsx:73`。邀请输入框使用 `border-neutral-300`，见 `src/features/registration/invite-friend-dialog.tsx:64`。这些边界与白色背景的对比度均低于 3:1。反馈入口也移除了默认轮廓，仅保留低对比度焦点环。
   - **Impact**: 输入区域和键盘焦点难以辨认，未达到规格要求的交互控件对比度。

3. **减少动态效果的偏好未完整生效** (`src/features/registration/ticket-dialog.tsx:34`)
   - **Evidence**: 票券、取消、邀请和提醒弹窗直接使用带缩放及淡入淡出过渡的 `DialogContent`，没有添加 `motion-reduce:transition-none`。`src/app/globals.css:16-21` 也没有统一处理。联系和举报弹窗虽然单独处理了内容过渡，遮罩仍保留动画。
   - **Impact**: 开启 `prefers-reduced-motion: reduce` 后，主要弹窗仍会播放过渡动画，违反动态效果要求。

4. **平板封面的图片尺寸声明与布局不符** (`src/features/event/event-cover.tsx:20`)
   - **Evidence**: 平板声明的 `sizes` 为 `40vw`，但 `src/app/page.tsx:22` 在 1024px 以下使用最大宽度 640px 的单列布局，扣除左右内边距后封面约为 592px。`tablet-768x1024.png` 也显示封面占据整个内容列，此时声明宽度只有约 307px。
   - **Impact**: 浏览器可能选择分辨率明显不足的封面资源，导致首屏主图放大后模糊，影响媒体加载质量。

5. **取消和恢复报名未经过 Zod 校验** (`src/features/registration/actions.ts:39-45`)
   - **Evidence**: `cancelRegistration` 和 `restoreRegistration` 直接调用通用写入函数，整个调用路径没有 Zod 校验。其他写入操作均定义了校验规则。
   - **Impact**: 规格明确要求所有写入都经过 Zod 校验。这两个操作当前没有业务输入，未发现实际数据错误，但仍未满足架构约束。

6. **持久化测试存在竞态和验证缺口** (`tests/mutations.spec.ts:20-37`)
   - **Evidence**: 订阅测试等待乐观更新后检查 `toBeEnabled()`，但 `src/features/event/subscribe-toggle.tsx:30-33` 从未禁用按钮。提醒测试等待弹窗关闭，而 `src/features/registration/reminder-dialog.tsx:46` 在发送请求前就关闭弹窗。两者随后立即刷新页面。邀请、联系和举报测试在 `tests/mutations.spec.ts:50,68` 仅断言成功提示，未独立核对持久化结果。
   - **Impact**: 刷新可能早于写入完成，导致测试不稳定。部分写入即使没有真正保存，测试也可能通过，未充分满足确定性和持久化验证要求。

### Low

1. **联系和举报表单重复实现相同逻辑** (`src/features/event-feedback/contact-host-dialog.tsx:30-88`)
   - **Evidence**: `src/features/event-feedback/report-event-dialog.tsx:30-88` 重复了相同的输入状态、提交过程、错误处理、成功状态和表单结构。对应 Server Actions 在 `src/features/event-feedback/actions.ts:20-56` 中也重复了校验、异常转换和刷新流程。
   - **Impact**: 相同的提交行为需要在两处同步维护，增加修复遗漏的机会。

2. **多个测试文件重复初始化和清理逻辑** (`tests/event-page.spec.ts:4-12`)
   - **Evidence**: `tests/mutations.spec.ts:4-12` 和 `tests/ticket.spec.ts:4-12` 原样重复了 `beforeEach`、`afterAll` 和请求上下文管理逻辑。
   - **Impact**: 测试隔离策略发生变化时需要同步修改三个文件，增加维护成本。

3. **订阅按钮采用胶囊形状** (`src/features/event/subscribe-toggle.tsx:27-35`)
   - **Evidence**: 按钮使用 `rounded-full` 和固定高度，宽度由文字撑开。`desktop-1512x945.png` 和 `mobile-390x844.png` 均显示为横向胶囊。
   - **Impact**: 与规格明确要求的圆形订阅按钮存在轻微视觉差异，订阅功能本身不受影响。

COUNTS: H=2 M=6 L=3
