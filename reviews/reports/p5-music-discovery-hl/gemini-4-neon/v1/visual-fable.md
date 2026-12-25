## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张全屏图，各 1179×2556 px，按 3× 换算成 pt；并逐张看过 `compare/` 下 3 张 overview 和 11 张局部对比图。
- 用 Pillow + numpy 在原图上量了：各组件外框的位置和宽高、文字与图标的外框、卡片与封面的间距和圆角、背景与填充色取样、Browse all 卡片纵向渐变取样、Discover 卡片底部亮度、Start browsing 插图左边缘与倾斜角、底部 tab 栏对同一张封面的压暗比例、歌手页头图与参考图的缩放和位移匹配。
- `src/` 只用来定位样式所在的文件和行号。状态栏和 home indicator 未计入。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 多出一个蓝色齿轮悬浮按钮，且各区块纵向节奏偏移** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-screen.tsx:298`)
   - **Evidence**: 候选图在 x 335–379、y 63–107 pt 处有一个 44×44 pt 的 `#0085F9` 圆形齿轮按钮，参考图没有；三张屏都有。它在首页完全盖住相机图标，参考图相机在 x 345.3–369.3、y 81–101；在结果页盖住 `Cancel`，只露出一点 `C`；在歌手页压在头图右上角。`src/` 里找不到这个按钮，看起来是截图时带进来的开发浮层。画布色 `#141115` 和 16 pt 左右边距一致。纵向位置：搜索条 y 127 → 131，`Start browsing` 标题 y 195.3 → 202.3，`Discover something new` 标题 396 → 400，`Browse all` 标题 648 → 641.7，Browse all 卡片顶 681.7 → 673.3。
   - **Impact**: 三张屏右上角都多出一个醒目的蓝色按钮，相机图标和 `Cancel` 看不到；首页下半部分整体比参考图高 6–8 pt。

2. **[Start browsing grid] 卡片插图放大裁切，间距偏小** (`compare/s1-start-browsing.png`, `src/features/search-home/search-home-screen.tsx:162`)
   - **Evidence**: 插图可见宽度约 57 → 64.5 pt，多 13%；左边缘倾斜角约 25.3° → 21.9°，源码为 `rotate: '22deg'`；参考图能看到完整封面，包括角标和整行 `GOOD HANG`，候选图只剩放大的局部，文字被裁成 `GOO / HAN`，画面发糊。卡片 173.5×66 → 174.5×64 pt；列间距 15 → 12，行间距 14.5 → 12；标签左内边距 9.5 → 13；颜色一致。标题 `Start browsing` 宽 130.3 → 122.3 pt，小约 6%。
   - **Impact**: 四张卡片右下角的封面看起来更大、更糊，认不出是完整封面；网格比参考图略挤。

3. **[Discover something new] 底部遮罩过重，卡片偏矮偏挤** (`compare/s1-discover.png`, `src/features/search-home/discover-card-row.tsx:34`)
   - **Evidence**: 卡片 111×192.3 → 113.7×183.4 pt，矮 9 pt；间距 15 → 10 pt。底部遮罩：第一张卡片标签下方的平均亮度参考约 51–64，候选约 16–20，接近纯黑；第三张卡片参考 23–47，候选 9–18。标签距卡片底 14.3 → 10.7 pt，左内边距 13.5 → 11.3；`Music for you` 宽 77.3 → 84.3 pt，宽 9%。标题宽 216.3 → 204.3 pt。
   - **Impact**: 三张卡片下半截明显发黑，参考图里能看清的鞋子和草地在候选图里被压没了；卡片更矮、挨得更近。

4. **[Browse all] 卡片是纯色平涂，没有渐变，标题换行不同** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/search-home-screen.tsx:183`)
   - **Evidence**: 参考图卡片顶部 `#8F7304`、`#62820C`，自上而下变暗，x=22 处 y 700 → 776 为 `#917305` → `#201C13`，并延伸到 tab 栏后面；候选图是纯色 `#8F7204`、`#61800A`，到 y 760 没有变化，卡片高 104 pt，在 y 777.3 处收底，圆角下沿露在 tab 图标上方。`2025 in Music` 参考图一行，宽 100 pt；候选图折成 `2025 in / Music` 两行。第二张卡片第二行 `Podcasts` 在参考图里随渐变变暗，候选图是纯白。插图更大且裁切不同，可见宽度约 78 pt。卡片宽 173.5 → 174.5，间距 15 → 12。
   - **Impact**: 两张卡片看起来是矮的纯色方块，而不是向下渐隐进 tab 栏的长卡片；第一张卡片标题多了一行。

