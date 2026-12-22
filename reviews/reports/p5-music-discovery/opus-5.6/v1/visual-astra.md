## Coverage
- 逐屏对照了 `reference/` 与 `rendered/` 中的 `screen-1-search-home.png`、`screen-2-search-results.png` 和 `screen-3-artist-profile.png`。查看了 `compare/` 的三张总览，核对了全部 11 张分区图与原图的对应区域，覆盖 16 个组件。
- 在原图上量了文字和图标的可见边界、卡片位置、间距及换行，按同一坐标采样颜色。长度均为 iOS pt，按图像像素除以 3 换算。坐标从屏幕左上角起算，箭头左侧为参考图，右侧为候选图。系统状态区和主屏幕指示条不计。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 区块间留白逐段累积** (`compare/overview-screen-1.png`, `src/screens/search-home-screen.tsx:125`)
   - **Evidence**: 搜索框底边到首个标题的空隙约 20 → 32 pt。三个区块标题顶边依次为 195 → 203、396 → 415、648 → 672 pt。
   - **Impact**: 首页越往下越松，最后一组分类卡片有更多内容落在底栏下面。
2. **[Start browsing grid] 斜放的封面放大后裁掉主体** (`compare/s1-start-browsing.png`, `src/features/discover/tilted-artwork.tsx:24`, `src/features/discover/start-browsing-card.tsx:36`)
   - **Evidence**: 两列卡片宽度都约 173 pt。参考图中 Music 和 Podcasts 的人脸基本完整，候选图只露出部分侧脸，Live Events 的歌手也只剩右边一小部分。Music 文字距卡片左边约 9 → 13 pt。
   - **Impact**: 四张卡片的封面都像局部特写，人物和封面字样更难辨认。
3. **[Discover something new] 卡片下半部过暗，标签放大** (`compare/s1-discover.png`, `src/features/discover/discover-new-card.tsx:31`, `src/features/discover/discover-new-card.tsx:48`)
   - **Evidence**: 对齐卡片底边后，首图人物裤腿和第二张图底部的环境细节在候选图中接近黑色。Music for you 的可见宽度约 77 → 90 pt，左侧留白约 13 → 9 pt。
   - **Impact**: 标签几乎占满首张卡片，背景画面比参考图更不显眼。
4. **[Browse all] 右卡标题少一行，插图沉到底栏里** (`compare/s1-browse-all-tabs.png`, `src/features/discover/browse-all-card.tsx:25`, `src/features/discover/tilted-artwork.tsx:25`)
   - **Evidence**: 参考图在 2025 in 后换行，候选图把 2025 in Podcasts 排成一行。左卡在 x=165 pt 处的插图上缘距卡顶约 19 → 45 pt。
   - **Impact**: 右卡标题横跨卡面，两张卡片的年份图案都只露出一角。
5. **[Bottom tab bar] 三屏共用的导航图标造型不同** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:34`, `src/app/(tabs)/_layout.tsx:53`, `src/components/ui/tab-bar-fade.tsx:14`)
   - **Evidence**: Home 从空心轮廓变成实心房子，Your Library 从三根线框书脊变成四本实心书，选中的 Search 少了内圈。前两屏底栏下沿底色为 #141115 → #111111。
   - **Impact**: 未选中的图标更重，选中的搜索图标反而更细，三屏的选中状态都没有参考图突出。
6. **[Sticky search header & filter chips] 输入框多了放大镜，筛选项更紧** (`compare/s2-header-chips.png`, `src/features/search-results/search-field.tsx:37`, `src/features/search-results/filter-chips.tsx:67`)
   - **Evidence**: 参考图直接显示查询词，候选图在前面加了灰色放大镜，文字起点 x=28 → 51 pt。筛选行顶部 y=115 → 109 pt，Profiles 左缘 x≈346 → 323 pt。
   - **Impact**: 查询词明显右移，原本被屏幕右缘截断的 Profiles 现在完整可读。
7. **[Upcoming event row] 地点末尾单独换行** (`compare/s2-artist-event.png`, `src/components/music/event-row.tsx:31`, `src/components/music/event-row.tsx:50`)
   - **Evidence**: 参考图中活动类型、场馆和城市同占一行，候选图把 York 单独挤到下一行。标题和副标题合计高度约 33 → 45 pt。
   - **Impact**: 日期旁的两行信息变成三行，地点末尾贴近日期块下沿。
8. **[Featuring Laufey carousel] 封面下移，歌单名的强调减弱** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:55`, `src/features/search-results/featuring-carousel.tsx:76`)
   - **Evidence**: 封面顶边 y=339 → 347 pt。三张卡下的粗体标题都变细，第三张标题的可见高度约 30 → 27 pt，末尾从 Best Po… 提前截到 Best P…。
   - **Impact**: 封面更靠近下方列表，歌单名和普通列表文字的层次差距变小。
