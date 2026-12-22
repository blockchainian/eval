## Coverage
- 对比了 `compare/` 全部 14 张图：`overview-screen-1..3.png`、`s1-header-search.png`、`s1-start-browsing.png`、`s1-discover.png`、`s1-browse-all-tabs.png`、`s2-header-chips.png`、`s2-artist-event.png`、`s2-featuring.png`、`s2-results-list.png`、`s3-hero-header.png`、`s3-actions-tabs.png`、`s3-popular-tracks.png`。
- 测量直接取自 `reference/` 与 `rendered/` 的 1179×2556 原图，用 Pillow/numpy 脚本 `.scratch/scan.py`、`.scratch/bb.py` 做颜色掩码的包围盒、行列投影、区域均色和峰值颜色，全部换算成 iOS pt（px ÷ 3）。
- 量过的项目：各标题、标签、图标、按钮、卡片、封面的 x/y/宽/高，文字着墨像素数（判断字重），卡片与缩略图圆角，渐变遮罩的区域均色，分隔线与指示条的位置和厚度。
- 两边画布底色一致：屏 1、屏 2 为 `#141115`，屏 3 为 `#111111`；屏 2 头部 `#211e21`、输入框 `#373438`、筛选 chip `#403e41` 也一致。状态栏与 Home 指示条按规则排除。
- 16 个组件全部检查过；每个组件只报一条最高级别的发现。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 纵向节奏漂移，下半屏整体下移 8–10 pt** (`compare/overview-screen-1.png`, `src/screens/search-home.tsx:150`)
   - **Evidence**: 头部整体上移约 6 pt（头像顶 75.0 → 68.7，搜索框 127.0–175.0 → 121.0–169.0）。“Discover something new” 标题顶 396.0 → 404.7（+8.7 pt），“Browse all” 标题顶 648.0 → 658.0（+10.0 pt），Browse all 卡片顶 683.0 → 691.3（+8.3 pt）。Start browsing 网格到 Discover 标题的间距 20.7 → 27.7 pt。
   - **Impact**: 首屏上紧下松，Browse all 卡片露出的高度变少，各区块位置与原图对不上。
2. **[Top bar & avatar] 相机图标偏小偏细，标题右移** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:76`)
   - **Evidence**: 相机图标 24.0×20.0 → 20.0×15.7 pt（宽 −17%，高 −22%），着墨 1758 → 989 px，线条明显变细且多了闪光灯圆点，右缘 369.3 → 373.0。“Search” 标题左缘 57.0 → 62.0（+5 pt），宽 70.7 → 76.7（+8.5%），头像到标题间距 9 → 13 pt。头像字母 “A” 由常规字重变成粗体。
   - **Impact**: 右上角图标显得更小更轻，标题更宽更靠右，头部比例与原图不同。
3. **[Search entry bar] 占位文字由常规变粗体** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:147`)
   - **Evidence**: 占位文字着墨 5411 → 9200 px（+70%），宽 217.3 → 231.3 pt（+6.4%）；放大镜 21.0 → 19.5 pt 且线条更粗，左缘 33.3 → 30.3。搜索框本体一致（361×48 pt，圆角相同）。
   - **Impact**: 原图是轻的提示语，候选成了加粗的强调文字，搜索框的视觉重心变了。
4. **[Start browsing grid] 标签偏大偏粗，封面放大后被裁掉** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:160`)
   - **Evidence**: 标签宽度 “Music” 40.7 → 45.7（+12%）、“Podcasts” 64.7 → 72.7（+12%）、“Live Events” 81.0 → 88.7（+9.5%），左缘 25.3 → 27.3。倾斜封面可见宽度 55.7 → 63.3 pt（+14%），并溢出卡片右下角：原图完整可读的 “GOOD HANG” 在候选里被裁成 “GOO HA”。卡片高 64 → 66 pt。
   - **Impact**: 四张卡的封面都被切掉一截，文字更抢眼，卡片构图与原图不同。
5. **[Discover something new] 卡片标签放大，底部黑色遮罩过重** (`compare/s1-discover.png`, `src/screens/search-home.tsx:47`)
   - **Evidence**: 标签宽 “Music for you” 77.3 → 89.7（+16%）、“#sad girl” 52.0 → 58.7（+13%），字高 11.7 → 13.7，左缘 29.0 → 25.3。卡片中下部同一区域均色 `#584b44` → `#372f2b`（约暗 37%），原图里清楚的鞋子和草地在候选里接近全黑。卡片尺寸一致（110×191），顶部 435.7 → 439.0，圆角约 8 → 10 pt。
   - **Impact**: 三张卡的下半截明显发黑，标签更大更贴左，一眼就能看出与原图不同。
