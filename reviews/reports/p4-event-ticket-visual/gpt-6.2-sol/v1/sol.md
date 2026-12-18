## Verification

- `npm run typecheck` 通过，退出码 0。`npm run lint` 通过，退出码 0。`npm run build` 通过，退出码 0。
- `_review_artifacts/runtime.json` 记录 `/` 和 `/api/calendar` 均返回 200，日历接口返回 `text/calendar`，二维码弹窗成功打开，页面异常列表为空。控制台记录了内容脚本的监听器警告和 `ObjectMultiplex` 警告。
- 对照了两张桌面参考图及对应的页面和二维码弹窗截图，并查看了 834×1194 平板和 390×844 手机截图。三个尺寸均无横向溢出或坏图。表单和状态变更通过静态代码核对，预采集记录未提供 CLS 测量值。

## Findings

### High

1. **邀请表单拒绝合法邮箱** (`src/features/event/actions.ts:20`)
   - **Evidence**: 浏览器的邮箱输入框和 mock API 的校验都接受 `alex!events@example.com`。Server Action 使用 Zod 默认的 `z.email()`，会拒绝本地部分含 `!` 的地址，导致请求在调用邀请接口前终止。相关位置为 `src/features/event/message-dialog.tsx:53` 和 `mock-api/server.ts:235`。
   - **Impact**: 用户填写合法地址后会收到无效邮箱提示，无法完成邀请。

2. **上一次提交的结果会覆盖重新打开的表单** (`src/features/event/message-dialog.tsx:27`)
   - **Evidence**: 邀请、联系和举报共用的弹窗允许用户在请求进行中关闭或重新打开。重新打开会清空 `feedback`，但上一次请求返回后仍会写入同一个状态。如果用户已经开始填写新内容，旧请求的成功提示会替换表单并丢弃新输入。提醒弹窗有同样的状态问题，旧请求成功后会关闭重新打开的弹窗。见 `src/features/event/reminder-dialog.tsx:19` 和 `src/features/event/reminder-dialog.tsx:28`。
   - **Impact**: 用户可能丢失新输入，或把上一次提交成功误认为当前填写的内容已发送。

### Medium

1. **手机上的重新报名按钮只有 36 px 高** (`src/features/event/registration-controls.tsx:48`)
   - **Evidence**: **Register Again** 使用默认 `h-9` 按钮。移动端的 44 px 样式只覆盖 `.event-control` 和 `.dialog-actions button`，恢复按钮位于 `.registration-actions` 中。见 `src/components/ui/button.tsx:20` 和 `src/app/globals.css:391`。
   - **Impact**: 取消后唯一的恢复操作低于规格要求的 44×44 px 触控区域。

2. **表单输入框的边框对比度不足** (`src/app/globals.css:333`)
   - **Evidence**: 邀请邮箱框、联系留言框和举报原因框都使用 `#9da1a4` 边框。边框对白色弹窗的对比度约为 2.6:1。
   - **Impact**: 输入区域低于规格要求的 3:1 控件对比度，未聚焦时更难辨认。

3. **平板上的二维码关闭按钮不可见** (`src/app/globals.css:313`)
   - **Evidence**: 关闭按钮默认透明，只有悬停、键盘焦点或宽度不超过 767 px 时才显示。834 px 的触控平板不满足常驻显示条件，也没有鼠标悬停。见 `src/app/globals.css:326` 和 `src/app/globals.css:411`。
   - **Impact**: 平板用户仍可点遮罩退出，但弹窗内没有可见的关闭入口。

4. **提醒弹窗接收了未使用的服务端字段** (`src/features/event/registration-card.tsx:52`)
   - **Evidence**: 服务端传入完整的 `registration.readiness`。客户端只读取 `title`、`summary` 和 `reminderChannel`，`profileComplete` 也随 props 一起序列化。见 `src/features/event/reminder-dialog.tsx:12` 和 `src/types/event.ts:41`。
   - **Impact**: 该客户端组件超出了规格要求的最小 props 范围。

### Low

1. **桌面文字宽度和换行有小幅偏差** (`src/app/globals.css:222`)
   - **Evidence**: 活动详情参考图中的正文链接在 `The One Person` 后换行，候选截图在 `The One` 后换行。二维码参考图的邮箱也比候选截图多显示几个字符。见 `screen-1-event-detail.png`、`desktop-1440x900.png`、`screen-2-ticket-modal.png`、`desktop-qr-modal-1440x900.png` 和 `src/app/globals.css:312`。
   - **Impact**: 正文行尾和票面信息的截断位置与参考图有细微差异，页面结构和阅读层级一致。

COUNTS: H=2 M=4 L=1