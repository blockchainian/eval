## Verification

- `npm run typecheck`、`npm run lint`、`npm run build` 均通过，退出码均为 `0`。
- `_review_artifacts/runtime.json` 记录 `/` 和 `/api/calendar` 均返回 `200`，日历响应类型为 `text/calendar`。二维码弹窗成功打开，页面错误列表为空。控制台有浏览器扩展相关警告。
- 已将桌面详情页和二维码弹窗分别与两张参考图对照，并检查了平板和手机截图。三个视口均无横向溢出或坏图。写入流程通过静态代码核对，预录证据未覆盖实际提交或 CLS。

## Findings

### High

1. **导航菜单里的操作没有目的地** (`src/features/site-header/nav-links.ts:9`)
   - **Evidence**: **Events**、**Calendars**、**Discover** 和 **Create Event** 指向页面上不存在的锚点。手机端的 **Search** 和 **Notifications** 只关闭菜单，桌面端对应按钮没有处理函数。见 `src/features/site-header/components/mobile-menu.tsx:60` 和 `src/features/site-header/components/site-header.tsx:65`。
   - **Impact**: `SPEC.md:16` 要求手机端通过菜单保留次要导航。菜单可以打开，但这些操作无法到达对应目的地或打开对应功能。

2. **表单提交失败后会清空用户输入** (`src/components/form-dialog.tsx:94`)
   - **Evidence**: 邀请、联系主持人和举报共用非受控字段，通过 React 的表单 action 提交。验证失败时，Server Action 正常返回错误对象，React 仍会重置字段。例如，联系主持人的消息超过 2,000 字符时，`src/features/event/actions/event-actions.ts:11` 会返回长度错误，同时清空原消息。
   - **Impact**: 用户无法直接修改出错的内容后重试。三个写入流程都受影响，长消息或举报理由需要重新输入。

### Medium

1. **键盘焦点指示低于对比度要求** (`src/features/registration/components/readiness-reminder.tsx:52`)
   - **Evidence**: 提醒入口、取消报名、订阅和手机菜单都移除了默认轮廓，只在浅色背景上画 `focus-visible:ring-neutral-900/20`。焦点环与周围背景约为 `1.5:1`。另见 `src/features/registration/components/cancel-registration-dialog.tsx:47`、`src/features/event/components/subscribe-button.tsx:39` 和 `src/features/site-header/components/mobile-menu.tsx:49`。
   - **Impact**: 键盘用户难以辨认当前焦点，低于 `SPEC.md:21` 对交互控件要求的 `3:1`。

2. **报名组件向客户端传入了多余的 API 字段** (`src/features/registration/components/registration-card.tsx:74`)
   - **Evidence**: 二维码弹窗收到完整的 `ticket`，提醒组件在同一文件第 97 行收到完整的 `registration.readiness`。客户端的 `Pick` 类型只约束 TypeScript 类型，实际传输的对象仍包含弹窗未使用的 `ticketId`、`eventSlug`、`status` 和提醒组件未使用的 `profileComplete`。
   - **Impact**: 两处都违反了 `SPEC.md:26` 对 Server Component 只传最少必要字段的要求。

### Low

1. **两张桌面截图有轻微的字重和描边偏差** (`src/features/event/components/event-heading.tsx:28`)
   - **Evidence**: 对照 `reference/screen-1-event-detail.png` 和 `desktop-1440x900.png`，渲染版主标题略窄，分区标题字重略轻。对照 `reference/screen-2-ticket-modal.png` 和 `desktop-qr-modal-1440x900.png`，渲染版二维码外框的虚线更细，票面姓名和邮箱的字重略轻。另见 `src/components/section-heading.tsx:15` 和 `src/features/registration/components/ticket-pass-dialog.tsx:33`。
   - **Impact**: 详情页和票面的视觉强调比参考图略弱，布局和内容层级一致。

2. **保留了没有调用方的样式配置** (`src/components/section-heading.tsx:6`)
   - **Evidence**: 三处 `SectionHeading` 调用都未传入 `className`。`src/app/globals.css:13` 和第 27 行定义的活动强调色也没有使用方，封面阴影直接取 API 返回的 `themeColor`。
   - **Impact**: 这些配置增加了需要维护的接口和样式变量，对当前页面没有作用。

COUNTS: H=2 M=2 L=2