## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张全屏图（1179×2556 px，按 ÷3 换算为 pt），并逐张查看了 `compare/` 下的 3 张 overview 和 11 张局部对比图。
- 用 Pillow + numpy 在 `.scratch/` 里测量了：三屏的纵向分段节奏；Screen 1 的头像、标题、相机图标、搜索栏、三个标题、Start browsing 四张卡、Discover 三张卡、Browse all 两张卡的边界框、圆角和取色；Screen 2 的顶部面板分界、搜索框、Cancel、筛选胶囊、艺人行、活动行、Featuring 封面和标题、四行结果的封面/文字/图标；Screen 3 的 hero 高度和像素差、返回箭头、大标题、听众数、操作行各控件、标签页和下划线、Popular 四行；三屏底部标签栏的图标、文字和渐变遮罩取色。
- 卡片插图的缩放倍数用模板匹配估算；封面圆角用四角对角线缺口估算。
- 以下组件测量后差异都在 2 pt 以内，未列入 Findings：Search entry bar、Discover something new 的卡片几何和遮罩、Sticky search header & filter chips、Top artist result row、Upcoming event row、Featuring Laufey carousel 的封面几何、Full-bleed artist hero、Artist content tabs。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 卡片插图被放大约 1.4 倍且发糊，缺少投影** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:41`, `src/screens/search-home.tsx:197`)
   - **Evidence**: 插图倾斜块的几何一致：两边左下角都在 x≈132 pt，倾角约 25°。块内画面不一致：Audiobooks 插图做模板匹配，候选在 1.4× 处相关系数 0.95，1.0× 处只有 0.69。参考能看到整张封面，包括左上角 Spotify 标、Music 的 `TODAY'S TOP HITS` 字样、Podcasts 的完整 `GOOD HANG`；候选只剩封面中间一块，`GOOD HANG` 被右边缘截断，画面明显模糊。参考的插图块带柔和投影，候选没有。卡片本体一致：候选 172.7×64 pt，参考实体 172.7×64.3 pt、连同柔边约 173.7×66 pt；底色 `#DC158F`、`#006553`、`#1E3468`、`#8700E9` 对参考 `#DC158F`、`#026453`、`#1E3468`、`#8500EA`。
   - **Impact**: 四张分类卡右下角的封面看起来是放大后的模糊局部，认不出原封面，和参考里清晰完整的小封面明显不同。

2. **[Browse all] 卡片插图块的形状和位置不对** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:196`)
   - **Evidence**: 参考的插图是一条竖长的倾斜块：左边缘从约 (161, 702) pt 一路斜到约 (132, 767) pt，可见长度已超过 72 pt，并继续延伸到卡片底部约 788 pt，被底栏渐变盖住。候选是约 59 pt 的正方形块：左边缘从约 (154, 702) 到 (127, 754) pt，左下角在 y≈754 pt 完整露出，底边在 y≈779 pt 碰到卡片右缘，下方露出一段纯色卡面。块内画面同样被放大约 1.4 倍，参考里竖排的 `2025` 字样在候选里只剩一个局部，根因同 Start browsing。卡片本体一致：宽 172.7 对 173 pt，顶色 `#8F7204`/`#61800A` 对 `#8F770E`/`#64810C`，标题位置和换行相同。
   - **Impact**: 两张 2025 卡右侧的插图轮廓从“贴底的竖长封面”变成“悬在中间的小方块”，一眼能看出构图不同。

### Low
1. **[Screen 1 layout & canvas] 全局字体是系统字体，不是参考字体** (`compare/s1-header-search.png`, `compare/s2-artist-event.png`, `src/theme/tokens.ts:33`)
   - **Evidence**: 画布 `#141115`、左右 16 pt 边距、各区块顶边都和参考一致，差值不超过 1 pt，也没有多出的浮层。全部文字的字形和参考不同，`y`、`g`、`t`、`a` 最明显，字号和字高一致，字宽普遍偏宽：分类卡标题 `Music` 41→44 pt、`Podcasts` 65→70 pt、`Live Events` 81.7→85.7 pt；Discover 的 `Music for you` 77.3→84.3 pt；Screen 2 副标题 `Event • Madison Square Garden, New York` 246→255.7 pt，圆点两侧间隙约 4→6 pt；`Song • Laufey` 79.7→84 pt；Featuring 第三个标题第二行截断成 `presents Best P…`，参考是 `presents Best Po…`；Screen 3 听众数 140→144.7 pt。源码里没有设置 `fontFamily`。
   - **Impact**: 并排看时文字气质不同，带圆点的副标题更松散，个别截断位置差一个字母。

