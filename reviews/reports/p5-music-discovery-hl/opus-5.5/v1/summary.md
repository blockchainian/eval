# 评审汇总：p5-music-discovery-hl / opus-5.5 (v1)

- **去重校准后问题数**：`0/3/8`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 已挂载搜索结果页收到新深链参数 `q` 时同步了输入框，但未将 `filter` 重置为 `'all'`，会沿用旧筛选导致混合结果缺失 (`src/screens/search-results-screen.tsx:52-55`) (astra)
2. 搜索输入框、筛选胶囊和艺人标签的 `hitSlop` 受限于 32–36pt 无纵向内边距的父容器，有效触控高度不足 44pt (`src/features/search-results/search-field-header.tsx:114-127`, `src/features/artist-profile/artist-tabs.tsx:69-75`) (astra)
3. 艺人标签栏（不可滚不折行）与操作栏固定间距在放大 Dynamic Type 下无法适应，会将末尾标签或播放按钮挤出屏幕 (`src/features/artist-profile/artist-tabs.tsx:69-79`, `src/features/artist-profile/artist-actions.tsx:104-107`) (astra)

## Low

1. 底部标签栏渐变始终收敛到 `#141115`（与艺人页 `#111111` 不一致）且渐变偏短，Home 与 Your Library 图标字形与参考图不符 (`src/app/(tabs)/_layout.tsx:11-17,54-69`) (astra, fable)
2. 分类与年度卡片斜放封面框偏大偏左，艺人名、曲目序号和轮播标题字号偏大导致末项更早截断 (`src/features/search-home/browse-tile.tsx:65-84`, `src/theme/tokens.ts:66-70`, `src/features/artist-profile/popular-track-row.tsx:94-100`) (astra, fable)
3. 筛选胶囊在首次加载与请求失败时不渲染，导致头部高度跳动且失败时无法切换筛选 (`src/screens/search-results-screen.tsx:185`) (fable)
4. 艺人页 `buildRows` 按数组下标 0/1/2/3 硬映射标签内容，若 `artist.tabs` 顺序变动会错位 (`src/screens/artist-profile-screen.tsx:53-68,231`) (fable)
5. `StatusView` 将 `accessibilityLabel` 写在未设 `accessible` 的 `View` 上，VoiceOver 读不到加载态提示 (`src/components/ui/status-view.tsx:15`) (fable)
6. 存在未使用的 `MenuAction.destructive`、非 iOS 分支、未引用的 `sizes.searchInputHeight` 及不可达 `'laufey'` 兜底 (`src/lib/native/action-menu.ts:3-38`, `src/theme/tokens.ts:54`, `src/screens/artist-profile-screen.tsx:84`) (astra, fable)
7. `src/app/(tabs)/_layout.tsx` 内联了渐变背景组件、图标工厂与 `StyleSheet`，路由文件不够薄 (`src/app/(tabs)/_layout.tsx:11-37,75-93`) (fable)
8. 测试桩 `tests/support/animation.ts` 将 `react-native-reanimated` 映射为 legacy `Animated` (`tests/support/animation.ts:2-8`) (fable)
