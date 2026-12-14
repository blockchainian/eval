## Verification

- `npm run typecheck` 通过，退出码 `0`。
- `npm run lint` 通过，退出码 `0`。
- `npm run build` 通过，退出码 `0`。
- `_review_artifacts/runtime.json` 记录 `/` 返回 `200 text/html`，`/api/calendar` 返回 `200 text/calendar`。二维码弹窗成功打开。三个目标视口均无横向溢出或破损图片。控制台记录了 `MaxListenersExceededWarning` 和 `ObjectMultiplex` 警告，页面错误列表为空，未见 hydration 错误。写操作基于静态代码审查，预录数据未提供 CLS 数值。

## Findings

### High

1. **上一次提交的结果会清掉新草稿** (`src/features/event/message-dialog.tsx:47`)
   - **Evidence**: 请求进行中，弹窗右上角的关闭按钮仍可用。关闭后立即重新打开，表单允许输入新内容。上一次请求成功返回时，`setSent(true)` 会把当前表单替换为成功提示。邀请、联系主办方和举报共用这段逻辑。关闭按钮见 `src/features/event/modal.tsx:26`，表单切换见 `src/features/event/message-dialog.tsx:66`。
   - **Impact**: 用户可能丢失新草稿，并把上一次请求的成功提示误认为当前草稿已经发送。

2. **写操作连接中断时会丢失当前操作界面** (`src/features/event/registration-controls.tsx:16`)
   - **Evidence**: 各客户端入口直接 `await updateEvent()`，只处理正常返回的 `result.error`。例如页面已加载、点击确认取消时浏览器与 Next.js 的连接断开，Server Action 调用会拒绝，异常会进入 React 错误边界。订阅、提醒、恢复报名和消息表单都采用相同模式。
   - **Impact**: 用户在这些写操作中得不到就地错误反馈，也无法在原控件或表单中直接重试。

3. **邀请表单会拒绝有效的邮箱地址** (`src/features/event/actions.ts:21`)
   - **Evidence**: 表单的 `type="email"` 和 mock API 的校验都接受 `team!ops@example.com`，但 Server Action 使用的默认 `z.email()` 会拒绝该地址。对应校验见 `src/features/event/message-dialog.tsx:85` 和 `mock-api/server.ts:235`。
   - **Impact**: 用户可以提交有效邮箱，却会收到邮箱无效的提示，邀请没有发出。

### Medium

1. **空白表单字段的边界对比度不足** (`src/app/globals.css:526`)
   - **Evidence**: 邀请邮箱、联系和举报文本框使用 `#c7cbd1` 边框、`#f8f9fa` 填充和白色弹窗背景。边框与两侧的对比度都低于 `3:1`。联系和举报的空白文本框没有其他可见的边界提示。
   - **Impact**: 低视力用户更难定位可编辑区域，未达到 `SPEC.md` 对交互控件的 AA 对比度要求。

2. **报名卡裁掉了提醒按钮的大部分键盘焦点轮廓** (`src/app/globals.css:318`)
   - **Evidence**: 提醒按钮贴住卡片的左右边和底边，焦点轮廓向外偏移 `3px`，而卡片使用 `overflow: hidden`。因此轮廓只剩卡片内部的顶部一段。相关规则见 `src/app/globals.css:25` 和 `src/app/globals.css:423`。
   - **Impact**: 用 Tab 导航时，用户更难辨认当前聚焦的是整条提醒设置按钮。

### Low

1. **移动端正文链接撑高了所在行** (`src/app/globals.css:686`)
   - **Evidence**: `mobile-390x844.png` 中，含 **The One Person Framework** 的一行明显比同段相邻两行高。正文里的链接被设为 `44px` 高的 `inline-flex` 盒子。
   - **Impact**: 阅读 **About Event** 时会遇到一处明显的行距跳变。

2. **样式表和日历链接保留了未使用的声明** (`src/app/globals.css:7`)
   - **Evidence**: `--surface-control` 和 `--text-tertiary` 没有引用，`src/features/event/registration-card.tsx:44` 的 `calendar-button` 也没有对应规则。
   - **Impact**: 这些声明增加了样式排查成本，对页面没有效果。

COUNTS: H=3 M=2 L=2