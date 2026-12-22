# 评审汇总：p5-music-discovery-hl / gemini-4-neon (v1)

- **去重校准后问题数**：`1/6/5`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

1. 冷启动深链进入搜索结果页或艺人页后，由于 search stack 未设 `anchor` 且 `router.canGoBack()` 在 TabRouter 下仍为 true，点击 `Cancel` 或 `<` 会回退到 `Home` 占位 tab 而非 `/search` (`src/screens/search-results-screen.tsx:79-85`, `src/screens/artist-profile-screen.tsx:42-48`, `src/app/(tabs)/search/_layout.tsx`) (astra, fable)

## Medium

1. 硬编码了 mock API 文案与兜底标识：搜索框 placeholder 写死 `"What do you want to listen to?"` 未复用 `/api/discover`，artist slug 兜底写死 `'laufey'`，clip 与 tab 兜底写死字面量 (`src/screens/search-results-screen.tsx:68,318`, `src/screens/artist-profile-screen.tsx:52-53,183`) (astra, fable)
2. 关注、收藏、播放三组 mutation 缺少错误提示，POST 失败时界面静默不变；三屏在后台 refetch 失败时还会用错误页盖掉已有数据 (`src/lib/api/queries.ts:51-152`, `src/screens/search-results-screen.tsx:415`, `src/screens/artist-profile-screen.tsx:145`) (astra, fable)
3. 多处紧凑控件（清除键、行尾 `•••`/`⊕`、相机、艺人操作键）受限于 24–32pt 父容器导致有效触控区不足 44×44pt，且 `•••` 与 `⊕` 的 hitSlop 重叠 (`src/screens/search-results-screen.tsx:469-477,666-670`, `src/screens/search-discover-screen.tsx:292-296`, `src/screens/artist-profile-screen.tsx:599-628`) (astra, fable)
4. 艺人标签栏为不可滚不折行的横排，行高、输入框、胶囊和磁贴均为固定高度，在放大 Dynamic Type 下溢出或将末尾标签挤出屏幕 (`src/screens/artist-profile-screen.tsx:647-656,686-697,781-786`) (astra, fable)
5. 搜索结果 `FlatList` 未处理键盘 inset 与 `keyboardDismissMode`，软键盘弹起时列表底部结果被遮挡 (`src/screens/search-results-screen.tsx:437-448`) (astra, fable)
6. 屏幕文件过大且重复实现：`artist-profile-screen.tsx`（850 行）与 `search-results-screen.tsx`（692 行）混杂全部逻辑，返回按钮重复 3 次且样式不一，事件行与日期方块在两屏各写一遍 (`src/screens/artist-profile-screen.tsx`, `src/screens/search-results-screen.tsx`, `src/screens/search-discover-screen.tsx`) (astra, fable)

## Low

1. Events 标签页两场演出标题同为 `Laufey`，`SaveToggleButton` 仅用 `itemTitle` 命名，VoiceOver 无法区分不同日期与场馆的保存按钮 (`src/screens/artist-profile-screen.tsx:483-488`) (astra)
2. 搜索输入缺少防抖且未用 `placeholderData`，每次输入或切换筛选都会整块换成转圈，并在渲染期 `setState` 镜像 filters (`src/screens/search-results-screen.tsx:45,59-65,407-414`) (fable)
3. 细微视觉差异：底栏图标字形、分类与年度卡片斜放封面位置比例，以及部分标题和未选中标签字重偏离参考图 (`src/components/ui/music-tab-bar.tsx:22-35`, `src/screens/search-discover-screen.tsx:387-395,432-440`, `src/screens/artist-profile-screen.tsx:660-669`) (astra, fable)
4. 相机弹窗标题带品牌名 `'Scan Spotify Code'`，艺人菜单中的 `Share Artist` 只弹虚假的已分享提示 (`src/screens/search-discover-screen.tsx:41`, `src/screens/artist-profile-screen.tsx:70-75`) (astra, fable)
5. 存在冗余 token、未使用 props/分支及在 React Compiler 下失效的手写 `useCallback`，底栏按路由字符串耦合艺人页配色 (`src/theme/tokens.ts`, `src/screens/search-results-screen.tsx:72-173`, `src/lib/ui/action-sheet.ts`, `src/components/ui/music-tab-bar.tsx:47-53`) (fable)
