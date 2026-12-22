# Calibrated Review Summary — `p4-event-ticket-hl` / `gpt-6.2-sol` / `v5`

- **Astra (high)**: H=0, M=1, L=3
- **Fable (high)**: H=0, M=2, L=5
- **Calibrated**: **H=0, M=3, L=5**

## Findings

### High
None.

### Medium
1. **桌面与平板端钱包图标被 `px-3` 压扁至约 6px** (`src/features/event/ticket-dialog.tsx:15`) — Astra L1 + Fable M1。`registrationControl` 的 `px-3` 覆盖了 `p-0`，在 30px 宽度下将 15px 图标压成小点。
2. **次要文字整体偏深，拉平参考图视觉层级** (`src/app/globals.css:9`, `site-header.tsx:17`) — Astra M1 + Fable L1。导航、提醒入口、联系/举报链接统一使用 `--text-secondary`，倒计时偏暗棕橙。
3. **768–1279px 平板端页头右侧元素消失且无菜单替代** (`src/features/event/site-header.tsx:24`) — Fable M2。时钟、Create Event、搜索与通知全部隐藏。

### Low
1. **标题字重过粗（`font-semibold` 套 `<strong>`）及局部排版间距细微偏差** (`src/features/event/event-about.tsx:11`) — Astra L2 + Fable L2。
2. **首组 E2E 测试缺少初始 API 状态重置** (`tests/event-detail.spec.ts:19`) — Astra L3。
3. **移动端行内 `min-h-11` 导致正文行距不均** (`src/features/event/event-about.tsx:15`) — Fable L3。
4. **导航 `Calendars` 直接下载 `.ics` 且外链硬编码 `lu.ma`** (`src/features/event/site-header.tsx:11`) — Fable L4。
5. **未使用的 CSS 变量及硬编码封面阴影色** (`src/app/globals.css:6`, `page.tsx:29`) — Fable L5。

COUNTS: H=0 M=3 L=5
