## Coverage
- 逐一对照了 `reference/` 和 `rendered/` 中的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，并检查了 `compare/` 的 3 张全屏对照图和 11 张原尺寸局部图，覆盖全部 16 个组件。
- 在 1179×2556 原图上量了边界、间距、文字和图标的可见范围，匹配了封面内的同一块图案，并对照了纯色与渐变取样。下文均为参考图 → 候选图，坐标从左上角起算，长度为 iOS pt，原图像素除以 3。文字尺寸指可见字形。

## Findings

### High
1. **[Top bar & avatar] 浮动齿轮遮住相机和取消按钮** (`compare/s1-header-search.png`, `compare/s2-header-chips.png`, `compare/s3-hero-header.png`, `src/features/search-home/search-home-screen.tsx:178`, `src/features/search-results/search-sticky-header.tsx:100`)
   - **Evidence**: 三屏右上角都多了蓝底白齿轮，外圈直径 52，中心约在 (357, 85)。首页原有的 24×20 白色相机完全看不见，结果页的 Cancel 只露出部分 C，艺人页同一位置的照片也被遮住。首页头像中心 y 从 91 变为 87.5，A 加粗，Search 左上角从 (57, 82.3) 移到 (62, 78.7)，字宽从 71 增至 74.3。
   - **Impact**: 右上角最醒目的是额外的齿轮，首页失去了相机图标，结果页的取消按钮文字无法辨认。

### Medium
1. **[Search entry bar] 放大镜缩小，提示文字靠左** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:198`, `src/features/search-home/search-home-screen.tsx:366`)
   - **Evidence**: 白框高仍为 48，顶部 y 从 127 移到 120。放大镜从 21×21 缩至 16×16，左缘 x 从 33.3 移到 30，黑色变为 #141115。提示文字从 x=64.7 移到 58.7，笔画更粗，宽度从 217.3 增至 222.7。
   - **Impact**: 搜索框更贴近顶栏，放大镜相对文字明显偏小。
2. **[Start browsing grid] 四张封面都放大裁切** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-category-card.tsx:95`, `src/features/search-home/browse-category-card.tsx:127`, `src/features/search-home/browse-category-card.tsx:136`)
   - **Evidence**: 四张斜图内相同的图案区域均从约 23.8×21.3 放大到 39×35，左侧多了暗影。两排卡顶 y 从约 231、311 移到 228.3、308.3，行间空隙约 16 → 14，圆角更大。Music 左边距约 9 → 11，字宽 41 → 44，Podcasts 字宽 65 → 70。
   - **Impact**: Music 和 Live Events 的人脸大半移出右边缘，Podcasts 的封面字样和 Audiobooks 的插画也只剩局部。
3. **[Discover something new] 首卡标签换行，三张卡底部过暗** (`compare/s1-discover.png`, `src/features/search-home/discover-vertical-card.tsx:69`, `src/features/search-home/discover-vertical-card.tsx:94`)
   - **Evidence**: Music for you 从单行变成两行，you 单独成行，文字顶端 y 从 601.3 移至 582.7。标签左边距约 13 → 11，#avoidant 字宽 61.7 → 67.3，#sad girl 字宽 52 → 58.7。首卡底部裤腿同一区域均色从 #503F35 降到 #15110E。
   - **Impact**: 首卡文字占了更多画面，三张卡的下半部都丢失了可见细节。
