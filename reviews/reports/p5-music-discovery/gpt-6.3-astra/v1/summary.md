# 评审汇总：p5-music-discovery / gpt-6.3-astra (v1)

- **去重校准后问题数**：`0/3/5`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 搜索错误和重试控件仅挂在 `ListEmptyComponent`，已有缓存结果时重拉失败会静默保留旧数据 (`src/screens/search-results.tsx:54-56`) (astra)
2. 艺人操作栏为不可折行横排，放大 Dynamic Type 下 `Following` 变宽会将播放按钮挤出右边界 (`src/features/artist/profile-header.tsx:135-138`) (astra)
3. 曲目行与艺人行显式 `accessibilityLabel` 覆盖子文案导致 VoiceOver 丢失名次、播放量、Video 标记与副标题，且两场同名演出保存按钮标签相同 (`src/screens/artist-profile.tsx:73-76`, `src/features/search/result-rows.tsx:16`, `src/components/library-actions.tsx:63-64`) (astra, fable)

## Low

1. 搜索输入无防抖且 `isPlaceholderData` 置空加上 `FlatList` 以 `[query, filter]` 为 `key`，每次按键都会卸载重建列表并闪转圈 (`src/screens/search-results.tsx:31,46`) (fable)
2. 艺人页按 `artist.tabs` 下标硬映射内容区，且 `artist.clips[0]` 未做空数组保护 (`src/screens/artist-profile.tsx:50`, `src/features/artist/profile-header.tsx:45,74`) (fable)
3. 筛选条在首次加载与请求失败时消失，出错态下无法切换筛选 (`src/screens/search-results.tsx:40`) (fable)
4. Search Home 顶部安全区仅靠列表 `paddingTop`，滚动后内容会压到状态栏与灵动岛下方 (`src/screens/search-home.tsx:120`) (fable)
5. 底部 tab 栏留白魔法数 `65` 在三屏重复 4 处，未与 tab 栏高度统一 (`src/screens/search-home.tsx:120-121`, `src/screens/search-results.tsx:51`, `src/screens/artist-profile.tsx:105`) (fable)
