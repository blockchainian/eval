## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张整屏图，以及 `compare/` 下全部 14 张对照图：3 张 overview 和 11 张分区裁切。
- 用 Pillow 在 3× 原图上量了各元素的外接框、间距、文字宽高、颜色取样、卡片圆角、封面图边缘斜率、hero 与卡片遮罩的分带平均亮度，全部换算成 iOS pt。脚本和放大裁切在 `.scratch/`。
- 读了 `src/screens/*.tsx`、`src/components/catalog.tsx`、`src/app/(tabs)/_layout.tsx`，只用来定位差异对应的样式行。
- 三屏的结构、主题、配图都在，没有多出来的 mini-player、横幅或抽屉。状态栏和 home indicator 未计入。
- 两个跨组件的共因各只计一次：全局字体记在 Top bar & avatar，行尾图标的 44 pt 点击框记在 Upcoming event row。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 区块间距偏大，下半屏整体下移** (`compare/overview-screen-1.png`, `src/screens/search-home.tsx:167`)
   - **Evidence**: 画布 `#141115`、左右 16 pt 边距一致，没有多余 chrome。区块间距普遍多 8 pt：搜索框底到 `Start browsing` 标题 20.3 → 27.7 pt，分类卡片底到 `Discover something new` 标题 19.3 → 27.3 pt，Discover 卡片底到 `Browse all` 标题 19.7 → 28.3 pt。累计后 `Discover something new` 标题 y 396 → 403.3，`Browse all` 标题 y 646.7 → 657.3，偏 10.6 pt，Browse 卡片顶 y 682.3 → 691，偏 8.7 pt。顶部反而偏高：头像 y 75 → 69.7，搜索框 y 127 → 120。Discover 标题到卡片的间距 20.7 → 15 pt。
   - **Impact**: 首屏下半部分被往下挤，`Browse all` 卡片在底栏上方露出的高度从 115 pt 缩到 107 pt，纵向节奏比参考图松。

2. **[Top bar & avatar] 标题更粗更宽，相机图标偏小** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:159`)
   - **Evidence**: `Search` 字宽 70.7 → 77.3 pt，宽 9%，字重明显更重，左缘 x 57 → 62，与头像的间距 9 → 13 pt。相机图标 24×20 → 20×15.7 pt，小 17% 和 22%，线条更细，右上多一个闪光点，右缘 x 369.3 → 375。头像 32 → 33 pt，颜色 `#1BE68E` 一致，字母 `A` 由细体变粗体。参考图全屏用几何风格的定制字体，候选用系统字体，这个全局差异只在这里记一次。
   - **Impact**: 标题比参考图更抢眼，相机图标更小更轻，顶栏左右的视觉重量和参考图不一样。

3. **[Start browsing grid] 封面图偏大偏低，没有圆角和阴影** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:176`)
   - **Evidence**: 四张卡片 173×66 pt、15 pt 列距、14 pt 行距、位置和四个底色都对得上，倾斜角都约 25°。以 `Podcasts` 卡为例，封面左下角从 x 320.5、y 280.5 移到 x 314.5、y 292，低 11.5 pt、左 6 pt，离卡片底边 15.5 → 4 pt。封面边长约 56 → 66 pt。参考图的封面有小圆角和投影，候选是直角、无投影，而且图发糊。参考图能看到完整的 `GOOD HANG`，候选只剩 `GOO HA`。标签更粗：`Music` 宽 40.7 → 44.7 pt，左内边距 9.3 → 11.3 pt。区块标题宽 130.3 → 137.7 pt。
   - **Impact**: 四张卡片右下角的封面被放大并裁掉一大块，看不全封面内容，质感也比参考图粗糙。

4. **[Discover something new] 底部遮罩过黑** (`compare/s1-discover.png`, `src/screens/search-home.tsx:107`)
   - **Evidence**: 三张卡片 110.7×192 → 109.7×190.7 pt，x 位置、间距、圆角基本一致。距卡片底 10 pt 处的平均色：第一张 `#433831` → `#14110F`，第二张 `#211612` → `#0A0706`，第三张 `#2A1E10` → `#0D0905`，亮度只剩约三分之一。距底 40 pt 处 `#453A35` → `#2A2320`。标签字形不同且更宽，`Music for you` 77.3 → 86.7 pt，宽 12%，左内边距 13.6 → 9.3 pt。区块标题宽 216.3 → 228.3 pt。
   - **Impact**: 卡片下三分之一几乎压成黑色，参考图里还看得清的鞋子、草地都没了，卡片显得更暗更重。

5. **[Browse all] 封面图位置过低，渐变收得更快** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:171`)
   - **Evidence**: 卡片宽 173 pt、列距 15 pt、顶部色 `#8F7401` → `#8B6F04` 和 `#63820C` → `#5F7D0A` 一致。倾斜的 `2025` 封面顶角距卡片顶 18 → 44 pt，绝对位置 y 约 700 → 735，大部分落进底栏渐隐区。卡片渐变更快变暗：距顶 40 pt 处 `#7B6106` → `#645003`，距顶 70 pt 处 `#473A0F` → `#2B2306`。标签更粗更宽，`2025 in Music` 99.3 → 107 pt，宽 8%。区块标题宽 88 → 93.7 pt。
   - **Impact**: 参考图里能清楚看到的 `2025` 封面在候选里只露出一小角，卡片看上去像一块空的渐变色块。

