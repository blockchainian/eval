## Verification
- `npm run typecheck`：通过，退出码 0。
- `npm run lint`：通过，退出码 0，无警告。
- `npm run build`：通过，退出码 0。
- `runtime.json` 显示 `/` 和 `/api/calendar` 均返回 200，二维码弹窗成功打开。三个视口均无横向溢出、损坏图片或页面异常。控制台警告来自浏览器扩展。
- 已对比两张参考图和四张渲染截图。写操作通过静态检查核对，预录数据未覆盖实际提交过程，也没有 CLS 测量结果。
- 清单确认只读 fixture、原始图片和依赖文件均未修改。

## Findings

### High

None.

### Medium

1. **手机端键盘焦点顺序与页面布局不一致** (`src/app/page.tsx:20-29`)
   - **Evidence**: 社区区域在 DOM 中排在活动详情和报名卡之前。`src/features/event/event.css:191-193` 只通过 CSS `order` 将它移到页面底部。
   - **Impact**: 手机端使用键盘或屏幕阅读器时，会先进入社区、订阅和举报等控件，再回到活动详情和报名操作，破坏 `SPEC.md:16` 要求的任务优先顺序。

2. **首页入口对比度不足** (`src/features/event/event.css:23`)
   - **Evidence**: `src/features/event/navigation.tsx:19` 的首页链接仅显示星形图标。前景色为 `#969b9e`，背景色为 `src/app/globals.css:4` 的 `#f3f5f7`，对比度约为 2.56:1。
   - **Impact**: 低于 `SPEC.md:21` 对交互控件要求的 3:1。

3. **桌面报名卡确认文字换行，导致后续内容下移** (`src/features/event/registration.css:19-27`)
   - **Evidence**: `screen-1-event-detail.png` 中确认文字和邮箱在同一行，`desktop-1440x900.png` 中邮箱独占第二行。按相同显示比例比较，报名卡高度从约 300px 增至 325px。
   - **Impact**: 操作按钮、提醒设置和活动介绍整体下移约 25px，改变了参考图的卡片比例和页面纵向布局。

### Low

1. **二维码弹窗多出蓝色外框** (`src/app/globals.css:31`)
   - **Evidence**: `desktop-qr-modal-1440x900.png` 中弹窗外围有明显的蓝色焦点框，`screen-2-ticket-modal.png` 中只有圆角和阴影。全局 `:focus-visible` 样式也作用于弹窗容器。
   - **Impact**: 弹窗打开时的边缘样式与参考图存在轻微差异。

2. **报名状态执行了未使用的乐观更新** (`src/features/event/preferences.tsx:78`)
   - **Evidence**: `ChangeRegistration` 调用 `useUpdate`，但仅使用 `pending`、`update` 和 `error`。第 18 行更新的乐观状态 `value` 没有参与渲染，界面仍由 `cancelled` 属性决定。
   - **Impact**: 取消和恢复报名时产生无实际用途的状态更新，增加了状态管理复杂度。

COUNTS: H=0 M=3 L=2