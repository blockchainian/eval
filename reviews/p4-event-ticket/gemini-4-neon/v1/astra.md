typecheck、lint 和 build 均通过，预采集运行记录未发现渲染错误或横向溢出。但 Playwright 默认重置端口错误会阻断新增测试，此外仍存在票券弹窗视觉偏差、移动端点击区域不足、数据边界及持久化验证问题。

Full review comments:

- [P1] 修正 Playwright 重置接口的默认端口 — tests/event-ticket.spec.ts:3-6
  未设置 `MOCK_API_URL` 时，测试向 4108 端口发送重置请求，但 `mock-api/server.ts:4` 和 `src/config/env.ts:4` 的默认端口均为 4010。按默认配置运行 `npm test` 时，新增用例会在 `beforeEach` 阶段因连接失败而无法执行。应复用应用的 API 地址配置，确保重置和页面读写使用同一个实例。

- [P2] 将票券弹窗的位置和内部比例调整至参考图 — src/features/registration/ticket-modal.tsx:49-56
  对比 `screen-2-ticket-modal.png`，在 1512×945 视口中，参考弹窗顶部约为 142px，实际约为 263px，整体下移约 121px；二维码也从约 200px 放大至 216px，内边距从约 28px 缩至 20px，标题和持票人信息则偏小。应为票券弹窗单独调整垂直定位、二维码尺寸、留白和文字层级，而非直接沿用通用弹窗的居中布局。

- [P2] 恢复票券弹窗背景的淡化和去饱和效果 — src/components/ui/dialog.tsx:20-20
  实际 `screen-2-ticket-modal.png` 中，背景封面仍呈深红色，活动标题和导航文字也接近原来的深色；参考图中这些元素均明显淡化，封面呈低饱和度的灰粉色。当前纯黑半透明遮罩只降低亮度，没有形成参考图的前后景层级，应调整遮罩颜色及背景饱和度处理。

- [P2] 补齐移动端交互控件的 44px 最小点击区域 — src/features/registration/cancel-registration-dialog.tsx:43-45
  390px 移动端下，取消报名按钮仅有正文行高，约 21px；`community-section.tsx:29` 的社区名称链接和 `event-about.tsx:21` 的正文链接也不足 44px。联系主办方及举报弹窗的提交、取消和完成按钮同样沿用默认的 36px 高度（如 `contact-host-dialog.tsx:123-131`）。这些控件不符合 SPEC 的移动端点击区域要求，应统一补足实际可点击区域并保持相邻控件间距。

- [P2] 修正低于 WCAG AA 要求的控件和焦点对比度 — src/features/navigation/top-nav.tsx:20-24
  首页图标使用 `#9aa0a6`，与画布 `#f3f5f7` 的对比度约为 2.4:1，低于 SPEC 对交互控件要求的 3:1。导航、订阅及票券按钮还普遍移除了默认轮廓，仅使用 `neutral-900/20` 焦点环，在浅色背景上的对比度同样不足。应为这些控件提供满足要求且能清晰辨认的图标和键盘焦点样式。

- [P2] 仅向客户端组件传递实际使用的票券和用户字段 — src/features/registration/registration-card.tsx:93-94
  `TicketModal` 只使用活动标题、持票人姓名、邮箱和二维码地址，却接收完整的 `EventTicket`，使不参与渲染的 `checkInCode`、票券 ID、活动 slug 和状态也进入客户端数据。`top-nav.tsx:98` 同样向只使用姓名和时钟的移动菜单传递了完整 `ViewerProfile`。应在服务端显式选取字段，而非直接传递完整对象，以符合 SPEC 的最小可序列化参数要求。

- [P2] 避免在乐观更新中硬编码 API 提供的提醒摘要 — src/features/registration/reminder-dialog.tsx:43-50
  `formatReadinessSummary` 在保存期间自行拼接 `Profile Complete` 和 `Reminder:`，覆盖了 API 提供的 `readiness.summary`。这重复定义了 `mock-api/server.ts` 中的展示文案，也违反了 SPEC 禁止硬编码 API 文案的约束。应保留服务端摘要的现有文案，仅乐观更新所选渠道，并在请求完成后使用重新获取的摘要。

- [P2] 让订阅和邀请列表直接跟随重新验证后的服务端数据 — src/features/event-detail/subscribe-toggle.tsx:17-20
  订阅状态被复制到 `useState(initialSubscribed)`，邀请列表也在 `invite-friend-dialog.tsx:32-33` 中复制了服务端数组。组件保留挂载时，后续 `revalidatePath('/')` 返回的新属性不会更新这些本地副本。例如另一标签页修改订阅后，本页保存提醒触发重新验证，订阅按钮仍会显示旧状态。应以最新服务端属性作为已提交状态，仅为待处理操作维护乐观状态。

- [P2] 补充邀请、联系和举报操作的持久化验证 — tests/event-ticket.spec.ts:129-133
  邀请测试只检查当前弹窗中的邮箱，联系和举报测试在第 148、163 行只检查客户端成功提示，均未验证 SPEC 要求的 mock API 持久化结果。如果这些操作只更新本地界面而未实际保存，现有断言仍可能通过。邀请应在重新加载后检查名单或直接读取活动接口；联系和举报应验证真实 API 返回的写入记录，而非仅依赖固定成功文案。

- [P2] 恢复详情页正文、注册卡和侧栏的字号与强调层级 — src/features/registration/registration-card.tsx:73-78
  对比 `screen-1-event-detail.png`，注册确认文字明显偏小，邮箱也失去参考图中的加粗强调；`reminder-dialog.tsx:104-108` 的提醒标题、`hosts-and-going-section.tsx:52` 的主持人姓名以及 `event-about.tsx:66` 的正文同样偏小。实际页面因此比参考图更紧凑，侧栏底部和正文后续段落明显提前出现。应统一校准这些文本的字号、字重和段落间距，并保留确认邮箱的强调。

- [P3] 等待订阅写入完成后再刷新页面验证持久化 — tests/event-ticket.spec.ts:91-94
  `aria-pressed` 在 `useOptimistic` 更新时就会变成 `false`，早于 Server Action 完成。测试随即调用 `page.reload()`，慢速执行时可能在写入前重新读取旧状态。应在检查乐观反馈后等待按钮恢复可用或确认 API 状态，再刷新验证持久化。

- [P3] 收窄封面光晕并减少对相邻区域的染色 — src/features/event-detail/event-cover.tsx:16-22
  `-inset-4` 配合 `blur-3xl` 产生了大范围红色光晕。对比 `screen-1-event-detail.png`，实际光晕扩散至顶部导航、右侧标题和日期图标，移动端截图中的整个页头也被染成粉色；参考图的光晕主要集中于封面周边和下方。应缩小模糊范围并调整偏移及透明度。

- [P3] 减少联系主办方和举报弹窗的重复表单逻辑 — src/features/event-detail/report-event-dialog.tsx:14-21
  `contact-host-dialog.tsx` 与 `report-event-dialog.tsx` 几乎逐行重复了弹窗开关、输入清理、空值校验、异步提交、错误提示和成功状态切换。两套实现需要同步维护相同的状态生命周期，建议提取共享的表单状态处理逻辑，同时保留各自的业务动作、文案和按钮样式。
