# Calibrated Review Summary — `p5-music-discovery-hl` / `opus-5.6` / `v1`

- **Astra (high)**: H=1, M=2, L=4（其中 M1 分类封面裁切经核对系只读预裁切素材本身所致，计为误报排除）
- **Fable (high)**: H=0, M=1, L=5（其中 M1 分类封面裁切同上计为误报排除）
- **Calibrated**: **H=0, M=2, L=7**

## Findings

### High
None.

### Medium
1. **并发写操作回滚恢复整份缓存快照，连续失败时可能写回未保存状态** (`src/hooks/use-catalog-mutations.ts:26-42`) — Astra H1 + Fable L4（校准为 Medium：仅在快速连续触发多个写操作且连续失败并伴随重拉失败的并发边界下触发）。
2. **搜索输入框与清除按钮受父容器 32 pt 高度限制，实际纵向触控区不足 44 pt** (`src/features/search-results/components/search-input-bar.tsx:19-45,66-87`) — Astra M2。

### Low
1. **艺人主标题字重（900）、推荐卡第三张提前截断及播放三角图标偏小等细微视觉偏差** (`src/theme/tokens.ts:37-41`, `src/features/search-results/components/featuring-carousel.tsx:55-66`, `src/features/artist-profile/playback-controls.tsx:48`) — Astra L1 + Fable L1。
2. **底栏渐隐向上延伸 84 pt，导致底栏上方仍完整可见的内容过早压暗** (`src/app/(tabs)/_layout.tsx:17-26,87-93`) — Astra L2。
3. **标签栏渐隐组件 `TabBarFade` 及路由配色逻辑直接写在路由布局文件内** (`src/app/(tabs)/_layout.tsx:11-29`) — Fable L2。
4. **搜索结果页后台重拉失败时用错误页覆盖已有结果，与艺人页行为不一致** (`src/features/search-results/search-results-screen.tsx:50-58`) — Fable L3。
5. **播放控制每次操作都会取消并失效全部 `catalog` 缓存，触发无关搜索重请求** (`src/hooks/use-catalog-mutations.ts:27-41`, `src/lib/api/query-keys.ts:6-10`) — Astra L3。
6. **测试助手 `renderApp` 全局关闭 `IS_REACT_ACT_ENVIRONMENT` 且未在事后恢复** (`tests/support/render-app.ts:39-40`) — Astra L4。
7. **`Icon` 组件将 `ColorValue` 强转为 `string | undefined`，绕过类型检查** (`src/components/ui/icon.tsx:18`) — Fable L5。

COUNTS: H=0 M=2 L=7
