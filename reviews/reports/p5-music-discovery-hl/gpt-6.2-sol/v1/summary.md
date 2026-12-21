# 评审汇总：p5-music-discovery-hl / gpt-6.2-sol (v1)

- **去重校准后问题数**：`0/5/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 变更成功后仅靠 `invalidateQueries` 重拉且搜索页已有缓存时压制错误态，刷新失败会静默保留旧状态 (`src/features/discovery/catalog-actions.ts:8-13`, `src/screens/artist-profile.tsx:32`, `src/screens/search-results.tsx:123`) (astra)
2. 艺人内容标签（`minHeight: 35`、`Clips` 约 34×35pt）以及搜索栏 `Cancel`/输入框未满足 44×44pt 最小触控目标 (`src/screens/artist-profile.tsx:101,134-135`, `src/screens/search-results.tsx:81,155-159`) (astra, fable)
3. 艺人操作栏固定控件与间距在放大 Dynamic Type 下无法折行，会将播放按钮挤出右边界 (`src/screens/artist-profile.tsx:130-133`) (astra)
4. 曲目行与艺人行显式 `accessibilityLabel` 覆盖子文案导致 VoiceOver 丢失名次、播放量、Video 标记与艺人副标题，且 tab 容器缺少 `tablist` 角色 (`src/features/discovery/artist-sections.tsx:46-50`, `src/screens/search-results.tsx:106`, `src/screens/artist-profile.tsx:99-105`) (astra, fable)
5. 分类卡片与年度卡片的斜放封面框偏大偏偏，导致主体人物与 2025 年度封面被过度裁切 (`src/screens/search-home.tsx:111-113`) (astra, fable)

## Low

1. 播放状态变更期间的 `updatingPlayback` 锁会静默丢弃后续点击，而关注与收藏变更未传目标值且无防连点保护 (`src/screens/artist-profile.tsx:37-41`, `src/features/discovery/catalog-actions.ts:15-26`) (astra, fable)
2. 搜索输入缺少防抖且在 `isPlaceholderData` 时置空结果列表，每次输入或切换筛选都会卸载重建列表并闪转圈 (`src/screens/search-results.tsx:47-52,125`) (fable)
3. 底部标签栏图标字形偏粗且与参考图不一致（Home 带烟囱、Your Library 为书架、Search 选中态缺少实心镜片） (`src/app/(tabs)/_layout.tsx:35-45,54`) (astra, fable)
4. 艺人名 48pt/900 字重略偏粗宽，搜索结果轮播末项标题更早截断 (`src/screens/artist-profile.tsx:126`, `src/screens/search-results.tsx:168`) (astra, fable)
5. `#1ED860` 与 `#121212` 等颜色字面量散落在多处，绕开了 `src/theme/tokens.ts`，底栏布局还通过路由前缀硬判艺人页底色 (`src/screens/artist-profile.tsx:80,124`, `src/app/(tabs)/_layout.tsx:15`) (fable)
6. 封面配标题副标题的行结构在多处重复编写，靠导出 `rowStyles` 共享而非抽取公共行组件 (`src/features/discovery/catalog-row.tsx:26-41`, `src/screens/search-results.tsx:105-136`, `src/features/discovery/artist-sections.tsx:54-77`) (fable)