6. **[Browse all] “2025 in Music” 被折成两行** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:165`)
   - **Evidence**: 原图 “2025 in Music” 单行（宽 98.7 pt，y 696.3–707.3）；候选折成 “2025 in / Music” 两行（宽 58.7 pt，y 704.0–735.7）。卡片顶 683.0 → 691.3（+8.3 pt），圆角约 3.8 → 5.8 pt，右下角 “2025” 图案放大后裁切位置不同。
   - **Impact**: 左卡标题多出一行，卡片文字布局和图案都与原图不一致。
7. **[Bottom tab bar] 四个图标的字形与轻重不对** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:39`)
   - **Evidence**: Home 由空心线框变成实心房子；选中的 Search 由粗重图标变成细线放大镜（着墨 1786 → 905 px）；Your Library 由三条竖线线框变成实心书本（着墨 1500 → 2326 px）；Create 加号 22.0 → 19.3 pt（−12%）。图标顶 775.7 → 778.7，标签顶 806.2 → 804.5，图标到标签间距 9.7 → 6.6 pt；标签字重更粗，未选中颜色 `#c9c6c9` → `#b3b3b3`。三屏相同。
   - **Impact**: 底栏图标一眼就不是原图那套，选中态也不再靠加粗图标区分。
8. **[Sticky search header & filter chips] 输入框里多出放大镜，Cancel 偏大** (`compare/s2-header-chips.png`, `src/features/search/search-header.tsx:29`)
   - **Evidence**: 候选在输入框左侧加了放大镜（x 27.7–41.0），原图没有；查询文字左缘 28.3 → 52.3（+24 pt）。输入框右缘 322.7 → 315.3（−7.4 pt）。清除按钮由细灰 `#c2bfc2` 变成粗白 `#ffffff`，左缘 299.7 → 288.3。“Cancel” 宽 38.3 → 46.0（+20%），字高 9.7 → 11.3。chip 文字逐个左移，“Playlists” 274.7 → 266.0，“Profiles” 363.0 → 353.7（−9.3 pt）。
   - **Impact**: 输入框多了一个原图没有的图标，文字被挤到右边，Cancel 和清除按钮更重更显眼。
9. **[Top artist result row] 艺人名加粗，认证徽章放大** (`compare/s2-artist-event.png`, `src/features/search/result-rows.tsx:100`)
   - **Evidence**: “Laufey” 着墨 1262 → 2091 px（+66%），宽 46.7 → 50.7（+8.6%），由常规字重变粗体。认证徽章 10.3 → 13.7 pt（+33%），左缘 130.0 → 135.0。副标题 “Artist” 顶 201.3 → 204.0。Follow 按钮一致（72.3×34 → 73×35）。
   - **Impact**: 这一行比原图更突出，与下面常规字重的结果行层级关系变了。
10. **[Upcoming event row] 副标题折成两行** (`compare/s2-artist-event.png`, `src/components/library-actions.tsx:148`)
   - **Evidence**: 原图 “Event • Madison Square Garden, New York” 单行（y 265.3–277.3）；候选在 “New” 后换行成两行（y 259.7–271.7 与 275.0–284.7）。标题顶 244.3 → 238.0（−6.3 pt）。日期块 “Dec” 宽 16.7 → 23.0（+38%），高 7.0 → 9.0。加号图标 16.7 → 19.3 pt（+16%），左缘 360.0 → 355.7。
   - **Impact**: 活动行多出一行 “York”，文字块上移，日期月份更大更粗。
