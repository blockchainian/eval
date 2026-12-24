## Verification
- `npm run typecheck` 通过，退出码 0。 `npm run lint` 通过，退出码 0。 `npm run build` 通过，退出码 0。构建列出了动态路由 `/` 和 `/api/calendar`。
- `_review_artifacts/runtime.json` 记录了 `/` 渲染成功、票券弹窗打开成功，控制台错误、页面异常、失败请求和水合错误均为 0。隐藏测试 5/5 通过。
- 预录的 1512×945、768×1024、390×844 均无横向溢出。预录数据未覆盖规格中的 1440×900 和 834×1194，也未记录 CLS。本次按要求未运行 `npm test`。
- `_review_artifacts/manifest.json` 显示 `mock-api/fixture.ts`、原始图片和依赖清单均未改动，未删除模板文件。

## Findings

### High
1. **提交后仍可选择保留报名或取消保存，但修改照常生效** (`src/features/registration/attendance.tsx:31-38`)
   - **Evidence**: 提交取消报名后，只有确认按钮被禁用。`Keep Registration` 仍可关闭弹窗，已发出的 `changeAttendance('cancelled')` 会继续执行。`src/features/registration/reminder-settings.tsx:25-45,84-89` 中，保存期间的 `Cancel` 也只会关窗。
   - **Impact**: 在请求返回前点击这些按钮，用户选择保留报名后仍会失去有效票券，取消保存后提醒渠道仍会改变。若写入失败，错误提示也会留在已关闭的弹窗里。

2. **报名和提醒操作未处理 Server Action 调用本身的失败** (`src/features/registration/attendance.tsx:16-19,46-49`)
   - **Evidence**: 两个 `useActionState` 回调直接返回 `changeAttendance` 的 Promise。`src/features/registration/reminder-settings.tsx:27-35` 也直接等待 `changeReminder`。`src/features/registration/actions.ts:20-28,40-44` 只能捕获服务端调用 mock API 时的异常。
   - **Impact**: 页面加载后若浏览器到 Next.js 的提交请求断开，Promise 会拒绝，错误进入 React 错误边界，取消报名、重新报名和保存提醒都无法显示各自的失败提示供用户重试。

3. **本地 API 允许跨来源读取全部联系消息和举报内容** (`mock-api/server.ts:254-262`)
   - **Evidence**: 两个 GET 接口直接返回完整的 `state.hostMessages` 和 `state.reports`，没有访问校验。`mock-api/server.ts:48-54` 对响应设置了 `Access-Control-Allow-Origin: *`。`tests/smoke.spec.ts:142-156` 通过这两个接口读取表单提交的原文。
   - **Impact**: 能访问该本地服务的其他网页来源也可以读取用户实际填写的消息和举报理由。暴露范围包括自上次重置以来的所有记录。

### Medium
1. **手机端键盘和读屏顺序跳过了报名区** (`src/app/page.tsx:24-54`)
   - **Evidence**: `max-md:contents` 和 `order-last` 把社区区块排到页面底部，见 `mobile-390x844.png`。DOM 中订阅、网站、社交链接、联系和举报仍全部排在活动标题和报名卡之前。
   - **Impact**: 手机键盘用户从页头按 Tab 会先跳到页面下方的订阅按钮，经过联系和举报后才回到活动信息。读屏顺序同样不符合 `SPEC.md:16` 要求的任务优先顺序。

2. **三个表单的输入框边界对比度不足** (`src/features/messages/dialogs.tsx:16,102,118,134`)
   - **Evidence**: 邀请、联系和举报共用 `border-neutral-400`，输入区没有独立底色。该边框在白色弹窗上的对比度约为 2.6:1。
   - **Impact**: 空输入框只能靠这条边框辨认范围，低于 `SPEC.md:11` 对交互控件要求的 3:1。

### Low
1. **部分导航控件没有实际响应** (`src/features/navigation/header.tsx:13-18,40-53`)
   - **Evidence**: `Calendars`、`Discover` 和 `Create Event` 指向页面中不存在的片段目标。搜索和通知按钮没有点击处理。`src/features/event/event-details.tsx:12` 使用的 `#featured-singapore` 也没有对应目标。
   - **Impact**: 这些控件可以聚焦和点击，但激活后没有可见结果。规格未要求实现对应的独立页面，因此仅计为交互反馈问题。

2. **手机端隐藏了 Events 图标** (`src/features/navigation/header.tsx:32-34`)
   - **Evidence**: `Ticket` 使用 `hidden ... sm:block`，在 `mobile-390x844.png` 中只显示 Events 文字。
   - **Impact**: `SPEC.md:23` 要求的当前导航项图标在小屏上缺失。

3. **提醒组件接收了未使用的字段** (`src/features/registration/registration-card.tsx:97`)
   - **Evidence**: 整个 `registration.readiness` 被传入客户端。`src/features/registration/reminder-settings.tsx:18-28,54-55` 只使用 `title`、`summary` 和 `reminderChannel`，未读取 `profileComplete`。
   - **Impact**: 服务端多序列化了一个布尔字段，不完全符合 `SPEC.md:73` 的最小传参要求。

COUNTS: H=3 M=2 L=3
