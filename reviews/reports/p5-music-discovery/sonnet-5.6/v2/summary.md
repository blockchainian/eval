# Calibrated Review Summary — `p5-music-discovery` / `sonnet-5.6` / `v2`

- **Astra (high)**: H=3, M=3, L=4
- **Fable (high)**: H=0, M=0, L=5
- **Calibrated**: **H=0, M=3, L=6**

## Findings

### High
None.

### Medium
1. **连续点击播放、随机播放、关注或收藏时可能丢失状态切换** (`src/features/artist-profile/artist-profile-content.tsx:46-71`, `src/features/artist-profile/use-playback.ts:10-16`, `src/features/search-results/search-results-screen.tsx:61-63,131-135`) — Astra H1（校准为 Medium：常规单次点击正常，仅在首次请求未返回前连续快速点击时会基于同一渲染状态重复提交相同目标值）。
2. **搜索输入框和清除按钮的实际触控高度受 32 pt 父容器限制不足 44 pt** (`src/features/search-results/search-header.tsx:43-69,111-134`) — Astra M1。
3. **艺人页返回按钮随头图滚动进入顶部状态栏安全区** (`src/features/artist-profile/artist-hero.tsx:18-35`, `src/features/artist-profile/artist-back-button.tsx:21-26`) — Astra M2 + Fable L2（`isPastHero` 遮挡层需滚过整张头图才生效，小幅上滚时返回箭头即进入状态栏区域）。

### Low
1. **搜索页关注和收藏请求失败时静默忽略，缺少错误提示** (`src/features/search-results/search-results-screen.tsx:61-63,131-135`, `src/hooks/use-follow-artist.ts`, `src/hooks/use-save-item.ts`) — Astra H2 + Fable L1（校准为 Low：SPEC 未强制要求 mutation 错误弹窗，但与艺人页的 `showRequestError` 行为不一致）。
2. **热门曲目播放次数行缺少 `flexShrink`，大字号下可能挤入右侧菜单** (`src/features/artist-profile/popular-track-row.tsx:36-44,86-107`) — Astra M3（校准为 Low：默认字号下显示正常，仅在大字号 Dynamic Type 场景存在溢出风险）。
3. **部分圆角封面图片缺少 `borderCurve: 'continuous'`** (`src/features/search-results/search-result-row.tsx:59`, `src/features/artist-profile/popular-track-row.tsx:84`, `src/features/artist-profile/artist-media-row.tsx:39`, `src/features/artist-profile/artist-action-row.tsx:126`, `src/features/search-home/start-browsing-tile.tsx:42`, `src/features/search-home/browse-all-tile.tsx:43`) — Astra L1 + Fable L3。
4. **活动行组件在搜索结果页与艺人页之间重复实现** (`src/features/search-results/upcoming-event-row.tsx:11-75`, `src/features/artist-profile/artist-event-row.tsx:11-75`) — Astra L2 + Fable L4。
5. **实时搜索缺少防抖且未透传 `signal` 取消旧请求** (`src/features/search-results/search-results-screen.tsx:35`) — Fable L5。
6. **部分筛选测试未断言对应类别的正确返回内容** (`tests/search-results.test.tsx:105-113`) — Astra L4。

COUNTS: H=0 M=3 L=6
