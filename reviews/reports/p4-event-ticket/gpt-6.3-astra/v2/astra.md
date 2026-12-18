## Verification

- `npm run typecheck` 通过，退出码 0。
- `npm run lint` 通过，退出码 0，无警告。
- `npm run build` 通过，退出码 0。
- `runtime.json` 显示 `/` 和 `/api/calendar` 均返回 200，二维码弹窗成功打开。三个目标尺寸均无横向溢出、坏图、页面异常或水合错误。控制台有 6 条警告，未发现可归因于候选代码的错误。
- 只读文件及依赖清单均未修改。预录证据未覆盖写操作和 CLS，相关检查仅基于源码。

## Findings

### High

1. **部分写操作未处理 Server Action 请求失败** (`src/features/event/subscribe.tsx:16`)
   - **Evidence**: `preferences.tsx:15,58` 和 `subscribe.tsx:16` 直接等待 `mutateEvent()`，没有捕获请求本身的异常。`actions.ts:68` 只能捕获服务端执行期间的 API 异常。相比之下，`message-dialog.tsx:58-68` 同时处理了请求异常。
   - **Impact**: 浏览器提交请求时一旦断网，订阅、取消报名、重新报名和提醒设置都会将异常抛给 React 错误边界，无法在原界面显示失败反馈并重试。

2. **取消报名提交期间仍可选择保留报名** (`src/features/event/preferences.tsx:39-40`)
   - **Evidence**: 提交取消请求后，只有 **Cancel Registration** 被禁用。**Keep Registration** 仍可点击，且只关闭弹窗，不会撤销已提交的请求。
   - **Impact**: 用户在请求完成前选择保留报名，随后仍会被取消报名，票券也会失效。

### Medium

1. **移动端键盘焦点顺序与页面顺序脱节** (`src/app/page.tsx:27-39`)
   - **Evidence**: 源码先渲染整个左栏，再渲染活动详情。`responsive.css:25-28` 仅通过 CSS `order` 将社区信息移到页面末尾。`mobile-390x844.png` 可见实际展示顺序。
   - **Impact**: 移动端键盘用户离开导航栏后，焦点先跳到页面下方的主办方和举报等控件，再返回上方的活动详情和报名操作，破坏规格要求的任务优先顺序。

2. **移动端取消报名与提醒入口间距不足** (`src/features/event/responsive.css:38`)
   - **Evidence**: `.cancel-link` 使用上下 `-10px` 外边距，`registration.css:113` 的卡片底部内边距为 `16px`。取消按钮实际点击区域与下方 `.ready` 之间只剩约 `6px`。
   - **Impact**: 低于移动端相邻控件至少 `8px` 的明确要求，增加误触风险。

3. **表单输入框边界对比度不足** (`src/features/event/message-dialog.tsx:41-42`)
   - **Evidence**: 邀请、联系主办方和举报表单统一使用 `border-neutral-300`、`bg-neutral-50`，弹窗背景为白色。输入框边界与背景对比度约为 `1.5:1`。
   - **Impact**: 未达到规格要求的交互控件 `3:1` 对比度，低视力用户难以辨认输入区域。

### Low

1. **较窄屏幕缺少部分导航内容** (`src/features/event/responsive.css:5,16`)
   - **Evidence**: 平板和手机隐藏了 `viewer.clockDisplay`，手机还隐藏了 **Create Event**。`navigation.tsx:8-13,25` 的折叠菜单只包含三个左侧导航项。平板和手机截图均可确认。
   - **Impact**: 顶栏缺少规格列出的部分信息和入口，移动菜单也没有补回创建活动入口。

COUNTS: H=2 M=3 L=1