# Calibrated Review Summary — `p5-music-discovery-hl` / `gpt-6.2-sol` / `v3`

- **Astra (high)**: H=1, M=3, L=4
- **Fable (high)**: H=0, M=1, L=6
- **Calibrated**: **H=1, M=3, L=6**

## Findings

### High
1. **客户端默认 API 端口与本地 mock 服务不一致** (`src/config/env.ts:1`) — Astra H1 + Fable M1（核对模板原为 `4020`，确由候选改动引入，定为 High）。候选将默认地址改为 `http://127.0.0.1:4206`，但 `mock-api/server.ts` 默认监听 `4020`，不带环境变量执行 `npm run dev` 时三屏请求全部失败。

### Medium
1. **首页分类卡斜放封面被过度放大裁切** (`src/screens/search-home.tsx:98-101,129-133`) — Astra M1 + Fable L3。56×56 pt 容器旋转 25° 且右移出界，`Music`、`Podcasts` 人物面部和 `Live Events` 主体均被裁切。
2. **部分控件横向点击区不足 44 pt** (`src/screens/artist-profile.tsx:296`, `src/screens/search-results.tsx:67-70,205,211`) — Astra M2。艺人页 `Clips` 标签约 35 pt 宽且无横向 `hitSlop`，搜索清除按钮最小宽度被覆盖为 35 pt 且贴右侧边缘。
3. **辅助功能大字号下艺人操作栏横向溢出** (`src/screens/artist-profile.tsx:287-294`, `src/components/catalog/follow-button.tsx:8,25-30`) — Astra M3。操作栏单行无换行或收缩约束，大字号下 `Following` 按钮会将最右侧播放按钮挤出屏幕。

### Low
1. **底栏渐变遮盖偏弱且图标轮廓与参考图有偏差** (`src/app/(tabs)/_layout.tsx:26-29,44-62`) — Astra L1 + Astra L2 + Fable L2 + Fable L3。列表末行文字透过底栏图标清晰可见，`Home`、`Search`、`Your Library` 图标造型与参考图不同。
2. **推荐歌单第三张标题提前截断且行距偏紧** (`src/screens/search-results.tsx:170,234-236`) — Astra L3。113 pt 宽与较紧行距导致第三张第二行由 `presents Best Po…` 提前截为 `presents Best…`。
3. **VoiceOver 语义仍有局部缺口** (`src/screens/artist-profile.tsx:245-265`, `src/screens/search-results.tsx:139`) — Astra L4 + Fable L4。曲目按钮未朗读排名与内部 `Saved` 状态，标签栏缺少外层 `tablist`，搜索页艺人行未朗读副标题与认证状态。
4. **实时搜索或切换筛选时结果列表整块切为加载态** (`src/screens/search-results.tsx:28-33,122-128`) — Fable L1。`isPlaceholderData` 时丢弃旧列表数据，每次输入或切芯片都会整块闪烁。
5. **底部留白写死且底栏反向耦合艺人页路由** (`src/app/(tabs)/_layout.tsx:13-14`) — Fable L5。三屏各自写死 `paddingBottom: 104`，底栏靠 `pathname.startsWith('/search/artist/')` 切换底色。
6. **集成测试未覆盖真实 Expo Router 路由文件** (`tests/music-discovery.test.tsx:59-85`) — Fable L6。用手写 `SearchFlow` 状态机替代真实路由，未测到 `q` 参数解析和 `dismissTo` 路径。

COUNTS: H=1 M=3 L=6
