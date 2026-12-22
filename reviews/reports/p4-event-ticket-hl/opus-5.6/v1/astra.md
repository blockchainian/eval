## Verification
- `npm run typecheck` 通过，退出码 0。无错误或警告。
- `npm run lint` 通过，退出码 0。无错误或警告。
- `npm run build` 通过，退出码 0。Next.js 16.5.1 成功构建 `/` 和 `/api/calendar`，无错误或警告。
- `_review_artifacts/runtime.json` 记录的隐藏检查 5/5 通过，覆盖资源、依赖、架构、构建、生产环境 SSR、API 写入、响应式布局、弹窗和性能。截图采集成功。记录未列出 CLS 实测值。本次按要求未运行 `npm test`，也未启动浏览器或服务。
- 已逐一对照两张参考图与 1440×900 桌面详情页和票券弹窗。另查了 834×1194 平板和 390×844 手机详情页，首屏均未见横向溢出。手机截图只到报名卡上部，后续顺序和菜单交互按源码核对。没有平板或手机票券截图。
- 清单显示只读的 `mock-api/fixture.ts`、原始图片和依赖清单均未改动，模板文件无删除。

## Findings

### High
1. **提交取消后仍可点击保留报名，但操作无效** (`src/features/registration/components/cancel-registration-dialog.tsx:55`)
   - **Evidence**: 第 26–31 行发出取消请求后，只有 **Cancel Registration** 被 `isCanceling` 禁用。第 60 行的 **Keep Registration** 仍可点击，且只执行 `DialogClose`。相同问题也出现在 `src/features/event/components/event-feedback-form.tsx:71`，发送期间的 **Cancel** 只关闭表单。
   - **Impact**: 在请求返回前点 **Keep Registration**，弹窗会消失，但先前的请求成功后报名仍会取消，票券随之失效。联系主办方和举报表单也会在用户点 **Cancel** 后继续提交。现有保留报名测试只覆盖提交前关闭弹窗。

### Medium
1. **桌面票券下方多出醒目的关闭按钮** (`src/features/registration/components/ticket-qr-dialog.tsx:68`)
   - **Evidence**: `reference/screen-2-ticket-modal.png` 中票券下缘只有阴影。预录的 `screen2-ticket-modal-desktop.png` 在下缘正中多出一个带深色描边的白色圆形叉号。第 70 行的 `lg:not-focus-visible:sr-only` 在按钮获得可见焦点时失效。
   - **Impact**: 预录的桌面打开状态中，按钮突出于票券轮廓，遮住背景的 **Get Ready for the Event**，改变了参考图的视觉层次。

### Low
1. **留言和举报在校验前把文件转成了文本** (`src/features/event/actions.ts:31`)
   - **Evidence**: 第 31、53 行先对 `formData.get(...)` 调用 `String`。如果字段是 `File`，Zod 收到的是非空字符串 `[object File]`，能通过字符串类型和长度校验。
   - **Impact**: 两个 Server Action 都会把错误类型的输入当成有效正文写入 API，返回成功。页面正常输入文本时不受影响。
2. **报名卡的操作图标比参考图细小** (`src/features/registration/components/ticket-qr-dialog.tsx:34`)
   - **Evidence**: 对照 `reference/screen-1-event-detail.png` 与 `screen1-desktop.png`，参考图的二维码按钮是大块分格图形，邀请按钮是宽轮廓分享箭头。实际使用的 `ScanQrCode` 和 `Forward` 内部留白更多，后者见 `src/features/registration/components/invite-friend-dialog.tsx:28`。
   - **Impact**: 两个图标在浅灰按钮上的视觉分量偏轻，尤其是没有文字标签的二维码入口。

COUNTS: H=1 M=1 L=2
