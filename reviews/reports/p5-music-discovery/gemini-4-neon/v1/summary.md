# 评审汇总：p5-music-discovery / gemini-4-neon (v1)

- **去重校准后问题数**：`2/5/5`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

1. Screen 2 搜索框硬编码了 mock API 的 `searchPlaceholder` 文案 `"What do you want to listen to?"`，违反禁止硬编码 API 文案的要求 (`src/features/search-results/search-header.tsx:51`) (astra, fable)
2. 冷启动深链进入搜索结果页或艺人页后，由于 `search/_layout.tsx` 未设 `anchor` 且 `home` 排在首位，`router.canGoBack()` 为真，点击 `Cancel` 或 `<` 会切到 `Home` 占位页而非 `/search` (`src/screens/search-results-screen.tsx:62-67`, `src/screens/artist-profile-screen.tsx:57-62`, `src/app/(tabs)/search/_layout.tsx`) (fable)

## Medium

1. 每次改关键字或切筛选时无防抖且未用 `placeholderData`，导致粘性头部筛选条塌陷重挂、横向滚动位置丢失且列表反复切回转圈 (`src/screens/search-results-screen.tsx:47,106,114`, `src/features/search-results/search-header.tsx:98`) (astra, fable)
2. 艺人页加载态与错误态提前返回未渲染返回按钮，深链打开失败时无路径退回 `/search` (`src/screens/artist-profile-screen.tsx:158-190`) (astra, fable)
3. 多处紧凑控件未达 44×44pt 最小触控目标：搜索输入框 32pt 高无扩区、清除键 `hitSlop` 受限于 32pt 容器、结果行操作区 28pt 高、艺人页 `Clips`/`Music` 标签宽约 35–42.7pt (`src/features/search-results/search-header.tsx:156-169`, `src/features/search-results/search-result-row.tsx:129-138`, `src/features/artist-profile/artist-tab-strip.tsx:70-75`) (astra, fable)
4. 搜索结果列表未处理软键盘 inset 导致输入时底部结果被遮挡；结果行与热门曲目行写死 `height: 64`，在放大 Dynamic Type 下双行文字溢出重叠 (`src/screens/search-results-screen.tsx:160-169`, `src/features/search-results/search-result-row.tsx:93-100`, `src/features/artist-profile/popular-track-row.tsx:100-106`) (astra)
5. 集成测试未覆盖搜索请求失败/重试路径，且播放测试只测单向开启未验证暂停、关闭 Shuffle 与切换曲目 (`tests/music-discovery.test.tsx:287-295,360-405`) (astra)

## Low

1. 关注、收藏、播放三组 mutation 失败无反馈，且后台重拉失败时 `error` 优先分支会用整屏错误页盖掉已有数据 (`src/hooks/use-music-mutations.ts:17-20`, `src/screens/search-results-screen.tsx:122`, `src/screens/artist-profile-screen.tsx:170`) (astra, fable)
2. 搜索仅命中场馆无 `topArtist` 时活动行仍暴露按钮角色与触感却无响应；`TopArtistRow` 与 `PopularTrackRow` 的 `accessibilityLabel` 漏掉认证蓝章与 `Video` 标记 (`src/screens/search-results-screen.tsx:184-188`, `src/features/search-results/top-artist-row.tsx:26-29`, `src/features/artist-profile/popular-track-row.tsx:27`) (astra)
3. 艺人菜单 `Share Artist` 仅弹虚假的已复制链接提示；Screen 2 活动行副标题在 393pt 宽度下被截断为 `New Y…` (`src/screens/artist-profile-screen.tsx:121-126`, `src/features/search-results/upcoming-event-row.tsx:41`) (astra, fable)
4. 多处重复实现：测试套复制了 `tests/smoke.test.tsx` 的 mock 服务启停逻辑，三屏重复计算 tab bar 留白与重试 UI，活动行结构在两屏各写一遍 (`tests/music-discovery.test.tsx:23-29`, `src/screens/search-home-screen.tsx:59`, `src/features/artist-profile/artist-secondary-sections.tsx:70`) (astra, fable)
5. 存在死代码与冗余参数：只写不读的 `queryKeys.playback` 缓存、`native-sheet.ts` 未用的 `destructive`/`message`、`pressable-scale.tsx` 未覆盖参数、动态路由不可达 `'laufey'` 兜底，以及被 `.gitignore` 忽略却提交的 `expo-env.d.ts` (`src/hooks/use-music-mutations.ts:130`, `src/lib/native-sheet.ts`, `src/components/ui/pressable-scale.tsx:21`, `src/app/(tabs)/search/artist/[slug].tsx:6`) (astra, fable)
