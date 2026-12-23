## Coverage
- 逐屏对比了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，并核对了 `compare/` 的 3 张总览和 11 张局部图。16 个组件都看过了，三屏均未见额外的悬浮播放器。
- 以下均按参考图 → 候选图排列。用 1179×2556 原图量边界、间距、文字墨迹外框和图标，像素除以 3 得到 iOS pt，坐标原点在左上角。色值取自实色区，渐变按相同位置或对齐后的同一图像区域比较，封面缩放按局部图案匹配估算。未计系统栏、数据内容和抗锯齿差异。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 顶部上移，分区标题前的留白变大** (`compare/overview-screen-1.png`, `src/screens/search-home.tsx:153`, `src/screens/search-home.tsx:166`)
   - **Evidence**: 头像顶边 y 为 75 → 69.7 pt，搜索框顶边为 127 → 120 pt。搜索框、分类网格、竖卡底边到下一标题的空隙分别约为 20 → 28、20 → 28、21 → 29 pt。三个标题都更粗，文字宽约 131 → 138、217 → 229、88 → 94 pt。前两个标题到卡片的空隙从约 16、21 pt 收到 15 pt 左右。到 Browse all，标题和卡片顶边已分别低了约 10、8 pt。
   - **Impact**: 顶栏更靠上，标题更贴近下方卡片，末段内容更多地落在底栏下。

2. **[Top bar & avatar] 标题右移，相机缩小** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:77`, `src/screens/search-home.tsx:158`)
   - **Evidence**: 头像里的 A 更粗。Search 左缘 x 为 57 → 62 pt，字宽 71 → 77.3 pt，笔画更重。相机从 24×20 缩到 20×15.7 pt，右侧留白从约 24 收到 18 pt，轮廓更细，右上多了一个小圆点。
   - **Impact**: 头像与标题更分散，右侧相机显得更小、更靠边。

3. **[Start browsing grid] 四张斜封面放大，主体被裁掉** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:172`, `src/screens/search-home.tsx:176`)
   - **Evidence**: 四张封面内相同图案的线性尺寸约为原来的 1.6–1.7 倍，例如 Music 中宽 14 pt 的图案在候选图约宽 23 pt。封面顶角低约 4 pt，露出的边角由圆变尖。Music 的人脸、Podcasts 的人像和封面字、Audiobooks 的插画及 Live Events 的歌手都只剩局部。标签左内距约 8–9 → 10–11 pt，字更粗，Podcasts 宽 65.3 → 70.3 pt。
   - **Impact**: 四格仍齐整，但右下角只看得到放大的封面局部，尤其难辨认两张人物封面。

4. **[Discover something new] 下半部压得更黑，标签更大且偏左** (`compare/s1-discover.png`, `src/screens/search-home.tsx:107`, `src/screens/search-home.tsx:182`)
   - **Evidence**: 对齐卡片后，首卡底部文字下方同一块画面均色约为 RGB(73,60,51) → RGB(19,16,14)，另两卡同一高度也明显变暗。三个标签的左内距约 13 → 9 pt，Music for you 字宽 77.3 → 86.7 pt，高 11.7 → 13.3 pt。
   - **Impact**: 底部的鞋子和背景细节几乎隐去，白字更抢眼，也更靠近卡边。

5. **[Browse all] 年份图案下沉，卡面提前变暗** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:136`, `src/screens/search-home.tsx:176`)
   - **Evidence**: 两张卡的斜图顶角距卡顶约 19 → 45 pt，放大的年份只露出部分数字。距卡顶约 34 pt 的金色区由 #836807 变成 #695403，距顶约 29 pt 的绿色区由 #5D7B0C 变成 #4A6208。标签更粗，左内距增加约 2 pt，2025 in Music 宽 99.7 → 107 pt，右卡两行起点间距约 22 → 20 pt。
   - **Impact**: 参考图里能辨认的斜排 2025 大半沉入底部暗区，卡面上方显得更空。

6. **[Bottom tab bar] 图标造型和覆盖内容的渐变都变了** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:23`, `src/app/(tabs)/_layout.tsx:37`)
   - **Evidence**: 三屏的 Home 和 Your Library 从线框变为实心，Search 镜圈内的白色实心圆消失，Create 从约 22 缩到 19.3 pt。图标顶边低约 2–3 pt，字幕上移约 2 pt，图文间隙约 10 → 6 pt。渐变在上沿遮得较少、靠近图标时更黑。第二屏第四行标题最亮红通道值为 243 → 255，第五行左侧标题为 42 → 29。前两屏底部空白处由 #141115 变为接近 #101010。
   - **Impact**: 未选中的图标更重，选中的搜索图标反而更空。上方内容到暗底的过渡更急。

