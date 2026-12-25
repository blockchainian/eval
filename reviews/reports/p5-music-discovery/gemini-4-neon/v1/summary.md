# Calibrated Review Summary — `p5-music-discovery` / `gemini-4-neon` / `v1`

- **Astra (high)**: H=4, M=3, L=4
- **Fable (high)**: H=1, M=2, L=3
- **Calibrated**: **H=1, M=7, L=4**

## Findings

### High
1. **冷启动深链进入 Screen 2/3 后，返回和 Cancel 会切到 Home 标签而回不到 `/search`** (`src/features/artist-profile/artist-profile-screen.tsx:60`, `src/features/search-results/search-results-screen.tsx:72`, `src/app/(tabs)/_layout.tsx:28`) — Fable H1（`Tabs` 未传 `initialRouteName="search"` 且 `search/_layout.tsx` 未设 anchor，`backBehavior="initialRoute"` 使 `canGoBack()` 为 true 并退回 Home）。

### Medium
1. **关注、收藏和播放 mutation 失败后无错误反馈或重试提示** (`src/lib/queries/music-queries.ts:26-146`, `src/features/search-results/search-results-screen.tsx:89-95`, `src/features/artist-profile/artist-profile-screen.tsx:148-225`) — Astra H3（校准为 Medium：GET 错误态已实现，仅 POST mutation 失败静默）。
2. **连续快速点击同一首曲目行时未防重入，可能丢失暂停切换** (`src/features/artist-profile/artist-profile-screen.tsx:198-211`, `src/features/artist-profile/popular-track-row.tsx:36-45`) — Astra H4（校准为 Medium：仅并发连击竞态）。
3. **空查询首次进入搜索结果页时因禁用查询而不显示筛选 chips** (`src/features/search-results/search-results-screen.tsx:41-57`) — Astra H2 + Fable L2（校准为 Medium）。
4. **`ListHeaderComponent` 传入每次渲染重建的函数，操作后列表头重挂载并重置推荐轮播横向滚动位置** (`src/features/search-results/search-results-screen.tsx:121-153,219`) — Fable M1 + Astra L2。
5. **多处交互控件有效触控区域不足 44×44 pt** (`src/features/search-results/search-sticky-header.tsx:162-188`, `src/features/search-results/search-result-row.tsx:131-141`, `src/features/artist-profile/artist-profile-screen.tsx:124,342-354`) — Astra M1 + Fable M2。
6. **大字号（Dynamic Type）下艺人页四标签栏缺少滚动或换行策略会横向溢出** (`src/features/artist-profile/artist-tab-strip.tsx:67-83`) — Astra M2。
7. **VoiceOver 标签遗漏视频标识与认证徽章，且当前曲目暂停时仍报告 `selected: true`** (`src/features/artist-profile/popular-track-row.tsx:38-40`, `src/features/search-results/top-artist-row.tsx:27`) — Astra M3。

### Low
1. **搜索结果页输入框 `placeholder` 硬编码了 API 文案 `"What do you want to listen to?"`** (`src/features/search-results/search-sticky-header.tsx:60`) — Astra H1 + Fable L1（校准为 Low：首页已从 API 读取，结果页占位文案非规格强制项）。
2. **搜索结果页错误状态与重试行为缺少集成测试覆盖** (`tests/music-discovery.test.tsx:361-390`) — Astra L1。
3. **局部死代码与小段重复逻辑** (`src/components/ui/follow-pill-button.tsx:64`, `src/features/search-home/browse-category-card.tsx:30-53`, `src/features/artist-profile/artist-profile-screen.tsx:71-117`, `src/lib/feedback/action-menu.ts:6-12`, `src/theme/index.ts:5`) — Astra L3 + Fable L3。
4. **艺人页菜单 `Share Artist` 仅弹窗提示链接已就绪，未实际生成、复制或分享链接** (`src/features/artist-profile/artist-profile-screen.tsx:168-171`) — Astra L4。

COUNTS: H=1 M=7 L=4
