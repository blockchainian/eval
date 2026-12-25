## Coverage
- 逐张看了 `compare/` 下全部 14 张对比图：3 张 overview，加 `s1-header-search`、`s1-start-browsing`、`s1-discover`、`s1-browse-all-tabs`、`s2-header-chips`、`s2-artist-event`、`s2-featuring`、`s2-results-list`、`s3-hero-header`、`s3-actions-tabs`、`s3-popular-tracks`。
- 用 Pillow 直接在 `reference/` 和 `rendered/` 的 1179×2556 原图上量，数值都换成 iOS pt。量过的内容：三屏逐像素差异带；每个元素的外框 x/y 范围，包括卡片、图标、文字行、按钮、缩略图、下划线；背景和文字取色；卡片与缩略图的圆角；底栏渐变遮罩沿 y 的颜色剖面；Discover 卡片分区平均亮度。脚本和放大图在 `.scratch/`。
- 三屏的画布底色一致：Screen 1、2 为 #141115，Screen 2 头部 #211e21，Screen 3 为 #111111。各区块的纵向位置都在 ±3.5 pt 内。
- 没有可报差异的组件：**Screen 1 layout & canvas**、**Top artist result row**，后者头像、名字、认证徽标、Follow 按钮的差异都小于 2 pt。
- 按规则排除：候选图顶部的黑色灵动岛药丸属于状态栏区域；Home indicator 区域两边无差异；字体栅格化差异。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 倾斜封面偏小，图像被放大裁切** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:129`)
   - **Evidence**: 四张卡片外框一致，ref 为 x 16–189 / 204–378、y 230.3–295.7 / 311.3–375.7，cand 为 x 16–188.7 / 204.7–377、y 231–295 / 311–375；底色一致，倾斜角都约 25°。倾斜封面在 ref 里顶角顶到卡片上沿并被裁掉，可见左边缘已有约 55 pt，同款封面在 Browse all 卡片里完整量到约 66 pt；cand 是 56 pt 的方块，顶角完整落在卡片上沿下方约 2 pt，约小 15%。封面里的图像在 cand 被放大约 1.3 倍：ref 的 Podcasts 卡能看到完整的 "GOOD HANG" 和主持人整张脸，Music 卡能看到人脸；cand 只剩 "GOO / HAN" 和半张脸，Music 卡的人脸被裁掉，而且图像明显发虚。标签字宽大 4–6%：Music 41.7 → 44 pt，Podcasts 66 → 70 pt，Live Events 82.4 → 85.7 pt。
   - **Impact**: 四张分类卡的配图一眼看上去就是另一种裁切，主体被切掉且模糊。

2. **[Browse all] 倾斜封面变成卡片内的小方块，标题行距偏紧** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:129`)
   - **Evidence**: 卡片位置一致，顶边 ref 682.3、cand 681.7，两列 x 相差不到 1 pt。ref 的封面左边缘约 66 pt，向右下伸出卡片，能看到完整的竖排 "2025" 图形；cand 的封面左边缘约 53–56 pt，四个圆角都在卡片内，下角在 y≈778，图像被放大裁切成局部并发虚。标题两行的行距 ref 22.3 pt，行顶 696.0 / 718.3；cand 19.7 pt，行顶 694.3 / 714.0。标题字宽 "2025 in Music" 100.3 → 105 pt。
   - **Impact**: 卡片配图的大小、位置和内容都和参考图不同，"2025 in Podcasts" 两行标题更挤。