6. **[Bottom tab bar] 图标换成了实心款，选中态不对** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:37`)
   - **Evidence**: 三屏相同。`Home` 由线框房子变成实心房子，`Your Library` 由线框的三竖条变成实心书本，选中的 `Search` 由粗线加实心圆环变成普通细线放大镜，`Create` 加号 22×22 → 19.3×19.3 pt。图标顶 y 775.7 → 779，文字顶 y 806 → 804.3，图标与文字间距 9.7 → 6.3 pt。未选中色约 `#C4C4C4` → `#B3B3B3`。底栏底色在前两屏由画布色 `#141115` 变成 `#101010`。四个 tab 的中心 x、文字宽度、向上渐隐都对得上，没有多出 mini-player。
   - **Impact**: 底栏四个图标里有三个轮廓和填充方式与参考图不同，一眼就能看出不是同一套图标，选中的 `Search` 也不如参考图突出。

7. **[Sticky search header & filter chips] 搜索框多了放大镜，文字普遍加粗** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:89`)
   - **Evidence**: 面板 `#211E21` 到 y 155、搜索框底色 `#373438`、高 32 pt 都一致。候选在搜索框左侧多了一个 14.3 pt 的放大镜，`laufey` 起点 x 28.3 → 51.3，右移 23 pt。搜索框宽 307.3 → 300.7 pt，y 67 → 65。清除按钮 `×` 由灰色 `#C2BFC2` 变纯白。`Cancel` 由常规体变半粗，宽 38 → 44 pt，宽 16%。筛选 chip 高 32 pt、间距 8 pt、底色 `#403E41` 一致，但整排上移 5 pt，y 115 → 110，chip 底到面板底 8 → 13 pt。chip 文字由常规体变半粗，`Playlists` 字宽 46 → 50.7 pt。
   - **Impact**: 搜索框里多出参考图没有的图标，查询词位置明显右移，`Cancel` 和 chip 文字都比参考图重。

8. **[Upcoming event row] 副标题折成两行，加号内缩** (`compare/s2-artist-event.png`, `src/components/catalog.tsx:126`)
   - **Evidence**: 日历块 48×48 pt、`#211E21`、位置一致。参考图副标题 `Event • Madison Square Garden, New York` 是单行，x 77–323.3、y 265–277.3。候选折成两行，y 258–270 和 273.3–283.3，`York` 掉到第二行，标题 `Laufey` 因此上移 9 pt，y 244 → 235。右侧 `+` 按钮 16.7 → 20 pt，大 20%，中心 x 368.3 → 355，左移 13.3 pt，右边距 16.3 → 28 pt。日历块里 `Dec` 宽 16.7 → 23 pt，大 38%，`12` 字高 13 → 14.3 pt。副标题色 `#C5C2C6` → `#B3B3B3`。行尾图标用了 44 pt 宽的点击框，所以向内缩了 12 pt。同一原因让 Screen 2 结果列表的 `•••` 左移 16.3 pt、`⊕` 左移 13.3 pt，让 Screen 3 曲目列表的 `•••` 左移 6 pt，只在这里计一次。
   - **Impact**: 活动行从两行文字变成三行，文字块顶到行的上边缘，右侧加号不再贴齐 16 pt 右边距。

9. **[Full-bleed artist hero] 返回箭头偏低偏粗，标题更大更重** (`compare/s3-hero-header.png`, `src/screens/artist-profile.tsx:232`)
   - **Evidence**: hero 高约 318 pt、通栏、图片裁切一致。返回箭头 8.3×15.3 → 11.3×19 pt，线条更粗，位置从 x 26.7、y 60.3 移到 x 21、y 71.7，低 11.4 pt、左 5.7 pt。`Laufey` 宽 142.3 → 164 pt，宽 15%，`L` 字高 34 → 36.3 pt，字重更黑，基线 y 298 → 305.3。底部渐变更重：全宽分带平均亮度在 y 210 处 54.8 → 40.6，在 y 250 处 33.7 → 23.4。参考图在 y 318 有清晰的图片底边，候选完全融进 `#111111`。
   - **Impact**: 艺人名比参考图更大更压画面，返回箭头位置和粗细都不同，照片下半部分的地毯细节被压暗。

