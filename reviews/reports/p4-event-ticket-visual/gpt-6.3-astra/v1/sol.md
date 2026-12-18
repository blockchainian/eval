## Verification

- `npm run typecheck`、`npm run lint`、`npm run build` 全部通过，退出码均为 `0`。
- `_review_artifacts/runtime.json` 记录 `/` 和 `/api/calendar` 均返回 `200`，日历响应类型为 `text/calendar`，二维码弹窗成功打开。三个目标视口均无横向溢出或破图，页面错误列表为空。控制台记录了内容脚本相关警告。
- 对照了两张参考图和四张渲染截图，覆盖桌面详情页、桌面二维码弹窗、平板和手机详情页。写操作通过静态代码核查。现有证据未覆盖实际写入、键盘操作和 CLS 测量。

## Findings

### High

1. **「Featured in Singapore」链接没有目标** (`src/features/event/details.tsx:10`)
   - **Evidence**: 徽标渲染为链接，使用 `mock-api/fixture.ts:149` 提供的 `#featured-singapore`。候选页面没有对应的元素 ID。
   - **Impact**: 鼠标点击或键盘激活后，浏览器只更新 URL 片段，用户无法到达徽标所指的内容。

### Medium

1. **手机端键盘顺序与页面布局不一致** (`src/app/page.tsx:20`)
   - **Evidence**: DOM 中社区区域位于活动详情之前。`src/features/event/event.css:192` 用 CSS 把社区区域移到页面底部，手机截图也显示了这个视觉顺序。
   - **Impact**: 键盘焦点先经过社区、订阅、联系和举报控件，才到达场地和报名卡。屏幕阅读器也会先读社区内容，打乱 `SPEC.md:16` 要求的任务优先顺序。

2. **手机菜单遗漏桌面页头项目** (`src/features/event/navigation.tsx:23`)
   - **Evidence**: `src/features/event/event.css:170` 在窄屏隐藏 **Create Event**、搜索和通知。展开菜单只渲染 **Events**、**Calendars** 和 **Discover**。
   - **Impact**: 这三项从窄屏页头消失，在展开菜单里也无法找到，未完整满足 `SPEC.md:16` 的导航折叠要求。

3. **首页控件的对比度低于要求** (`src/features/event/event.css:23`)
   - **Evidence**: 首页链接以 `#969b9e` 显示星形图标，页面背景为 `#f3f5f7`，两者对比度约为 `2.6:1`。
   - **Impact**: 这是首页链接唯一可见的标识，低于 `SPEC.md:21` 对交互控件要求的 `3:1`。

4. **桌面报名卡的确认邮件换行，撑高卡片** (`src/features/event/registration.css:20`)
   - **Evidence**: `screen-1-event-detail.png` 中确认文案和邮箱显示在同一行。`desktop-1440x900.png` 中邮箱独占一行，报名卡底部从参考图折算后的约 `662px` 下移到约 `688px`。
   - **Impact**: 报名按钮、提醒区和 **About Event** 随之下移，改变了桌面详情页的间距和卡片比例。

### Low

1. **二维码弹窗多出一圈蓝色描边** (`src/app/globals.css:31`)
   - **Evidence**: `desktop-qr-modal-1440x900.png` 的弹窗外沿显示了全局 `:focus-visible` 规则定义的蓝色描边。`screen-2-ticket-modal.png` 的对应位置只有浅色边缘和阴影。
   - **Impact**: 弹窗边缘比参考图更突出。二维码、标题和票券信息的布局保持一致。

2. **报名状态计算了未使用的乐观值** (`src/features/event/preferences.tsx:78`)
   - **Evidence**: `ChangeRegistration` 复用 `useUpdate`，更新时会写入 `useOptimistic`，但渲染只读取服务端传入的 `cancelled` 和 hook 返回的等待、错误状态。
   - **Impact**: 取消和恢复路径多维护了一份从未参与渲染的临时状态。

COUNTS: H=1 M=4 L=2