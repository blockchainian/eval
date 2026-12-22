# 评审汇总：p5-music-discovery / gpt-6.2-sol (v1)

- **去重校准后问题数**：`0/3/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 搜索错误反馈仅挂在 `ListEmptyComponent`，已有缓存结果时重拉失败会静默保留旧数据 (`src/screens/search-results.tsx:109-111`) (astra)
2. 搜索输入框仅 32pt 高且外层 44pt 行未转发点击，未满足 44×44pt 最小触控目标 (`src/screens/search-results.tsx:137-140`) (astra)
3. 艺人操作栏为不可折行固定横排，放大 Dynamic Type 下 `Following` 变宽会将播放按钮挤出右边界 (`src/screens/artist-profile.tsx:150-153`) (astra)

## Low

1. Events 页两场同名演出共用 `Save Laufey event to Library` 标签，VoiceOver 无法区分场次 (`src/components/ui/catalog-row.tsx:83-84`) (astra)
2. 搜索输入无防抖且 `isPlaceholderData` 时置空结果列表，每次按键和切换筛选都会卸载列表并闪转圈 (`src/screens/search-results.tsx:58-64`) (fable)
3. 播放变更已用响应直接更新缓存却仍 `invalidateQueries` 触发整页重拉，期间控件保持禁用 (`src/screens/catalog-actions.ts:32-35`) (astra)
4. 三屏底部留白写死为 `92` 魔法数未关联 tab bar 高度或安全区，且右侧纯图标按钮相对 16pt 页边距多缩进约 10pt (`src/screens/search-home.tsx:84`, `src/screens/search-results.tsx:149`, `src/screens/artist-profile.tsx:145`, `src/components/ui/music-ui.tsx:73`) (fable)
5. 艺人内容分区靠硬编码标签字符串 `'Clips'`/`'Events'`/`'Merch'`/`'Music'` 分发，依赖 API 标签名不变 (`src/screens/artist-profile.tsx:19,84`) (fable)
6. 筛选集成测试仅断言首条标题未验证过滤排除无关区块 (`tests/music-discovery.test.tsx:144-149`) (astra)
