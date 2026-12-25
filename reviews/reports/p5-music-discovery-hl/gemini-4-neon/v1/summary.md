# Calibrated Review Summary — `p5-music-discovery-hl` / `gemini-4-neon` / `v1`

- **Astra (high)**: H=4, M=7, L=4
- **Fable (high)**: H=1, M=2, L=6
- **Calibrated**: **H=1, M=7, L=6**

## Findings

### High
1. **搜索结果页搜索框硬编码了来自 API 的占位文案** (`src/features/search-results/search-header.tsx:55`) — Astra H1 + Fable H1。`TextInput` 直接写死 `"What do you want to listen to?"`，未读取 `/api/discover` 返回的 `searchPlaceholder`，违反 `SPEC.md` 禁止硬编码 API 文案的要求。

### Medium
1. **连续点击播放、随机播放或曲目会基于旧渲染态丢失切换** (`src/features/artist-profile/artist-profile-screen.tsx:239-267`, `src/hooks/use-music-mutations.ts:132-151`) — Astra H2（校准为 Medium：需在本地响应返回前快速连击）。
2. **关注、收藏与播放写入失败时缺少错误反馈** (`src/hooks/use-music-mutations.ts:17-57,63-152`, `src/features/search-results/search-results-screen.tsx:76-82`, `src/features/artist-profile/artist-profile-screen.tsx:193-195`) — Astra H3（校准为 Medium：写入失败被静默吞掉）。
3. **搜索结果页行内按钮嵌在可访问整行 `Pressable` 中，VoiceOver 无法独立聚焦** (`src/features/search-results/top-artist-row.tsx:23-63`, `src/features/search-results/search-result-row.tsx:73-125`) — Astra H4 + Fable M1（校准为 Medium：主流程仍可用，次级操作受影响）。
4. **清除按钮、筛选标签与艺人页内容标签的有效触控区不足 44×44 pt** (`src/features/search-results/search-header.tsx:66-79,114,196`, `src/features/artist-profile/artist-action-bar.tsx:175-181,276-285`) — Astra M1 + Fable M2。
5. **大字号下艺人操作栏、内容标签与固定高度控件缺少换行或自适应会溢出裁切** (`src/features/artist-profile/artist-action-bar.tsx:269-285`, `src/components/ui/follow-pill-button.tsx:52-54`, `src/features/search-results/search-header.tsx:153-169,195-202`) — Astra M2。
6. **首页分类卡斜放封面裁切过度，搜索结果 Featuring 推荐卡过宽截断第三张** (`src/features/search-home/browse-category-grid.tsx:63-73`, `src/features/search-results/featuring-carousel.tsx:60-74`) — Astra M3 + Astra M4 + Fable L1。
7. **底部导航渐变覆盖范围不足，艺人页头图下半部过暗且曲目列表整体下移** (`src/app/(tabs)/_layout.tsx:11-17`, `src/features/artist-profile/artist-hero-header.tsx:32-36`, `src/features/artist-profile/artist-action-bar.tsx:269-275`) — Astra M5 + Astra M6 + Fable L1。

### Low
1. **集成测试遗漏 `Artists`/`Playlists` 筛选标签与暂停播放验证** (`tests/music-discovery.test.tsx:190-226,324-379`) — Astra M7 + Fable L6（校准为 Low）。
2. **空查询时不显示筛选标签，实时搜索缺少防抖与 `placeholderData` 导致每次输入闪现加载态** (`src/features/search-results/search-results-screen.tsx:35,44,84-95,160-161`) — Fable L2。
3. **三屏多处字号字重、间距、筛选标签底色（`#2A272B`）及底栏图标轮廓存在细微偏差** (`src/features/search-home/search-home-screen.tsx:292-306`, `src/theme/tokens.ts:6`, `src/app/(tabs)/_layout.tsx:47-79`) — Astra L1 + Astra L2 + Fable L1。
4. **搜索结果行、推荐卡及更多按钮缺少 `expo-haptics` 触感反馈** (`src/features/search-results/top-artist-row.tsx:27`, `src/features/search-results/search-result-row.tsx:76`, `src/features/search-results/featuring-carousel.tsx:31`, `src/features/artist-profile/artist-action-bar.tsx:108`, `src/features/artist-profile/artist-track-row.tsx:84`) — Fable L3。
5. **自写 `useReducedMotion` 重复造轮子、按按钮实例重复订阅并在开启减弱动态效果时移除按压透明度反馈** (`src/hooks/use-reduced-motion.ts:4-30`, `src/components/ui/save-toggle-button.tsx:22,44`, `src/components/ui/follow-pill-button.tsx:43`) — Astra L3 + Fable L4。
6. **多处可避免的重复代码（三处 `ActionSheetIOS`/`Alert` 分支、活动行组件、测试服务器启动逻辑）与未使用的 `pill-button.tsx`** (`src/features/artist-profile/artist-profile-screen.tsx:197-237`, `src/components/ui/pill-button.tsx`, `tests/music-discovery.test.tsx:43-84`) — Astra L4 + Fable L5。

COUNTS: H=1 M=7 L=6
