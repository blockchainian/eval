## Coverage
- 逐一对照了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，并检查了 `compare/` 的三张全屏概览和下列 11 张原尺寸局部图，覆盖全部 16 个组件。
- 用原图量边界、间距、文字和图标的可见范围，匹配封面局部估算放大比例，取色并比较渐变区域的平均颜色。下文均为原图 → 候选图，长度和坐标单位为 iOS pt，按原图像素除以 3 换算。文字尺寸指可见字形。
- 首页画布均为 `#141115`，左右留白均为 16 pt，头像顶边均在 y=75。三屏均未发现额外的迷你播放器或横幅。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 四张斜封面的内容放大，主体被裁掉** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile.tsx:28`, `src/features/search-home/browse-tile.tsx:58`)
   - **Evidence**: 对照四张图中的相同细节，封面内容均放大到约 1.5 倍，斜图上缘也从贴近卡顶变为下留约 2 pt。Music 和 Podcasts 少了左上角标记，人物和底部字样被截，Audiobooks 少了外围图案，Live Events 右侧只剩部分人脸。标签也略粗，Music 宽 40.7 → 43.3，Podcasts 宽 65 → 68.7。
   - **Impact**: 四格排列相同，但原图能看清的封面主体和文字只露出局部。

2. **[Browse all] 两张年度封面沉到导航栏后面** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile.tsx:58`, `src/features/search-home/search-home-screen.tsx:20`)
   - **Evidence**: 卡顶在 y=683 → 677，底边都约在 y=789。两张斜图的上缘却从 y≈702 降到 727，距卡顶约 19 → 50，露出的数字也被放大裁切。左卡标题宽 99.3 → 104.7，右卡两行文字顶边间距约 22 → 19。两块底色在 y=735 已更暗，x=65 处为 `#685409` → `#54430B`，x=215 处为 `#495F0F` → `#3B4B0E`。
   - **Impact**: 标题旁多出大片空色块，原图醒目的年度数字和条纹大半隐在暗部。

3. **[Bottom tab bar] 选中图标变空心，底部渐变遮盖范围不同** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:35`, `src/components/ui/tab-bar-background.tsx:14`)
   - **Evidence**: 三屏的 Search 放大镜都少了直径约 10 的白色实心圆，Home 多了烟囱，Your Library 从三条简笔书脊换成带横线的书本，Create 宽 22 → 19.3。四个标签上移约 4，Your Library 宽 59 → 64。渐变较早压暗第四行，艺人页第四行播放次数最亮处为 `#9B9B9B` → `#79787A`，到第五行反而透出更多文字。底部空白区在三屏都变成 `#121014`，原图分别延续 `#141115` 或 `#111111`。
   - **Impact**: 选中图标的白色面积减小，文字更靠近图标，底下的曲名和数字更容易与导航图标叠在一起。

4. **[Sticky search header & filter chips] Cancel 挤短搜索框，筛选按钮变暗** (`compare/s2-header-chips.png`, `src/features/search-results/search-results-header.tsx:117`, `src/features/search-results/search-results-header.tsx:141`, `src/components/ui/pill-button.tsx:46`)
   - **Evidence**: Cancel 从 38.3×9.7 增至 47.7×12，左缘 x=338 → 328。搜索框从 307.3×32 缩到 299×32，左上角顶边起点 x=24 → 21.3，圆角更小。清除叉号左移 9，灰色 `#B4B1B4` 变白。筛选底色从 `#403E41` 变成和输入框相同的 `#373438`。Songs 字宽 35.7 → 39，前四个按钮累计变宽使 Profiles 起点 x=345.7 → 352.3。
   - **Impact**: Cancel 更突出，筛选按钮与背景的反差减小，右端露出的第五项更少。

5. **[Upcoming event row] 地点末尾出现省略号** (`compare/s2-artist-event.png`, `src/components/music/event-row.tsx:29`, `src/components/music/event-row.tsx:73`)
   - **Evidence**: 副标题从同一位置 x≈77 开始，原图宽约 246，完整显示 New York。候选图的字形和分隔点两侧间距更宽，已占约 262，仍只显示到 New Y…。日历里的 Dec 宽 16.7 → 19.7，12 宽 16.3 → 18.3。
   - **Impact**: 原图一行能读完的地点被截短，日期也更占空间。

6. **[Mixed results list] 副标题变宽，右侧操作图标变大并左移** (`compare/s2-results-list.png`, `compare/s2-artist-event.png`, `src/features/search-results/search-result-row.tsx:63`, `src/components/music/save-toggle-button.tsx:20`)
   - **Evidence**: 前三张近直角封面出现圆角，第一、三张顶边左端缩进约 3。首行标题和副标题分别上移约 2 和 2.3。Song • Laufey 宽 79.3 → 89，Album • Laufey 宽 88 → 97.3，分隔点两侧更松。歌曲的三点中心 x≈327 → 323。列表和上方活动行共用的圆形加号直径均为 16.7 → 20，左缘 x=360 → 357。
   - **Impact**: 次要文字和加号更抢眼，歌曲封面轮廓也从方角变成圆角。

