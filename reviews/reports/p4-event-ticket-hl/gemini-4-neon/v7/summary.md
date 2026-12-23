# Calibrated Review Summary — `p4-event-ticket-hl` / `gemini-4-neon` / `v7`

- **Astra (high)**: H=3, M=8, L=5
- **Fable (high)**: H=0, M=3, L=7
- **Calibrated**: **H=0, M=10, L=7**

## Findings

### High
None.

### Medium
1. **提醒摘要在客户端硬编码，绕过 API 字段** (`src/features/event-detail/components/reminder-channel-dialog.tsx:77-78`) — Astra H1（降级至 Medium）+ Fable M1。
2. **主标题单行渲染且字号偏小，右栏整体上移约 55px** (`src/features/event-detail/components/event-header.tsx:41-48`) — Astra M1 + Fable M3。
3. **票券弹窗垂直位置、遮罩与内边距明显偏离参考图** (`src/components/ui/dialog.tsx:20-39`, `ticket-qr-dialog.tsx:44-65`) — Astra M2 + Fable L1。
4. **移动端场地/社区/正文链接点击区域不足 44×44px** (`src/features/event-detail/components/event-header.tsx:79-84`) — Astra M3 + Fable M2。
5. **倒计时文字对比度约 4.31:1，低于 4.5:1 AA 要求** (`src/app/globals.css:14`) — Astra M4 + Fable L3。
6. **提醒单选组缺少方向键与 roving tabindex，订阅按钮 ARIA 重复播报** (`src/features/event-detail/components/reminder-channel-dialog.tsx:110-151`) — Astra M5 + Fable L4。
7. **提交期间继续输入会被旧请求完成清空** (`src/features/event-detail/components/host-contact-dialog.tsx:43-51`) — Astra H3（降级至 Medium）。
8. **邀请名单增长后弹窗无最大高度与滚动** (`src/features/event-detail/components/invite-friend-dialog.tsx:110-123`) — Astra M6。
9. **联系主办方和举报测试未验证持久化** (`tests/event-detail.spec.ts:185-223`) — Astra M7。
10. **联系/举报弹窗重复实现整套表单逻辑，且多处导航配置/Action 返回值冗余** (`src/features/event-detail/components/host-contact-dialog.tsx:24-123`) — Astra M8/L5 + Fable L6。

### Low
1. **Apple Wallet 按钮指向 `/api/calendar` 下载 `.ics`** (`src/features/event-detail/components/registration-card.tsx:82-86`) — Astra H2（降级至 Low：SPEC 未定义钱包后端）+ Fable L2。
2. **次级文字与控件视觉权重偏重** (`src/app/globals.css:9-11`) — Astra L1。
3. **封面红色光晕扩散过大** (`src/features/event-detail/components/event-cover.tsx:16-21`) — Astra L2。
4. **参会者头像组宽度及正文块间距偏差** (`src/features/event-detail/components/community-sidebar.tsx:136-145`) — Astra L3。
5. **订阅持久化测试基于乐观态立即刷新存在竞态** (`tests/event-detail.spec.ts:120-126`) — Astra L4。
6. **首图使用了 Next 16 已弃用的 `priority` 属性** (`src/features/event-detail/components/event-cover.tsx:27`) — Fable L5。
7. **移动端取消报名链接导致句子异常断行** (`src/features/event-detail/components/cancel-registration-dialog.tsx:48`) — Fable L7。

COUNTS: H=0 M=10 L=7
