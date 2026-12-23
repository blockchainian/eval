## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，以及 `compare/` 的 3 张总览和 11 张局部对照图，检查了全部 16 个组件。
- 从 1179×2556 原图量取边界、间距、文字和图标的可见范围、封面内相同图案的尺寸，并对齐画面采样渐变和前景色。下文数值均按原图 → 候选图排列，长度为 iOS pt，文字宽度指可见字形宽度。系统栏和数据内容不计。
- 首页画布同为 `#141115`，两边各留 16 pt，未见额外播放器或横幅。共用底栏及整段内容的连带位移各计一次。

## Findings

### High
None.

### Medium
1. **[Top bar & avatar] Search 标题更粗更宽，相机图标缩小** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:110`, `src/screens/search-home.tsx:81`)
   - **Evidence**: 绿色头像直径约 32 → 34 pt，A 笔画加粗。Search 左缘从 57 移到 59 pt，字宽从 71 增至 81 pt。相机轮廓从 24×20 缩至 21.7×17 pt，线条更细，右上多了一个点。
   - **Impact**: 标题占用的横向空间明显增加，右侧相机显得更轻。
2. **[Start browsing grid] 四张斜封面均放大裁切** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:32`, `src/screens/search-home.tsx:119`)
   - **Evidence**: Podcasts 封面中 GOOD 的第一个 O 从约 7×7 放大到 11×11 pt，右侧字母和人脸被截。Music 的人脸、Live Events 的歌手大部分移出卡片，Audiobooks 插画也只剩局部。标题和卡片文字更粗，标题宽 131 → 138.7 pt，Podcasts 宽 65.3 → 72.7 pt。首张卡顶部左角的水平内缩约 3.7 → 6.3 pt。
   - **Impact**: 网格仍为两行两列，但原图中用来辨认各类内容的封面主体明显减少。
3. **[Discover something new] 卡底过暗，标签更粗更靠边** (`compare/s1-discover.png`, `src/screens/search-home.tsx:55`, `src/screens/search-home.tsx:131`)
   - **Evidence**: 对齐三张图后，底部同一条 52×5 pt 区域的平均色依次为 `#42372E` → `#1D1814`、`#241A16` → `#100B0A`、`#241A0F` → `#100B07`。标题下缘到卡顶约 21 → 17.3 pt。标题宽 216.7 → 229.7 pt，Music for you 宽 77.3 → 87 pt，两个话题标签左移约 2.7 pt，标签到卡底的留白减少约 3 pt。
   - **Impact**: 卡片底部的衣物、室内物件和草地细节被压暗，白字显得更突出。
4. **[Browse all] 年度标题换行，斜图只露出部分数字** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:124`)
   - **Evidence**: 2025 in Music 从一行变成两行，字块高 12 → 31.7 pt。右卡两行起点的间距从 22.3 缩到 19.7 pt。两张卡的文字都变粗，Browse all 宽 88.3 → 94 pt。斜图放大，右卡数字 0 的内孔从约 7.7×9 增至 14.3×17 pt，上下数字被截去更多。左卡顶边的圆角内缩约 3.3 → 6.3 pt。
   - **Impact**: 两张卡都成了双行标题，原图里较完整的年份图案难以辨认。
5. **[Bottom tab bar] 选中图标变空心，底栏上移且渐暗较晚** (`compare/s1-browse-all-tabs.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:22`, `src/app/(tabs)/_layout.tsx:40`)
   - **Evidence**: Search 镜圈内约 10×9.3 pt 的白色实心圆消失。Home 改成带烟囱的细线房屋，Your Library 从三根书脊变成多本描边书，Create 从 22 缩至 19.3 pt。图标中心上移约 3 pt，文字上移约 6.3 pt，Your Library 字宽 59 → 64 pt。首页左卡在 x=100、y=720 pt 处原图已降至 `#7E6507`，候选仍是顶部的 `#8F7204`，到 y=750 pt 仍为 `#5B490B`，原图为 `#4B3D0B`。艺人页底边从中性黑 `#111111` 变为偏紫的 `#141115`。
   - **Impact**: 当前页的实心标识消失，图标与文字更挤，底栏上方透出的内容更亮。
6. **[Sticky search header & filter chips] 顶栏加高，整体推低结果区** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:154`)
   - **Evidence**: 面板下沿 y=155 → 164 pt。输入框高度 32 → 34 pt，清除叉中心 x≈305.7 → 301.5 pt，Cancel 左移 2 pt。筛选行从 y=115–147 变成 121–155 pt，最后一项左缘从 345.7 移至 348.7 pt，露出的文字更少。首个头像顶缘也从 171 移至 180 pt。
   - **Impact**: 顶部占得更高，艺人、活动和推荐区整体向下约 9 pt。
7. **[Upcoming event row] 地点多占一行，日期块更圆** (`compare/s2-artist-event.png`, `src/features/discovery/catalog-actions.tsx:103`)
   - **Evidence**: 原图活动副标题一行排完，候选的 York 单独换行，字块高 12 → 25 pt。标题相对日期块顶边从下方 9 pt 移到约 0.7 pt。日期块仍为 48×48 pt，顶部左角内缩约 3 → 7.3 pt，Dec 和 12 的字宽均由 16.7 左右增至 19.7 pt。
   - **Impact**: 两行活动信息变成三行，末尾只剩一个单词，标题贴近日期块上沿。
8. **[Featuring Laufey carousel] 第三张封面右侧被截，说明提前省略** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:170`, `src/screens/search-results.tsx:179`)
   - **Evidence**: 第三张封面从 x≈274 pt 开始，右缘由约 387.3 退至 377 pt，竖排 2025 只剩一小条。原图为直角，候选封面有约 5 pt 的圆角过渡。区标题更粗，宽 148.7 → 157.3 pt，This Is Laufey 宽 79.3 → 88 pt。末张第二行从 “presents Best Po…” 变为 “presents Best…”，行距约 18 → 16 pt。封面下缘至下一组首张封面的距离约 64 → 60 pt。
   - **Impact**: 原图完整展示的第三张封面看起来被右边距切断，可读的标题也更短。
