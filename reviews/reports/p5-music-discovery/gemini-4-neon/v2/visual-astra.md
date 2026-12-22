## Coverage
- 逐屏比对了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`。看过 `compare/overview-screen-1.png` 至 `overview-screen-3.png`，并核对了下列 11 张原尺寸局部图，两侧都与对应原图一致。
- 覆盖全部 16 个组件。用 1179×2556 原图测量边界、间距、字形和图标的可见范围，匹配插图局部特征，抽取底色、文字和渐变色。下文均按参考图 → 候选图列出，坐标从屏幕左上角起算，长度单位为 iOS pt，原图像素除以 3。文字宽高指可见笔画范围。
- 三屏都没有额外的迷你播放器或横幅。未计入系统栏、数据内容、抗锯齿和不足约 2 pt 的细微偏差。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 分区间距变大，越往下偏移越明显** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-screen.tsx:116`, `src/features/search-home/search-home-screen.tsx:302`, `src/features/search-home/search-home-screen.tsx:314`)
   - **Evidence**: 画布均为 `#141115`，左右边距均为 16。头像顶端 y 约 75 → 76.7，白色搜索框顶端 127 → 131。Start browsing、Discover something new、Browse all 标题顶端分别为 195.3 → 207、396 → 413、647.7 → 664.7。对应卡片首行顶端约为 231 → 239、435.7 → 445.3、683 → 696。Discover 标题底部到卡片的空隙从 21 缩到 13.3。
   - **Impact**: 分区上方留白变大，标题更贴近下方卡片，最下排卡片有更多面积落在导航栏后面。

2. **[Top bar & avatar] 相机缩小并靠右，标题离头像更远** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:150`, `src/features/search-home/search-home-screen.tsx:265`, `src/features/search-home/search-home-screen.tsx:284`)
   - **Evidence**: 相机从 24×20 缩到 18.3×14.3，右侧留白从 23.7 缩到 18.7，轮廓变细，右上多了圆点。头像内的 A 更粗。Search 起点 x 为 57 → 62，字宽 71 → 74.3。
   - **Impact**: 左侧字样更突出，右侧相机显得小而轻。

3. **[Search entry bar] 放大镜变小，提示语加粗** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:169`, `src/features/search-home/search-home-screen.tsx:300`)
   - **Evidence**: 白框仍约 361×48。放大镜从 21×21 缩到 16×16。提示语起点 x 从 64.7 移到 60.7，字宽 217.3 → 214，笔画更粗。图标和文字从黑色变为 `#141115`。
   - **Impact**: 提示语抢眼，左侧搜索符号占比变小。

4. **[Start browsing grid] 四张斜图都放大裁切** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-category-card.tsx:59`, `src/features/search-home/browse-category-card.tsx:82`, `src/features/search-home/browse-category-card.tsx:123`)
   - **Evidence**: 对齐唱片图案、播客封面字母、书封和话筒后，四处图案的线性尺寸均约为原来的 1.6 倍。Music 和 Podcasts 的封面字样只剩一部分，Live Events 的歌手被右边缘截去大半。标签比参考图向右约 4，Audiobooks 字宽 89 → 83.3。右列底色略有偏差，约 `#026453` → `#006553`、`#8500EA` → `#8700E9`。
   - **Impact**: 仍是两行两列，但右下角从可辨认的封面变成了局部特写。

5. **[Discover something new] 首张标签换行，卡底明显变暗** (`compare/s1-discover.png`, `src/features/search-home/discover-vertical-card.tsx:45`, `src/features/search-home/discover-vertical-card.tsx:65`, `src/features/search-home/discover-vertical-card.tsx:77`)
   - **Evidence**: Music for you 从一行变成两行，you 单独占一行。三张标签左侧缩进约 13 → 10.7，#avoidant 字宽 61.4 → 67.3，#sad girl 字宽 52 → 58.6。首卡距顶约 189、屏幕 x=70 处的局部中位色从 `#413B34` 降到 `#0D0B0A`，其余两张底部也更暗。
   - **Impact**: 首张文字比另外两张高出一行，底部画面细节更难看清。