9. **[Full-bleed artist hero] 深色渐变覆盖面部，艺人名更宽更低** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:23`, `src/theme/tokens.ts:38`, `src/features/artist-profile/artist-back-bar.tsx:39`)
   - **Evidence**: 面部同一点 x=97、y=249 pt 的颜色为 #B38E76 → #504238。Laufey 字宽约 142 → 158 pt，顶边 y=263 → 270 pt。返回箭头中心从约 (31, 68) 移到 (25, 81) pt。
   - **Impact**: 眼睛和额头的细节明显变暗，粗重的白字更贴近头图下沿，返回箭头也偏左下。
10. **[Listener count & action row] 关注和更多按钮向左挤** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-row.tsx:94`, `src/features/artist-profile/artist-action-row.tsx:51`)
   - **Evidence**: 预览图右缘都在 x=48 pt，Follow 左缘 x=72 → 60 pt，更多按钮中心 x≈180 → 167 pt，圆点由白色变灰。随机播放图标约 23×20 → 20×16 pt。
   - **Impact**: 预览图与关注按钮的间距减半，左右两组操作之间的空白更大。
11. **[Artist content tabs] 标签行下移，横向间距收窄** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tab-strip.tsx:49`, `src/features/artist-profile/artist-tab-strip.tsx:70`)
   - **Evidence**: Music 顶边 y≈415 → 422 pt。首项左缘不变，Events 左缘 x≈146 → 137 pt，Merch 左缘 x≈219 → 204 pt。绿线顶边 y≈438 → 444 pt。
   - **Impact**: 标签离播放控件更远，整行明显向左收拢。

### Low
1. **[Top bar & avatar] 头像和标题偏高，相机更小更靠右** (`compare/s1-header-search.png`, `src/features/discover/search-home-top-bar.tsx:45`)
   - **Evidence**: 头像顶边 y≈75 → 71 pt，字母 A 更粗。Search 左缘 x=57 → 62 pt，顶边 y≈82 → 78 pt。相机轮廓约 24×20 → 20×16 pt，右边距约 24 → 18 pt。
   - **Impact**: 标题和头像稍微分开，右侧相机显得更轻、更贴边。
2. **[Search entry bar] 搜索框偏高，放大镜偏小偏粗** (`compare/s1-header-search.png`, `src/features/discover/search-entry-bar.tsx:22`, `src/features/discover/search-entry-bar.tsx:46`)
   - **Evidence**: 两个搜索框都高 48 pt，顶边 y=127 → 123 pt。放大镜宽约 21 → 18 pt，左缘 x=33 → 30 pt，提示文字也更粗。
   - **Impact**: 框内图文的笔画更重，图标和文字之间略显松散。
3. **[Top artist result row] 艺人名加粗，认证标记变大** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:51`, `src/features/search-results/top-artist-row.tsx:106`)
   - **Evidence**: Laufey 可见宽度约 47 → 51 pt。蓝色徽章宽约 11 → 14 pt，浅色勾变成深色勾。
   - **Impact**: 姓名和认证标记比参考图稍突出。
4. **[Mixed results list] 方形封面变圆角，右侧操作向内移** (`compare/s2-results-list.png`, `src/components/music/media-row.tsx:52`, `src/components/music/media-row.tsx:58`)
   - **Evidence**: 前三行的 48 pt 直角封面改为约 4 pt 圆角。首行封面顶边 y≈516 → 520 pt，加号外圈直径约 17 → 20 pt，圆心 x≈368 → 363 pt。
   - **Impact**: 连续几行的封面边角更圆，操作图标更靠近文字。
5. **[Popular tracks list] 封面和文字整体偏右，行内文字更紧** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:103`, `src/features/artist-profile/popular-track-row.tsx:123`)
   - **Evidence**: 首张封面左上角从 (42, 500) 移到 (48, 507) pt，歌名左缘 x≈103 → 109 pt。歌名和播放量的可见文字间隙约 13 → 9 pt。
   - **Impact**: 序号栏更宽，歌名和播放量靠得更近。

COUNTS: H=0 M=11 L=5
