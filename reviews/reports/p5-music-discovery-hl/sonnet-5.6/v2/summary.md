# Calibrated Review Summary — `p5-music-discovery-hl` / `sonnet-5.6` / `v2`

- **Astra (high)**: H=3, M=6, L=4
- **Fable (high)**: H=0, M=2, L=6
- **Calibrated**: **H=0, M=7, L=8**

## Findings

### High
None.

### Medium
1. **播放请求进行中会静默丢掉下一次操作，且跨组件防重入不共享** (`src/features/artist-profile/use-artist-playback.ts:21-29`, `src/features/artist-profile/artist-actions.tsx:16,51-66`, `src/screens/artist-profile-screen.tsx:54-65`) — Astra H1 + Fable L1（校准为 Medium：快速连续点击播放、随机或切歌时，同实例请求会被静默丢弃，跨实例并发请求也可能乱序覆盖状态）。
2. **有缓存时刷新失败被隐藏，关注或收藏后可能持续显示旧状态** (`src/screens/search-results-screen.tsx:50-59`, `src/screens/artist-profile-screen.tsx:114-128`, `src/hooks/use-follow-artist.ts:10-16`, `src/hooks/use-save-item.ts:10-17`) — Astra H3（校准为 Medium：需 mutation 成功后再次刷新失败的边界条件）。
3. **首页分类封面主体被过度裁切** (`src/features/search-home/browse-tile.tsx:51-80`) — Astra M6。
4. **底栏渐变开始过晚过淡导致列表内容透出导航图标，且首页年度卡将渐隐硬编码进卡片内部** (`src/app/(tabs)/_layout.tsx:28-34`, `src/hooks/use-tab-bar-height.ts:3-7`, `src/features/search-home/browse-tile.tsx:36-45`) — Astra M5 + Fable M1。
5. **搜索和艺人页多处触控区域不足 44×44 pt** (`src/features/search-results/search-header.tsx:45-55,60-83,116-138`, `src/features/artist-profile/artist-tabs.tsx:13-23,34-44`, `src/features/artist-profile/artist-actions.tsx:45-47`, `src/components/ui/follow-button.tsx:21,33`, `src/features/artist-profile/artist-hero.tsx:27,67-73`) — Astra M1 + Fable M2。
6. **大字号下艺人页内容标签缺少换行或横向滚动策略，右侧 `Merch` 可能溢出屏幕** (`src/features/artist-profile/artist-tabs.tsx:33-57`) — Astra M2。
7. **热门歌曲行的 VoiceOver 标签仅包含歌名，漏读排名、视频标记与播放量** (`src/features/artist-profile/popular-track-row.tsx:34-56`) — Astra M3 + Fable L4。

### Low
1. **搜索结果使用 `keepPreviousData` 期间未标示更新状态，新查询或筛选返回前短暂显示旧的可操作结果** (`src/features/search-results/use-search-results.ts:7-10`, `src/screens/search-results-screen.tsx:29-40,81-107`) — Astra H2（校准为 Low：属于标准占位缓存策略下网络慢响应窗口的边界情况）。
2. **筛选标签依赖搜索响应，首次加载和无缓存出错时整行消失** (`src/screens/search-results-screen.tsx:84`) — Fable L3。
3. **跨屏持久化测试未在艺人页验证收藏状态同步** (`tests/persistence.test.tsx:9-25`) — Astra M4 + Fable L6（校准为 Low）。
4. **实时搜索缺少防抖且未透传取消信号** (`src/screens/search-results-screen.tsx:29`, `src/features/search-results/use-search-results.ts:6-12`) — Fable L2。
5. **三屏多处图标轮廓与局部文字粗细、截断位置存在轻微偏差** (`src/components/tab-bar/tab-icons.tsx:9-35`, `src/features/search-results/top-artist-row.tsx:18-21`, `src/features/artist-profile/artist-hero.tsx:29`, `src/features/artist-profile/artist-actions.tsx:57`, `src/features/search-results/featuring-list.tsx:47-60`, `src/features/search-home/search-bar-link.tsx:37-42`, `src/features/artist-profile/popular-track-row.tsx:95-99`) — Astra L1 + L2。
6. **模板自带的 `PillButton` 未被复用，筛选标签另写了一套同类实现** (`src/components/ui/pill-button.tsx`, `src/features/search-results/search-header.tsx:71-80,130-148`) — Fable L5。
7. **艺人页菜单测试在 `waitFor` 重试回调中重复触发未等待的点击** (`tests/artist-profile.test.tsx:112-116`) — Astra L3。
8. **首页错误测试未用 `finally` 恢复 API 地址，失败后会污染后续用例** (`tests/search-home.test.tsx:20-30`, `tests/support/mock-api-process.ts:48-50`) — Astra L4。

COUNTS: H=0 M=7 L=8
