# 评审汇总：p5-music-discovery-hl / opus-5.5 (v1)

- **去重校准后问题数**：`0/6/5`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 从空查询开始输入时因 `keepPreviousData` 未检查 `isPlaceholderData`，新响应返回前会闪现错误的 `No results found for ""` (`src/features/search-results/search-results-screen.tsx:100-105`, `src/features/search-results/use-search-results.ts:30`) (astra, fable)
2. 关注、收藏与播放三组乐观更新未保存快照且失败后无回滚和提示，服务不可达时界面会停留在未落库的乐观值 (`src/features/artist-profile/use-playback.ts:29-40`, `src/hooks/use-follow-artist.ts:24-31`, `src/hooks/use-toggle-saved.ts:23-30`) (astra, fable)
3. 搜索结果页仅在挂载时用 `useState(initialQuery)` 读取一次 `q`，已挂载实例再次收到新深链参数时不会同步输入框与查询 (`src/features/search-results/search-results-screen.tsx:41,163`) (fable)
4. 部分控件未满足 44×44pt 最小触控目标：艺人页 `Clips` 标签宽约 35pt 无 `minWidth`/`hitSlop`，搜索输入与清除键受限于 32pt 父容器，筛选胶囊的 `hitSlop` 被 40pt 横向滚动容器裁剪 (`src/features/artist-profile/artist-tabs.tsx:57-61`, `src/features/search-results/search-results-header.tsx:83,115-132,147-151`, `src/components/ui/pill-button.tsx:24,37`) (astra, fable)
5. 艺人标签栏（不可滚不折行固定 24pt 间距）、操作栏与曲目元数据行在放大 Dynamic Type 下无法适应，会将末尾标签或播放按钮挤出屏幕 (`src/features/artist-profile/artist-tabs.tsx:51-56`, `src/features/artist-profile/artist-actions.tsx:111-115`, `src/features/artist-profile/popular-track-row.tsx:111-122`) (astra)
6. 第 2 屏活动行副标题采用 14pt 单行排布，在默认 393pt 宽度下被截断为 `Madison Square Garden, New Y…` (`src/components/music/event-row.tsx:29-31,73-82`) (astra, fable)

## Low

1. `TopArtistRow` 与 `PopularTrackRow` 显式设置的 `accessibilityLabel` 覆盖子文案，导致 VoiceOver 漏读认证蓝章与 `Video` 标记 (`src/features/search-results/top-artist-row.tsx:19-23`, `src/features/artist-profile/popular-track-row.tsx:32`) (astra)
2. 首页分类与年度卡片共用 58pt 斜图与固定偏移导致封面裁切及 `2025` 图案沉底，且 Discover 区块上移约 5–6pt (`src/features/search-home/browse-tile.tsx:42,58-64`, `src/features/search-home/search-home-screen.tsx:161-164`) (astra, fable)
3. 底部标签栏 `Your Library` 与 `Search` 图标字形，以及次级文字、Cancel 与收藏加号尺寸略偏离参考图 (`src/app/(tabs)/_layout.tsx:45,54`, `src/theme/tokens.ts:77-80`, `src/features/search-results/search-results-header.tsx:140-142`, `src/components/music/save-toggle-button.tsx:20`) (astra, fable)
4. 新增测试辅助 `tests/support/mock-api.ts` 复制了起始 `tests/smoke.test.tsx` 的端口分配、健康检查与服务启停逻辑，未共用同一实现 (`tests/support/mock-api.ts:26-32`, `tests/smoke.test.tsx:14-55`) (astra)
5. 存在少量无用代码与冗余导出：`HapticFeedback` 的 `'none'` 取值无调用方，`SEARCH_DEBOUNCE_MS`/`ACTION_MENU_CANCEL_LABEL` 仅本文件使用，`artist-profile-screen.tsx:227` 存在不可达分支 (`src/components/ui/haptic-pressable.tsx:11`, `src/features/search-results/use-search-results.ts:7`, `src/lib/native/action-menu.ts:14`, `src/features/artist-profile/artist-profile-screen.tsx:227`) (fable)
