# Calibrated Review Summary — `p4-event-ticket` / `gpt-6.2-sol` / `v4`

- **Astra (high)**: H=1, M=2, L=3
- **Fable (high)**: H=0, M=1, L=6
- **Calibrated**: **H=0, M=3, L=7**

## Findings

### High
None.

### Medium
1. **导航弹层用 `<details><summary>` 替代按钮且可同时展开遮挡** (`src/features/event/event-navigation.tsx:31-61`) — Astra M1 + Fable M1。缺少 button 角色、不支持 Escape/外部点击关闭，且多个浮层可重叠。
2. **弹窗提交期间关闭再重开会被旧请求覆盖/关闭** (`src/features/event/action-dialogs.tsx:33-48`, `src/features/event/registration-controls.tsx:64-79`) — Astra H1（降级至 Medium：属于请求在途时关闭重开的边界竞态）。
3. **表单输入框边框对比度不足 3:1** (`src/features/event/action-dialogs.tsx:11`) — Astra M2。`border-neutral-400` 在白底约 2.6:1。

### Low
1. **1024px 以下隐藏 `viewer.clockDisplay`** (`src/features/event/event-navigation.tsx:47`) — Astra L1 + Fable L1。
2. **Server Actions 返回未使用的原始 API 数据** (`src/features/event/event-actions.ts:18-20`) — Astra L2 + Fable L5。
3. **票券测试未验证二维码图片加载** (`tests/event-detail.spec.ts:38`) — Astra L3。
4. **导航占位链接目标误导** (`src/features/event/event-navigation.tsx:10`) — Fable L2。
5. **左栏封面与 Presented By 间距随右栏高度拉大** (`src/app/page.tsx:20`) — Fable L3。
6. **移动端行内 `min-h-11` 破坏正文行距** (`src/features/event/event-overview.tsx:55`, `registration-controls.tsx:127`) — Fable L4。
7. **`playwright.config.ts` 自写浏览器查找且超时偏紧** (`playwright.config.ts:8,49-52`) — Fable L6。

COUNTS: H=0 M=3 L=7
