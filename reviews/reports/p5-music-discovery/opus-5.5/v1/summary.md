# 评审汇总：p5-music-discovery / opus-5.5 (v1)

- **去重校准后问题数**：`0/3/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 关注、收藏、播放三组乐观更新未先 `cancelQueries` 也未保存快照，失败后无回滚与错误提示，断网时界面停留在未落库的乐观值 (`src/features/artist-profile/use-playback-control.ts:34-42`, `src/hooks/use-follow-artist.ts:40-49`, `src/hooks/use-save-item.ts:66-75`) (astra, fable)
2. 多处紧凑控件未达 44×44pt 最小触控目标：艺人页内容标签无 `minWidth`/`hitSlop`（`Clips` 约 34–35pt 宽）、筛选胶囊的 `hitSlop` 被 32pt 横向滚动容器裁剪、搜索输入框 32pt 高无扩区、返回键 `hitSlop` 受限于 32×32 容器 (`src/features/artist-profile/artist-content-tabs.tsx:18-26,44-48`, `src/features/search-results/search-header.tsx:37-50,71-85,108-126`, `src/features/artist-profile/artist-profile-screen.tsx:259-267`) (astra, fable)
3. 艺人页内容标签栏为不可滚不折行的固定 24pt 间距横排，放大 Dynamic Type 下会将末尾标签挤出右边界 (`src/features/artist-profile/artist-content-tabs.tsx:37-42`) (astra)

## Low

1. 暂停播放时仅凭 `isActive` 判断仍保留曲目标题 `#1ED860` 绿色高亮，与 `SPEC.md` 要求的播放中高亮略有出入 (`src/features/artist-profile/popular-track-row.tsx:55-57`, `src/features/artist-profile/artist-profile-screen.tsx:183-184`) (astra)
2. 筛选条依赖搜索响应 `data?.filters`，首次加载与请求失败时整行消失导致头部高度跳动且失败时无法切换筛选 (`src/features/search-results/search-results-screen.tsx:166`, `src/features/search-results/search-header.tsx:70`) (fable)
3. 底部标签栏渐变在图标高度不够暗，导致列表第 5 行内容与底部导航图标重叠干扰可读性 (`src/app/(tabs)/_layout.tsx:13-22,98-104`) (fable)
4. 多处圆角封面缺少 `borderCurve: 'continuous'`，且 profile 结果用 24pt 圆形替代 2–4pt 封面圆角 (`src/features/search-results/search-result-row.tsx:54-61`, `src/features/search-results/featuring-carousel.tsx:67-71`, `src/features/artist-profile/popular-track-row.tsx:116-120`) (astra)
5. `ClipRow` 无障碍标签写为 `Play clip`，但实际仅弹原生预览弹窗 (`src/features/artist-profile/clip-row.tsx:16-19`, `src/features/artist-profile/artist-profile-screen.tsx:63-67`) (astra)
6. 存在未使用的组件 props、导出与分支：`MediaRow` 的 `titleColor`/非字符串 `subtitle`/导出 `mediaRowStyles`、`MenuAction.destructive`、`StatusView.retryLabel`、`SaveButton.size`、多处未传 `testID` 及仅本文件使用的 `HERO_HEIGHT`/`SymbolName` (`src/components/music/media-row.tsx:5-12,49`, `src/lib/action-menu.ts:6`, `src/components/ui/status-view.tsx:10`, `src/features/artist-profile/artist-hero.tsx:8`) (astra, fable)