11. **[Full-bleed artist hero] 底部遮罩压暗人像，标题和返回箭头偏大** (`compare/s3-hero-header.png`, `src/features/artist/profile-header.tsx:60`)
   - **Evidence**: 人脸区域（x 20–120，y 215–245）均色 `#5f4133` → `#3f2b23`（约暗 34%）；原图在约 318 pt 处有清晰的图片下边缘（y 308–316 均色 `#1b0b09`），候选渐变到 `#10100f`，没有边缘。“Laufey” 标题宽 142.0 → 164.3（+15.7%），顶 263.3 → 268.3。返回箭头 8.3×15.3 → 11.7×19.0 pt，着墨 211 → 685 px，顶 60.3 → 71.7（+11.4 pt）。
   - **Impact**: 人像下半部明显发暗，图片不再有清楚的下边界，标题更大，返回箭头又粗又靠下。
12. **[Listener count & action row] 更多按钮左移近 10 pt，收听数文字变宽** (`compare/s3-actions-tabs.png`, `src/features/artist/profile-header.tsx:135`)
   - **Evidence**: “•••” 左缘 171.3 → 161.7（−9.6 pt），圆点 3.0 → 3.7 pt。Follow 胶囊左缘 72.0 → 66.0（−6 pt）。“36.2M monthly listeners” 宽 140.0 → 154.7（+10.5%），字高 12 → 13。随机播放图标 22.7 → 20.0 pt（−12%），字形不同且更细。整行 352–400 → 357–406（+5 pt），播放按钮 48 → 49 pt。
   - **Impact**: 左侧按钮组更挤，收听数文字更宽更松，随机播放图标更小。
13. **[Artist content tabs] 标签行下移 19 pt，并多出一条通栏分隔线** (`compare/s3-actions-tabs.png`, `src/features/artist/profile-header.tsx:146`)
   - **Evidence**: 标签文字顶 415.0 → 434.3（+19.3 pt）；绿色指示条 438.0 → 461.0（+23 pt），厚 2.0 → 3.0 pt。候选在 y 464 有一条 `#444444` 的通栏细线，原图没有。标签字高 14.7 → 13.3（−10%），“Music” 宽 44.0 → 39.3；左缘 Clips 85.0 → 90.3，Events 145.3 → 153.3，Merch 218.3 → 223.0。
   - **Impact**: 标签离操作行远了一大截，下面多了一条原图没有的横线，指示条更粗。
14. **[Popular tracks list] 整个列表下移 24 pt** (`compare/s3-popular-tracks.png`, `src/features/artist/profile-header.tsx:147`)
   - **Evidence**: “Popular” 标题顶 465.0 → 489.0（+24 pt）；第 1 行封面顶 500.0 → 524.3，第 4 行封面底 740.0 → 764.3，行距同为 64 pt。行尾 “•••” 颜色 `#878787` → `#b3b3b3`，着墨 +36%。封面左缘 42.0 → 44.0，标题左缘 103.7 → 105.7；播放数字距更宽，第 3 行副标题宽 129.3 → 145.0（+12%）。
   - **Impact**: 首屏能看到的曲目更少，第 4 行已经压进底栏渐变，第 5 行几乎看不见；行尾更多按钮更亮更显眼。

### Low
1. **[Featuring Laufey carousel] 整体下移约 6 pt，封面标题偏轻** (`compare/s2-featuring.png`, `src/features/search/result-rows.tsx:107`)
   - **Evidence**: 标题 “Featuring Laufey” 宽 148.3 → 156.0（+5%），顶 307.3 → 311.0。封面顶 339.0 → 345.3（+6.3 pt），尺寸同为 113 pt。封面标题顶 464.3 → 469.7；“This Is Laufey” 宽 79.3 → 86.0 但着墨 2280 → 2132 px，由粗体变成较轻字重。第三个标题截断在 “Best P…”，原图是 “Best Po…”。
   - **Impact**: 并排看能发现轮播略靠下，封面标题不如原图粗。
2. **[Mixed results list] 行尾图标位置和大小略有出入** (`compare/s2-results-list.png`, `src/components/library-actions.tsx:73`)
   - **Evidence**: “•••” 左缘 319.3 → 313.3（−6 pt）。加号图标 16.7 → 19.3 pt，左缘 360.0 → 355.7。副标题顶 546.3 → 549.3（+3 pt），各行整体下移 2.5 pt（缩略图顶 515.7 → 518.3），标题宽 103.7 → 109.0（+5%）。缩略图尺寸同为 48 pt，行距同为 64 pt。
   - **Impact**: 并排看行尾两个图标更靠左、加号更大，文字两行间距略松。

COUNTS: H=0 M=14 L=2
