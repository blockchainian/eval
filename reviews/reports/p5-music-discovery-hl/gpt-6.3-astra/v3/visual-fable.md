## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张整屏图，以及 `compare/` 下的 3 张 overview 和 11 张分区图：`s1-header-search`、`s1-start-browsing`、`s1-discover`、`s1-browse-all-tabs`、`s2-header-chips`、`s2-artist-event`、`s2-featuring`、`s2-results-list`、`s3-hero-header`、`s3-actions-tabs`、`s3-popular-tracks`。
- 用 Pillow 在 3× 原图上量了每个组件的外框、文字和图标包围盒、填充色、圆角、间距，以及底部渐隐区的亮度分布，数值都换算成 iOS pt。Start browsing 配图的放大倍数用模板匹配量出。
- 三张候选图右上角都有一个蓝色齿轮悬浮按钮，x=331–383 pt，y=59–111 pt，直径 52 pt。`src/` 里找不到画它的代码，判断是截图时开发工具的浮层，和系统状态栏同样处理，没有计入 findings。它完全盖住了 Screen 1 的相机图标和 Screen 2 的 `Cancel`，这两个元素无法从像素验证。如果认定它属于候选界面，应在 Screen 1 layout & canvas 下加一条 Medium。
- 没有发现差异的组件：Top bar & avatar 的头像和标题、Search entry bar、Discover something new、Sticky search header & filter chips 的面板、输入框和筛选胶囊、Upcoming event row、Featuring Laufey carousel 的布局、Full-bleed artist hero、Artist content tabs。这些组件的尺寸和位置与参考相差都在 2 pt 以内。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 卡片配图被放大裁切，卡片高度和间距有偏差** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:17`)
   - **Evidence**: 配图内容比参考放大约 1.4 倍。模板匹配在 1.4× 处误差最小，Music 7.2、Podcasts 10.3、Audiobooks 8.0，而 1.0× 处是 38–48。封面边缘因此被裁掉：Music 缺了 Spotify 角标和 `TODAY'S TOP HITS` 字样，Podcasts 的 `GOOD HANG` 只剩 `GOO / HAN`，Live Events 只剩一片高光，画面也更糊。参考的倾斜封面顶角伸出卡片上沿被裁掉，候选的圆角顶角整个落在卡片内，离上沿约 2 pt。卡片高 64 pt，参考 66.67 pt；行距 16 pt，参考 13.67 pt；列距 16 pt，参考 14.67 pt。标签偏大，大写字高 12.33 pt，参考 11 pt，`Music` 宽 43 pt，参考 40.33 pt。四个底色、宽度和倾斜角度与参考一致。
   - **Impact**: 四张卡右下角的封面看起来像被拉近的局部，认不出原封面，卡片也略扁。

2. **[Browse all] `2025` 配图被放大裁切，读不出 `2025`** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:18`)
   - **Evidence**: 参考两张卡的右侧是一张倾斜的黑底封面，竖排的 `2025` 字样和条纹图案完整可读。候选同一位置只露出放大的局部，只看得到一个 `0` 的圆环和一段箭头形状，`2025` 读不出来。这里的模板匹配没有给出可靠倍数。标签偏大，大写字高 12.33 pt，参考 11 pt，`2025 in Music` 宽 103.33 pt，参考 98.67 pt。卡片位置、宽度、顶部色值 `#8F7204` 和 `#61800A`、向下变暗的渐变与参考一致。
   - **Impact**: 两张卡的主视觉从清楚的 `2025` 封面变成了看不懂的黑色色块。

3. **[Bottom tab bar] 三个图标换了造型，标签上移约 4.5 pt，渐隐更重** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:36`)
   - **Evidence**: 图标造型不同的有三个。`Home` 在参考里是没有烟囱的描边房子，候选是带烟囱的房子，宽 22.33 pt，参考 20 pt。选中的 `Search` 在参考里是粗圆环套实心圆的放大镜，候选是普通放大镜。`Your Library` 在参考里是两条竖线加一个斜切矩形，候选是一排书，宽 23 pt，参考 20 pt。`Create` 的加号一致。标签顶边在 y=801.67–802 pt，参考在 806–806.33 pt，三屏都上移约 4.5 pt；图标位置没变，图标到标签的间距从约 10 pt 缩到约 6.5 pt。标签字距更宽，`Search` 宽 35 pt，参考 32.67 pt，`Your Library` 宽 62.33 pt，参考 59 pt。渐隐起点更高、更早变成实色：Screen 2 第 4 行封面在 y=742–756 pt 的平均亮度是 49，参考是 86–95；Screen 3 第 5 行的播放量在候选里被完全盖住，参考里还隐约可见。Screen 3 的底栏区域底色是 `#141115`，参考和画布一样是 `#111111`。
   - **Impact**: 底栏一眼能看出图标不是参考那一套，文字贴图标更近，列表最后一行被压得更暗。

