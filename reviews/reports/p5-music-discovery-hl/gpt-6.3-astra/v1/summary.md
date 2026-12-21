# 评审汇总：p5-music-discovery-hl / gpt-6.3-astra (v1)

- **去重校准后问题数**：`0/5/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 路由参数 `q` 变化时未同步搜索框与查询状态，已挂载搜索页收到新深链会停留在旧查询 (`src/screens/search-results.tsx:16-19`) (astra)
2. 搜索错误和重试控件仅挂在 `ListEmptyComponent`，已有缓存结果时重新请求失败会静默保留旧数据 (`src/screens/search-results.tsx:125-128`) (astra)
3. 搜索页 `Cancel` 触控高度仅 38pt，输入框与清除键受限于 32pt 容器，未满足 44×44pt 触控要求 (`src/screens/search-results.tsx:92-94`) (astra, fable)
4. 艺人操作栏固定 20pt 间距与曲目元数据行在放大 Dynamic Type 下无法折行，会将播放按钮挤出屏幕 (`src/features/artist/artist-header.tsx:99`, `src/features/artist/artist-row.tsx:31-34`) (astra)
5. 多处 `accessibilityLabel` 覆盖子文案导致 VoiceOver 丢失曲目名次、播放量与演出信息，且标签栏容器缺少 `tablist` 角色 (`src/features/artist/artist-row.tsx:22-25`, `src/features/search/search-items.tsx:59,79`, `src/features/artist/artist-header.tsx:70`) (astra, fable)

## Low

1. 分类与年度卡片的斜放封面定位过偏，旋转后主体与文字被裁切 (`src/screens/search-home.tsx:134-143`) (fable)
2. 底部标签栏图标字形与参考图不一致，选中态 Search 缺少实心圆镜片 (`src/app/(tabs)/_layout.tsx:47,56,65`) (astra, fable)
3. 搜索结果列表中歌曲与专辑封面统一带 3pt 圆角，参考图仅歌单使用圆角 (`src/features/search/search-items.tsx:108`) (astra)
4. 搜索输入缺少防抖且 `FlatList` 以 `[query, filter]` 为 `key`，每次按键都会卸载重挂列表 (`src/screens/search-results.tsx:20-25,120`) (fable)
5. 艺人页按数组下标硬映射标签内容，且 `ArtistRow` 靠字段嗅探混写四种行类型 (`src/screens/artist-screen.tsx:44`, `src/features/artist/artist-row.tsx:19,43,69`) (fable)
6. 多处暗色表面色值以字面量散落在组件中，绕开了 `src/theme/tokens.ts` 现有 token (`src/screens/search-results.tsx:136`, `src/screens/artist-screen.tsx:94`, `src/app/(tabs)/_layout.tsx:13`) (fable)