3. **[Bottom tab bar] 三个图标造型不对，渐变遮罩偏弱导致内容透出** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:26`)
   - **Evidence**: 三屏表现相同，另见 `compare/s2-results-list.png` 和 `compare/s3-popular-tracks.png`。图标造型：Home 在 ref 是没有烟囱的描边房子，cand 是带烟囱和门的房子；选中态 Search 在 ref 是粗环套实心内圆，cand 是加粗的普通放大镜；Your Library 在 ref 是两条竖线加一本斜靠的书，cand 是三本并排的书；Create 的加号笔画更粗。图标尺寸：Home 20×20.7 → 22.3×20.7，Search 21.3×21 → 23.3×23.3，Library 20×20 → 23.3×20.3，Create 22×22 → 23.3×23.3 pt。图标底边 796.3–797.3 → 798–799.7，低 2–3 pt；标签 806.0–816.3 → 804.3–814.7，高 1.7 pt；图标到标签的间距约 9.5 → 5 pt。渐变遮罩：ref 从 y≈708 开始压暗，cand 从 y≈726 开始；Screen 1 黄色卡片透过遮罩的可见度在 y=755 为 ref 35%、cand 62%，y=775 为 ref 11%、cand 35%，y=785 为 ref 6%、cand 22%。Screen 2、3 的第 5 行 "Santa Baby" 在 ref 几乎看不见，在 cand 清晰可读并压在 Home、Search 图标下面。未选中颜色约 #bcbec0 → #b3b3b3。
   - **Impact**: 底栏图标一眼就能看出是另一套图标，列表内容和卡片底边从图标后面透出来，底栏显得脏。

### Low
1. **[Top bar & avatar] 相机图标偏小且造型不同** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:34`)
   - **Evidence**: 相机图标 24.3×20 → 21.7×17 pt，小 11–15%，右边缘 369.3 → 366.0。ref 是顶部居中凸起的圆角描边相机，cand 是带闪光点、线条更细的相机。标题 "Search" 字宽 71.6 → 74.3 pt。头像圆 ref 33.7 pt 带一圈暗边，cand 32 pt 无暗边。
   - **Impact**: 右上角图标略小、风格不同，要并排才看得出。

2. **[Search entry bar] 放大镜图标偏小偏细** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:42`)
   - **Evidence**: 搜索条外框一致，x 16–377.7、y 127–175。放大镜 21.7×21 → 18.4×18.3 pt，小 15%，线条更细，左边缘 33.0 → 34.3。占位文字位置和宽度一致。
   - **Impact**: 搜索条里的图标分量比参考图轻。

3. **[Discover something new] 卡片底部渐变更深，标签偏高偏宽** (`compare/s1-discover.png`, `src/screens/search-home.tsx:59`)
   - **Evidence**: 三张卡片位置一致，y 435.7–627.0 对 435.3–625.7，各列 x 相差不到 1 pt。卡片底部 y 585–622 的平均亮度，第一张 (79,69,64) → (52,47,44)，第三张 (78,65,49) → (49,42,33)，约暗 35%。标签顶 601.3 → 598.7，高 2.6 pt。标签字宽：Music for you 77.3 → 84.3，#avoidant 61 → 63，#sad girl 52 → 55 pt。
   - **Impact**: 卡片下半截更黑，标签略高略宽。

4. **[Sticky search header & filter chips] 输入框略窄，清除按钮和 chips 有偏移** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:204`)
   - **Evidence**: 头部底色、输入框和 chips 的高度与 y 位置一致。输入框右边缘 323.3 → 319.0，宽 307.3 → 303.0 pt。清除 X 为 x 299.7–312.0 → 295.0–308.3，左移 4.5 pt，线条更粗，颜色 #c2bfc2 → #b3b3b3。Cancel 左边缘 338 → 336。Chips 逐个右漂：Artists 95.7 → 97.0，Albums 175.0 → 176.7，Playlists 260.3 → 262.0，第 5 个起点 348.3 → 351.7，露出的字从 "Profil" 变成 "Profi"。
   - **Impact**: 输入框和 Cancel 之间的空隙略大，最右侧 chip 少露出一个字母。

5. **[Upcoming event row] 日期数字和副标题字距偏宽，加号偏小** (`compare/s2-artist-event.png`, `src/components/catalog/event-row.tsx:29`)
   - **Evidence**: 日期块一致，x 16–64、y 235–283。"12" 字宽 16.3 → 19.6 pt，宽 20%。副标题宽 246.3 → 255.7 pt，右端 323.3 → 332.7；分隔圆点两侧间隔 3.7 / 4.6 → 6.0 / 6.3 pt；颜色 #c5c2c6 → #b3b3b3。加号圆直径 16.7 → 15.4 pt，线宽约 1.5 → 1.3 pt，右边缘 376.7 → 374.7。
   - **Impact**: 日期数字显得松散，副标题更长，右侧加号略小略细。

