## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`。查看了 `compare/overview-screen-1.png` 至 `overview-screen-3.png`，并逐像素核对了下列 11 张局部图的左右两侧与原图对应区域。
- 两组原图均为 1179 × 2556 像素。以下按参考图 → 候选图排列，坐标从屏幕左上角起算，像素除以 3 换算为 iOS pt。测量了控件和文字可见边界、间距、图案缩放、截行位置、颜色及渐变。字宽指可见字形总宽，色值取自截图，区域均色按 RGB 求平均。
- 共检查 16 个组件。**Screen 1 layout & canvas** 的画布底色均为 `#141115`，左右留白均约 16 pt，分区顺序和列数一致。跨屏齿轮合并在首页顶栏，底部遮挡合并在底栏，艺人页操作行引起的整体上移只记一次。

## Findings

### High
1. **[Top bar & avatar] 右上角的蓝色齿轮完全挡住相机和取消文字** (`compare/s1-header-search.png`, `compare/s2-header-chips.png`, `compare/s3-hero-header.png`, `src/features/search-home/search-home-header.tsx:31`, `src/features/search-results/search-header.tsx:123`)
   - **Evidence**: 三屏同一位置都多了一个带深蓝外圈、白色齿轮和阴影的圆钮，左上角为 (331, 59) pt，直径 52 pt，蓝底采样为 `#0085F9`。首页原有的 24 × 20 pt 白色相机不可见，结果页原宽 38.7 pt 的 **Cancel** 已无法辨读，艺人页同处的照片也被覆盖。首页 **Search** 字宽从 71 增至 74.7 pt。源码引文定位被遮挡的控件，未在 `src/` 定位到齿轮本身。
   - **Impact**: 前两屏右上角的原有操作都无法从画面中辨认，第三屏多出一个抢眼的悬浮控件。

### Medium
1. **[Start browsing grid] 四张分类封面都放大裁切，人物和标识残缺** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile.tsx:22`, `src/features/search-home/browse-tile.tsx:68`)
   - **Evidence**: 卡片仍约 173 × 64 pt。按封面内部相同图案配准，四张图的局部比例约为原图的 1.42–1.44 倍。比如 **Music** 中 21 pt 宽的区域变为约 29.7 pt，**Live Events** 中 20 pt 宽的区域变为约 28.7 pt。前两张的角标和底部字样被裁掉，人物脸部贴到右边缘，后两张的插图和歌手只剩局部。斜图左下角从圆角变为直角。**Music** 和 **Podcasts** 字宽分别从 41、65 增至 43.3、68.7 pt。
   - **Impact**: 两列布局仍然对齐，但原本能辨认的整张封面变成了局部特写。

2. **[Discover something new] 三张竖图下半部的黑色渐变过重** (`compare/s1-discover.png`, `src/features/search-home/discover-card.tsx:18`, `src/features/search-home/discover-card.tsx:40`)
   - **Evidence**: 在 y=570–592 pt，左卡 x=24–118 pt 的均色从 `#504540` 变为 `#38312D`，右卡 x=272–367 pt 从 `#5F5338` 变为 `#433A27`。在 y=616–622 pt，同一左卡区域从 `#463A32` 变为 `#1D1814`，中卡 x=147–244 pt 从 `#201612` 变为 `#0D0907`。三张卡的白字都更宽，**Music for you** 从 77.3 增至 84.3 pt，后两张分别增加 2 和 3 pt。
   - **Impact**: 鞋子、衣裙和草地等细节在标题周围明显变暗，白字更突出，首张标题也更贴近右边。

3. **[Browse all] 年度封面下移并被裁切，第二行标题没有随背景变暗** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile.tsx:35`, `src/features/search-home/browse-tile.tsx:78`)
   - **Evidence**: 两张斜图的上端都从 y≈701 移到约 707 pt，顶角变尖，放大的年份图案在上缘被截断，右下方露出的条纹更少。左图中同一段数字图案宽约 14 → 20.3 pt。卡片左上角首行的内缩约 3 → 5 pt。**2025 in Music** 字宽从 100 增至 104.7 pt。右卡第二行 **Podcasts** 从 65.3 增至 68.7 pt，笔画从带底色的浅灰绿变为纯白，文字区域最亮处由 `#E8F5C3` 变为 `#FFFFFF`。
   - **Impact**: 两张卡片露出的年度图案更少，右卡两行标题的明暗层次消失。

