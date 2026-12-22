## Coverage
- 对照了 `reference/` 和 `rendered/` 下同名的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，查看了 `compare/overview-screen-1.png` 至 `overview-screen-3.png`，并逐像素核对了下列 11 张局部对照图与原图对应区域。
- 三屏均为 393 × 852 pt、3×。以下数值按原图 → 候选图排列，坐标从左上角起算，长度均为 iOS pt。文字和图标量可见轮廓，卡片量外沿，另核对了间距、换行、裁切、圆角、填色和渐变。三屏都没有多出的迷你播放器。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 每节标题前的空白过大，越往下偏移越多** (`compare/s1-header-search.png`, `compare/s1-start-browsing.png`, `compare/s1-discover.png`, `compare/s1-browse-all-tabs.png`, `src/features/search-home/search-home-screen.tsx:39`, `src/features/search-home/search-home-screen.tsx:138`)
   - **Evidence**: 顶栏和搜索框整体上移约 4 pt，搜索框顶边 y 从 127 变为 123。搜索框底到 Start browsing 字顶的空白从 20.3 增至 32，后两节标题前的空白也从约 21 增至 32–33。三个标题的 y 分别为 195.3 → 203、396 → 415、647.7 → 672。标题下方的间距反而略紧，Discover 标题底到卡片顶从约 21 减至 15。
   - **Impact**: 三组卡片依次下移约 6、13、22 pt，底栏上方能看到的 Browse all 内容明显减少。
2. **[Start browsing grid] 四张斜封面都放大裁切了主体** (`compare/s1-start-browsing.png`, `src/features/search-home/components/start-browsing-card.tsx:24`, `src/features/search-home/components/tilted-artwork.tsx:17`)
   - **Evidence**: Podcasts 封面上 GOOD 的首字母 G 从约 6.7 × 7.3 放大到 10.7 × 12。Music 的人脸移出右边缘，Podcasts 只剩部分脸和字样，Audiobooks 少了车窗和人物下部，Live Events 的歌手只剩右侧一小部分。四个白色标签左内距从约 9 增至 13，Music 字宽从 40.7 增至 44。
   - **Impact**: 原图能一眼认出的封面主体变成局部，标签也更靠近插图。
3. **[Discover something new] 首张标题折行，三张卡片底部都更暗** (`compare/s1-discover.png`, `src/features/search-home/components/discover-card.tsx:28`, `src/features/search-home/components/discover-card.tsx:44`)
   - **Evidence**: Music for you 从一行变成两行，you 单独占一行，字块高从 11.7 增至 30.3。三个标签左内距从约 13 减至 10，#avoidant 字宽从 61.7 增至 67.3，#sad girl 从 52 增至 58.7。对齐卡顶后，距底约 6 pt 的首卡裤腿和末卡草地分别从 #4C4036、#291C0B 变为 #13100D、#0B0703。
   - **Impact**: 第一张的文字占用更多画面，三张图的底部细节都被深色遮罩压暗。