5. **[Bottom tab bar] 图标样式不同，渐隐起点偏低** (`compare/s2-results-list.png`, `src/app/(tabs)/_layout.tsx:14`)
   - **Evidence**: 图标：`Home` 参考是简单线框房子，候选是带烟囱和实心门的房子；`Search` 选中态参考是镜片填充的放大镜，候选是普通粗线放大镜；`Your Library` 参考是三条竖条图形，候选是一排书。图标顶 y 775.7 → 779，尺寸 20–22 → 18–20 pt。标签宽：`Search` 33 → 36，`Your Library` 59 → 64，宽 8–9%；未选中色亮度约 195–200 → 179，即 `#B3B3B3`。渐隐：同一张封面在歌手页被压暗的比例，参考在 y 758–774 已达 0.69–0.88，候选在 y 787–797 只有 0.09–0.36，到 y≈800 才到 0.8。结果是内容在图标后面还很亮，例如结果页第 4 行封面底边 y 780.3 顶到 `Home` 图标，首页 Browse all 卡片到 y 777 仍是实色。三张屏相同。
   - **Impact**: 底栏四个图标里有三个一眼看出不是同一套；列表内容和图标、文字叠在一起，参考图里这一段是柔和压暗的。

6. **[Sticky search header & filter chips] 筛选胶囊颜色偏深，搜索框尺寸不对** (`compare/s2-header-chips.png`, `src/theme/tokens.ts:6`)
   - **Evidence**: 胶囊填充 `#403E41` → `#2A272B`，和 `#211E21` 头部几乎融在一起。搜索框 307.3×32 → 297.7×36 pt，高 12.5%，窄约 10 pt，对应 `src/features/search-results/search-header.tsx:158`；搜索框到胶囊的间距 16 → 10 pt，胶囊 y 115–147 → 113–145；头部底边 y 155 → 157。胶囊左右内边距 16.4 → 14.3，间距 8.3 → 9.3；`laufey` 文字宽 42.7 → 39.3；× 图标 12.3 → 11 pt。头部色 `#211E21`、搜索框色 `#373438` 一致。`Cancel` 被第 1 条的齿轮按钮盖住。
   - **Impact**: 筛选胶囊不再是浅灰色的凸起药丸，对比度明显变低；搜索框更高更短，头部排布比参考图紧。

7. **[Top artist result row] 头像、认证徽章和 Follow 按钮偏大** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:79`)
   - **Evidence**: 头像 48 → 53.3 pt，大 11%；名字起点 x 77.7 → 83.3；认证徽章 9.7 → 13.7 pt，大 41%；名字字重参考接近常规，候选是半粗。`Follow` 按钮 72.3×34 → 80×32 pt，宽 11%，左边 x 305 → 297。行中心 y 194.7 → 200。这一行多占的约 7 pt 把下面的内容往下推。
   - **Impact**: 第一行整体更大更重，头像和徽章尤其明显，和下面 48 pt 的日历块不再对齐成一列。

8. **[Featuring Laufey carousel] 封面放大 12%，第三张被屏幕右边裁掉** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:71`)
   - **Evidence**: 封面 114×114 → 127.7×127.7 pt；间距 14.5 → 12.3；参考图直角，候选图约 4 pt 圆角。第三张封面参考图完整可见，右边到 x 388.3；候选图从 x 296.3 起只露出 96.7 pt。第三个标题参考是 `Pop Rising / presents Best Po…`，候选是 `Pop Rising pres / Best Pop Songs`，两行都伸出屏幕右边；标题字重参考是粗体，候选偏细。封面多出的约 14 pt 加上第 7 条的 7 pt，让下面的结果列表整体低 25 pt。
   - **Impact**: 一屏只能看到两张半封面而不是三张，第三张的封面和标题都被切掉；下面的列表整体下移。

9. **[Full-bleed artist hero] 返回箭头偏低偏大，底部渐变吃掉了头图** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero-header.tsx:46`)
   - **Evidence**: 返回箭头 8.3×15 pt、位于 x 26.7、y 60.7 → 10.7×18 pt、位于 x 23.3、y 76，低 15 pt，大 20–29%，线条更粗。`Laufey` 大写字高 34 → 32.4 pt，基线 y 298 → 304.7，低约 7 pt，宽度一致。底部：参考图头图一直可见到 y≈318 的硬边，x=385、y 300–316 处仍是 `#211006`–`#2D1D13`；候选图同位置已是 `#141110`–`#131211`，没有硬边，源码渐变见第 33–34 行。头图本身的缩放和位置与参考图吻合，缩放 1.02、位移约 1 pt。
   - **Impact**: 返回箭头明显靠下、更粗；头图下方四分之一比参考图黑，标题略低。

