# Calibrated Review Summary — `p5-music-discovery` / `opus-5.6` / `v3`

- **Astra (high)**: H=2, M=2, L=3
- **Fable (high)**: H=0, M=1, L=5
- **Calibrated**: **H=0, M=4, L=7**

## Findings

### High
None.

### Medium
1. **筛选 chips 走独立请求，断网恢复点击重试后筛选条仍可能缺失** (`src/features/search-results/use-catalog-search.ts:16`) — Astra H1 / Fable M1（校准为 Medium：仅影响首次加载断网后重试边界）。
2. **连续反向乐观操作均失败且刷新失败时回滚至错误状态** (`src/hooks/use-artist-follow.ts:58`, `src/hooks/use-library-save.ts:72`, `src/features/artist-profile/use-artist-playback.ts:86`) — Astra H2（校准为 Medium：需并发连击且双失败+刷新失败）。
3. **部分控件实际触摸范围受父容器裁切不足 44×44 pt** (`src/features/search-results/search-results-header.tsx:106`, `src/features/search-home/search-home-top-bar.tsx:36`, `src/features/artist-profile/artist-action-row.tsx:31`) — Astra M1。
4. **发现卡片固定宽高比且 `overflow: 'hidden'`，大字号下可能裁切标题** (`src/features/search-home/discover-card-row.tsx:54`) — Astra M2。

### Low
1. **空查询时切换筛选项不会重新请求 API** (`src/features/search-results/use-catalog-search.ts:34`) — Astra L1。
2. **Top Artist 行 VoiceOver 标签遗漏艺人副标题与认证状态** (`src/features/search-results/top-artist-row.tsx:19`) — Astra L2 / Fable L5。
3. **`package.json` 的 `@types/node` 与 `package-lock.json` 根开发依赖列表不一致** (`package.json:45`) — Astra L3。
4. **用 `key` 重挂整个结果列表实现滚回顶部** (`src/features/search-results/search-results-screen.tsx:91`) — Fable L1。
5. **两处卡片网格与三个 mutation hook 存在近似重复骨架** (`src/features/search-home/browse-all-grid.tsx:15`, `src/hooks/use-artist-follow.ts:46`) — Fable L2。
6. **结果页搜索输入框缺少 placeholder** (`src/features/search-results/search-results-header.tsx:41`) — Fable L3。
7. **Tab 栏渐变及少量颜色字面量硬编码未走主题 token** (`src/components/navigation/tab-bar-fade.tsx:8`) — Fable L4。

COUNTS: H=0 M=4 L=7
