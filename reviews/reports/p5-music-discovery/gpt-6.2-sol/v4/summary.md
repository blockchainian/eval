# Calibrated Review Summary — `p5-music-discovery` / `gpt-6.2-sol` / `v4`

- **Astra (high)**: H=3, M=1, L=2
- **Fable (high)**: H=0, M=0, L=4
- **Calibrated**: **H=0, M=3, L=5**

## Findings

### High
None.

### Medium
1. **写入成功后若二次刷新失败，界面会停留在旧状态且再次点击会反转操作** (`src/hooks/use-music.ts:33-63`, `src/screens/artist-profile.tsx:68-80`, `src/screens/search-results.tsx:57-74,97-100,129`) — Astra H2（校准为 Medium：常规写入与刷新正常，仅在 POST 成功但后续 GET 失败的边界下失步且无错误提示）。
2. **写入请求失败无错误提示，艺人页加载失败也缺少重试入口** (`src/hooks/use-music.ts:36-63`, `src/screens/artist-profile.tsx:76`, `src/screens/search-results.tsx:87,105-137`) — Astra H3、Fable L2（校准为 Medium：关注、收藏、播放失败时静默恢复可点无反馈；艺人页加载失败无重试按钮；首屏搜索失败时筛选条整排消失）。
3. **保存请求进行中打开歌曲操作菜单，闭包捕获旧 `isPending` 导致后续保存被静默丢弃** (`src/screens/search-results.tsx:39-49`, `src/screens/search-results/result-rows.tsx:65-68`) — Astra H1（校准为 Medium：仅在并发竞态窗口下触发，常规顺序操作不受影响）。

### Low
1. **VoiceOver 标签漏读热门曲目排名与视频标记** (`src/screens/artist/profile-rows.tsx:21-39`) — Astra M1（校准为 Low：曲目可正常触发播放，仅缺少可见排名与视频属性朗读，与 v3 口径一致）。
2. **实时搜索无防抖，且丢弃 `placeholderData` 导致每次输入或切换筛选时整块结果闪成加载态** (`src/hooks/use-music.ts:16`, `src/screens/search-results.tsx:29,58-59`) — Fable L1。
3. **底部标签栏渐变遮罩偏淡，滚动内容与底栏图标文字叠映** (`src/screens/discovery-tabs.tsx:13`) — Fable L3。
4. **搜索重试成功后未同步重试失败的 `/api/discover` 输入提示** (`src/screens/search-results.tsx:25,67,84`) — Astra L1。
5. **`IconButton` 保留未使用的 `testID` 属性，且调用处重复传入默认 `size={22}`** (`src/components/ui/music-actions.tsx:17,28,38`) — Astra L2、Fable L4。

COUNTS: H=0 M=3 L=5
