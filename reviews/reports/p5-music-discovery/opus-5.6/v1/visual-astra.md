## Coverage
- 逐一对照了 `reference/` 和 `rendered/` 的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，并核对了 `compare/` 的三张整屏对照图和全部 11 张局部对照图，覆盖 16 个组件。
- 在 1179×2556 原图上量了边界、间距、文字和图标的可见轮廓，按 3× 换算成 iOS pt。用相同图案的局部匹配估算放大比例，按对应位置取色。下文均为原图 → 候选，坐标从屏幕左上角算起，文字尺寸指可见字形。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 各区之间的留白累积，越往下偏得越多** (`compare/overview-screen-1.png`, `src/features/search-home/discover-sections.tsx:54`, `src/features/search-home/home-section.tsx:23`)
   - **Evidence**: 头像和搜索框上沿分别从 y=75、127 移到 70.7、123。搜索框底到首个标题的空白从 20.3 增至 32 pt，后两区卡片底到下一标题的空白也从约 20 增至 32 pt。Discover 标题底到卡片的空白则从约 21 缩至 15 pt。三组卡片上沿依次从 y≈231、436、683 移至 237、449、705.3。
   - **Impact**: 顶栏略靠上，最后一排卡片却低了约 22 pt，更多内容被底栏盖住。

2. **[Top bar & avatar] 三屏多出蓝色齿轮，挡住两个右上角控件** (`compare/s1-header-search.png`, `compare/s2-header-chips.png`, `compare/s3-hero-header.png`, `src/features/search-home/search-home-top-bar.tsx:28`, `src/features/search-home/viewer-avatar.tsx:35`)
   - **Evidence**: 三屏同一位置多出 52×52 pt 蓝色圆形齿轮，左上角为 (331, 59)。原图首页 (345, 81) 的 24×20 pt 白色相机完全不可见，结果页的 Cancel 只露出首字母左边，艺人页右上角也被盖住。未在源码中定位到齿轮。首页 A 的笔画更粗，Search 起点 x=57 → 62，字宽 71 → 74.3 pt。
   - **Impact**: 蓝色浮钮占据了原有操作的位置，也遮住了一块肖像。首页标题与头像离得更远。

3. **[Start browsing grid] 四张斜图都放大裁切，标签往里缩** (`compare/s1-start-browsing.png`, `src/features/search-home/start-browsing-card.tsx:20`, `src/features/search-home/tilted-artwork.tsx:20`)
   - **Evidence**: 四张图内的相同细节约放大到 1.6 倍。例如 Live Events 麦克风附近原宽约 27.4 pt 的区域占了 45 pt。Music 和 Podcasts 斜图顶端从贴顶变为留约 3 pt，左下角距卡顶约 49 → 56 pt，斜边阴影也更深。Music 文字距卡左边约 9 → 13.4 pt，距顶 13 → 15 pt，字宽 41 → 44 pt。左上角首行缩进约 3 → 5 pt，圆角更大。
   - **Impact**: Podcasts 的脸和 Live Events 的歌手大半被裁掉，Music 封面底部的小字也几乎消失。

4. **[Discover something new] 首张标签换行，照片底部过暗** (`compare/s1-discover.png`, `src/features/search-home/discover-artwork-card.tsx:29`, `src/features/search-home/discover-artwork-card.tsx:45`)
   - **Evidence**: Music for you 从单行变成两行，you 独占一行。另两张标签左移约 2.7 pt，#avoidant 字宽 61 → 67.3 pt，#sad girl 字宽 52 → 58.7 pt。首张距卡顶 185 pt、x=76–92 的 4 pt 高色块均值为 `#47392F` → `#110E0C`。
   - **Impact**: 三张标签不再排成同一行，座椅、衣服和草地的暗部细节明显减少。

