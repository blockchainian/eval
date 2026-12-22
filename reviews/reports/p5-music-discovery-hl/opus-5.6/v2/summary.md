# Calibrated Review Summary — `p5-music-discovery-hl` / `opus-5.6` / `v2`

- **Astra (high)**: H=2, M=3, L=3（其中 M1 分类封面裁切经核对系只读预裁切素材本身所致，计为误报排除）
- **Fable (high)**: H=0, M=0, L=2
- **Calibrated**: **H=0, M=4, L=5**

## Findings

### High
None.

### Medium
1. **搜索刷新失败时缓存掩盖错误，且未缓存筛选项失败后筛选条消失** (`src/screens/search-results-screen.tsx:48-59`) — Astra H1（降级至 Medium：仅影响断网/刷新失败边界）。
2. **连续快速反向乐观操作均失败时回滚至错误状态** (`src/hooks/use-save-library-item.ts:52-72`, `use-follow-artist.ts:38-58`) — Astra H2（降级至 Medium：需并发连击且双失败+刷新失败）。
3. **搜索顶栏 32pt 父容器限制 `hitSlop` 且结果行操作按钮负边距重叠 3pt** (`src/features/search/search-header.tsx:33-60`, `search-result-row.tsx:68-70`) — Astra M2。
4. **大字号下艺人操作栏与带视频标记的播放次数横向溢出** (`src/features/artist/popular-track-row.tsx:99-120`, `artist-action-bar.tsx:102-139`) — Astra M3。

### Low
1. **部分标题字重（900）与字距（-2）和参考图略有差异** (`src/theme/tokens.ts:41-61`) — Astra L1。
2. **每次收藏遍历并重建全部已缓存的搜索与艺人查询** (`src/hooks/use-save-library-item.ts:14-38`) — Astra L2。
3. **测试辅助端口探测存在短暂 TOCTOU 竞争窗口** (`tests/support/mock-api-server.ts:20-42`) — Astra L3。
4. **4 处圆角封面漏加 `borderCurve: 'continuous'`** (`src/features/artist/popular-track-row.tsx:94`) — Fable L1。
5. **三个 mutation hook 重复实现同一套乐观更新/回滚骨架** (`src/hooks/use-follow-artist.ts:38`) — Fable L2。

COUNTS: H=0 M=4 L=5
