# Calibrated Review Summary — `p5-music-discovery` / `gpt-6.3-astra` / `v1`

- **Astra (high)**: H=2, M=2, L=0
- **Fable (high)**: H=0, M=0, L=3
- **Calibrated**: **H=0, M=4, L=2**

## Findings

### High
None.

### Medium
1. **写入成功后若后续刷新失败，界面仍保留旧状态且无错误提示** (`src/components/library-controls.tsx:12-20`, `src/screens/artist-profile.tsx:22-37,155-157`, `src/screens/search-results.tsx:104-110`) — Astra H1（校准为 Medium：仅在 POST 成功且紧随其后的 GET 失败时触发）。
2. **并发点击收藏按钮与更多菜单时，菜单操作可能执行与显示文案相反的切换** (`src/components/library-controls.tsx:49-58,69-84`) — Astra H2（校准为 Medium：需在直接收藏请求未完成前打开菜单并等待其完成后再点击菜单项，属窄窗口并发竞态）。
3. **VoiceOver 语义存在重名与角色缺口** (`src/components/library-controls.tsx:55,103-116`, `src/screens/search-results.tsx:36-38`, `src/screens/artist-profile.tsx:124-139`) — Astra M1 + Fable L3（合并为 Medium：Events 中两场演出标题均为 `Laufey` 导致收藏按钮读屏标签完全相同；认证徽章无无障碍文案；艺人页标签容器缺少 `tablist` 角色）。
4. **大字号 Dynamic Type 下搜索结果的艺人名与关注按钮可能横向重叠** (`src/screens/search-results.tsx:23-44,214-218`, `src/components/library-controls.tsx:122-127`) — Astra M2。

### Low
1. **搜索输入无防抖且每次变更都退回加载态并整表重新挂载** (`src/screens/search-results.tsx:96-102,134,177`) — Fable L1。
2. **错误恢复路径不完整：搜索失败时筛选条消失，艺人页失败缺少重试按钮** (`src/screens/search-results.tsx:159`, `src/screens/artist-profile.tsx:162`) — Fable L2。

COUNTS: H=0 M=4 L=2