5. **[Browse all] 年份插图只露局部，音乐卡标题折行** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-all-card.tsx:24`, `src/features/search-home/browse-all-card.tsx:45`)
   - **Evidence**: 斜图顶端距卡顶约 18.5 → 29.7 pt。播客图中数字 0 的内孔横宽约 7.3 → 15.3 pt。文字左缩进约 9 → 13 pt，2025 in Music 从一行变成两行，播客两行起点间距约 22 → 20 pt。卡顶下 18 pt 的金色和绿色分别从 `#917404`、`#62800B` 变为 `#846904`、`#5A7609`，两卡更早变暗，角也更圆。
   - **Impact**: 原图能读出的斜排年份只剩放大的数字片段，两张卡的第二行文字都落在渐暗区域。

6. **[Sticky search header & filter chips] 搜索框多了图标，筛选项变窄** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:36`, `src/features/search-results/filter-chips.tsx:67`)
   - **Evidence**: 顶板下沿 y=155 → 159，搜索框上沿 y=67 → 69，宽 307.3 → 302.7 pt。新增约 13×13 pt 白色放大镜，laufey 起点 x=28.3 → 51.3，字宽 43 → 39.7 pt。清除叉号从约 13 pt 的灰色变成 10.7 pt 的白色。筛选项上沿 y=115 → 113，文字稍粗，Songs 宽 69 → 62.3 pt，Profiles 起点 x=345.7 → 323。
   - **Impact**: 查询词明显右移，原图右边只露一部分的 Profiles 在候选中能完整读到。下方结果整体随顶板下移约 4 pt。

7. **[Upcoming event row] 地点末尾提前省略** (`compare/s2-artist-event.png`, `src/components/music/event-row.tsx:27`, `src/components/music/event-row.tsx:61`)
   - **Evidence**: 副标题同样从 x≈77 排到 x≈323，原图完整显示 New York，候选到 New Y… 就截断了。Laufey 更粗，宽 47.3 → 49.3 pt。日历里的 Dec 变细、变宽，宽 16.7 → 19.3 pt。
   - **Impact**: 场地和城市原本一行能读完，候选丢了城市名的结尾。

8. **[Full-bleed artist hero] 肖像下半部明显变暗，返回键和名字下移** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:45`, `src/features/artist-profile/artist-profile-screen.tsx:66`)
   - **Evidence**: 同一脸部区域 x=86–104、y=248–254 的均色从 `#A5836C` 变为 `#4B3E35`。返回箭头左上角 (26.7, 60.3) → (19.3, 71.7)，轮廓 8.3×15.3 → 11×19 pt，笔画更粗。Laufey 宽 142.3 → 151.3 pt，字底到 318 pt 图底的距离约 11 → 4 pt。
   - **Impact**: 眼睛和头发更早融进黑色背景，名字几乎贴到图底，返回键更靠左下。

9. **[Listener count & action row] Follow 和更多按钮挤向预览图** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-row.tsx:102`, `src/features/artist-profile/clip-preview-button.tsx:45`, `src/components/music/follow-button.tsx:41`)
   - **Evidence**: 听众数字行宽 140 → 144.7 pt。预览框到 Follow 的净距 24 → 12 pt，Follow 左缘 x=72 → 60，更多按钮中心 x≈180 → 166，圆点从白色变为 `#B3B3B3`。预览框和 Follow 描边从约 `#A7A7A7`、`#7B7B7B` 变成 `#6A6570`。随机播放图标从 22.7×20 缩到 20×15.7 pt，箭头改为实心，播放三角从 14.7×16.7 增至 16.7×18.7 pt。
   - **Impact**: 左侧控件更集中，描边和更多按钮更暗，右侧播放键比随机播放更突出。