7. **[Full-bleed artist hero] 肖像上下更暗，艺名更厚更扁** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:24`, `src/features/artist-profile/artist-profile-screen.tsx:103`)
   - **Evidence**: 肖像裁切和 318 高度一致。右上衣料区域 x=300–380、y=0–18 均色为 `#99B1C1` → `#778A97`，脸部 x=80–148、y=228–259 为 `#7D5545` → `#624336`。Laufey 同宽约 142，高 43.7 → 39.7，笔画更厚，y 的斜直尾变成回钩。返回箭头从 8.3×15.3 增至 11×19，左缘 x=26.7 → 23.3。
   - **Impact**: 人脸暗部细节减少，白色艺名和返回箭头显得更重。

8. **[Listener count & action row] 预览图缺内边距，操作图标比例不同** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-actions.tsx:63`, `src/features/artist-profile/artist-actions.tsx:116`)
   - **Evidence**: 听众文字宽 140 → 154.7。32×40 外框内，原图在边框和图片之间留 2 的黑边，候选图紧贴边框，内图约 24×32 → 28×36，框色约 `#A8A8A8` → `#9B9B9B`。Follow 后的三点右移约 4，由白变为 `#B3B3B3`。随机播放从 22.7×20 缩到 20×15.7，曲线空心箭头变为折线实心箭头。绿色圆钮同为 48，黑色三角从约 14×16 增至 16.7×18.7，尖角变圆。
   - **Impact**: 缩略图失去双层边框感，随机播放和更多菜单变弱，播放三角更突出。

9. **[Popular tracks list] 播放次数明显变宽，和曲名靠得更近** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:65`, `src/features/artist-profile/popular-track-row.tsx:100`, `src/features/artist-profile/artist-profile-screen.tsx:253`)
   - **Evidence**: Popular 和封面列下移约 2，行距仍为 64。首行曲名下移 3，和播放次数的净空从约 13 缩到 9。前两行数字宽分别为 72.3 → 84.3、64.7 → 81.3，第三行含 Video 和分隔点的整行宽 129.3 → 154.3。右侧三点颜色从 `#7F7F7F` 提亮至 `#B3B3B3`，中心向右约 2。
   - **Impact**: 播放次数占据更多横向空间，曲名和下方信息的层次减弱，右侧菜单更显眼。

### Low
1. **[Top bar & avatar] 相机轮廓变细，多出取景点** (`compare/s1-header-search.png`, `src/features/search-home/search-home-header.tsx:41`)
   - **Evidence**: 相机右上角多了约 2.3 宽的白点，镜头圆环与外框线条更细，外框四角更圆。头像里的 A 笔画也更粗。
   - **Impact**: 顶栏排列一致，相机和头像字母的线条风格略有不同。

2. **[Search entry bar] 放大镜偏小，提示文字偏重** (`compare/s1-header-search.png`, `src/features/search-home/search-home-header.tsx:56`, `src/features/search-home/search-home-header.tsx:106`)
   - **Evidence**: 白条内的放大镜从约 21×21 缩到 17.7×17.7。提示文字左缘 x=64.7 → 66.7，宽 217.3 → 222.7，笔画更粗。图标和文字从接近纯黑变为 `#121212`。
   - **Impact**: 搜索提示更醒目，左侧图标显得更轻。

3. **[Discover something new] 卡片靠近标题，底部遮罩更深** (`compare/s1-discover.png`, `src/features/search-home/search-home-screen.tsx:163`, `src/features/search-home/discover-card.tsx:33`)
   - **Evidence**: 标题宽约 217 → 220，标题下方净空约 21 → 17。三张卡从 y≈436–627 变为 431–621，后面的 Browse all 标题也随之上移约 6。三个标签顶边 y≈601 → 594，Music for you 宽 77.3 → 82。首卡距顶 179–188、x=26–96 的均色从 `#493C32` 降到 `#241E19`。
   - **Impact**: 这一段更紧凑，标签下方的照片细节更难看清。

4. **[Top artist result row] 认证章和 Follow 文字偏大** (`compare/s2-artist-event.png`, `compare/s3-actions-tabs.png`, `src/features/search-results/top-artist-row.tsx:38`, `src/components/music/follow-button.tsx:32`)
   - **Evidence**: 蓝章可见直径 10.7 → 13.7，白色勾更粗、更陡。Follow 外框约 72.3×34 → 74.7×32，字宽 38.7 → 42.7。艺人页同一按钮也宽约 2.4，字宽 39 → 42.7，高度仍为 32。
   - **Impact**: 蓝章与姓名的比例更大，按钮内的文字更满。

5. **[Featuring Laufey carousel] 封面下的标题占宽略大** (`compare/s2-featuring.png`, `src/features/search-results/featuring-section.tsx:67`)
   - **Evidence**: This Is Laufey 宽 79.3 → 86.7，Laufey Radio 宽 76.7 → 80.7。第三项仍排两行，第二行末尾从 Best Po… 变为 Best P…。
   - **Impact**: 封面排列相近，下面的文字更满，最后一项少露一个字母。

6. **[Artist content tabs] 选中线更宽，两端变圆** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tabs.tsx:63`, `src/features/artist-profile/artist-tabs.tsx:72`)
   - **Evidence**: Music 字宽 41 → 44，绿线从 44×2 的平头直线变成 46.3×3 的圆头线。Clips、Events、Merch 左缘分别右移约 2.3、2.7、2.4。
   - **Impact**: 选中项稍重，其余三项整体略向右偏。

COUNTS: H=0 M=9 L=6
