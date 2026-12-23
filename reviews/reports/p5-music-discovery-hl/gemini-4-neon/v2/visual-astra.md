## Coverage
- 逐一比对了 `reference/` 与 `rendered/` 里的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`。用 `compare/` 的三张 overview 看整屏，再从全部 11 张局部对照图按原分辨率核对细节。
- 在 393×852 pt、3× 的原图上量了边界、间距、文字墨迹、图标、插图裁切和渐变取色。下文均为参考图 → 候选图，尺寸和坐标单位为 iOS pt，原点在左上角。文字宽高指可见字形，不是字号。
- 检查了全部 16 个组件。首页底色和左右边距均为 `#141115` 和 16 pt，三屏都没有多出的迷你播放器。共用底栏只记一次，整段随上方组件移动的距离也只记在起因处。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 四张封面都放大了，主体被右边缘截去** (`compare/s1-start-browsing.png`, `src/features/discover/browse-category-tile.tsx:47`, `src/features/discover/search-discover-screen.tsx:156`)
   - **Evidence**: 对齐 Music、Podcasts 和 Audiobooks 的局部图案后，同一细节在候选图约放大到 1.4 倍。参考图的斜封面贴着卡顶，候选图从卡顶下约 6 pt 才出现。Music 的人脸、Podcasts 的封面字和 Live Events 的歌手被裁掉更多。两行起点间距约 80 → 78 pt，第二行底边约 y=376 → 372。四张卡的文字左内距约 9 → 13 pt，首行字顶内距约 13 → 16 pt，圆角也更圆。
   - **Impact**: 参考图能看清人物和封面设计，候选图右侧主要剩下放大的局部，文字也更靠卡片中央。

2. **[Discover something new] 卡片底部压得太暗，三栏间隙变窄** (`compare/s1-discover.png`, `src/features/discover/discover-story-card.tsx:41`, `src/features/discover/search-discover-screen.tsx:283`)
   - **Evidence**: 标题下缘到卡顶约 21 → 15 pt，卡片约 110×191 → 112×195 pt，间隙约 16 → 12 pt。第一张在 (86,620) 的颜色从 `#4D3C32` 变为 `#181310`，第三张在 (340,620) 从 `#1F1609` 变为 `#0D0905`。标签左内距约 13 → 10–11 pt，文字下移约 2–3 pt，Music for you 字宽约 77 → 84 pt。
   - **Impact**: 图片排得更挤，人物腿部和草地在标签周围几乎隐入黑色。

3. **[Browse all] 年度图案只露出局部，卡片底边提前露出** (`compare/s1-browse-all-tabs.png`, `src/features/discover/search-discover-screen.tsx:192`, `src/features/discover/browse-category-tile.tsx:80`)
   - **Evidence**: 标题顶约 y=648 → 653，两卡可见范围约 y=683–789 → 685–783。左卡的斜图在 y=710 处从约 x=156 起，候选图从约 x=143 起。两张图的数字都放大并截掉了开头，参考图能沿斜边读出更完整的 2025。卡底从渐隐变为能看清两个圆角的硬边，渐变取色见底栏项。
   - **Impact**: 年度标识更难辨认，整排卡片看起来更短，和底栏之间有明显分界。

4. **[Bottom tab bar] 三屏的遮罩都起得太晚，图标和文字偏低** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:13`, `src/app/(tabs)/_layout.tsx:93`)
   - **Evidence**: 首页 (28,760) 从 `#362D10` 变为 `#8F7204`，候选图到这里仍是卡顶颜色。艺人页第五首歌标题左段最亮处从 `#444444` 变成 `#FFFFFF`，结果页末行也透过图标。四个图标顶边约 y=776 → 785–786，标签约 y=806 → 812，字更粗，Your Library 字宽约 59 → 64 pt。Home 多了屋檐和烟囱，选中的 Search 少了白色实心圆心，Your Library 的三笔书脊变成带内线的书本，Create 从约 22×22 缩至 19×19 pt。
   - **Impact**: 导航更靠近屏幕底部，封面和歌名仍清晰地出现在导航后方，尤其干扰 Home 和 Search 的轮廓。