6. **[Browse all] 年份图案下沉，数字只露出一部分** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-category-card.tsx:45`, `src/features/search-home/browse-category-card.tsx:90`, `src/features/search-home/browse-category-card.tsx:127`)
   - **Evidence**: 两张卡里斜图的深色部分距卡顶约 20 → 36。左卡数字 0 的深色内孔横宽约 7 → 13，图案上端的数字被裁掉。标题距卡顶约 13 → 15.7，Podcasts 一行更宽。卡面在进入底栏前就开始压暗，左卡距顶 14、x=21 处为 `#917305` → `#886D04`。
   - **Impact**: 斜排的 2025 更难辨认，两张卡的图案重心都靠近底栏。

7. **[Bottom tab bar] 三屏底部渐变遮盖不足，选中图标变空心** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:14`, `src/app/(tabs)/_layout.tsx:34`, `src/app/(tabs)/_layout.tsx:54`)
   - **Evidence**: 首页 x=21、y=775 的金色卡面从 `#211B12` 变为 `#4F4008`。结果页第四行仍很亮，后两屏第五行的封面和歌名都明显透到图标下方。艺人页第五行歌名左段在 y=768 → 778 的亮部约为 `#3B3B3B` → `#A6A6A7`。Search 镜心从实白变空心，Home 多了烟囱和实心门，Your Library 变为细线书本，Create 从 22×22 缩到 18.7×18.7。标签顶部 y 约 806 → 803，未选中项从约 `#B6B3B6` 变为 `#A7A7A7`。
   - **Impact**: 后方歌名穿过搜索图标，封面与首页图标叠在一起，当前选中项也没那么醒目。

8. **[Sticky search header & filter chips] 输入框多了放大镜，搜索词右移** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:56`, `src/features/search-results/search-header.tsx:159`, `src/features/search-results/search-header.tsx:183`, `src/features/search-results/search-header.tsx:207`)
   - **Evidence**: 输入框宽度 307 → 299，左侧新增约 12 宽的放大镜。laufey 起点 x 从 28.3 移到 50.3，字高 14.7 → 13。清除叉号从灰色 `#B8B6B9` 变为白色，宽高 13 → 10，中心左移约 10。Cancel 起点 x 为 338 → 330，字宽 38.3 → 43.7。筛选条顶端 y 为 115 → 111，文字加粗，Playlists 起点 x 为 257.7 → 253.7。面板底部多了一条横贯屏幕的 `#2E2A30` 分隔线。
   - **Impact**: 搜索词两侧多了视觉元素，右侧按钮占位更大，筛选条更靠近输入框。

9. **[Full-bleed artist hero] 人像下半部过暗，返回箭头偏低** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero-header.tsx:39`, `src/features/artist-profile/artist-hero-header.tsx:55`, `src/theme/tokens.ts:51`)
   - **Evidence**: 两图主图均高约 318。取 2×2 区域的中位色，顶部衣料在 (300,60) 从 `#82A1B3` 变为 `#7590A1`，脸部在 (115,217) 从 `#B38263` 变为 `#634A3A`，右下在 (345,290) 从 `#26100C` 变为 `#141111`。返回箭头顶端 y 为 60.3 → 79.3，背后多了圆形暗底。Laufey 字宽 142.3 → 152.7，末尾 y 的斜笔变成弯钩。
   - **Impact**: 脸部和标题背后的衣发细节被渐变压暗，返回键更靠近人像中部。

10. **[Listener count & action row] 关注按钮左移，随机播放图标缩小** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:116`, `src/features/artist-profile/artist-action-bar.tsx:155`, `src/features/artist-profile/artist-action-bar.tsx:173`)
   - **Evidence**: 听众数顶端 y 为 330.3 → 325，字宽 140 → 149.7，颜色约 `#B8B8B8` → `#A7A7A7`。预览边框从约 `#A8A8A8` 变为 `#727272`。Follow 左缘 x 从 72 移到 62，三点左缘从 171.3 移到 162.7，宽度 18 → 15，白色变为 `#B3B3B3`。随机播放从 22.7×20 缩到 18.3×14.3，线条更细，箭头改为实心。
   - **Impact**: 左侧几个控件靠得更紧，右侧随机播放和绿色播放键的大小反差更大。

