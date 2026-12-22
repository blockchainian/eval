# Calibrated Review Summary — `p5-music-discovery` / `gpt-6.2-sol` / `v2`

- **Astra (high)**: H=2, M=2, L=2
- **Fable (high)**: H=1, M=0, L=5
- **Calibrated**: **H=1, M=3, L=5**

## Findings

### High
1. **`npm test` 跨页收藏同步用例超时失败** (`tests/music-discovery.test.tsx:183`) — Astra H1 + Fable H1。`runtime.json` 中 `shares follow and saved track and event state in both directions` 超时失败（5/6 通过，`rc: 1`），未通过质量门。

### Medium
1. **已有缓存时刷新失败静默保留旧状态** (`src/lib/api/catalog-mutations.ts:8`) — Astra H2（降级至 Medium：属于写入成功但后续 GET 失败的边界场景）。
2. **搜索输入框与清除按钮受 32pt 父容器限制，实际触控高度不足 44pt** (`src/screens/search-results-screen.tsx:42-48`) — Astra M1。
3. **保存相关 VoiceOver 语义不准确：同名演出无法区分且歌曲菜单按钮暴露 `selected`** (`src/components/music/catalog-row.tsx:62`, `artist-profile-screen.tsx:184-185`) — Astra M2 + Fable L4。

### Low
1. **首页用空数据的 `FlatList` 替代 `ScrollView`** (`src/screens/search-discover-screen.tsx:58`) — Astra L1 + Fable L2。
2. **错误重试按钮缺少按压与触觉反馈** (`src/components/music/load-feedback.tsx:10`) — Astra L2。
3. **两套测试均硬编码 4202 端口** (`mock-api/server.test.ts:6`, `tests/music-discovery.test.tsx:11`) — Fable L1。
4. **底部标签栏渐变在图标区偏透明，滚动内容透出重叠** (`src/app/(tabs)/_layout.tsx:20`) — Fable L3。
5. **Top Artist 标题加粗错误绑定到 `verified` 字段** (`src/components/music/catalog-row.tsx:26`) — Fable L5。

COUNTS: H=1 M=3 L=5