4. **[Bottom tab bar] 遮罩起得太晚，末行内容透到导航图标下方** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:30`, `src/components/tab-bar/tab-icons.tsx:9`)
   - **Evidence**: 首页 y=768 pt 处出现横向色阶，x=25 pt 处跨过该边界时从 `#2E2612` 跳到 `#251F12`，参考图为 `#292311` 到 `#282210`。结果页第 5 行标题左段最亮处从 `#2A282B` 变为 `#8F8D8F`，艺人页同一行标题左段从 `#444444` 变为 `#FFFFFF`。封面、歌名、加号和更多按钮都透入导航区。艺人页底色从 `#111111` 偏到 `#141115`。**Home** 多出烟囱、门洞变实心，高约 20.7 → 18 pt。**Search** 镜心白点直径约 10 → 7 pt，外圈更粗。**Your Library** 末本书的斜顶变平，**Create** 加号宽 22 → 18.7 pt。四个标签整体上移约 2.3–2.7 pt，字形略重。
   - **Impact**: 末行封面与 **Home**、歌名与 **Search** 叠在一起，右侧还看得到列表操作图标，底栏与内容的界限变弱。

5. **[Featuring Laufey carousel] 卡片标题变宽，第三张提前截断** (`compare/s2-featuring.png`, `src/features/search-results/featuring-list.tsx:34`, `src/features/search-results/featuring-list.tsx:55`)
   - **Evidence**: 分区标题上沿从 y=307.3 移到 310.7 pt，首张封面上沿从 339 移到 342.3 pt，卡片标题下移约 2.7 pt。前两张标题宽度分别从 79.3、76.7 增至 88、81.7 pt。第三张的第二行从 **presents Best Po…** 变为 **presents Best…**，可见行宽从 108.7 缩至 99.7 pt。
   - **Impact**: 同样的两行空间里，第三张歌单少露出两个字母，整排也更靠近下方结果。

6. **[Full-bleed artist hero] 照片下半部明显偏暗，返回箭头更大** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:29`, `src/features/artist-profile/artist-hero.tsx:38`, `src/features/artist-profile/artist-hero.tsx:63`)
   - **Evidence**: 上部 x=20–230、y=130–160 pt 的均色同为 `#4E372A`。面部 x=60–179、y=226–255 pt 从 `#7A5141` 变为 `#5E3E32`，右下角 x=222–382、y=281–306 pt 从 `#160A09` 变为 `#0D0605`。返回箭头从 8.3 × 15.3 增至 12 × 20.7 pt，笔画更粗。白色 **Laufey** 宽度从 142.3 增至 148.7 pt，末尾的 y 从斜直尾变为弯钩。
   - **Impact**: 眼睛和脸部轮廓更暗，右下角接近黑色，白色箭头和艺人名更突出。

7. **[Artist content tabs] 标签逐个向右偏，末项偏出约 11 pt** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tabs.tsx:36`, `src/features/artist-profile/artist-tabs.tsx:50`)
   - **Evidence**: **Music** 左缘同在 x=17.3 pt，字宽从 41 增至 44 pt，绿线宽从 44 增至 46.3 pt。未选中文字略粗，**Clips**、**Events**、**Merch** 左缘分别由 85、145.3、218.3 变为 89.3、153、229 pt，累计右移 4.3、7.7、10.7 pt。
   - **Impact**: 选中项下划线更长，整组标签铺得更开，右端留白缩小。

### Low
1. **[Search entry bar] 放大镜偏小，提示文字偏粗** (`compare/s1-header-search.png`, `src/features/search-home/search-bar-link.tsx:19`, `src/features/search-home/search-bar-link.tsx:37`)
   - **Evidence**: 白条仍约 361 × 48 pt。放大镜从 21 × 21 缩至 18.3 × 18.3 pt，提示文字宽 217.3 → 222.7 pt，笔画更粗。图标和文字的深色实心部分从 `#000000` 变为 `#141115`。
   - **Impact**: 放大镜在白条中显得更细小，提示文字的视觉分量增加。

