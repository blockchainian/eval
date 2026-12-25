# Calibrated Review Summary — `p4-event-ticket-hl` / `opus-5.6` / `v1`

- **Astra (high)**: H=1, M=3, L=3
- **Fable (high)**: H=0, M=0, L=5
- **Calibrated**: **H=0, M=0, L=9**

## Findings

### High
None.

### Medium
None.

### Low
1. **弱化文字与倒计时强调色较参考图偏深** (`src/app/globals.css:13-17`) — Astra L1 + Fable L1（`--text-tertiary: #6b6f76` 与 `--accent-countdown: #b44d0e` 较参考图浅灰层级与亮橙强调色偏深）。
2. **二维码票面虚线边框与底部阴影略有差异** (`src/features/registration/components/ticket-qr-dialog.tsx:43`, `src/components/ui/dialog.tsx:39`) — Astra L2（虚线间距较疏，底部阴影衰减较快）。
3. **`Featured in` 标签文字对比度略低于 4.5:1** (`src/features/event/components/event-headline.tsx:16`) — Fable L2（`#6b6f76` 位于 `#edeff1` 上约 4.38:1，差距极小）。
4. **手机菜单展开时跨过 768px 断点仅隐藏内容而遮罩残留** (`src/features/navigation/components/mobile-menu.tsx:21`, `src/components/ui/dialog.tsx:34-39`) — Astra H1（降级至 Low：属窗口跨越断点的恢复边界，非主流程缺陷）。
5. **手机端 `Create Event` 入口被隐藏且未收进移动菜单** (`src/features/navigation/components/site-header.tsx:47`, `src/features/navigation/components/mobile-menu.tsx:35-47`) — Fable L3（`< 768px` 时 `max-md:hidden` 隐藏且未出现在菜单中，属占位弹窗入口）。
6. **手机端取消报名链接负外边距抵消上方按钮间距** (`src/features/registration/components/cancel-registration-dialog.tsx:37`, `src/features/registration/components/confirmed-registration.tsx:64`) — Astra M2（降级至 Low：`-my-3` 抵消了 `mt-3` 的 12px 间距；`TicketQrDialog` 的 `sr-only` 关闭按钮仅作键盘/读屏兜底，不计入触控目标缺陷）。
7. **取消或恢复报名后触发组件卸载导致键盘焦点丢失** (`src/features/registration/components/registration-card.tsx:37`, `src/features/registration/components/cancel-registration-dialog.tsx:22-32`) — Fable L4（状态切换后未将焦点移至新状态或通过 live region 播报）。
8. **日历下载及联系/举报 E2E 断言覆盖略浅** (`tests/ticket-calendar.spec.ts:44-48`, `tests/mutations.spec.ts:109,135`) — Astra M3（降级至 Low：`.ics` 用例未校验 `END:VEVENT`/`END:VCALENDAR`，联系与举报用例仅校验成功提示状态）。
9. **区块标题存在未使用参数及局部样式字符串重复** (`src/components/ui/section-heading.tsx:5`, `src/features/support/components/contact-host-dialog.tsx:15`, `src/features/registration/components/confirmed-registration.tsx:38`) — Astra L3 + Fable L5（`SectionHeading` 的 `className` 未被调用方传入，两处弹窗触发与次级按钮样式重复）。

*(注：Astra M1 指 `cancelRegistration`/`restoreRegistration` 未用 Zod 校验，因两个 Server Action 均无入参，排除。)*

COUNTS: H=0 M=0 L=9