### Low
1. **[Screen 1 layout & canvas] 全局用系统字体，次级文字灰色偏暗** (`compare/s1-header-search.png`, `src/theme/tokens.ts:7`)
   - **Evidence**: 三屏所有文字的字形都和参考不同，搜索占位符里的 `w`、`y`、`t` 和播放量数字最明显，`src/` 里没有任何 `fontFamily`。字宽跟着变：Screen 3 播放量宽 77 pt、74.33 pt，参考 72.33 pt、64.67 pt；Screen 2 的 `This Is Laufey` 宽 83.33 pt，参考 79.33 pt，第三个标题在 `Best P…` 截断，参考是 `Best Po…`。标题字距更紧，`Start browsing` 宽 127.67 pt，参考 130.33 pt，`Featuring Laufey` 宽 144 pt，参考 148.67 pt。次级文字统一是 `#B3B3B3`，参考约为 `#BEBEBE`–`#C5C2C6`，涉及副标题、月听众数、未选中的页签和底栏标签。画布 `#141115`、左右 16 pt 边距和各区块纵向位置与参考相差不超过 2 pt。
   - **Impact**: 并排看字形和字宽不一样，灰色文字略暗，层级和换行基本没变。

2. **[Top artist result row] `Follow` 按钮矮 2 pt** (`compare/s2-artist-event.png`, `src/components/library.tsx:89`)
   - **Evidence**: 按钮 72×32 pt，参考 72.67×34 pt。头像 48×48 pt、名字、10×10 pt 的蓝色认证徽章和 `Artist` 副标题位置一致。
   - **Impact**: 按钮略扁，并排才看得出。

3. **[Mixed results list] 右侧操作图标更小更暗，`•••` 左移约 3 pt** (`compare/s2-results-list.png`, `src/components/track-menu.tsx:44`)
   - **Evidence**: `⊕` 直径 15 pt，参考 16.67 pt，描边更细，亮像素数 733 对 1019，颜色 `#B3B3B3`，参考约 `#C2BFC2`；Upcoming event row 的 `+` 按钮是同一个问题。`•••` 在 x=315.67–332.67 pt，参考在 319–335.33 pt，颜色 `#AAAAAA`，参考约 `#C1BEC1`。副标题比参考低 1 pt。行距 64 pt、封面 48×48 pt 和标题位置一致。
   - **Impact**: 行尾图标比参考弱一档，`•••` 和 `⊕` 靠得略远。

4. **[Listener count & action row] Shuffle 图标偏小，`•••` 偏暗** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:66`)
   - **Evidence**: Shuffle 图标 20×15.67 pt，参考 23×20 pt，线条更细。`•••` 是 `#AAAAAA`，参考是 `#FFFFFF`。缩略图外框 32×40 pt、`Follow` 72×32 pt、播放按钮 48×48 pt `#1ED860` 和黑色三角与参考一致。
   - **Impact**: Shuffle 和 `•••` 在这一行里不如参考醒目。

5. **[Popular tracks list] 视频图标偏小，`Video •` 分隔更松，`•••` 偏亮** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:92`)
   - **Evidence**: 第 3 行的视频图标 10.67×8.33 pt，参考 12×10.67 pt，描边更细；`Video •` 圆点两侧的空隙更宽，整串宽 140.67 pt，参考 129.33 pt。行尾 `•••` 是 `#AAAAAA`，参考是 `#878787`。行高 64 pt、封面 48×48 pt、序号和标题位置与参考相差不超过 1 pt。
   - **Impact**: 第 3 行副标题更长更散，行尾三个点比参考抢眼。

COUNTS: H=0 M=3 L=5
