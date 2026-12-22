## Coverage
- 对比了 `compare/` 下全部 14 张图：3 张 overview 和 11 张分区裁切图。
- 用 Pillow 直接量了 `reference/` 和 `rendered/` 的 6 张原图，脚本在 `.scratch/`，所有数值按 px ÷ 3 换算成 iOS pt。
- 量过的内容：三屏的行分布、各元素包围盒、圆角、图标尺寸、文字宽高、取样颜色、卡片底部遮罩亮度、首图分段平均亮度、底栏图标和标签。
- 画布底色一致：屏 1、屏 2 为 #141115，屏 2 吸顶头 #211e21，屏 3 为 #111111。状态栏和灵动岛差异按规则不计。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 封面图放大并被卡片裁掉** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile-card.tsx:117`)
   - **Evidence**: Music 卡片里斜放封面的左下角，参考在卡片内 x=116.3、y=50 处，候选在 x=111.7、y=58 处，由此推算封面边长约 55 pt → 64 pt，大 16%，倾斜角一致。封面内容也被放大，Podcasts 的 “GOOD HANG” 在参考里完整，候选只剩 “GOO HA”。另外卡片高 64.3 → 66 pt，行间距 16 → 14 pt，圆角约 4 → 6 pt，标签左边距 9.7 → 13.3 pt。
   - **Impact**: 四张卡片右侧的封面都显得更大、更贴边，画面内容被切掉一截。
2. **[Discover something new] 标签变大换行，底部遮罩过重** (`compare/s1-discover.png`, `src/features/search-home/discover-vertical-card.tsx:38`)
   - **Evidence**: “#avoidant” 宽 61 → 66.7 pt、高 9.4 → 10.7 pt，“#sad girl” 宽 51.7 → 58 pt。“Music for you” 参考是一行，y 601.3–613，候选折成两行，y 580–608.7。卡片底部 10 pt 的亮度中位数，第一张 60.5 → 13.4，第二张 21 → 5.8，第三张 24.6 → 6。卡片整体上移 6.7 pt，435.7 → 429。
   - **Impact**: 第一张卡的标题变成两行，三张卡的下半部分明显发黑，参考里能看清的鞋子和草地在候选里被压暗。
3. **[Browse all] “2025 in Music” 被折成两行** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile-card.tsx:93`)
   - **Evidence**: 参考第一张卡标题一行，宽 98 pt，x 25.7–123.7；候选折成 “2025 in / Music”，首行只到 x=84.7，文字块高 11 → 32.3 pt。标签左边距 9.7 → 13 pt，卡片顶 683 → 677 pt，圆角约 4 → 6 pt，右侧 “2025” 封面同样被放大裁切。
   - **Impact**: 两张卡都变成两行标题，第一张卡的版式和参考不一样，封面图案只剩局部。
4. **[Bottom tab bar] 图标换成了别的图形，标签更粗更暗** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:66`)
   - **Evidence**: Home 参考是带门洞的粗线房子，候选是带烟囱的细线房子；选中的 Search 参考是粗环放大镜，候选是细线放大镜；Your Library 参考是两竖线加一个斜框，候选是一排书。图标尺寸，Home 20×20.6 → 20×18，Search 21.3×21 → 19.3×19.4，Library 20×20 → 19.7×17.7，Create 22×22 → 18.6×18.6 pt。未选中颜色约 #cac7ca → #b3b3b3，标签由常规体变成半粗体。参考的底栏渐变会压暗上方内容，屏 2 第 4 行加号 #c2bfc2 → #9f9c9f，候选没有这个效果，仍是 #b3b3b3。
   - **Impact**: 三屏底栏有三个图标一眼就能看出不是同一套，整体更细更小。
5. **[Sticky search header & filter chips] 搜索框多了放大镜，Cancel 和筛选标签变粗变大** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:42`)
   - **Evidence**: 候选在输入框左侧多了一个 13 pt 的放大镜，x 27.3–40.3，参考没有；查询文字起点 28.3 → 51.3 pt。输入框宽 306.7 → 300 pt，清除按钮 12.3 → 10.7 pt。“Cancel” 宽 38.3 → 45.7 pt，字高 9.4 → 11.4 pt，字重更重。筛选条整体上移 4 pt，115–147 → 111–143，标签由常规体变成半粗体。
   - **Impact**: 头部多出一个参考里没有的图标，“laufey” 右移了 23 pt，Cancel 和筛选标签比参考更抢眼。
6. **[Upcoming event row] 场馆副标题被截断，日期块样式不同** (`compare/s2-artist-event.png`, `src/components/ui/calendar-date-tile.tsx:34`)
   - **Evidence**: 参考副标题完整显示 “Event • Madison Square Garden, New York”，宽 246 pt；候选在 x=328.3 处截成 “New Y…”。日期块里 “Dec” 参考是白色粗体 #ffffff，候选是灰色 #b3b3b3 的较细字重；“12” 宽 16 → 20.7 pt；候选日期块多了一圈细描边。加号图标 16.7 → 20 pt，右缘 376.7 → 373 pt。
   - **Impact**: 城市名显示不全，日期块的月份从强调变成弱化，整块多了边框。
7. **[Full-bleed artist hero] 底部渐变过重，返回箭头偏低** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero-header.tsx:41`)
   - **Evidence**: 首图分段平均亮度，y 120–180 为 61 → 52.9，y 180–240 为 49.8 → 34.7。参考的图片在 y=318 处有清晰的下边缘，候选在 y=306 就已经完全融进背景色 #111111。返回箭头中心 y 68 → 85.2 pt，低 17 pt，高度 15.4 → 17 pt。艺人名宽 142.4 → 152.6 pt。
   - **Impact**: 人物脸部和图片下半部分明显变暗，图片和内容区之间没有参考里那条硬边，返回箭头位置明显靠下。