10. **[Listener count & action row] Follow 和 ••• 左移，随机播放图标偏小** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:236`)
    - **Evidence**: 预览缩略图外框 32×40 pt、内图、播放键 49 pt 和 `#1ED860` 都一致。`Follow` 左缘 x 72 → 64，左移 8 pt，尺寸 72.3×32 → 73×34 pt，边框 `#7B7B7B` → `#AAAAAA`。`•••` 左缘 x 171.3 → 160.7，左移 10.6 pt，颜色由纯白变 `#B3B3B3`，点径 3.3 → 4.3 pt。随机播放图标 23×20 → 20×15.7 pt，小 13% 和 22%，字形不同。播放三角 14.7×16.7 → 16.7×18.7 pt。整行下移 3.7 pt，y 356 → 359.7。`36.2M monthly listeners` 字宽 140.3 → 154.7 pt，宽 10%，颜色 `#C2C2C2` → `#B3B3B3`。
    - **Impact**: 左侧三个控件挤得更紧，`•••` 从白色变灰后不再醒目，随机播放图标比参考图小一圈。

11. **[Artist content tabs] 标签偏低偏小，多了一条分割线** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:248`)
    - **Evidence**: 标签文字顶 y 414.7 → 426.3，低 11.6 pt。字号更小，`Music` 宽 44.3 → 39.3 pt，小 11%，大写字高 12 → 约 10.7 pt。未选中的三个标签由常规体变半粗。下划线颜色一致，y 437.7–440.3 → 453–456，文字基线到下划线 10.7 → 15.3 pt。候选在 y 456 多了一条通栏的 `#252525` 分割线，参考图没有。受此影响，`Popular` 标题 y 464.7 → 481.3，首行封面 y 499.7 → 517，整个列表下移 17 pt。
    - **Impact**: 标签栏比参考图矮一号、位置更低，下面多出一条横线，把页面切成了上下两段。

### Low
1. **[Search entry bar] 占位文字偏灰偏粗，放大镜线条更粗** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:165`)
   - **Evidence**: 白色搜索框 361×48 pt、圆角一致。占位文字由纯黑常规体变成 `#373438` 半粗体，字宽 217.6 → 226.3 pt，起点 x 64.7 → 62.7。放大镜 21.7×21 → 19.3×19.7 pt，线条更粗，x 33 → 30.3。
   - **Impact**: 并排看才发现占位文字发灰、图标更粗更小。

2. **[Top artist result row] 名字加粗，认证徽章偏大** (`compare/s2-artist-event.png`, `src/screens/search-results.tsx:23`)
   - **Evidence**: 48 pt 圆形头像、`Follow` 胶囊 73×34 pt、位置都一致。`Laufey` 由常规体变半粗，宽 46.7 → 49.3 pt。蓝色徽章 10×10.3 → 13.7×13.7 pt，颜色 `#1B78F0` → `#1978F4`。`Follow` 边框 `#7E7B7F` → `#AAAAAA`。`Artist` 颜色 `#C1BEC1` → `#B3B3B3`。
   - **Impact**: 名字和徽章略显更重，按钮描边更亮，结构和层级不变。

3. **[Featuring Laufey carousel] 整体略低，封面标题偏细** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:160`)
   - **Evidence**: 三张封面 114×114 pt、x 位置和间距一致。区块标题 y 307.3 → 311，宽 148.3 → 156 pt。封面顶 y 338.7 → 345.3，低 6.6 pt。封面下方标题由粗体变半粗，字距更松，`This Is Laufey` 宽 79.7 → 86.7 pt，两行行距 18 → 16 pt，第三项截断位置 `Po…` → `P…`。
   - **Impact**: 轮播下沉几 pt，封面下的文字不如参考图粗壮，需要并排才看得出。

4. **[Mixed results list] 标题加粗，封面圆角偏大** (`compare/s2-results-list.png`, `src/screens/search-results.tsx:158`)
   - **Evidence**: 行距 64 pt、封面 48×48 pt、歌曲行带 `•••` 和 `⊕`、专辑和歌单行只带 `⊕`，这些都对。标题由常规体变半粗，`From The Start` 宽 105.7 → 112 pt。封面圆角约 1.5 → 4 pt。副标题颜色 `#C4C1C4` → `#B3B3B3`，圆点分隔符两侧空隙更大。整个列表承接轮播的偏移下移 5.6 pt。行尾图标左移已计入 Upcoming event row。
   - **Impact**: 列表标题比参考图略重，封面角更圆，层级关系不变。

5. **[Popular tracks list] 标题略粗，••• 偏亮** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:262`)
   - **Evidence**: 行距 64 pt、48×48 pt 封面及圆角、排名数字居中、第 3 行的视频图标和 `Video •` 前缀、底栏后的向上渐隐都一致。标题由常规体变中粗，`From The Start` 宽 104.7 → 110 pt。播放数字距更宽，`937,554,546` 约 73 → 80 pt。封面和文字左缘右移 2 pt，x 42 → 44 和 102.7 → 104.7。`•••` 颜色 `#878787` → `#BABABA`。整体下移 17 pt 已计入 Artist content tabs，`•••` 左移已计入 Upcoming event row。
   - **Impact**: 曲目标题和右侧 `•••` 比参考图稍重稍亮，并排才明显。

COUNTS: H=0 M=11 L=5