4. **[Browse all] 年份图案压到卡底，标题内缩** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-category-card.tsx:73`, `src/features/search-home/browse-category-card.tsx:132`, `src/features/search-home/browse-category-card.tsx:154`)
   - **Evidence**: 卡顶 y 约 683 → 686，两张斜图的上尖角却从约 702 降到 722，距卡顶约 19 → 36。2025 in Music 起点从 (24.7, 696) 移至 (29, 701.7)，字宽 100 → 107。右卡两行起点相隔约 22 → 20。在 y=691 附近取样，金色约为 #907205 → #8B6F04，绿色约为 #62800B → #5E7C0A。
   - **Impact**: 年份只露出部分数字，斜图大半落在底栏后面，文字与图案之间的空白更大。
5. **[Bottom tab bar] 渐变起得晚，选中图标缺少白色实心圆** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:15`, `src/app/(tabs)/_layout.tsx:44`, `src/app/(tabs)/_layout.tsx:55`)
   - **Evidence**: 首页 (90, 750) 的卡片底色从 #4B3D0B 变为更亮的 #6B5503。结果页 Playlist 最亮处从 #7E7B7F 变为 #B3B3B3。三屏底栏底色统一成 #121014。图标顶边约 y=776 → 782，文字约 806 → 810。Search 从内有白圆的双圈变成空心单圈，Home 多出屋檐和实心门，Your Library 从三条书脊变成多本描边书，Create 从 22×22 缩至约 18.7×18.7。
   - **Impact**: 末行封面和歌名更明显地透进导航区，与图标争抢空间，当前选中的 Search 也不够突出。
6. **[Sticky search header & filter chips] 搜索框多了图标，页面边缘露出其他内容** (`compare/s2-header-chips.png`, `compare/overview-screen-2.png`, `compare/overview-screen-3.png`, `src/features/search-results/search-sticky-header.tsx:52`, `src/features/search-results/search-sticky-header.tsx:152`, `src/features/search-results/search-sticky-header.tsx:195`)
   - **Evidence**: 结果页和艺人页左边分别露出约 2、2.3 宽的彩色图文窄条，页面整体右移，右上圆角外露出 #D9D9D9。结果页搜索框宽约 307 → 296.7，多了约 13 宽的放大镜，laufey 从 x=28.3 移至 53.3，字宽 43 → 40。清除叉从约 13 的灰色变为 11 的白色。筛选行 y 从 115 移到 111，文字略粗，前几项变窄，Profiles 从 x=345.7 提前到 340.7。面板底部 y=155 多出 #343038 横线。
   - **Impact**: 画面两侧不再铺满，查询文字前留出一整块图标空间，最右侧的筛选词露出更多。
7. **[Top artist result row] 艺人名加粗，认证勾由亮变暗** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:47`, `src/features/search-results/top-artist-row.tsx:65`, `src/features/search-results/top-artist-row.tsx:110`)
   - **Evidence**: Laufey 顶端 y 从 180 移到 177，字宽 47.3 → 50.7，笔画明显加粗。蓝章宽约 10.7 → 13，左缘 x 从 129.7 移至 137.7，勾从浅蓝白色变为近黑色。Follow 外框高约 34 → 32，字重减轻。
   - **Impact**: 艺人名和蓝章比参考图更抢眼，勾和关注按钮文字反而变弱。
8. **[Upcoming event row] 地点提前截断，月份样式改变** (`compare/s2-artist-event.png`, `src/features/search-results/upcoming-event-row.tsx:30`, `src/components/ui/calendar-date-tile.tsx:37`, `src/components/ui/save-toggle-button.tsx:44`)
   - **Evidence**: 参考图完整显示 New York，候选图在 New Y… 截断。Laufey 和副标题笔画更粗。白色 Dec 变成 #B3B3B3 的 DEC，字宽 16.7 → 21.7，日期 12 宽 16.3 → 20。圆加号中心 x 约 368.3 → 364.8，线条更细。
   - **Impact**: 城市名读不全，月份与日期的明暗对比也变了。
9. **[Full-bleed artist hero] 人脸被压暗，返回箭头下移** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero-header.tsx:40`, `src/features/artist-profile/artist-hero-header.tsx:55`, `src/features/artist-profile/artist-hero-header.tsx:98`)
   - **Evidence**: 对齐人像后，y=244 附近面部 7×6 区域均色从 #AB9280 降至 #5A4E46，右下背景从 #27110D 变为 #141111。返回箭头顶端 y 从 60.3 移至 76.7，背后多了半透明暗圆。Laufey 顶端 y 从 263.3 移到 258，宽约 142.3 → 152.3，末尾 y 的直斜尾变成弯钩。
   - **Impact**: 人脸和背景更早融入黑色，名字横跨更大范围，返回控件也明显靠下。
