## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张整屏图，均为 1179×2556 px，并逐张看过 `compare/` 下 3 张总览和 11 张局部切图。
- 用 Pillow 和 numpy 在原图上量了每个组件的包围盒、文字行高与行宽、图标尺寸、填充色、渐变剖面和底栏遮罩下的文字亮度，脚本和放大切图都在 `.scratch/`。所有数值已换算成 iOS pt。
- 候选稿第 2、3 屏整屏内容向右偏了 2 pt，下文这两屏的 x 坐标是屏幕实测值，写明“扣掉偏移”的才是屏内相对值。
- 状态栏、Home 指示条、字体栅格化差异和 2 pt 以内的偏差没有计入。
- `src/` 只用来定位样式行号。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 右上角多出蓝色齿轮悬浮按钮，分区间距也变了** (`compare/overview-screen-1.png`, `compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:387`)
   - **Evidence**: 三屏右上角都有一个参考稿没有的蓝色圆形齿轮按钮，实心部分 44×44 pt，带光环 52×52 pt，位于 x 331–383、y 59–111。它在第 1 屏完全盖住相机图标的位置，参考稿相机图标在 x 345–369.7、y 80.7–101.3；在第 2 屏盖住 `Cancel`，只露出 1.7 pt 宽的字母边；在第 3 屏压在头图上。`src/` 里找不到这个按钮，相机图标在源码中存在，所以它多半是截图时的调试浮层，但渲染图里确实可见。另外分区间距不同：上一区到下一区标题的间距是 28 pt，参考稿约 20–21 pt；标题到内容的间距是 13.7 pt 和 17 pt，参考稿约 20 pt。结果 `Discover something new` 和 `Browse all` 两个标题都低了 6.3 pt，`Browse all` 卡片低了 3.7 pt。画布底色 `#141115` 和 16 pt 左右边距一致。
   - **Impact**: 一眼就能看到右上角多了一个蓝色按钮，相机图标和 `Cancel` 看不到；下半屏的标题离上方内容更远、离自己的卡片更近。
2. **[Start browsing grid] 卡片右下角的倾斜封面被放大了约 1.5 倍** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-category-card.tsx:136`)
   - **Evidence**: 四张卡片的尺寸、间距和底色都对，候选 173×66 pt，参考 174×66 pt，色值 `#DC158F`、`#006553`、`#1E3468`、`#8700E9` 与参考相差不超过 2 个色阶。问题在封面：`Podcasts` 封面上的 `GOOD` 字样参考稿宽约 30 pt，候选稿约 48 pt，放大约 1.5–1.6 倍，画面也更糊。参考稿能看到整张封面，包括左上角的小标志和底部的 `TODAY'S TOP HITS`、`WITH AMY POEHLER` 文字，候选稿只剩中间一块，顶角被卡片上边裁掉。封面左下角位置是距卡片左上 111.7, 53 pt，参考稿是 117, 49.5 pt；候选稿封面还带一圈更重的投影。标签字宽多 5–7%，例如 `Music` 44 pt 对 41 pt，左内边距 11.3 pt 对 10 pt。
   - **Impact**: 四张卡片的封面看起来像被放大裁切过的模糊图，认不出完整封面。
3. **[Discover something new] 第一张卡片的标题折成了两行** (`compare/s1-discover.png`, `src/features/search-home/discover-vertical-card.tsx:93`)
   - **Evidence**: 参考稿 `Music for you` 是一行，宽 77.3 pt、高 11.7 pt；候选稿折成 `Music for` 和 `you` 两行，文字块高 31.3 pt。原因是标签字更宽：`#avoidant` 67.3 pt 对 61.7 pt，`#sad girl` 58.7 pt 对 52 pt，大约宽 9–13%。标签左内边距 10.5 pt，参考稿 13.3 pt。底部遮罩更黑，卡片最下面十分之一的平均亮度是 23–28，参考稿是 36–63。区标题宽 222 pt，参考稿 216.3 pt。卡片尺寸 109.7×190.7 pt 对 110.7×192 pt，三列间距一致。
   - **Impact**: 第一张卡片的文字多占一行并压到画面更高的位置，三张卡的标签不再齐平；卡片底部整体更暗。
4. **[Browse all] 倾斜的 2025 图位置偏低，渐变没有淡下去** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-category-card.tsx:153`, `src/features/search-home/browse-category-card.tsx:74`)
   - **Evidence**: 参考稿里倾斜图的顶角在卡片顶部往下约 18 pt、距卡片左边约 147 pt；候选稿在往下约 36 pt、距左边约 136 pt，低了约 18 pt，图里的 `2025` 字形也画得更大，露出的部分更少。渐变方面，顶部颜色接近，候选 `#8E7104` 和 `#607F0A`，参考 `#8D7202` 和 `#608207`；但往下 60 pt 处候选是 `#6D5703`，参考是 `#5B4A0B`，往下 80 pt 处候选是 `#5D4A04`，参考已是 `#31280F`。标签内边距是 13, 15.7 pt，参考稿 9.3, 13.7 pt；`2025 in Music` 宽 107 pt 对 99.7 pt。卡片宽 173 pt、列距 15 pt 一致。
   - **Impact**: 两张卡片下半截仍是饱和的黄绿色，参考稿这里已经融进深色背景；右侧图案的位置和大小也明显不同。