5. **[Sticky search header & filter chips] 顶栏增高，搜索框变短变厚** (`compare/s2-header-chips.png`, `src/features/search/search-results-screen.tsx:317`)
   - **Evidence**: 顶栏下缘 y=155 → 165，带动下方内容整体下移 10 pt。输入框从 y=67、307×32 变为 y=69、约 298×36 pt，圆角约 8 → 6 pt。laufey 字宽约 43 → 40 pt，清除叉左移约 13 pt 且线条更粗。Cancel 左缘 x=338 → 329，字宽约 38 → 45 pt。筛选胶囊从 y=115 移至 121，底部留白从 8 增至 12 pt，底色从 `#403E41` 变为 `#434043`，字稍粗。
   - **Impact**: Cancel 比参考图更抢眼，搜索框横向空间减少，筛选区和正文开始得更低。

6. **[Full-bleed artist hero] 人像中下部过暗，返回箭头偏低** (`compare/s3-hero-header.png`, `src/features/artist/artist-hero-header.tsx:39`, `src/features/artist/artist-hero-header.tsx:51`)
   - **Evidence**: 肖像构图一致，但顶部 (260,12) 从 `#758B91` 变为 `#5E6F74`，面部 (119,215) 从 `#B68463` 变为 `#634A39`，(99,240) 从 `#A1765B` 变为 `#49382E`。返回箭头中心 y≈68 → 85，约 9×15 → 11×18 pt，笔画更粗。Laufey 字顶 y≈263 → 266，字宽约 142 → 147 pt，末尾 y 的直斜笔变成弯钩。
   - **Impact**: 眼睛、脸颊和衣料在标题上方就已明显变暗，返回键也离顶端更远。

7. **[Listener count & action row] 关注和更多按钮挤向左侧，随机播放图标缩小** (`compare/s3-actions-tabs.png`, `src/features/artist/artist-action-bar.tsx:158`, `src/components/ui/follow-pill-button.tsx:46`)
   - **Evidence**: 听众数上移约 3 pt，字宽约 140 → 145 pt，亮部从 `#C2C2C2` 变为 `#B3B3B3`。操作行中心 y≈376 → 374。预览框 32×40 → 30×38 pt，边线更细更暗。预览框到 Follow 的间隙 24 → 12 pt，按钮左缘 x=72 → 58，宽 72 → 76 pt，边线从约 `#848484` 变为 `#6A6570`。三点中心 x≈180 → 168，白色变为 `#B3B3B3`。随机播放从约 23×20 缩到 18×14 pt，线条更细，箭头变实心。播放三角从纯黑变为 `#111111`，尖角变圆。
   - **Impact**: 左侧三个控件更密，和右侧之间的空白更大，更多及随机播放的视觉分量变轻。

8. **[Artist content tabs] 操作行与标签间多出近 10 pt 空白** (`compare/s3-actions-tabs.png`, `src/features/artist/artist-tab-strip.tsx:57`)
   - **Evidence**: 播放圆底边到 Music 字顶从约 15 增至 24 pt，标签字顶 y≈415 → 422，绿线顶 y=438 → 445.3，后续 Popular 标题跟着下移。绿线从平头变为圆头，未选中标签略粗，Merch 左缘 x≈219 → 216。
   - **Impact**: 标签与操作行显得分离，下面的曲目区也开始得更晚。

### Low
1. **[Top bar & avatar] 标题偏右，相机轮廓更小更细** (`compare/s1-header-search.png`, `src/features/discover/search-discover-screen.tsx:95`, `src/features/discover/search-discover-screen.tsx:222`)
   - **Evidence**: 头像上缘约 y=75 → 73，A 更粗。Search 左缘 x=57 → 61，字宽约 71 → 78 pt。相机约 24×20 → 20×16 pt，右侧留白约 24 → 18 pt，机身多了一个小圆点。
   - **Impact**: 标题与头像的间隔变大，相机更靠右，轮廓较轻。