10. **[Listener count & action row] 左侧按钮挤在一起，随机播放图标缩小** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:136`, `src/features/artist-profile/artist-action-bar.tsx:174`, `src/features/artist-profile/artist-action-bar.tsx:192`)
   - **Evidence**: 听众数顶端 y 从 330.3 移到 326，字宽 140 → 149。预览框由 #A8A8A8 变成 #7A767E，与 Follow 间距 24 → 12。Follow 字重略轻，右缘到省略号的距离约 27 → 18，白色圆点变成 #B3B3B3。随机播放从 22.7×20 缩至 18.3×14.3，箭头更细、更实。
   - **Impact**: 左侧操作集中在预览图旁，中间空白增大，随机播放相对绿色播放按钮显得偏小。
11. **[Artist content tabs] 标签收窄，下方多出分隔线** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tab-strip.tsx:70`, `src/features/artist-profile/artist-tab-strip.tsx:81`, `src/features/artist-profile/artist-tab-strip.tsx:93`)
   - **Evidence**: 文字顶端 y 约 415 → 422，未选中项更粗，Events 字高约 11.7 → 9.7。Music 与 Clips 的字间空白约 27 → 22，Merch 起点 x 从 218.3 收到 200。绿线从 y=438、宽 44 的平头线变成 y=445.7、宽 40.7 的圆头线。y=456.7 多出 #343038 通栏线。下方 Popular 和整组曲目随之下移约 13，首张封面顶端 y 从 500 变为 513.3。
   - **Impact**: 标签集中在左侧，分隔线和下方留白把曲目推向底栏。
12. **[Popular tracks list] 排名列变宽，播放量和视频图标样式改变** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:73`, `src/features/artist-profile/popular-track-row.tsx:118`, `src/features/artist-profile/popular-track-row.tsx:153`)
   - **Evidence**: 扣除页面整体右移后，排名中心右移约 5，封面和歌名仍各右移约 10。排名、歌名和播放量笔画更粗，前两行播放量字宽分别从 72.3、64.7 增至 81、78。第三行从 12×10.7 的线框播放符号变成 10.3×6.7 的实心摄像机。右侧省略号宽 18 → 15，颜色 #878787 → #B3B3B3。
   - **Impact**: 左侧留白更大，数字行占用更多横向空间，视频标记和更多操作的轮廓不同。

### Low
1. **[Screen 1 layout & canvas] 分区标题前后留白不均** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-screen.tsx:374`, `src/features/search-home/search-home-screen.tsx:387`)
   - **Evidence**: 搜索框到 Start browsing 的净空从约 20.3 增到 28。Discover something new 和 Browse all 的标题顶端 y 分别从 396、647.7 移到 402.3、654.3，前者字宽约 216.7 → 222。Discover 标题底到图片的净空约 20.3 → 13.7。
   - **Impact**: 两个下方标题都更贴近自己的卡片，离上一组内容更远。
2. **[Featuring Laufey carousel] 封面加了圆角，说明文字偏轻** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:61`, `src/features/search-results/featuring-carousel.tsx:81`, `src/features/search-results/featuring-carousel.tsx:91`)
   - **Evidence**: 标题顶端 y 从 307.3 移到 311.3，封面从 339 移到 344，后面的列表沿用约 6 的下移量。直角封面变为小圆角。说明文字由粗变细，This Is Laufey 宽 79.7 → 84.7，第三张第二行从 Best Po… 截到 Best P…。
   - **Impact**: 整组略靠下，封面下的文字不如参考图醒目。
3. **[Mixed results list] 封面四角和列表字重有差别** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:109`, `src/features/search-results/search-result-row.tsx:123`, `src/features/search-results/search-result-row.tsx:134`)
   - **Evidence**: 前三张近直角的封面都出现约 4 的圆角。标题和副标题略粗，首行 Song • Laufey 宽 79.3 → 85.3。歌曲行省略号和圆加号略向左靠，首行两者中心 x 约从 327、368 移到 325、365，圆环更细。
   - **Impact**: 列表仍按 64 等距排列，封面轮廓更圆，文字略显厚重。

COUNTS: H=1 M=12 L=3