6. **[Featuring Laufey carousel] 标题行距偏紧、字偏宽，截断位置不同** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:236`)
   - **Evidence**: 封面位置和尺寸相差不到 2 pt。标题行距 18 → 16 pt，两行顶 464.0 / 482.0 → 462.7 / 478.7。字宽：This Is Laufey 79.4 → 88.0，Laufey Radio 76.7 → 81.7，Pop Rising 61 → 66 pt，宽 6–11%。第三张的第二行从 "presents Best Po…" 变成 "presents Best…"。
   - **Impact**: 两行标题更挤，第三张少显示两个字符。

7. **[Mixed results list] 歌曲缩略图多了圆角，右侧图标偏移偏细** (`compare/s2-results-list.png`, `src/components/catalog/catalog-actions.tsx:41`)
   - **Evidence**: 行位置一致，缩略图顶 y 516 / 580 / 644 / 708。第 1、3 行歌曲缩略图在 ref 是直角，cand 约 4 pt 圆角；第 4 行歌单缩略图约 2 → 4 pt。三点 x 319.0–335.3 → 315.3–331.0，左移 3.7 pt。加号圆直径 16.7 → 15.4 pt，线条更细，右边缘 376.7 → 374.7。副标题 "Song • Laufey" 宽 79.7 → 84.0 pt，颜色 #c4c1c4 → #b3b3b3。
   - **Impact**: 缩略图边角更圆，右侧图标整体靠左、偏轻。

8. **[Full-bleed artist hero] 返回箭头位置偏移，名字略宽** (`compare/s3-hero-header.png`, `src/screens/artist-profile.tsx:279`)
   - **Evidence**: 头图裁切和底边 y≈318 一致。返回箭头 x 26.7–35.0 → 33.0–41.3，右移 6.3 pt；y 60.3–75.7 → 57.7–72.3，上移约 3 pt。"Laufey" 字宽 142.3 → 146.7 pt，下沿 307.0 → 304.7。
   - **Impact**: 返回箭头更靠右上，名字略宽略高。

9. **[Listener count & action row] Shuffle 图标偏小** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:184`)
   - **Evidence**: 小封面、播放键位置尺寸一致，Follow 为 72.3×32 → 74×33 pt。Shuffle 23×20 → 20×16 pt，小 13–20%，右边缘 309 → 305，线条更粗、箭头更小，颜色 #c4c4c4 → #b3b3b3。听众数文字宽 140.3 → 145.0 pt，颜色 #c2c2c2 → #b3b3b3。三点直径 3.0 → 3.6 pt。
   - **Impact**: Shuffle 图标比参考图小一圈、风格更粗。

10. **[Artist content tabs] 标签偏高，下划线偏低** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:296`)
    - **Evidence**: 标签文字顶 414.7 → 412.3，上移 2.4 pt。下划线 y 438.0–440.0 → 441.7–443.7，下移 3.7 pt，文字到下划线的间距 8 → 13.7 pt。"Music" 字宽 41.3 → 44.0 pt，下划线宽 44 → 46.3 pt。Clips、Events、Merch 的起点右移约 2.5 pt：84.7 → 87.3，145.3 → 148.0，218.3 → 220.7。
    - **Impact**: 选中标签和下划线之间的空隙更大。

11. **[Popular tracks list] 列表整体偏高，数字字距偏宽，三点偏左偏亮** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:313`)
    - **Evidence**: "Popular" 顶 464.7 → 461.3，上移 3.4 pt。各行上移 2.3 pt，封面顶 499.7 → 497.7，行距同为 64 pt。播放数 "937,554,546" 宽 72.3 → 79.0 pt，宽 9%；"Video • 126,318,780" 宽 129.7 → 143.7 pt，宽 11%；视频小图标宽 12.0 → 10.7 pt。三点 x 352.0–370.0 → 347.3–363.0，左移 4.7–7 pt，直径 3.0 → 3.6 pt，颜色 #878787 → #b3b3b3。
    - **Impact**: 播放数显得松散，右侧三点更显眼、更靠左。

COUNTS: H=0 M=3 L=11