2. **[Search entry bar] 搜索入口略高，放大镜缩小** (`compare/s1-header-search.png`, `src/features/discover/search-discover-screen.tsx:137`, `src/features/discover/search-discover-screen.tsx:253`)
   - **Evidence**: 同为约 361×48 pt，白框顶边 y=127 → 123。放大镜约 21×21 → 17×17 pt，占位文字左缘 x≈65 → 62，字宽约 217 → 223 pt，笔画更粗。黑色图文从 `#000000` 变为 `#141115`。
   - **Impact**: 图标的分量变小，占位文字更突出，白框到下一标题的空白多约 5 pt。

3. **[Top artist result row] 认证勾由浅变深，关注框更扁** (`compare/s2-artist-event.png`, `src/features/search/search-top-artist-row.tsx:53`, `src/components/ui/follow-pill-button.tsx:46`)
   - **Evidence**: 顶栏下缘到头像约 16 → 18 pt。Laufey 更粗，徽章左缘 x≈130 → 133，直径约 11 → 13 pt，勾线由浅蓝变成接近背景的深色。Follow 外框约 72×34 → 76×32 pt，边线亮部从 `#8A878A` 变为 `#6A6570`。
   - **Impact**: 名字更醒目，徽章内部和关注按钮轮廓的明暗关系变了。

4. **[Upcoming event row] 日历数字更宽，活动文字更靠左** (`compare/s2-artist-event.png`, `src/components/ui/event-date-badge.tsx:23`, `src/features/search/search-upcoming-event-row.tsx:51`)
   - **Evidence**: 头像到日历的间距约 16 → 18 pt。日期块圆角约 4 → 6 pt，Dec 字宽约 17 → 20 pt，12 字宽约 16 → 21 pt。两行文字左缘 x≈77 → 75，副标题的分隔点两边更松，末端 x≈323 → 331。右侧圆加号左缘约 x=360 → 358。
   - **Impact**: 日期在方块内更满，场馆文字离右侧加号更近。

5. **[Featuring Laufey carousel] 封面间距缩小，末条标题提前省略** (`compare/s2-featuring.png`, `src/features/search/search-featuring-carousel.tsx:69`)
   - **Evidence**: 封面间距约 15 → 12 pt，第二、三张左缘约 x=145、274 → 142、268。直角封面变成约 4 pt 圆角。This Is Laufey 字宽约 80 → 88 pt，第三条第二行从 “presents Best Po…” 变为 “presents Best P…”。
   - **Impact**: 卡片向左收紧，第三张右侧空白变宽，同样两行能显示的标题更少。

6. **[Mixed results list] 列表起始空白多，行距略紧** (`compare/s2-results-list.png`, `src/features/search/search-result-row.tsx:113`, `src/features/search/search-featuring-carousel.tsx:61`)
   - **Evidence**: 轮播末行字底到第一张封面约 22 → 26 pt，相邻封面顶边间距 64 → 62 pt。前三张封面从近直角变成约 4 pt 圆角。歌名略粗，Lover Girl 字宽约 67 → 64 pt，副标题分隔点两边更松。三点中心 x≈327 → 323，圆加号左缘约 x=360 → 358。
   - **Impact**: 列表与轮播隔得更开，但行与行之间更紧，右侧操作稍向内收。

7. **[Popular tracks list] 排名和封面偏右，歌名与播放量靠得更近** (`compare/s3-popular-tracks.png`, `src/features/artist/artist-popular-track-row.tsx:117`)
   - **Evidence**: 排名中心约 x=23 → 25，数字稍大，封面和文字左缘分别从 x=42、102 移到 46、106。行距 64 → 62 pt，首行歌名与播放量字顶相距约 25 → 21 pt。歌名略粗，Winter Wonderland 字宽约 142 → 134 pt。第二行播放量字宽约 65 → 76 pt，第三行视频图标约 12×11 → 11×8 pt，图标和文字整段宽约 129 → 144 pt。右侧三点中心 x≈361 → 367，宽约 18 → 15 pt，颜色从 `#878787` 变为 `#B3B3B3`。
   - **Impact**: 每行上下更紧，播放量横向铺得更开，右侧菜单也更亮、更贴边。

COUNTS: H=0 M=8 L=7