2. **[Top bar & avatar] 相机图标偏小、线条偏细、字形不同** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:67`)
   - **Evidence**: 参考 24×20 pt，x 345.3–369.3、y 81–101，线宽约 2 pt，机顶是平顶取景器凸起；候选 20×15.7 pt，x 347–367、y 83.3–99，线宽约 1.3 pt，右上角多一个闪光灯圆点。头像 32×32 pt、`#1BE68F` 对 `#1AE68E`，标题宽 71 对 73.3 pt、字高同为 17.7 pt，均一致。
   - **Impact**: 右上角相机图标显得更小更轻。

3. **[Bottom tab bar] 图标字形不同，底部渐变遮罩偏淡** (`compare/s1-browse-all-tabs.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:32`, `src/app/(tabs)/_layout.tsx:44`, `src/app/(tabs)/_layout.tsx:53`)
   - **Evidence**: Home：参考是不带烟囱的描边房子，20×20.7 pt，y 775.7–796.3；候选带烟囱和实心门，20.7×18.7 pt，y 778–796.7。Search 选中态：参考是圆环内套实心圆加细手柄，21.3×21 pt；候选是普通加粗放大镜，20.3×20.3 pt。Your Library：参考第三根竖条顶部是斜切的，候选是规则矩形。Create：加号 22×22→19.3×19.3 pt，线条更粗。未选中颜色约 `#BFBFC1`→`#B3B3B3`。四个标签的横向位置、文字高度和基线一致，没有多出的迷你播放条。遮罩偏淡：Screen 1 的 Browse all 卡在 y=770 pt 处参考 `#251F11`、候选 `#352B10`，y=780 pt 处 `#1D1914` 对 `#272013`；Screen 3 第 5 行标题透出的最高亮度 69 对 100，Screen 2 为 41.7 对 52.3，满值 255。
   - **Impact**: 三屏底栏的 Home 和 Search 图标轮廓与参考不同，底栏后面透出的内容略亮。

4. **[Mixed results list] 歌曲和专辑封面多了圆角，加号图标略小** (`compare/s2-results-list.png`, `src/screens/search-matches.tsx:111`, `src/components/controls.tsx:78`)
   - **Evidence**: 参考里歌曲行和专辑行的封面圆角约 0–1 pt，只有歌单行约 3–4 pt；候选四行都是约 3–4 pt。右侧 `⊕` 直径 16.7→15 pt，线条更细。行高、封面 48×48 pt、标题和副标题位置都在 1 pt 以内，`•••` 位置一致。
   - **Impact**: 并排看时歌曲和专辑封面的四角更圆，加号更轻。

5. **[Listener count & action row] 随机播放图标偏小，更多按钮的三点更挤** (`compare/s3-actions-tabs.png`, `src/screens/artist-header.tsx:67`, `src/screens/artist-header.tsx:78`, `src/screens/artist-header.tsx:134`)
   - **Evidence**: 随机播放图标 22.7×20 pt→18.3×14.3 pt，x 286–308.7→288–306.3；参考是开口箭头，候选是实心箭头，颜色 `#C4C4C4`→`#B3B3B3`。`•••` 总宽 18→15 pt，点距 7.5→6 pt。听众数文字颜色 `#C2C2C2`→`#B3B3B3`。预览缩略图 32×40 pt、Follow 72.3×32 对 72×33 pt、播放按钮 48×48 pt `#1ED860` 均一致。
   - **Impact**: 播放按钮左边的随机播放图标明显小一号，三点更紧，灰字略暗。

6. **[Popular tracks list] 播放次数用等宽数字后变宽，视频图标偏小，三点更挤** (`compare/s3-popular-tracks.png`, `src/screens/artist-track.tsx:45`, `src/screens/artist-track.tsx:61`, `src/screens/artist-track.tsx:86`)
   - **Evidence**: 参考的数字是比例宽度，`1` 宽 3.3 pt、其他数字约 6.3 pt；候选每位数字等宽。次数文字宽度：第 1 行 72.3→79 pt，第 2 行 64.7→76.3 pt，第 4 行 74.6→79 pt；第 3 行整行右端 231.3→245.7 pt。视频图标宽 12→10 pt。右侧 `•••` 总宽 18→15 pt。排名、封面 48×48 pt、标题和 64 pt 行距一致。
   - **Impact**: 并排看时灰色播放次数更长更松，第 3 行的 `Video •` 前缀整体右移。

COUNTS: H=0 M=2 L=6