10. **[Listener count & action row] Follow 偏宽，随机播放图标偏小，播放按钮偏大** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:228`)
    - **Evidence**: `Follow` 72.3×32 → 80×32 pt，宽 11%，左边 x 72 → 64，与缩略图的间距 24 → 14。随机播放图标 22.7×20 → 18.3×14.3 pt，亮度 196 → 179，x 286 → 280。播放按钮 48 → 52 pt，大 8%，颜色 `#1ED860` 一致。缩略图外框 32×40 → 34×42 pt，边框 2 pt `#A7A7A7` → 约 1.5 pt `#B3B3B3`。`•••` 由纯白变成 `#B3B3B3`。整行中心 y 376 → 381.7。听众数文字宽 140.7 → 145.7。
    - **Impact**: 这一行左边更挤、右边更松，随机播放图标明显小一号，播放按钮大一圈。

11. **[Artist content tabs] 标签行比参考图低 26 pt，未选中项偏粗** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:270`)
    - **Evidence**: 标签文字顶 y 415 → 441.3，下划线 y 438 → 463.3；操作行底到标签文字的间距 19 → 38.6 pt。未选中的 `Clips`、`Events`、`Merch` 参考是常规字重，候选是半粗，源码第 283 行为 `fontWeight: '600'`，亮度 190 → 179。四个标签的横向位置、下划线宽 44 → 43 pt、厚 2 → 2.3 pt、颜色 `#1ED860` 一致。这段多出的空隙把 `Popular` 标题和曲目列表一起往下推了约 27–31 pt。
    - **Impact**: 操作行和标签之间多出一大段空白，未选中的标签看起来和选中的差不多重；首屏第 5 行基本被挤到 tab 栏后面。

### Low
1. **[Top bar & avatar] 标题偏右，头像字母偏粗** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:251`)
   - **Evidence**: 头像两边都是 32×32 pt、`#1AE58C` 左右，y 75 → 77。`Search` 标题起点 x 57 → 61，头像到标题的间距 9 → 13 pt；标题宽 71 → 74.3，高 17.7 → 17.3，y 82.3 → 84.7。头像里的 `A` 参考是细体，候选是粗体。相机图标被第 1 条的齿轮按钮盖住，不在这里重复计。
   - **Impact**: 并排看能发现标题离头像远了一点，头像字母更黑。

2. **[Search entry bar] 搜索条矮 2 pt，放大镜偏小，占位文字偏粗** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:149`)
   - **Evidence**: 搜索条 361.3×48 → 361×46 pt，圆角和白色一致。放大镜 21 → 16 pt，线条更粗，x 33.3 → 32。占位文字起点 x 64.7 → 61，字重参考是常规，候选是中粗，文字高度相近，14.7 → 15。
   - **Impact**: 并排看放大镜小一圈，占位文字更黑更重。

3. **[Upcoming event row] 日历块圆角偏大，加号偏左** (`compare/s2-artist-event.png`, `src/components/ui/event-calendar-badge.tsx:25`)
   - **Evidence**: 日历块两边都是 48×48 pt；圆角约 4 → 6 pt；填充 `#211E21` → `#242126`。`12` 宽 16.7 → 20.7 pt，字距更松。标题字重常规 → 半粗，宽 46.7 → 49.3。副标题宽 246 → 255.3，圆点两侧空隙更大。加号 16.7 → 18.3 pt，右边 x 376.7 → 374。
   - **Impact**: 并排看日历块更圆，日期数字更宽，右侧加号略大且往里收了 3 pt。

4. **[Mixed results list] 标题偏粗，右侧图标偏左** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:157`)
   - **Evidence**: 行高 64 pt、封面 48 pt、标题字号一致，`From The Start` 宽 103.7 → 103。标题字重常规 → 中粗。副标题宽 79.3 → 83.7，亮度 194 → 179，与标题的间距少约 2 pt。`•••` x 319.3 → 313.7，偏左 5.7 pt；加号 16.7 → 18.3 pt，右边 x 376.7 → 374。列表整体低 25 pt 来自 Medium 第 7、8 条，不在这里重复计。
   - **Impact**: 并排看标题更重，副标题更暗，右侧两个图标往里收。

5. **[Popular tracks list] 封面和文字右移 4 pt，播放数字距偏松** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/artist-track-row.tsx:154`)
   - **Evidence**: 行高 64 pt、封面 48 pt 一致。封面 x 42 → 46，标题 x 103.7 → 107.3，序号 x 20.7 → 18。播放数宽 72.3 → 79 pt，第 3 行 `Video •` 那一行 129.3 → 144.7，字距更松；标题到播放数的间距 13 → 10 pt。视频小图标 12 → 10.7 pt。标题字重常规 → 中粗。`•••` x 352.3 → 359.7，宽 17.3 → 15，亮度 135 → 179，比参考图亮。`Popular` 标题到第一行的间距 17 → 21.4。列表整体低约 31 pt 来自 Medium 第 11 条。
   - **Impact**: 并排看每行内容略靠右，数字拉得更开，右侧三个点更亮。

COUNTS: H=0 M=11 L=5
