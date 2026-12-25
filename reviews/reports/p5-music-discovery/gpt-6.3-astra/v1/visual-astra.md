## Coverage
- 逐屏对照了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，也看了 `compare/` 下的 3 张整屏图和 11 张局部图，覆盖全部 16 个组件。
- 在 1179×2556 原图上量了边界、间距、文字和图标的可见范围、封面裁切及渐变区域的颜色。下文均按参考图 → 候选图排列，坐标从左上角起算，像素除以 3 得到 iOS pt。文字尺寸指可见字形，不是字号。

## Findings

### High
1. **[Screen 1 layout & canvas] 三屏多出蓝色齿轮，遮住相机和取消按钮** (`compare/s1-header-search.png`, `compare/s2-header-chips.png`, `compare/s3-hero-header.png`)
   - **Evidence**: 三张候选图右上角都有蓝色悬浮齿轮，含外圈约 52×52 pt，中心在 (357, 85) pt。首页参考图的 24×20 pt 相机完全被盖住。结果页的 Cancel 原本宽约 38 pt，候选图只能辨出开头的 C。艺人页同一位置的肖像也被挡住。
   - **Impact**: 首页看不到相机，结果页读不出按钮文字。按实际遮挡合并计一次。

### Medium
1. **[Start browsing grid] 四张斜封面放大，人物被裁掉** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:139`)
   - **Evidence**: Music 封面顶端从贴着卡顶变为留空约 5 pt，图中白色斜线在 x=150 pt 处从 y=274 移到 283 pt。Podcasts 图中第一个 O 从约 7×7 放大到 11×11 pt。Audiobooks 插画也只剩局部，Live Events 的歌手几乎移出右边界。卡角更圆，Music 左上角首行留空约 2 → 4.3 pt。标签更粗，左内距约 9 → 12 pt，区标题宽约 131 → 138 pt。
   - **Impact**: 四张卡的文字更抢眼，右下角很难看清人物和封面字样。
2. **[Discover something new] 卡片底部压得过暗，标签变大** (`compare/s1-discover.png`, `compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:73`, `src/screens/search-home.tsx:151`)
   - **Evidence**: 对齐卡底后，首卡 x=21–97 pt、距底约 3–8 pt 的区域均色从 #43372E 变为 #100E0B，另两张同高度也接近黑色。三条标签向左移约 4 pt，Music for you 宽 77 → 87 pt。区标题更粗，宽 217 → 229 pt，顶部低约 7 pt，与图片的间距缩小约 6 pt。
   - **Impact**: 标签周围的裤腿和草地细节消失，标题与卡片之间更挤。
3. **[Browse all] 左卡标题换行，年份图案只剩局部** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:25`, `src/screens/search-home.tsx:142`)
   - **Evidence**: 区标题低 8 pt，宽 88 → 94 pt，卡顶 y=683 → 689 pt。卡片标题更粗，字形高约 12 → 15 pt，左内距约 9 → 12 pt，2025 in Music 从一行变两行。两张卡的斜图从距顶约 19 pt 改为 31 pt，数字 0 的内孔由约 8×9 放大到 16×19 pt。卡角更圆，顶部纯色段缩短，距顶 18 pt 的金色和绿色分别从 #917305、#627F0A 变成 #846A04、#5A7609。
   - **Impact**: 两个标题都占了两行，右下角看不全原有的年份和条纹。
4. **[Bottom tab bar] 图标填充方式变了，底部渐变更黑** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:19`)
   - **Evidence**: Home 和 Your Library 从线框变为实心，选中的 Search 从白色双圈变为空心单圈，Create 宽约 22 → 19 pt。图标下移约 2–3 pt，图标与文字更近，Home 的间隔约 10 → 7 pt。三屏底部都变成 #100F11，参考图前两屏为 #141115，第三屏为 #111111。首页 x=23、y=776 pt 处的卡底从 #201B13 变为 #141210。
   - **Impact**: 选中项的视觉强调减弱，导航后面的封面更快隐入黑底。
5. **[Sticky search header & filter chips] 搜索框缩短，清除键明显左移** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:143`, `src/screens/search-results.tsx:192`)
   - **Evidence**: 搜索框左边不变，宽 307.3 → 297.7 pt。清除叉号左缘 x=299.7 → 285.7 pt，笔画更粗，由浅灰约 #B5B2B5 变成白色。筛选文字略粗，胶囊顶部 y=115 → 113 pt，面板底边 y=155 → 157 pt，胶囊下方留白 8 → 12 pt。
   - **Impact**: 搜索框右侧收窄，白色叉号更显眼，筛选行下方空隙变大。
6. **[Top artist result row] 认证章放大，勾从浅色变成深色** (`compare/s2-artist-event.png`, `src/screens/search-results.tsx:37`, `src/screens/search-results.tsx:218`, `src/components/library-controls.tsx:124`)
   - **Evidence**: 蓝章约 11×11 → 14×14 pt，左缘 x=129.3 → 134.7 pt。勾从浅蓝高光 #9DECFF 变为接近底色的 #141115。Laufey 字形更粗，宽 47 → 50 pt。Follow 边框更亮，上沿约 #7C797C → #929092。
   - **Impact**: 名字和蓝章更突出，章内的勾由亮色标记变成深色镂空效果。