8. **[Listener count & action row] Follow、更多按钮左移，随机播放图标偏小** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:183`)
   - **Evidence**: Follow 胶囊 x 72–144.3 → 64–136，左移 8 pt；更多按钮 x 171.3 → 157.7，左移 13.6 pt；封面缩略图到 Follow 的间距 24 → 16 pt。随机播放图标 22.7×20 → 18.3×14.3 pt，线条更细。听众数文字 y 330.3 → 326，宽 140 → 154 pt，颜色 #c2c2c2 → #b3b3b3。播放按钮 48 → 49 pt。
   - **Impact**: 左侧一组按钮挤得更紧，随机播放图标小了约四分之一。
9. **[Artist content tabs] 标签条下移，多了一条通栏分割线** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tab-strip.tsx:63`)
   - **Evidence**: 标签文字 y 415–429.7 → 429–443.3，下移 14 pt；绿色下划线 y 438–440 → 457–459.3，下移 19 pt，文字到下划线的间距约 8 → 14 pt。候选在 y=459.3 多了一条通栏细线 #242226，参考没有。未选中标签由常规体 #bebebe 变成半粗体 #b3b3b3。各标签的 x 位置一致。
   - **Impact**: 标签条离操作行更远、整体更高，下面多出一条横线，未选中项比参考更重。
10. **[Popular tracks list] 整个列表下移 19 pt，行内元素右移** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:136`)
    - **Evidence**: “Popular” 标题 y 465 → 482.7；四行封面顶 500、564、628、692 → 519、583、647、711，行距都是 64 pt。封面 x 42 → 48，标题 x 103.7 → 109.3，序号 x 20.7 → 23.3。标题由常规体变成半粗体，“From The Start” 宽 103.3 → 108 pt；序号变粗。Video 图标由 12×10.6 pt 的线框变成 8×7.6 pt 的实心。更多按钮颜色 #878787 → #b3b3b3，宽 18 → 15 pt。
    - **Impact**: 同一屏里第 5 行露出得更少，每行内容向右偏约 6 pt，歌名明显更粗。下移主要是上面标签条变高带来的。

### Low
1. **[Screen 1 layout & canvas] 各区块整体上移 3–7 pt** (`compare/overview-screen-1.png`, `src/screens/search-home-screen.tsx:228`)
   - **Evidence**: 搜索条顶 127 → 120，Start browsing 标题 195.3 → 192.3，卡片网格 231 → 225.3，Discover 卡片 435.7 → 429，Browse all 标题 648 → 644.7，Browse 卡片 683 → 677。搜索条到 Start browsing 标题的间距 20.3 → 24.3 pt。底色一致。
   - **Impact**: 并排看时整屏内容略微偏上，节奏稍有出入。
2. **[Top bar & avatar] 相机图标偏小，头像字母变粗** (`compare/s1-header-search.png`, `src/screens/search-home-screen.tsx:104`)
   - **Evidence**: 相机图标 24×20 → 20×15.7 pt，线条更细，右缘 369.3 → 373。头像 32 → 33 pt，y 75 → 71；字母 “A” 由常规体变成粗体。“Search” 标题 x 57 → 62 pt。
   - **Impact**: 相机图标显得更轻更小，标题离头像远了 5 pt。
3. **[Search entry bar] 放大镜偏小，占位文字更粗更灰** (`compare/s1-header-search.png`, `src/screens/search-home-screen.tsx:283`)
   - **Evidence**: 搜索条尺寸一致，都是 361×48 pt。放大镜 21×21 → 16×16 pt，线条更细，x 33 → 30。占位文字起点 64.7 → 58.7 pt，颜色 #000000 → #2b2b2b，由常规体变成半粗体。
   - **Impact**: 图标比参考小一圈，文字更粗但颜色更浅。
4. **[Top artist result row] 认证徽章偏大，名字更粗** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:50`)
   - **Evidence**: 蓝色认证徽章 10×10.3 → 12.7×12.7 pt，x 130 → 133.3。名字高 13 → 14.3 pt，字重更重。头像 48 pt 和 Follow 胶囊 72.6×34 → 73×35 pt 基本一致。
   - **Impact**: 并排看徽章大了一圈，名字略重。
5. **[Featuring Laufey carousel] 整体下移 2–4 pt，封面带圆角，标题字重变轻** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:93`)
   - **Evidence**: 区块标题 y 307.3 → 309.7，封面 y 339–452.7 → 343–456.3，都是 113 pt 见方，x 位置一致。候选封面有约 4 pt 圆角，参考是直角。封面下标题由粗体变成半粗体，“This Is Laufey” 宽 79.4 → 86 pt，y 464.3 → 468。
   - **Impact**: 并排看封面角变圆了，下面的标题没有参考那么粗。
6. **[Mixed results list] 行下移 5 pt，加号偏大，标题更粗** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:75`)
   - **Evidence**: 四行封面顶 516、580、644、708 → 521、585、649、713，行距一致。加号 16.7 → 20 pt，右缘 376.7 → 373；更多按钮 x 319.3 → 315.7。标题由常规体变成半粗体，“From The Start” 宽 103.6 → 111 pt。副标题颜色 #c4c1c4 → #b3b3b3。候选封面有约 4 pt 圆角。
   - **Impact**: 并排看标题更重、副标题略暗，右侧加号大了一圈。

COUNTS: H=0 M=10 L=6