7. **[Sticky search header & filter chips] 搜索框多了放大镜，筛选行上移** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:89`, `src/screens/search-results.tsx:142`)
   - **Evidence**: 输入框 y 为 67 → 65 pt，宽 307.3 → 300.7 pt。新增白色放大镜使 laufey 起点 x 从 28.3 变为 51.3 pt。清除号左移约 5 pt，灰色变白色。Cancel 更粗，宽 38.3 → 44.3 pt，起点左移约 7 pt。筛选胶囊顶边 y 为 115 → 110 pt，底部留白 8 → 13 pt。文字变粗，Profiles 左缘 x 从 345.7 变为 351 pt。
   - **Impact**: 搜索词明显右缩，按钮更突出，最后一枚筛选标签露出的内容更少。

8. **[Upcoming event row] 地点换行，日历文字放大** (`compare/s2-artist-event.png`, `src/components/catalog.tsx:108`, `src/components/catalog.tsx:131`)
   - **Evidence**: 参考图的活动副标题只占一行，候选图把 York 单独排到下一行。Laufey 加粗，顶边 y 从 244 变为 235 pt。日历内 Dec 的字宽 16.7 → 23.3 pt，顶边上移 4 pt，日期 12 的字宽 16.3 → 20 pt。此行与混合列表共用的加号变化合并在下一项。
   - **Impact**: 活动信息从两行变成三行，日期更抢眼，文字几乎占满日历高度。

9. **[Mixed results list] 右侧操作向内收，曲名加粗** (`compare/s2-results-list.png`, `src/components/catalog.tsx:71`, `src/components/catalog.tsx:126`, `src/screens/search-results.tsx:155`)
   - **Evidence**: 列表及活动行的圆加号直径约 16.7 → 20 pt，圆心 x 约 368 → 355 pt。歌曲行的省略号中心 x 从 327.3 变为 311 pt。标题笔画更重，From The Start 字宽 104.3 → 111.3 pt，标题与副标题起点的纵向间距约 21 → 23 pt。前三张封面由近直角变为约 3 pt 圆角。
   - **Impact**: 操作列离右边缘更远，标题与操作图标比参考图更突出。

10. **[Full-bleed artist hero] 人脸偏暗，艺名更宽更厚，返回键偏低** (`compare/s3-hero-header.png`, `src/screens/artist-profile.tsx:30`, `src/screens/artist-profile.tsx:227`)
   - **Evidence**: 人像脸部 x=93–140、y=234–253 pt 区域均色从 RGB(119,78,61) 降到 RGB(63,45,37)。Laufey 字形外框约 142×44 → 164×46 pt，顶边 y 为 263.3 → 268.3 pt，笔画更粗。返回箭头左上角从 (26.7,60.3) 移到 (21,71.7) pt，尺寸从 8.3×15.3 变为 11.3×19 pt，线条也更粗。
   - **Impact**: 眼睛和额头被暗色渐变盖住，艺名更靠近图片底边，返回箭头更醒目。

11. **[Listener count & action row] 听众文字变宽，左侧按钮挤紧** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:234`, `src/components/catalog.tsx:127`)
   - **Evidence**: 听众文字宽 140 → 154.3 pt。操作行中心低约 3.7 pt。预览框到 Follow 的空隙 24 → 16 pt，按钮高度 32 → 34 pt。省略号左移约 11 pt，从白色变为 #B3B3B3。随机播放从 22.7×20 缩到 19.7×15 pt，箭头由空心变实心。播放三角高约 17 → 19 pt，尖角变圆。
   - **Impact**: 左侧控件更集中，右侧随机播放符号相对绿色播放键更小、更细。

12. **[Artist content tabs] 标签栏增高，多出贯穿全屏的分隔线** (`compare/s3-actions-tabs.png`, `compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:246`)
   - **Evidence**: 播放键底边到 Music 字顶的距离约 15 → 22 pt。未选标签更粗、更小，Events 字高约 11.7 → 9.7 pt，Merch 左移约 5 pt。绿色下划线 y 为 438 → 453 pt，宽 44 → 41 pt。候选图在 y=456 pt 另有一条 #252525 横线。连同上方操作行的偏移，Popular 标题和首张封面整体低约 17 pt，首张封面 y 约 500 → 517 pt。
   - **Impact**: 标签与榜单之间多了一道明显边界，榜单第五行更多地藏在底栏后。

### Low
1. **[Search entry bar] 提示文字更粗、颜色变浅** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:86`, `src/screens/search-home.tsx:165`)
   - **Evidence**: 提示字主色 #000000 → #373438，字宽 217.7 → 226.3 pt，起点 x 为 64.7 → 62.7 pt。放大镜左缘 x 为 33.3 → 30.3 pt，笔画略粗。
   - **Impact**: 白框中的内容更靠左，提示字与黑色图标有了色差。

2. **[Top artist result row] 认证章偏大，关注按钮描边更亮** (`compare/s2-artist-event.png`, `src/screens/search-results.tsx:23`, `src/components/catalog.tsx:129`)
   - **Evidence**: Laufey 字重增加，字宽约 47.3 → 49.3 pt。蓝色认证章约 11 → 14.3 pt，左缘右移约 3 pt，白勾更清楚。Follow 的灰边从约 #7E7B7F 变成 #AAAAAA，艺人页同款边框也更亮。
   - **Impact**: 认证章和按钮轮廓更显眼，行内层级基本一致。

3. **[Featuring Laufey carousel] 封面稍低，说明文字变宽变细** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:160`)
   - **Evidence**: 标题顶边 y 为 307.3 → 311 pt，字宽 148.7 → 156.3 pt。封面顶边 y 为 338.3 → 345 pt，下方列表随之低约 5 pt。This Is Laufey 字宽 79.3 → 86 pt，笔画更细。第三张说明的行距约 18 → 16 pt，第二行从 “presents Best Po…” 提前截到 “presents Best P…”。
   - **Impact**: 封面与标题稍远，最后一张说明更紧凑，仍占两行。

4. **[Popular tracks list] 封面和文字略偏右，播放次数排得更宽** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:257`, `src/components/catalog.tsx:103`)
   - **Evidence**: 封面起点 x 约 42 → 44 pt，曲名起点约 103 → 105 pt。曲名略粗，首行歌名字宽 104 → 109.3 pt。第二行播放次数字宽约 65 → 76 pt，第三行含视频图标的整行宽约 129 → 145 pt，图标轮廓更细。省略号中心 x 从 361 变为 355 pt，颜色从约 #7F7F7F 变为 #BABABA。
   - **Impact**: 文字列稍宽，右侧三个点更亮，原有的 64 pt 行距保持一致。

COUNTS: H=0 M=12 L=4
