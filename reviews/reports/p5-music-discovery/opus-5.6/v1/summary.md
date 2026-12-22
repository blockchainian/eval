# 评审汇总：p5-music-discovery / opus-5.6 (v1)

- **去重校准后问题数**：`0/1/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 艺人操作栏为不可折行横排，放大 Dynamic Type 下 `Following` 变宽会将 `•••` 按钮挤入随机播放按钮触控区 (`src/features/artist-profile/artist-action-row.tsx:90`, `src/components/music/follow-button.tsx:35`) (astra)

## Low

1. 共享串行作用域下连续乐观更新各自快照全量缓存，排队操作失败回滚时可能冲掉或恢复其他未完成操作的乐观状态 (`src/hooks/use-optimistic-music-mutation.ts:39-50`) (astra, fable)
2. 筛选条依赖当前查询响应 `search?.filters`，首次请求失败时整排消失导致失败态下无法取消当前筛选 (`src/screens/search-results-screen.tsx:93`) (astra, fable)
3. 搜索入口栏写在 `/api/discover` 成功分支内，发现页加载中或失败时首屏缺少进入搜索的入口 (`src/screens/search-home-screen.tsx:48-59`) (fable)
4. 多处标题设置较紧的 `maxFontSizeMultiplier`（`1.1`–`1.3`），限制了大字号下的 Dynamic Type 缩放 (`src/features/discover/start-browsing-card.tsx:24`, `src/features/search-results/event-row.tsx:19,22`, `src/features/discover/browse-all-card.tsx:26`) (fable)
5. 切换筛选时通过 `keepPreviousData` 保留旧结果且无加载提示，响应返回前界面未表明列表尚未更新 (`src/screens/search-results-screen.tsx:46-54,118`) (astra)
6. 错误路径测试修改 `EXPO_PUBLIC_API_URL` 后未用 `try/finally` 恢复，若断言失败会污染后续用例 (`tests/artist-profile.test.tsx:163`, `tests/search-results.test.tsx:143`) (astra)
