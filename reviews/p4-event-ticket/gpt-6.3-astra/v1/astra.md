## Verification
- `npm run typecheck`：通过，退出码 0。
- `npm run lint`：通过，退出码 0。
- `npm run build`：通过，退出码 0。
- `_review_artifacts/runtime.json` 显示首页渲染成功，票券弹窗正常打开，无控制台错误、页面异常、请求失败或 hydration 错误。三个视口均无横向溢出。
- 已对比两张参考图和四张渲染截图。桌面 1512×945、平板 768×1024、手机 390×844。规格指定的 1440×900 和 834×1194 未提供实测截图。未运行 `npm test`，也没有 CLS 实测数据。
- 清单确认只读 fixture、图片资源及依赖文件均未修改。

## Findings

### High
1. **取消请求提交后仍可选择保留门票** (`src/features/event/registration-status.tsx:46`)
   - **Evidence**: 确认取消后，只有 **Cancel Registration** 被 `pending` 禁用。**Keep Ticket** 仍可点击，且仅关闭弹窗，已经发出的取消请求会继续执行。
   - **Impact**: 请求尚未完成时，用户选择保留门票，最终仍会被取消报名，界面承诺与服务器状态不一致。

2. **手机菜单点击 Events 后仍停留在弹窗** (`src/features/event/mobile-menu.tsx:18`)
   - **Evidence**: 菜单直接渲染导航链接，没有绑定关闭操作。`src/features/event/navigation.tsx:10` 的 **Events** 指向当前页面 `/`，同路由客户端导航会保留现有弹窗状态。
   - **Impact**: 用户选择活动入口后仍需手动关闭菜单，手机导航流程未完成。

### Medium
1. **订阅按钮的无障碍名称与按下状态冲突** (`src/features/event/subscription.tsx:24`)
   - **Evidence**: 已订阅时按钮同时声明 `aria-label="Unsubscribe"` 和 `aria-pressed={true}`，取消订阅后名称又变成 `Subscribe`，状态变为 `false`。
   - **Impact**: 屏幕阅读器会把已订阅状态描述成“取消订阅，已按下”。切换按钮的名称随状态反转，用户难以准确判断当前订阅状态。

2. **提醒组件接收了未使用的服务器数据** (`src/features/event/registration.tsx:66`)
   - **Evidence**: 整个 `readiness` 对象传入客户端组件。`src/features/event/reminder.tsx:11-33` 只读取 `title`、`summary` 和 `reminderChannel`，没有使用 `profileComplete`。
   - **Impact**: 违反 `SPEC.md:36` 对 Server Component 向 Client Component 只传最少必要属性的明确要求。

### Low
1. **次要文字和倒计时颜色偏深** (`src/features/event/reminder.tsx:30`)
   - **Evidence**: 对比 `screen-1-event-detail.png` 与 `desktop-1512x945.png`，导航、提醒区域、联系主办方和举报入口的灰色明显更深，倒计时橙色偏棕。相关位置还包括 `navigation.tsx:19`、`message-dialogs.tsx:15`、`registration.tsx:38`。
   - **Impact**: 次要信息的视觉权重高于参考图。整体布局一致，调整时仍需满足规格要求的对比度。

2. **部分操作图标与参考图轮廓不一致** (`src/features/event/message-dialogs.tsx:85`)
   - **Evidence**: 桌面参考图中的邀请按钮使用弯曲分享箭头，实际使用直角 `Forward`。订阅、二维码及主办方 X 图标也存在轮廓或尺寸差异，见 `subscription.tsx:11`、`ticket-pass.tsx:25`、`community.tsx:44`。
   - **Impact**: 操作区域的细节还原度略低，主要布局和信息层级保持一致。

3. **票券弹窗底部透出背景文字** (`src/features/event/ticket-pass.tsx:30`)
   - **Evidence**: `ticket-modal-1512x945.png` 的姓名和邮箱区域能隐约看到下层报名卡片文字，`screen-2-ticket-modal.png` 对应区域更干净。弹窗使用了 `bg-white/85`。
   - **Impact**: 弹窗表面与参考图存在轻微差异，降低了票券信息区的视觉分离度。

COUNTS: H=2 M=2 L=3