11. **[Artist content tabs] 标签与操作行之间空隙过大** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:156`, `src/features/artist-profile/artist-content-tabs.tsx:64`, `src/features/artist-profile/artist-content-tabs.tsx:72`)
   - **Evidence**: 播放键底端到 Music 顶端约 15 → 26。标签顶端 y 约 415 → 425.3，绿线顶端 438 → 451，绿线两端变圆，下面多了横贯屏幕的 `#252525` 分隔线。未选中标签加粗，颜色从约 `#B3B3B3` 变为 `#A7A7A7`。下方 Popular 标题随之从 y=464.7 移到 474.3。
   - **Impact**: 标签和曲目区整体下移，选中与未选中文字的粗细差别减弱。

12. **[Popular tracks list] 排名变大，播放量和操作图标的对齐变化** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:63`, `src/features/artist-profile/popular-track-row.tsx:93`, `src/features/artist-profile/popular-track-row.tsx:123`, `src/components/ui/overflow-menu-button.tsx:32`)
   - **Evidence**: 行高仍为 64。序号 2 字高 9.3 → 11，笔画变粗。封面左缘 x 为 42 → 48，文字列约 102 → 108。首行歌名与播放量的笔画间隙 12.6 → 9.7，播放量字宽 72.3 → 79，第二行 64.7 → 76，颜色约 `#B3B3B3` → `#A7A7A7`。第三行视频图标由描边变实心，圆点两侧空隙变宽，整行副标题宽 129.3 → 143.7。右侧三点左缘 x 为 352 → 359.7，宽 18 → 15，颜色 `#7F7F7F` → `#B3B3B3`。
   - **Impact**: 排名和右侧菜单更显眼，中间两行文字靠得更紧，播放量占用更多横向空间。

### Low
1. **[Top artist result row] 认证勾变深，艺人名加粗** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:43`, `src/features/search-results/top-artist-row.tsx:99`)
   - **Evidence**: Laufey 字宽 47.3 → 49.3。蓝徽章由约 10.7×10.7 变为 12.7×12.7，左缘 x 为 129.7 → 133.3，浅色勾变为背景色 `#141115`。Artist 顶端 y 为 201.3 → 199.3，灰色约 `#B6B3B6` → `#A7A7A7`。Follow 边框顶端 y 为 178 → 176。
   - **Impact**: 名字和徽章更重，徽章里面的勾不再发亮。

2. **[Upcoming event row] 日历月份变灰，日期数字加宽** (`compare/s2-artist-event.png`, `src/components/ui/event-calendar-tile.tsx:37`, `src/features/search-results/search-results-screen.tsx:340`, `src/components/ui/save-circle-button.tsx:46`)
   - **Evidence**: Dec 从白色变为 `#B3B3B3`，字宽 16.7 → 19.3。12 字高同为 13，字宽 16.3 → 20.7。地点行从约 `#B7B4B8` 变为 `#A7A7A7`，右端 x 为 323.3 → 332.6。加号外圈左缘 x 为 360 → 357.7。
   - **Impact**: 日期比月份更突出，地点文字离加号更近。

3. **[Featuring Laufey carousel] 封面变圆角，说明字重减轻** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:59`, `src/features/search-results/featuring-carousel.tsx:82`, `src/features/search-results/featuring-carousel.tsx:89`)
   - **Evidence**: 标题顶端 y 为 307.3 → 311.3，封面顶端 339 → 343.7，说明顶端 464 → 468.7。封面由直角变为小圆角，第三张左缘 x 约 274 → 272。说明从粗体变细，This Is Laufey 字宽 79.7 → 84.7，第三张第二行从 “presents Best Po…” 提前截为 “presents Best P…”。
   - **Impact**: 轮播与活动行略微拉开，说明文字更轻，末张少显示一个字母。

4. **[Mixed results list] 前三张封面变圆角，文字与菜单略有变化** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:75`, `src/features/search-results/search-result-row.tsx:92`, `src/features/search-results/search-result-row.tsx:101`)
   - **Evidence**: 前三张封面由直角改成约 4 的圆角，首张顶边左侧可见约 3.7 的缺口。歌名笔画略粗，首行字宽 104.4 → 106.4。副标题灰色约 `#B6B3B6` → `#A7A7A7`，Song • Laufey 字宽 79.3 → 83.6。歌曲行三点左缘 x 为 319.3 → 315.7。
   - **Impact**: 封面轮廓更圆，主副标题的明暗差别略大，菜单更靠左。

COUNTS: H=0 M=12 L=4