5. **[Bottom tab bar] 图标换了样子，位置偏低，遮罩偏弱** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:55`, `src/app/(tabs)/_layout.tsx:15`)
   - **Evidence**: 三屏表现相同。图标轮廓不同：`Home` 是带烟囱和实心门的房子，参考稿是简洁的空心房子；选中的 `Search` 是细线放大镜，参考稿是加粗并带内圈的放大镜；`Your Library` 是一排书，参考稿是两竖条加一个斜框；`Create` 的加号 18.7 pt，参考稿 22 pt。图标整体高 18–19 pt，在 y 782–800，参考稿高 20–22 pt，在 y 775.5–796.5，低了约 5–6 pt。文字在 y 810–817.3，参考稿在 y 806–814，低了 4 pt；未选中颜色 `#B3B3B3`，参考稿约 `#C4C2C5`。四个标签的水平中心一致。渐变遮罩更弱也更靠下：被底栏盖住的第 5 行标题，候选稿亮度是 `#5F5D60` 和 `#9D9C9E`，参考稿是 `#29262A` 和 `#262626`；参考稿从 y≈735 就开始压暗，第 4 行副标题已降到 `#7E7B7F`，候选稿同一行还是 `#B3B3B3`。
   - **Impact**: 底栏图标一看就不是同一套，位置偏低；列表第 5 行的文字清楚地透出来，和 `Search` 图标、标签叠在一起。
6. **[Sticky search header & filter chips] 搜索框多了放大镜，整屏像停在转场中途** (`compare/s2-header-chips.png`, `compare/overview-screen-2.png`, `src/features/search-results/search-sticky-header.tsx:50`)
   - **Evidence**: 搜索框内多了一个 13.3 pt 的灰色放大镜，`laufey` 因此从 x 53 开始，参考稿从 x 28 开始，右移 25 pt。搜索框宽 296.4 pt，参考稿 306.7 pt；高 32 pt、填充 `#373438` 一致。清除按钮是 11 pt 的白色 ×，在 x 287.3–298.3，参考稿是 13.3 pt 的灰色 `#C2BFC2`，在 x 299–312.3。`Cancel` 被齿轮按钮挡住，露出的字母边在 x 330，参考稿从 x 337.7 开始。筛选条在 y 111–143，参考稿在 y 115–147，高了 4 pt；胶囊高 32 pt、间距 8 pt、填充 `#403E41` 一致，文字左内边距 15 pt 对 16.5 pt。顶部面板 `#211E21` 到 y 155 一致，但底边多了一条 `#343038` 细线。另外第 2、3 屏的整屏内容右移 2 pt，左边露出一条 2 pt 宽的上一屏画面，四角被裁成大圆角，右上角露出约 66×40 pt 的浅灰 `#D9D9D9` 三角区，左上角在 y=0 处露出 68 pt 宽的深色底。这在 `src/` 的样式里找不到对应设置，像是截图时转场没结束。
   - **Impact**: 搜索框内容布局和参考稿不同，`Cancel` 看不到；屏幕右上角的浅色缺角和左边的彩色细条很显眼。
7. **[Upcoming event row] 副标题被截断，日历块月份样式不对** (`compare/s2-artist-event.png`, `src/components/ui/calendar-date-tile.tsx:36`, `src/features/search-results/upcoming-event-row.tsx:64`)
   - **Evidence**: 参考稿副标题完整显示 `Event • Madison Square Garden, New York`，到 x 323.7 结束；候选稿显示成 `…New Y...`，在 x 330.7 被省略号截断，因为字更宽放不下。日历块 48×48 pt、`#211E21`、圆角一致，但月份是灰色 `#B3B3B3` 的全大写 `DEC`，参考稿是白色加粗的 `Dec`；`12` 的字距更松。标题 `Laufey` 是半粗体，参考稿是常规字重。右侧加号按钮 18.7 pt，在 x 355.7–374.3，参考稿 17 pt，在 x 359.7–376.7；扣掉偏移后右边距约 20.7 pt，参考稿 16.3 pt。行的纵向位置一致，都在 y 235.3–283.3。
   - **Impact**: 地点文字少了结尾，日历块上方的月份从醒目的白字变成了灰色小字。