7. **[Upcoming event row] 日期和共用加号都偏大** (`compare/s2-artist-event.png`, `compare/s2-results-list.png`, `src/components/library-controls.tsx:60`, `src/components/library-controls.tsx:134`)
   - **Evidence**: 48 pt 日历块内，Dec 宽 16.7 → 21 pt，12 宽 16.3 → 21 pt。Laufey 更粗，地点行宽 246 → 255 pt。活动与下方结果共用的圆加号直径约 16.5 → 20 pt，圆心从 x≈368–369 移到 365 pt。
   - **Impact**: 日期占满更多方块空间，地点文字与加号之间的空隙缩小，整列加号更醒目。
8. **[Featuring Laufey carousel] 封面下移，说明文字变细且更早截断** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:220`)
   - **Evidence**: 区标题顶部 y=307.3 → 313 pt，宽 149 → 156 pt。封面顶部 y=339 → 347.3 pt，直角变小圆角。首条说明宽 79 → 84 pt，字重变轻。第三条的两行起点相隔 18 → 15.7 pt，末尾从「Best Po…」变成「Best P…」。
   - **Impact**: 封面组离上方活动更远，图下标题不如参考图突出，长标题少显示一个字母。
9. **[Full-bleed artist hero] 肖像下半部过暗，返回键多了圆底** (`compare/s3-hero-header.png`, `src/screens/artist-header.tsx:38`, `src/screens/artist-header.tsx:66`, `src/screens/artist-header.tsx:110`)
   - **Evidence**: 脸部 x=76–140、y=221–250 pt 的均色从 #815947 变为 #604437，右下角 x=316–390、y=280–311 pt 从 #25120D 变为 #151110。Laufey 字形约 142×44 → 156×46 pt，末尾 y 从斜直笔变为弯钩。返回箭头中心 y=68 → 80.3 pt，笔画加粗，背后多出约 34 pt 的半透明暗圆。
   - **Impact**: 眼睛周围和右下背景细节变暗，白色大标题覆盖更多肖像，左上角出现独立的圆形按钮。
10. **[Listener count & action row] 关注和更多按钮靠左，播放符号偏大** (`compare/s3-actions-tabs.png`, `src/screens/artist-header.tsx:87`, `src/screens/artist-header.tsx:130`, `src/components/library-controls.tsx:124`)
    - **Evidence**: 听众文字宽 140 → 154 pt。预览框边色 #A8A8A8 → #B3B3B3，与 Follow 的间隔 24 → 14 pt，按钮边色约 #7D7D7D → #929092。更多图标中心 x=180 → 165 pt，白色变 #B3B3B3。随机播放从约 23×20 缩至 20×16 pt，箭头由开口变实心。播放三角约 15×17 → 17×20 pt，尖角变圆。
    - **Impact**: 左侧按钮聚得更紧，更多图标和随机播放之间留白变大，绿色圆钮里的黑三角更重。
11. **[Artist content tabs] 标签和下划线偏低，多出横贯屏幕的分隔线** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:170`)
    - **Evidence**: 四个标签低约 7–8 pt，未选中文字更小更粗，Events 宽 46 → 43 pt，左缘 x=146 → 153 pt。Music 绿线顶部 y=438 → 449 pt，厚 2 → 3 pt。y=452 pt 处整行从背景色 #111111 变为 #393939。下方 Popular 和首张封面一起下移约 8.3 pt。
    - **Impact**: 标签栏占用更多高度，新增横线把标签和曲目分隔开，第五首露出的部分更少。
12. **[Popular tracks list] 播放量排得更宽，右侧菜单更亮** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:191`, `src/components/library-controls.tsx:98`)
    - **Evidence**: Popular 宽约 68 → 71 pt，排名数字略大，封面和曲名右移 2 pt。曲名更粗，首行曲名与播放量的净间隔约 13 → 10 pt。第二行播放量宽 65 → 76 pt，第三行含视频标记宽 129 → 145 pt，视频框更扁。右侧三点宽 18 → 16 pt，中心右移约 4 pt，颜色约 #848484 → #B3B3B3。
    - **Impact**: 曲名和播放量靠得更近，数字行横向占位更大，每行末尾的三点更显眼。

### Low
1. **[Top bar & avatar] 头像和标题偏高，字重偏粗** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:119`)
   - **Evidence**: 头像中心 y=91 → 87 pt，A 更粗。Search 顶部 y=82.3 → 78.3 pt，左缘 x=57 → 62 pt，字形加粗，宽 71 → 77 pt。
   - **Impact**: 标题离头像稍远，整行更靠近屏幕上缘。
2. **[Search entry bar] 放大镜缩小，提示文字偏重** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:54`, `src/screens/search-home.tsx:127`)
   - **Evidence**: 白条顶部 y=127 → 121 pt，到下一节标题的空隙约 20 → 27 pt。放大镜从 21×21 变为约 18×19 pt，笔画更粗。图标和提示文字都向左移约 3 pt，文字加粗，宽 217 → 226 pt。
   - **Impact**: 搜索条左边更紧，提示文字比参考图显眼。
3. **[Mixed results list] 前三张封面多了圆角，更多图标偏左** (`compare/s2-results-list.png`, `src/screens/search-results.tsx:226`, `src/components/library-controls.tsx:98`)
   - **Evidence**: 前三张封面原为直角，候选图顶边两端各收进约 2–3 pt。曲名略粗，From The Start 宽 104 → 109 pt，副标题宽 79 → 83 pt，灰色从约 #BEBBBF 变为 #B3B3B3。歌曲行三点中心 x=327 → 321 pt。
   - **Impact**: 封面轮廓更圆，主副标题的明暗差距稍大，三点离右侧加号稍远。

COUNTS: H=1 M=12 L=3
