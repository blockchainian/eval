## Verification

- `npm run typecheck` — PASS，退出码 0。
- `npm run lint` — PASS，退出码 0，无警告。
- `npm run build` — PASS，退出码 0，成功生成 `/` 和 `/api/calendar`。
- `_review_artifacts/runtime.json` — `/` 渲染成功，票券弹窗正常打开，控制台错误、页面异常、请求失败和 hydration 错误均为 0。1512×945、768×1024、390×844 均无横向溢出。隐藏测试 5/5 通过。
- 预录证据未覆盖指定的 1440×900、834×1194，也未提供 CLS 实测值。按要求未运行 `npm test`。
- `manifest.json` 确认只读 fixture、原始图片和依赖清单均未修改。

## Findings

### High

None.

### Medium

1. **平板导航栏挤在一起** (`src/features/event/site-header.tsx:10`)
   - **Evidence**: `tablet-768x1024.png` 中，Discover 几乎贴住时钟，时钟和 Create Event 都被挤成两行。第 15、29–30 行从 768px 起同时展开完整导航、时钟和创建入口，第 11 行允许左侧容器继续收缩。
   - **Impact**: 违反平板布局不得拥挤的要求。页面虽然没有横向溢出，导航项和时钟的视觉边界已经不清楚。

2. **表单输入框边界对比度不足** (`src/features/event/event-message-dialogs.tsx:9`)
   - **Evidence**: 邀请、联系主办方和举报表单统一使用 `border-neutral-300`，弹窗背景为白色。边框与背景的对比度约为 1.5:1。`src/features/event/reminder-preference.tsx:55` 和 `src/features/event/header-tools.tsx:38` 也使用相同边框。
   - **Impact**: 空白输入区域缺少达到 3:1 的可辨识边界，违反交互控件的对比度要求。

3. **订阅失败提示遮挡社区介绍** (`src/features/event/subscription-toggle.tsx:35`)
   - **Evidence**: 错误提示使用 `absolute top-full right-0 mt-2 w-44`，直接覆盖按钮下方区域。`src/features/event/event-community.tsx:28` 的介绍文字仅留出 `mt-3`，没有为提示预留空间。提示也没有关闭入口。
   - **Impact**: 订阅请求失败后，错误提示会持续遮挡介绍正文，直到再次操作或刷新页面。

### Low

1. **提交失败后丢失表单内容** (`src/features/event/event-message-dialogs.tsx:86`)
   - **Evidence**: 三个表单均使用非受控输入框和 React Form Action。`src/features/event/event-actions.ts:42–47` 及各字段校验分支通过正常返回 `{ error }` 表示失败，React 会在 Action 正常完成后重置非受控字段。
   - **Impact**: 邮箱校验失败需要重新输入，联系主办方或举报请求失败时，用户也会丢失已经写好的正文。

2. **提醒更新期间声明禁用却仍可操作** (`src/features/event/reminder-preference.tsx:39`)
   - **Evidence**: 弹窗触发器只设置 `aria-disabled={pending}`，没有设置 `disabled`，`onOpenChange` 也没有检查 `pending`。第 63 行仅禁用了保存按钮。
   - **Impact**: 更新尚未完成时，用户仍可重新打开弹窗，实际交互行为与辅助技术获得的禁用状态不一致。

3. **初始状态测试依赖已有服务的注册状态** (`tests/event-detail.spec.ts:5`)
   - **Evidence**: 初始渲染、票券和日历测试直接访问页面，假定当前注册状态为 `going`。只有 `tests/event-registration.spec.ts:5–12` 在测试前后重置状态，而 `playwright.config.ts:24` 允许复用已有服务。
   - **Impact**: 如果复用的服务此前已取消注册，单独运行详情测试或按默认顺序运行整套测试都会受残留状态影响，未完全满足测试隔离要求。

4. **客户端收到未使用的注册资料字段** (`src/features/event/registration-card.tsx:71`)
   - **Evidence**: 将完整的 `registration.readiness` 传给客户端组件。`src/features/event/reminder-preference.tsx:12` 的 `Pick` 只限制 TypeScript 类型，不会移除运行时对象中的 `profileComplete`。
   - **Impact**: 多序列化了一个未使用的布尔字段，轻微偏离只传递必要客户端属性的要求。

COUNTS: H=0 M=3 L=4