8. **[Full-bleed artist hero] 返回键低了 16 pt，底部渐变压得更重** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero-header.tsx:55`, `src/features/artist-profile/artist-hero-header.tsx:41`)
   - **Evidence**: 返回箭头在 y 76.3–91.3，参考稿在 y 60.3–75.7，低了约 16 pt；箭头后面多了一个 34 pt 的半透明深色圆底，参考稿没有。大标题 `Laufey` 在 y 258–302.3，参考稿在 y 263.3–307，高了 5 pt；宽 152.3 pt，参考稿 142.3 pt，宽 7%。底部渐变更重：y 180–255 区间整行平均亮度候选是 51、45、44、36、27、25，参考稿是 62、57、59、49、37、37；候选稿在 y 304 就完全变成 `#111111`，参考稿照片一直可见到 y 318–319 的硬边。头图横向铺满这一点一致。齿轮按钮和圆角缺口也出现在这一屏，已分别记在 Medium 第 1 条和第 6 条。
   - **Impact**: 返回键明显偏下并带一圈暗底；标题周围基本是纯黑，参考稿里标题后面还能看到人像和头发。
9. **[Listener count & action row] Follow 和更多按钮整体左移，随机播放图标偏小** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:192`, `src/features/artist-profile/artist-action-bar.tsx:135`)
   - **Evidence**: 预览缩略图 32×40 pt、`Follow` 胶囊 72×32 pt、播放按钮 49×49 pt 和 `#1ED860` 都对，整行在 y 352–401，与参考稿差不到 1 pt。但缩略图到 `Follow` 的间距是 12 pt，参考稿是 24 pt；`Follow` 到 `•••` 的间距是 17.7 pt，参考稿是 27 pt。扣掉偏移后 `Follow` 起点在 x 60.3，参考稿在 x 72；`•••` 在 x 150，参考稿在 x 171.3，左移 21 pt。`•••` 是灰色 `#B3B3B3`，参考稿是白色。随机播放图标 18.7×14.3 pt，参考稿 23×20 pt，小了约两成，箭头造型也更细小。缩略图边框是 `#7A767E`，参考稿是更亮的 `#A9A9A9`。听众数文字在 y 325.7–338.3，参考稿在 y 330–342.3，高了 4.3 pt；宽 149.3 pt 对 140.3 pt，颜色 `#B3B3B3` 对 `#C2C2C2`。
   - **Impact**: 左侧三个控件挤在一起，中间空出更大一段；随机播放图标和缩略图边框都显得更弱。
10. **[Artist content tabs] 标签间距变窄，下方多了一条分隔线** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tab-strip.tsx:71`, `src/features/artist-profile/artist-tab-strip.tsx:72`)
   - **Evidence**: 标签间距约 21 pt，参考稿约 26 pt；文字也小约 5%，`Music` 宽 39.7 pt 对 41.3 pt。扣掉偏移后 `Events` 从 x 132.3 开始，参考稿从 x 145.3 开始；`Merch` 在 x 238.3 结束，参考稿在 x 261.7 结束，偏左 23 pt。未选中的三个标签是半粗体，笔画密度 0.40–0.48，参考稿是常规字重，0.32–0.38；颜色 `#B3B3B3` 对 `#BEBEBE`。整行在 y 421.3–435，参考稿在 y 414.7–430，低了约 6.5 pt。绿色下划线厚 3 pt、圆头、宽 40.7 pt，在 y 445.7–448.7；参考稿厚 2 pt、宽 44 pt，在 y 438–440，低了约 8 pt。颜色 `#1ED860` 一致。y 456.7 处多了一条横贯全屏的细分隔线，参考稿没有。
   - **Impact**: 四个标签挤向左边，未选中的也显得偏粗；标签下方多出一条横线把页面切成两段。
11. **[Popular tracks list] 列表整体下移 13.5 pt，封面和文字右移约 10 pt，视频图标不同** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:121`, `src/features/artist-profile/popular-track-row.tsx:72`)
   - **Evidence**: `Popular` 标题在 y 477.7–496，参考稿在 y 464.7–483；各行封面顶边在 y 513.3、577.3、641.3、705.3，参考稿在 y 499.7、563.7、628、692，都低了约 13.5 pt。行距 64 pt、封面 48×48 pt、标题字号一致。排名列更宽：扣掉偏移后封面从 x 52.3 开始，参考稿从 x 42 开始；标题从 x 113.7 开始，参考稿从 x 103.3 开始；排名数字中心在 x 28.3，参考稿在 x 22.2。排名数字和歌曲标题是半粗体，标题笔画密度 0.38–0.44，参考稿是常规字重，0.32–0.37。播放量字距更松，`937,554,546` 宽 81.7 pt 对 72.3 pt，第 3 行整行 147 pt 对 129.7 pt；颜色 `#B3B3B3` 对 `#BEBEBE`。第 3 行的视频图标是实心摄像机，参考稿是带播放三角的空心圆角方框。右侧 `•••` 宽 15.3 pt、颜色 `#B3B3B3`，参考稿宽 18 pt、颜色是更暗的 `#878787`。
   - **Impact**: 列表比参考稿低一截，第 5 行落到底栏图标正后面；每行左侧留白更大，标题更粗，视频标记换了图形。

