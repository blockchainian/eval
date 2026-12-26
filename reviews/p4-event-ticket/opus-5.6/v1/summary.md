# Calibrated Review Summary — `p4-event-ticket` / `opus-5.6` / `v1`

- **Astra (high)**: H=0, M=4, L=2
- **Fable (high)**: H=0, M=0, L=5
- **Calibrated**: **H=0, M=3, L=6**

## Findings

### High
None.

### Medium
1. **菜单打开时切换到桌面宽度，菜单隐藏但遮罩和模态状态残留** (`src/features/navigation/components/mobile-menu.tsx:29-29`) — Astra M1。
2. **联系和举报测试仅验证成功提示，未核对持久化结果** (`tests/mutations.spec.ts:109-114`) — Astra M3。
3. **移动端取消入口的负外边距抵消了与上方按钮的触控间距** (`src/features/registration/components/cancel-registration-dialog.tsx:37-37`) — Astra M4。

### Low
1. **次要文字和倒计时强调色偏深** (`src/app/globals.css:14`) — Astra L1 + Fable L1。
2. **`Featured in` 标签对比度略低于 4.5:1** (`src/features/event/components/event-headline.tsx:16`) — Fable L2。
3. **手机端隐藏了 Create Event，移动菜单未提供入口** (`src/features/navigation/components/site-header.tsx:47`) — Fable L3。
4. **取消或恢复报名后键盘焦点丢失** (`src/features/registration/components/registration-card.tsx:37`) — Fable L4。
5. **弹窗触发器与次级按钮样式重复** (`src/features/support/components/contact-host-dialog.tsx:15`) — Fable L5。
6. **活动标题、日期和票券信息字重偏轻** (`src/features/event/components/event-headline.tsx:32-32`) — Astra L2。

Astra M2 未计入。取消和恢复报名均无入参，没有需要校验的用户数据。

COUNTS: H=0 M=3 L=6
