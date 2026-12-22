## Coverage
- 逐屏比对了 `reference/` 和 `rendered/` 中的 Search Home、Search Results、Artist Profile 共 6 张原图，以及 `compare/` 中的 3 张整屏图和 11 张局部图。覆盖全部 16 个组件，共用底栏只计一次。
- 在 1179 × 2556 px 原图上量了边界、间距、图标和文字可见范围、封面裁切及渐变颜色。坐标从屏幕左上角起算，像素除以 3 换算为 pt。下文数值均按原图、候选图的顺序列出。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 搜索框上下的留白分配变了** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-screen.tsx:113`, `src/features/search-home/search-home-screen.tsx:119`)
   - **Evidence**: 头像底边到搜索框的距离从 20 缩到 12 pt。搜索框底边到 Start browsing 字顶的距离从 20.3 增到 32 pt。
   - **Impact**: 搜索框贴近顶栏，和下方第一组内容之间多出一段空白。

2. **[Top bar & avatar] 顶栏上移，相机图标缩小** (`compare/s1-header-search.png`, `src/features/search-home/search-home-top-bar.tsx:40`, `src/features/search-home/search-home-top-bar.tsx:54`)
   - **Evidence**: 头像顶边从 y=75 移到 67 pt，Search 字顶从 y=82.3 移到 74.7 pt。相机轮廓从 24 × 20 缩到 20 × 15.7 pt。
   - **Impact**: 整行更靠上，右端相机显得更轻、更小。

3. **[Search entry bar] 提示语变成粗灰字，放大镜更小** (`compare/s1-header-search.png`, `src/features/search-home/search-entry-bar.tsx:21`, `src/features/search-home/search-entry-bar.tsx:43`)
   - **Evidence**: 白框高度同为 48 pt，顶边从 y=127 移到 112 pt。提示语从 x=64.7 移到 58.7 pt，笔画由 #000000 变为 #535153。放大镜从 21.7 × 21 缩到 17.7 × 18 pt。
   - **Impact**: 框内内容偏左，粗灰提示语和黑色图标的对比与原图不同。

4. **[Start browsing grid] 斜放的封面放大，人物被裁掉** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile-grid.tsx:10`, `src/features/search-home/browse-tile-grid.tsx:67`)
   - **Evidence**: Music 卡内距顶边 50 pt 处，封面左缘约从 x=132 移到 128 pt。原图右侧能看到完整人脸和封面下方的小字，候选图只剩头发、肩膀和部分大字。Podcasts 也裁掉了大部分人脸。
   - **Impact**: 四格布局保留，但封面主体和文字都更难辨认。

5. **[Discover something new] 卡片底部过暗，标签放大** (`compare/s1-discover.png`, `src/features/search-home/discover-card-row.tsx:33`, `src/features/search-home/discover-card-row.tsx:62`)
   - **Evidence**: 卡片顶边从 y≈436 移到 426 pt。首卡距顶边 143–157 pt、屏幕 x=40–58 pt 的鞋面区域，RGB 各通道中位数组成的颜色从 #6D6155 变为 #39322C。Music for you 字宽从 77.3 增到 90.3 pt。
   - **Impact**: 三张图下半部的细节都被压暗，白字更抢眼。

6. **[Browse all] 卡片提前出现，年份图案裁切更紧** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile-grid.tsx:11`, `src/features/search-home/browse-tile-grid.tsx:69`)
   - **Evidence**: 首排顶边从 y=683 移到 672.3 pt。左卡斜放图案中，金色数字 0 的深色内孔横宽约从 7.3 增到 15.3 pt。
   - **Impact**: 原图能看到更多连续数字和右下角条纹，候选图主要露出放大的局部。

7. **[Bottom tab bar] 三屏底栏都渐变到纯黑，图标也换了形状** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:17`, `src/app/(tabs)/_layout.tsx:70`)
   - **Evidence**: 在 (6, 849) pt，前两屏背景从 #141115 变为 #000000，第三屏从 #111111 变为 #000000。Your Library 从三根独立线条变成带轮廓的书本，Home 多了烟囱和实心门。
   - **Impact**: 原图底栏融进页面底色，候选图底部出现明显的黑色区域，导航符号也不同。