4. **[Browse all] 播客标题挤成一行，年份插图只露出局部** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/components/browse-all-card.tsx:21`, `src/features/search-home/components/tilted-artwork.tsx:20`)
   - **Evidence**: 原图在 2025 in 后换行，候选图的 2025 in Podcasts 全在一行。两张卡的标题左内距从约 9 增至 13。对齐卡顶后，斜图上端距卡顶约 19 → 32，播客图中数字 0 的内孔宽约 7 → 15。卡面也更早变暗，距顶约 14 pt 的左侧空白处，金色约 #917404 → #866B04，绿色约 #63820C → #5B7809。
   - **Impact**: 标题与插图的相对位置变了，原图可见的连续年份数字和条纹大多消失在底栏下。
5. **[Sticky search header & filter chips] 多了放大镜，筛选项从半露变成完整显示** (`compare/s2-header-chips.png`, `src/features/search-results/components/search-header.tsx:48`, `src/features/search-results/components/search-header.tsx:143`, `src/features/search-results/components/filter-chip.tsx:33`)
   - **Evidence**: 输入框左侧多出约 13 × 13 的白色放大镜，laufey 起点 x 从 28.3 变为 51。输入框宽 307.3 → 300.7，清除叉号左移约 7，笔画更粗，颜色从 #B8B6B9 变为 #FFFFFF。Cancel 字宽 38.3 → 46.3。筛选栏顶边 y 从 115 变为 111，前四项各窄约 4–7，Profiles 起点 x 从约 346 提前至 323。
   - **Impact**: 查询词明显右移，Cancel 更突出，右边缘原本截断的 Profiles 现在能读全。
6. **[Top artist result row] 艺人名加粗，认证徽章放大** (`compare/s2-artist-event.png`, `src/features/search-results/components/top-artist-row.tsx:37`, `src/features/search-results/components/top-artist-row.tsx:89`)
   - **Evidence**: 原图两行 Laufey 的字重和字宽一致，均宽约 47.3。候选图首行加粗至宽 50.7，活动行仍为 48.3。蓝色徽章边长从 10.7 增至 13.7，左边缘 x 从 129.7 变为 134，白勾也更粗。
   - **Impact**: 首行姓名和认证标记比原图更抢眼，与下一行的主标题拉开了层级。
7. **[Featuring Laufey carousel] 封面说明失去粗体，轮播位置偏低** (`compare/s2-featuring.png`, `src/features/search-results/components/featuring-carousel.tsx:45`, `src/features/search-results/components/featuring-carousel.tsx:67`)
   - **Evidence**: 三张封面下的粗体说明都变成常规字重。第三张仍截成两行，但两行字顶间距从 18 减至约 15.7。区标题 y 从 307.3 变为 311，封面顶从约 339 变为 345，说明首行从 464 变为 470。
   - **Impact**: 封面下的歌单名明显变轻，第三张的两行文字更紧凑。
8. **[Full-bleed artist hero] 渐变遮暗面部，返回箭头下移，姓名变大** (`compare/s3-hero-header.png`, `src/features/artist-profile/components/artist-hero.tsx:22`, `src/theme/tokens.ts:41`, `src/features/artist-profile/artist-profile-screen.tsx:64`)
   - **Evidence**: 肖像构图相同，但下半部渐变更深。脸部坐标 (115, 225) 从 #D7AD94 变为 #7B6557，右下角 (360, 310) 从 #27130E 变为 #121111。返回箭头左上角从 (26.7, 60.3) 移到 (20.7, 71)，轮廓从 8.3 × 15.3 增至 11.7 × 19.7，笔画加粗。Laufey 字块从 142 × 43.7 增至 157 × 46，底边低约 3。
   - **Impact**: 脸部和背景比原图更早隐入黑色，白色姓名占据更多画面，返回箭头更靠左下。
9. **[Listener count & action row] 左侧按钮挤在一起，更多按钮变灰** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/components/artist-action-row.tsx:95`, `src/features/artist-profile/components/clip-preview-button.tsx:44`)
   - **Evidence**: 听众数上移约 5.3，字宽 140 → 149.7。预览框边色 #A8A8A8 → #8A868E。框到 Follow 的间距 24 → 16，Follow 到三点的空白约 27 → 18。三点左移约 18，颜色 #FFFFFF → #B3B3B3。随机播放箭头由空心折线变成实心箭头，高 20 → 17，播放三角宽 14.7 → 16.7，尖角变圆。
   - **Impact**: Follow 和三点明显靠向预览框，左侧控件的亮度和两端按钮的视觉比重都变了。
10. **[Artist content tabs] 操作行下方多出约 15 pt 空白** (`compare/s3-actions-tabs.png`, `compare/s3-popular-tracks.png`, `src/features/artist-profile/components/artist-tab-strip.tsx:54`)
   - **Evidence**: 播放按钮底边到 Music 字顶约 15 → 30。标签字顶 y 从 415 变为 429，绿线顶从 438 变为 452.3，Merch 左移约 2.6。下方 Popular 字顶同步从 464.7 移至 480，首张封面顶从约 500 移至 515.3。
   - **Impact**: 标签和整组曲目一起下移，第五首标题落到导航图标后面，露出的内容更少。