### Low
1. **[Top bar & avatar] 标题离头像更远，头像字母偏粗** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:333`, `src/features/search-home/search-home-screen.tsx:345`)
   - **Evidence**: 头像 33×33 pt、颜色 `#1AE68E` 与参考稿一致。`Search` 标题从 x 62 开始，参考稿从 x 57 开始，头像到标题的间距是 13 pt 对 8 pt；标题宽 74.3 pt 对 71 pt，字高 17.3 pt 对 17.7 pt。头像里的 `A` 是粗体，参考稿是常规字重。头像和标题的纵向中心在 y 87.5，参考稿在 y 91，高了 3.5 pt。相机图标被齿轮按钮挡住，已记在 Medium 第 1 条。
   - **Impact**: 并排细看才会发现标题右移了 5 pt、头像字母更粗。
2. **[Search entry bar] 搜索条高了 7 pt，放大镜偏小** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:198`)
   - **Evidence**: 白色搜索条 361×48 pt、圆角相同，但在 y 120–168，参考稿在 y 127–175；它到顶栏的间距是 16 pt，参考稿约 19 pt。放大镜 16×16 pt、线条细，从 x 30 开始；参考稿 21×21 pt、线条粗，从 x 33.3 开始。占位文字从 x 59 开始，参考稿从 x 64.7 开始；宽 222.3 pt 对 217.3 pt，字重略粗。
   - **Impact**: 搜索条略微靠上，里面的放大镜看起来更小更细。
3. **[Top artist result row] 名字偏粗，认证徽章偏大且对勾是深色** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:111`, `src/features/search-results/top-artist-row.tsx:48`)
   - **Evidence**: `Laufey` 是粗体，宽 50.3 pt、高 15 pt；参考稿是常规字重，宽 46.7 pt、高 14.3 pt。徽章 12.7 pt，对勾是镂空的深色，离名字 7.7 pt；参考稿徽章 10 pt，对勾是浅色，离名字 5.7 pt。徽章蓝色 `#1978F4` 对 `#1E75EE`。`Artist` 副标题颜色 `#B3B3B3`，参考稿 `#C1BEC1`。`Follow` 胶囊 72×32 pt，参考稿 72.7×34 pt。头像 48 pt、行位置都在 2 pt 以内。
   - **Impact**: 名字看起来更重，徽章更大，对勾颜色反了。
4. **[Featuring Laufey carousel] 封面下的标题不是粗体，整块下移约 5 pt** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:90`)
   - **Evidence**: 封面下的标题是中等字重，笔画密度 0.31–0.36；参考稿是粗体，0.38–0.44。两行折行位置相同，第三张都在 `Pop Rising` 后换行并以省略号结尾。区标题在 y 311–330.7，参考稿在 y 307.3–326.3，低了约 4 pt；封面在 y 343.7–457.3，参考稿在 y 338.7–452.3，低了 5 pt；标题文字低了约 5.5 pt。封面 114×114 pt、间距 14–15 pt 一致。候选稿封面四角有小圆角，角上约 1 pt 被裁掉，参考稿是直角。
   - **Impact**: 封面标题显得更轻，和参考稿的粗体标题对不上；整块位置略低。
5. **[Mixed results list] 行标题偏粗，各行低了约 6.7 pt** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:122`, `src/theme/tokens.ts:63`)
   - **Evidence**: 四行封面顶边在 y 522、586、650、714，参考稿在 y 515.3、579.3、644、707.3，低了约 6.7 pt；行距 64 pt、封面 48×48 pt 一致。标题是半粗体，`From The Start` 笔画密度 0.41，参考稿是常规字重，0.36；标题宽度几乎相同，105.3 pt 对 104.7 pt。副标题更宽，`Song • Laufey` 86 pt 对 80.3 pt，颜色 `#B3B3B3` 对 `#C4C1C4`。封面圆角约 2.5 pt，参考稿接近直角，约 0.7 pt。`•••` 宽 15.3 pt 对 16.7 pt；加号按钮 18.7 pt 对 17.3 pt，扣掉偏移后右边距约 20.7 pt，参考稿 16 pt。歌曲行有 `•••` 和加号、专辑和歌单行只有加号，这一点一致。
   - **Impact**: 列表标题比参考稿更重，右侧按钮略微靠里；其余结构一致。

COUNTS: H=0 M=11 L=5