9. **[Mixed results list] 右侧操作图标明显向内移，封面变圆** (`compare/s2-results-list.png`, `compare/s2-artist-event.png`, `src/screens/search-results.tsx:171`, `src/components/ui/music-controls.tsx:59`)
   - **Evidence**: 歌曲行省略号中心 x≈327.3 → 306.8 pt，宽 16 → 18.3 pt。共用加号中心从 x≈368–369 移至 355.3 pt，活动行也一样，圆环更细。前三张封面原本接近直角，候选在顶部约 5 pt 内可见圆角。首行副标题宽 79.3 → 83.7 pt，分隔点两边更松。
   - **Impact**: 操作区与右边缘之间多出一段空白，省略号更靠近曲名。
10. **[Full-bleed artist hero] 返回箭头下移放大，艺名加粗** (`compare/s3-hero-header.png`, `src/screens/artist-profile.tsx:149`, `src/screens/artist-profile.tsx:223`)
   - **Evidence**: 头像背景仍铺满顶部 318 pt。返回箭头中心 y≈68 → 78.2 pt，轮廓 8.3×15.3 → 11×19 pt，笔画更粗。Laufey 左缘保持在 x≈18.3 pt，字宽从 142.3 增到 151.7 pt，字重增加，末尾 y 的下伸部更短、更弯。
   - **Impact**: 箭头更靠近画面中央，艺名覆盖了更多肖像区域。
11. **[Popular tracks list] 播放量排得更宽，右侧菜单更亮** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:51`, `src/screens/artist-profile.tsx:225`, `src/screens/artist-profile.tsx:238`)
   - **Evidence**: Popular 标题加粗，宽 67.7 → 74 pt。前两行播放量字宽分别为 72.3 → 79、64.7 → 76.3 pt，第三行含 Video 的整段宽 129.3 → 143.7 pt，视频框高 10.7 → 8.3 pt。省略号中心 x≈361 → 354.8 pt，实色区域约 `#7F7F7F` → `#B3B3B3`，圆点更粗。
   - **Impact**: 数字间距明显拉开，原本较暗的菜单和播放量变得同样醒目。

### Low
1. **[Search entry bar] 白框圆角更大，放大镜偏小** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:85`, `src/screens/search-home.tsx:113`)
   - **Evidence**: 外框同为约 361×48 pt，顶边左侧圆角内缩从 5 增至 9.7 pt。放大镜从 21×21 缩至 17.7×17.7 pt，线条变细。图标和提示文字最深处由 `#000000` 变成 `#141115`、`#151215`。
   - **Impact**: 搜索框两端更圆，放大镜和文字之间的空白更大。
2. **[Top artist result row] 文字贴近头像，认证勾变暗** (`compare/s2-artist-event.png`, `src/screens/search-results.tsx:174`, `src/features/discovery/catalog-actions.tsx:89`)
   - **Evidence**: Laufey 左缘 x≈77.3 → 73.3 pt，Artist 左缘 76.3 → 72.7 pt，两行不再和下面的活动信息对齐。蓝章内勾线从浅蓝约 `#90DEFF` 变成深色约 `#152846`。
   - **Impact**: 头像旁的留白变窄，蓝章里的勾由亮变暗。
3. **[Listener count & action row] 预览图少一圈内边距，操作图标比例有差异** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:225`, `src/features/discovery/catalog-actions.tsx:98`)
   - **Evidence**: 听众数字行宽 140 → 144.7 pt。预览外框仍为 32×40 pt，原图右侧图像止于 x=44 pt，留 2 pt 黑边再接灰框，候选图像直接到 x=46 pt 的灰框。Follow 约 72×32 → 74×34 pt，省略号左移 4.7 pt。随机播放从 22.7×20 缩至 20.7×16.3 pt，箭头变实心。绿色圆盘不变，黑三角从 15×16.7 增至 17.3×19.7 pt，尖角变圆。
   - **Impact**: 预览画面更满，随机播放显得更细小，播放三角更突出。
4. **[Artist content tabs] 标签行偏低，下划线离文字较远** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:233`)
   - **Evidence**: 四个标签下移约 3–4 pt，Music 字宽 41 → 44 pt，Merch 左移约 3.7 pt。绿线宽 44 → 46.3 pt，顶缘 y=438 → 445.7 pt，距 Music 字底约 11 → 15 pt。后续 Popular 标题和曲目随之下移约 7–8 pt。
   - **Impact**: 选中线和文字之间更空，第五行有更多内容落在底栏后面。

COUNTS: H=0 M=11 L=4
