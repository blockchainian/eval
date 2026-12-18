## Verification

- `npm run typecheck` 通过，退出码 `0`。`npm run lint` 通过，退出码 `0`。`npm run build` 通过，退出码 `0`。
- `_review_artifacts/runtime.json` 记录 `/` 和 `/api/calendar` 均返回 `200`，二维码弹窗成功打开。桌面、平板和手机三个目标尺寸均无横向溢出或图片加载失败。未记录页面异常或 hydration 错误。控制台有 6 条警告，现有证据无法归因到应用。
- 写入流程和失败分支依据源码审查。预录产物没有 CLS 数据。

## Findings

### High

1. **多个导航控件点了没有有效动作** (`src/features/navigation/components/top-nav.tsx:69`)
   - **Evidence**: **Search** 和 **Notifications** 按钮没有事件处理。`src/features/navigation/nav-items.ts:12` 的 **Calendars**、**Discover** 和第 16 行的 **Create Event** 指向不存在的页内锚点，桌面和手机菜单共用这些地址。`src/features/event/components/event-heading.tsx:10` 也把 Featured 徽章做成了指向不存在锚点的链接。
   - **Impact**: 用户能聚焦并激活这些控件，但无法触发对应操作或到达链接目标。

2. **Apple Wallet 按钮打开了二维码弹窗** (`src/features/registration/components/ticket-pass-dialog.tsx:39`)
   - **Evidence**: 名为 **Add ticket to Apple Wallet** 的按钮和二维码按钮绑定到同一个 `Dialog`。弹窗只显示二维码和票面信息。
   - **Impact**: 注册卡上两个独立入口执行了同一个动作，用户无法通过 Wallet 按钮添加票券。

3. **提交被拒绝后清空用户输入** (`src/components/text-form-dialog.tsx:94`)
   - **Evidence**: 邀请、联系主持人和举报共用这个表单。字段是非受控的，Server Action 返回 `{ ok: false }` 时，表单 action 仍正常完成并触发 React 的字段重置。例如，浏览器接受 `friend@example`，而 `src/features/registration/actions.ts:18` 的 Zod 校验会拒绝它。
   - **Impact**: 用户看到错误后得重新输入才能重试。联系主持人或举报提交失败时，整段草稿也会丢失。

4. **API 连接失败会绕过页面的错误反馈** (`src/lib/api/run-mutation.ts:22`)
   - **Evidence**: 公用写入函数只处理 `ApiRequestError`。`src/lib/api/client.ts:27` 的 `fetch` 如果因连接中断而拒绝，会抛出其他异常，调用方拿不到用于显示错误的 `ActionResult`。`src/app/api/calendar/route.ts:5` 也直接等待上游请求，异常会让下载路由返回通用 `500`。
   - **Impact**: Mock API 在用户操作时断开会让七个写入流程失去原地报错和重试反馈，日历下载也会失败。

### Medium

1. **手机菜单的相邻点击区没有间距** (`src/features/navigation/components/mobile-nav-menu.tsx:9`)
   - **Evidence**: 菜单项有 `min-h-11`，但第 23 行的菜单容器没有为相邻项设置间距。菜单项上的 `gap-3` 只隔开图标和文字。
   - **Impact**: 连续导航项的点击区紧贴，低于手机端要求的 `8px` 间距。

2. **部分键盘焦点和单选状态的对比度不足** (`src/components/ui/button.tsx:7`)
   - **Evidence**: 共享按钮去掉默认轮廓，改用 `20%` 不透明度的深色焦点环，在浅色背景上的对比度约为 `1.5:1`。`src/features/community/components/subscribe-toggle.tsx:39` 的订阅按钮和 `src/features/registration/components/reminder-settings-dialog.tsx:93` 的提醒选项也用了低对比度焦点环。提醒选项第 115 行的未选中圆圈同样低于 `3:1`。
   - **Impact**: 日历、二维码、订阅和提醒等控件的键盘焦点或选中状态更难辨认，低于规格的交互控件对比度要求。

### Low

1. **平板顶栏缺少查看者时间** (`src/features/navigation/components/top-nav.tsx:57`)
   - **Evidence**: `viewer.clockDisplay` 仅在 `lg` 起显示。`tablet-834x1194.png` 中保留了完整顶栏导航，但右侧没有时间。
   - **Impact**: 平板上缺少规格列出的顶栏信息。

2. **手机导航菜单用了留给模态弹窗的阴影** (`src/features/navigation/components/mobile-nav-menu.tsx:23`)
   - **Evidence**: 导航菜单给 `Menu.Popup` 应用了 `shadow-xl`。
   - **Impact**: 普通导航菜单使用了规格留给模态弹窗的表面样式。

COUNTS: H=4 M=2 L=2