10. **[Artist content tabs] 标签排得更低、更散** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-content-tabs.tsx:52`, `src/features/artist-profile/artist-content-tabs.tsx:76`)
   - **Evidence**: 播放圆钮底到 Music 字顶的空白约 15 → 24 pt。Clips、Events、Merch 起点分别右移约 4、8、7.4 pt，未选中的字更粗。绿色下划线上沿 y=438 → 447.7，端点从平直变圆。下方 Popular 标题同步从 y≈465 降到 475。
   - **Impact**: 标签与操作行明显分开，选中和未选中的字重差缩小，下方内容也被推低。

### Low
1. **[Search entry bar] 放大镜较小，提示文字偏粗** (`compare/s1-header-search.png`, `src/features/search-home/search-entry-bar.tsx:20`, `src/features/search-home/search-entry-bar.tsx:44`)
   - **Evidence**: 放大镜可见轮廓从 21×21 缩到 17.7×17.7 pt，左缘 x=33.3 → 30。提示文字起点 x=64.7 → 62.7，宽 217.3 → 222.7 pt，主色从黑色变成 `#141115`。
   - **Impact**: 白条里的图标更轻，文字更重，两者之间多出约 5 pt 空白。

2. **[Bottom tab bar] 图标轮廓不同，文字更贴近图标** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:40`, `src/components/navigation/tab-bar-background.tsx:9`)
   - **Evidence**: 三屏的 Home 多了烟囱和实心门，Search 少了白色内圆，Your Library 从竖线变成细描边书本。四个图标的可见高度依次从约 21、21、20、22 变为 18、19.3、18、18.7 pt。Search 字顶 y=806 → 801.3。渐变较晚压暗内容，结果页第四行副标题最亮处约 `#7E7B7F` → `#A1A1A1`，艺人页第四行播放量约 `#9A9A9A` → `#B3B3B3`。前两屏底色从 `#141115` 转为 `#111111`。
   - **Impact**: 四组图文更紧凑，底栏上方的列表文字也更显眼。

3. **[Top artist result row] 艺人名偏重，认证勾从亮色变成深色** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:45`, `src/features/search-results/top-artist-row.tsx:98`, `src/components/music/follow-button.tsx:41`)
   - **Evidence**: Laufey 字宽 47.3 → 50.7 pt，笔画明显加粗。蓝章左缘 x=129.3 → 133.7，内部浅色勾变成接近底色的 `#141115`。Follow 上边线约 `#7E7B7F` → `#6A6570`。
   - **Impact**: 名字更抢眼，认证勾和关注按钮的外框更暗。

4. **[Featuring Laufey carousel] 封面说明变细，双行文字更紧** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:47`, `src/features/search-results/featuring-carousel.tsx:69`)
   - **Evidence**: 扣除顶板的整体偏移，标题和封面仍低约 4 pt。This Is Laufey 从粗体变成较细的字，宽 79.7 → 84.3 pt。第三张说明两行起点相隔约 18 → 16 pt，末尾从 Best Po… 变成 Best P…。
   - **Impact**: 封面下的说明弱了一些，第三张能显示的字更少。

5. **[Mixed results list] 封面改成圆角，右侧操作往左靠** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:60`, `src/components/music/save-button.tsx:20`)
   - **Evidence**: 前三张封面从直角变为约 4 pt 圆角。标题略粗，From The Start 宽 104.3 → 109.3 pt，首行副标题宽 79.3 → 83.7 pt。歌曲更多按钮中心 x≈327 → 319，列表和活动行共用的圆加号中心 x≈368 → 363，圆环更粗、内部加号更细。
   - **Impact**: 封面边角更柔和，文字占得更宽，右侧按钮离屏边更远。

6. **[Popular tracks list] 排名更大，歌名和播放量排得更紧** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-tracks-section.tsx:49`, `src/features/artist-profile/popular-track-row.tsx:99`, `src/features/artist-profile/popular-track-row.tsx:117`)
   - **Evidence**: Popular 字底到第一张封面约 17 → 13 pt。排名数字更大，封面和歌名右移 2 pt。首行歌名略粗，字底到播放量的空白约 13 → 9 pt，播放量宽 72.3 → 79 pt。第三行视频图标更细，Video 到数字末尾宽 113 → 127 pt。右侧圆点由约 `#828282` 变为 `#B3B3B3`。
   - **Impact**: 每行的两层文字靠得更近，数字和右侧圆点更显眼。

COUNTS: H=0 M=10 L=6