### Low
1. **[Top bar & avatar] 标题偏右，相机轮廓偏小** (`compare/s1-header-search.png`, `src/features/search-home/components/search-home-top-bar.tsx:28`, `src/features/search-home/components/search-home-top-bar.tsx:40`)
   - **Evidence**: 头像中的 A 更粗。Search 左边缘 x 从 57 变为 62，字宽 71 → 74.3。相机从 24 × 20 缩至 20 × 15.7，右侧留白从约 24 减至 18，外框更细，镜头右上多了一个小圆点。
   - **Impact**: 头像与标题之间更松，相机更靠边、轮廓更轻。
2. **[Search entry bar] 占位文字偏灰，放大镜偏小** (`compare/s1-header-search.png`, `src/features/search-home/components/search-entry-bar.tsx:20`, `src/features/search-home/components/search-entry-bar.tsx:46`)
   - **Evidence**: 放大镜从 21 × 21 变为 17.7 × 18，左边缘 x 从 33.3 变为 30，手柄更粗。占位文字从 #000000 变为 #373438，字重略增，起点 x 从 64.7 变为 62.7，字宽从 217.3 增至 222.7。
   - **Impact**: 白色搜索框里图标更小，文字与图标不再同为黑色。
3. **[Bottom tab bar] 四个图标造型有别，文字更贴近图标** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:25`, `src/components/navigation/tab-bar-gradient.tsx:9`)
   - **Evidence**: 图标顶仍在 y≈776，高度从约 20–22 缩至 18–19。Home 多了烟囱，Search 少了镜圈内的白色实心圆，Your Library 的竖线变成有细节的书脊，Create 的加号缩短。标签略粗，Your Library 字顶 y 从 806.3 变为 801。渐变在上沿遮得更少、图标后更暗，第二屏第四行标题主色 #DDDADD → #FFFFFF，第三屏底部空白处从 #111111 变为偏紫的 #110F12。
   - **Impact**: 三屏的底栏都更紧凑，选中的搜索图标和下方内容淡出的层次与原图不同。
4. **[Upcoming event row] 日历数字更宽，右侧加号偏大** (`compare/s2-artist-event.png`, `src/components/catalog/event-row.tsx:70`, `src/components/catalog/save-item-button.tsx:21`)
   - **Evidence**: 同样的 48 × 48 日历内，Dec 字重变轻、上移约 2.3，12 的字宽从 16.3 变为 21。场馆副标题宽约 246 → 255。此行和下方混合列表共用的圆加号直径从约 16.7 增至 20，中心 x 从约 368–369 移至 365。
   - **Impact**: 日期占据更多横向空间，右端的加号更显眼，也更靠近文字。
5. **[Mixed results list] 前三张封面多了圆角，三点按钮偏左** (`compare/s2-results-list.png`, `src/features/search-results/components/search-result-row.tsx:70`, `src/features/search-results/components/search-result-row.tsx:84`)
   - **Evidence**: 原图前三张封面为直角，第四张才有圆角，候选图前四张均有约 3 pt 圆角。首张顶边 y 约 516 → 518.3，行距均为 64。歌曲三点按钮左边缘 x 从 319.3 变为 312.7。标题略粗，From The Start 字宽 104.3 → 109.3，副标题宽 79.3 → 83.7。
   - **Impact**: 封面边角的区别消失了，歌曲行的文字和操作图标间距也略窄。
6. **[Popular tracks list] 排名列偏宽，曲名和播放量更紧** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/components/popular-track-row.tsx:92`, `src/features/artist-profile/components/popular-track-row.tsx:121`)
   - **Evidence**: 排名数字更粗，第二名数字中心 x 约 23 → 26。封面起点 x 从 42 变为 48，首曲标题从 103.3 变为 109.3。标题和播放量字顶间距从 25 缩至约 21.4，首行播放量宽 72.3 → 79，第三行含视频图标的副标题宽 129.3 → 145.7。右侧三点起点 x 从 352 变为 358.7，颜色 #7F7F7F → #B3B3B3。
   - **Impact**: 曲目内容整体偏右，数字和视频说明占宽增加，右侧三点也更亮。

COUNTS: H=0 M=10 L=6