2. **[Sticky search header & filter chips] 输入框变短，末端筛选项向右偏** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:97`, `src/features/search-results/search-header.tsx:127`)
   - **Evidence**: 输入框左边仍为 x=16 pt，宽 307 → 302.3 pt，清除叉号的中心从 x≈305.7 移到 300.5 pt。筛选行起点不变，胶囊宽度的差异累积到第 5 项时，左缘从 x=345.7 移到 348.7 pt。
   - **Impact**: 搜索框右侧更早收尾，屏幕右边露出的最后一个筛选项更少。

3. **[Top artist result row] 认证勾变深，徽章和关注按钮变宽** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:20`, `src/components/ui/follow-button.tsx:34`)
   - **Evidence**: 蓝色徽章从 10.7 × 11 增至 13.7 × 13.7 pt，中心的浅蓝亮勾变为接近背景的深色勾，勾内采样约 `#9DECFF` → `#141115`。**Follow** 右边对齐，左缘从 x=305 移到 301 pt，边框从约 `#817E81` 变为偏紫的 `#6A6570`。
   - **Impact**: 艺人名旁的认证标识更醒目，右侧按钮更宽、轮廓更暗。

4. **[Upcoming event row] 月份字样偏大，场馆说明排得更宽** (`compare/s2-artist-event.png`, `src/features/search-results/upcoming-event-row.tsx:41`, `src/features/search-results/search-result-row.tsx:83`, `src/components/ui/save-button.tsx:24`)
   - **Evidence**: 日历块内 **Dec** 字宽从 16.7 增至 19.7 pt，上沿从 y=246.3 移到 244.3 pt。副标题分隔点两侧更松，场馆名从 x=120.3 改在 124 pt 起排，整行宽度从 246 增至 255.3 pt。右侧圆圈加号直径从 16.7 增至 19.3 pt，结果列表也沿用这一尺寸。
   - **Impact**: 月份和加号略显突出，场馆说明与右侧按钮之间的空隙变窄。

5. **[Mixed results list] 歌曲封面多了圆角，文字与更多按钮间距有偏差** (`compare/s2-results-list.png`, `src/features/search-results/catalog-result-row.tsx:32`, `src/features/search-results/search-result-row.tsx:78`, `src/components/ui/overflow-button.tsx:27`)
   - **Evidence**: 第 1、3 行的 48 pt 方形封面从直角变为圆角，在 y=516、644 pt 的左上角约多内缩 2 pt，第 2 行仍为直角。首行歌名宽 104.3 → 106.7 pt，副标题宽 79.3 → 83.7 pt，分隔点后的艺人名右移约 3.6 pt。三点按钮宽 16 → 18.7 pt，中心从 x≈327.3 移到 324 pt。
   - **Impact**: 歌曲和专辑的封面轮廓不再一致，歌名下方的文字更松，更多按钮略靠左。

6. **[Listener count & action row] 操作行偏高，更多和随机播放图标变样** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-actions.tsx:57`, `src/features/artist-profile/artist-actions.tsx:74`, `src/components/ui/overflow-button.tsx:33`)
   - **Evidence**: 听众文字宽 140 → 144.7 pt。预览框和播放圆钮上沿分别从 y=356、352 移到 353.7、349.7 pt，后续绿线和首张歌曲封面也随之上移约 2–3 pt。**Follow** 左侧不动，右侧延长约 4 pt，边框也呈暗紫灰。三点中心右移约 3.7 pt，颜色从 `#FFFFFF` 变为 `#B3B3B3`。随机播放图标高 20 → 17 pt，交叉线由断开变为相连，箭头由开放折线变成实心三角。
   - **Impact**: 操作区与听众文字更紧凑，更多按钮弱化，随机播放符号更扁。

7. **[Popular tracks list] 歌名偏粗，播放量排得更宽，行尾三点偏亮** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:51`, `src/features/artist-profile/popular-track-row.tsx:95`, `src/components/ui/overflow-button.tsx:33`)
   - **Evidence**: 封面仍为 48 pt，行距仍为 64 pt。第一行歌名的字宽从 104 增至 109.3 pt，前两行同样的播放量数字分别从 72.3、64.7 增至 79、76.3 pt。第三行视频图标由 12 × 10.7 缩至 10.7 × 8.3 pt，后方文字从 113 增至 127.3 pt。行尾三点从 `#878787` 变为 `#B3B3B3`。
   - **Impact**: 歌名和行尾操作更显眼，数字之间更松，视频图标相对变小。

COUNTS: H=1 M=7 L=7
