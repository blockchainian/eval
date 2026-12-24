## Verification
- `npm run typecheck`：通过，退出码 0。
- `npm run lint`：通过，退出码 0，无警告。
- `npm run build`：失败，退出码 1。Turbopack 无法在工作区内解析 `next/package.json`。现有证据指向依赖解析环境，无法归因于候选代码。
- `_review_artifacts/runtime.json`：`/` 渲染成功，控制台错误、页面错误、请求失败、hydration 错误均为 0。1512×945、768×1024、390×844 均无横向溢出。票码弹窗成功打开，二维码可见。预采集记录未覆盖规格指定的 1440×900 和 834×1194。
- 清单确认只读 fixture、图片资源和依赖文件均未修改。按审查限制未运行 `npm test`，也没有实测 CLS。

## Findings

### High

1. **生产构建未通过** (`SPEC.md:77`)
   - **Evidence**: `npm run build` 报错 `Could not find the Next.js package (next/package.json)`，退出码 1。
   - **Impact**: 未达到生产构建质量门槛。按评分规则计一次构建失败，无法确认是候选实现造成的。

2. **提醒摘要绕过 API，直接拼接固定文案** (`src/features/registration/reminder-settings-dialog.tsx:45`)
   - **Evidence**: 第 45–52、70–73、114 行自行拼接 `Profile Complete`、`Profile Incomplete` 和 `Reminder:`，始终没有读取 `readiness.summary`。
   - **Impact**: 违反禁止硬编码 API 文案的明确要求。即使服务端更新摘要，页面仍显示本地拼接的内容。

3. **提交期间继续输入会丢失新内容** (`src/features/event-overview/contact-host-dialog.tsx:44`)
   - **Evidence**: 联系主办方和举报弹窗均只禁用提交按钮，文本框仍可编辑。上一次请求成功后，第 51 行无条件清空当前输入。`src/features/event-overview/report-event-dialog.tsx:44–52,87–101` 存在相同行为。
   - **Impact**: 用户等待提交结果时输入的下一条消息或举报理由，会被前一次提交的响应清除。

### Medium

1. **多处移动端点击区域小于 44×44** (`src/features/registration/ticket-pass-modal.tsx:48`)
   - **Evidence**: 票码、邀请、取消和提醒弹窗的关闭按钮均使用 `size-8`，即 32px。`src/features/event-overview/contact-host-dialog.tsx:73,118–122` 和 `report-event-dialog.tsx:73,118–122` 的关闭及操作按钮同样只有 32px 高。`src/features/registration/cancel-registration-dialog.tsx:54` 的取消入口也没有最小点击高度。
   - **Impact**: 多个核心操作不满足移动端触控尺寸要求。

2. **倒计时文字和焦点指示对比度不足** (`src/app/globals.css:13`)
   - **Evidence**: `src/features/registration/registration-card.tsx:62–65` 在白底上使用 `#c85d17` 显示 12px 倒计时，对比度约 4.17:1。`src/features/navigation/top-nav-bar.tsx:48,70` 和 `src/features/event-overview/subscribe-toggle-button.tsx:50` 等处移除默认轮廓，仅使用 20% 不透明度的深色焦点环。
   - **Impact**: 倒计时低于正文要求的 4.5:1，浅色背景上的焦点环也低于控件要求的 3:1。

3. **提醒单选组缺少对应的键盘操作** (`src/features/registration/reminder-settings-dialog.tsx:147`)
   - **Evidence**: 三个普通按钮设置了 `role="radio"` 和 `aria-checked`，但没有方向键切换逻辑，也没有管理 `tabIndex`。每个选项都会独立进入 Tab 顺序。
   - **Impact**: 辅助技术将其识别为单选组，键盘操作却与单选组语义不一致。仍可通过 Tab 和空格操作。

4. **完整票据对象传入客户端** (`src/features/registration/registration-card.tsx:97`)
   - **Evidence**: `TicketPassModal` 接收整个 `EventTicket`，实际只使用活动标题、二维码地址、姓名和邮箱。`src/types/event.ts:113–121` 中的 `ticketId`、`eventSlug`、`checkInCode` 和 `status` 也随之跨过客户端边界。
   - **Impact**: 违反仅传递必要可序列化属性的要求，额外下发了弹窗不需要的票据数据。

5. **邀请名单增长后弹窗会超出视口** (`src/features/registration/invite-friend-dialog.tsx:147`)
   - **Evidence**: 第 147–159 行完整展开所有受邀邮箱。第 84 行没有限制弹窗高度或设置滚动区域，所用弹窗是固定定位、垂直居中的容器。仅 40 行邮箱及其间距就已超过 844px。
   - **Impact**: 连续邀请多人后，移动端输入框和操作按钮会被移出可视区域，无法通过弹窗内部滚动找回。

6. **联系和举报弹窗重复实现整套交互逻辑** (`src/features/event-overview/contact-host-dialog.tsx:20`)
   - **Evidence**: `src/features/event-overview/report-event-dialog.tsx:20–130` 重复了联系弹窗的状态管理、开关重置、异步提交、文本框、错误提示、成功反馈和按钮布局，主要差异是字段、文案和调用的 Action。
   - **Impact**: 两份约 110 行的实现需要同步维护，提交期间丢失输入的问题已经在两处同时出现。

7. **部分变更测试没有验证持久化** (`tests/event-ticket.spec.ts:136`)
   - **Evidence**: 第 136–177 行只检查邀请、联系和举报后的成功提示。邀请成功后没有重新加载并核对受邀名单，联系和举报也没有核对实际写入结果。第 200–202 行恢复报名后只检查当前页面。
   - **Impact**: 即使成功提示正常、实际数据没有保存，这些测试也可能通过，未完整覆盖规格要求的持久化验证。

### Low

1. **订阅失败没有提示** (`src/features/event-overview/subscribe-toggle-button.tsx:28`)
   - **Evidence**: 第 30–33 行等待 Action 完成后直接丢弃返回值。`src/features/event-overview/event-overview-actions.ts:59–64` 返回的错误信息没有展示。
   - **Impact**: 写入失败时乐观状态会回退，用户无法知道失败原因。

2. **部分日期和人数没有使用等宽数字** (`src/features/event-overview/event-header.tsx:54`)
   - **Evidence**: `displayDate` 所在段落和 `src/features/event-overview/going-summary.tsx:34` 的人数摘要均缺少 `tabular-nums`，相邻时间和总人数标题则已设置。
   - **Impact**: 日期及人数的数字排版没有完整满足规格。

3. **订阅测试在乐观更新后立即刷新** (`tests/event-ticket.spec.ts:101`)
   - **Evidence**: 第 101–104 行看到 `aria-pressed="false"` 就执行 `reload()`。该属性由 `useOptimistic` 立即更新，此时服务端写入可能尚未完成。
   - **Impact**: 测试结果依赖请求完成时机，存在偶发失败风险。

4. **桌面与移动导航重复维护同一份配置** (`src/features/navigation/top-nav-bar.tsx:18`)
   - **Evidence**: `src/features/navigation/mobile-nav-menu.tsx:28–47` 重复定义了相同的三个导航项、地址、图标和激活状态。
   - **Impact**: 修改导航内容时需要同步维护两份配置，容易出现端间差异。

COUNTS: H=3 M=7 L=4