8. **[Sticky search header & filter chips] 筛选项变宽，右端标签露得更少** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:78`, `src/components/ui/pill-button.tsx:61`)
   - **Evidence**: 搜索框右缘从 x≈323 收到 315.3 pt。筛选行从 y=115 移到 111 pt，Playlists 左缘从 x=257.7 移到 265.7 pt，Profiles 左缘从 x=345.7 移到 358.7 pt。
   - **Impact**: 较粗的筛选文字占用更多横向空间，最右侧原本可见的「Profil」只剩「Pro」左右。

9. **[Full-bleed artist hero] 渐变压暗人脸，艺名更宽** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:27`, `src/theme/tokens.ts:42`)
   - **Evidence**: 在脸部 x=83–101、y=223–243 pt 范围内，RGB 各通道中位数组成的颜色从 #9B6E57 变为 #503D32。Laufey 字宽从 142.3 增到 159 pt。返回箭头顶边从 y=60.3 移到 70.7 pt。
   - **Impact**: 眼睛和头发逐渐隐入黑底，白色艺名占据更大面积。

10. **[Listener count & action row] 听众数上移，左侧操作更挤** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-row.tsx:104`, `src/features/artist-profile/artist-action-row.tsx:117`)
   - **Evidence**: 听众数字顶从 y=330.3 移到 320.7 pt，整行字宽从 140 增到 158.7 pt。Follow 左缘从 x=72 移到 64 pt，省略号左缘从 x=171.3 移到 153.7 pt。
   - **Impact**: 听众数更靠近艺名，关注和更多操作挤向左边的缩略图。

11. **[Artist content tabs] 标签栏和操作行之间多出空白** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-profile-screen.tsx:270`, `src/features/artist-profile/artist-content-tabs.tsx:45`)
   - **Evidence**: 播放按钮底边到 Music 字顶的距离从 15 增到 33.7 pt。绿色下划线顶边从 y=438 移到 453 pt。
   - **Impact**: 标签栏明显下沉，和上方控件之间的间隔超过原图两倍。

12. **[Popular tracks list] 整组曲目偏下，封面和歌名偏右** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/artist-profile-screen.tsx:276`, `src/features/artist-profile/popular-track-row.tsx:100`)
   - **Evidence**: Popular 字顶从 y=464.7 移到 481 pt。前四张封面均为 48 pt 正方形，行距同为 64 pt，但首张左上角从 (42, 500) 移到 (48, 516.3) pt。首曲标题从 x=103.3 移到 109.3 pt。
   - **Impact**: 排名和封面之间更空，第四首的播放数更靠近底栏渐变。

### Low
1. **[Top artist result row] 认证徽章更大，勾号变暗** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:38`, `src/features/search-results/top-artist-row.tsx:91`)
   - **Evidence**: Laufey 字宽从 47.3 增到 50.7 pt，蓝色徽章从 11 × 11 增到 14.3 × 14.3 pt。原图勾号为浅色，候选图中心勾号为背景色 #141115。
   - **Impact**: 加粗的名字和蓝章更显眼，章内勾号的明暗关系反转。

2. **[Upcoming event row] 日历月份变灰，日期更宽** (`compare/s2-artist-event.png`, `src/components/music/calendar-tile.tsx:34`)
   - **Evidence**: 月份从白色 #FFFFFF 的 Dec 变为灰色 #B3B3B3 的 DEC，字宽从 16.7 增到 21.3 pt。日期数字宽度从 16.3 增到 20.7 pt。
   - **Impact**: 月份弱化，日期在同一块日历中更突出。

3. **[Featuring Laufey carousel] 封面略低，直角变圆角** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:50`, `src/features/search-results/featuring-carousel.tsx:70`)
   - **Evidence**: 首张封面顶边从 y=339 移到 343.3 pt，首行图注字顶从 y=464 移到 467.7 pt。三张封面的直角都换成了小圆角。
   - **Impact**: 整组内容离活动行稍远，封面边角更柔和。

4. **[Mixed results list] 结果标题偏粗，缩略图边角变圆** (`compare/s2-results-list.png`, `src/components/music/media-row.tsx:70`, `src/features/search-results/search-result-row.tsx:57`)
   - **Evidence**: From The Start 字宽从 104.3 增到 111.3 pt，A Very Laufey Holiday 从 156.3 增到 164.7 pt。首张封面顶边从 y=515.7 移到 512.3 pt，前三张从直角变成小圆角。
   - **Impact**: 单行标题更醒目，列表起点稍高，封面轮廓与原图不同。

COUNTS: H=0 M=12 L=4
