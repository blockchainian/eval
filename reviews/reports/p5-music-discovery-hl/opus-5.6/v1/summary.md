# 评审汇总：p5-music-discovery-hl / opus-5.6 (v1)

- **去重校准后问题数**：`0/2/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 多处控件未达 44×44pt 最小触控目标：搜索清除键宽 36pt 无横向 `hitSlop`、艺人页内容标签高 40pt 无纵向 `hitSlop`，且结果行 `•••` 负边距与收藏键重叠 3pt (`src/features/search-results/search-input-bar.tsx:100-104`, `src/features/artist-profile/artist-tabs.tsx:29,50`, `src/features/search-results/search-result-row.tsx:107-109`) (astra, fable)
2. 艺人页曲目副标题行（Video 标记与播放量）在不换行横排内未限制子项宽度，放大 Dynamic Type 下可能挤入 `•••` 按钮区域 (`src/features/artist-profile/popular-track-row.tsx:139-147`) (astra)

## Low

1. 连续并发写操作失败时按目标值取反或恢复旧快照可能残留错误乐观状态，且写操作失败静默回滚无错误提示 (`src/hooks/use-set-item-saved.ts:25-36`, `src/hooks/use-set-artist-following.ts:19-29`, `src/features/artist-profile/use-artist-playback.ts:34-66`) (astra, fable)
2. 空查询加载筛选项失败时先返回空引导语，缺少错误提示与重试入口 (`src/features/search-results/search-results-screen.tsx:48-75,114`) (astra)
3. 首页分类与年度卡片的斜放封面裁切偏多，人物与年份图案部分移出右边界 (`src/features/search-home/browse-tile.tsx:26-33,62-78`) (astra)
4. 歌手页与底栏几处细节有细微视觉偏差：底栏在艺人页底色略异于 `#111111`、`Laufey` 900 字重略宽、`•••` 偏亮、底栏 `Home`/`Search` 图标轮廓略有出入 (`src/components/navigation/tab-bar-fade.tsx:35`, `src/app/(tabs)/_layout.tsx:33-35`, `src/theme/tokens.ts:34-47`) (astra, fable)
5. 4 处圆角封面漏加 `borderCurve: 'continuous'` (`src/features/artist-profile/popular-track-row.tsx:125`, `src/features/artist-profile/clip-row.tsx:49`, `src/features/artist-profile/merch-row.tsx:45`, `src/features/search-home/browse-tile.tsx:64`) (fable)
6. 歌手页标签内容靠硬编码标签文字 `switch` 分支，无未知标签或空列表兜底 (`src/features/artist-profile/build-artist-tab-rows.ts:21`) (fable)
7. 收藏回滚集成测试在断网点击后只断言按钮仍未选中，未验证确实触发了乐观更新或写请求 (`tests/search-results.test.tsx:148-163`) (astra)
