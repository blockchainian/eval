## Verification
- `npm run typecheck` — PASS，退出码 0。
- `npm run lint` — PASS，退出码 0，无警告。
- `npm run build` — PASS，退出码 0，成功构建 `/` 和 `/api/calendar`。
- `_review_artifacts/runtime.json` 显示首页渲染成功，票券弹窗正常打开，无控制台错误、页面异常、失败请求，桌面、平板、手机均无横向溢出。

## Findings

### High
1. **上一次提交的结果会覆盖重新打开的表单** (`src/features/event/action-dialogs.tsx:33-48`)
   - **Evidence**: 邀请、联系主办方和举报共用 `MessageDialog`，提交期间关闭再重开后，旧请求完成会无条件覆盖新表单；`registration-controls.tsx:64-79` 提醒弹窗也会被旧请求关闭。
   - **Impact**: 操作结果与当前表单状态不一致。

### Medium
1. **导航弹层可以同时展开并互相遮挡** (`src/features/event/event-navigation.tsx:31-61`)
   - **Evidence**: 移动菜单、搜索和通知使用独立 `<details>` 无互斥，同时展开时互相遮挡。
   - **Impact**: 违反响应式布局与可访问性要求。

2. **多个输入框边界对比度不足** (`src/features/event/action-dialogs.tsx:11`)
   - **Evidence**: 多个输入框与选择框使用 `border-neutral-400`，白底对比度约 2.6:1，低于 3:1。
   - **Impact**: 低于交互控件 3:1 对比度要求。

### Low
1. **平板和手机缺少用户时钟** (`src/features/event/event-navigation.tsx:47`)
   - **Evidence**: `viewer.clockDisplay` 使用 `hidden lg:inline`，移动菜单无替代展示。
   - **Impact**: 1024px 以下时钟信息缺失。

2. **Server Actions 返回不需要的完整 API 数据** (`src/features/event/event-actions.ts:18-20`)
   - **Evidence**: `mutate` 将完整 API 返回值传回客户端，客户端仅消费 `ok` 和 `error`。
   - **Impact**: 冗余序列化与传输。

3. **票券测试没有验证二维码图片实际加载** (`tests/event-detail.spec.ts:38`)
   - **Evidence**: 仅断言 `src` 属性未验证图片可见与加载成功。
   - **Impact**: 未完整覆盖二维码渲染验证。

COUNTS: H=1 M=2 L=3
