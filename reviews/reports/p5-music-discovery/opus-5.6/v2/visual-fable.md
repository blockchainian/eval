## Coverage
- 对比了 `reference/` 和 `rendered/` 的三屏原图，以及 `compare/` 下 3 张总览图和 11 张局部对比图。
- 用 Pillow 在 1179×2556 原图上量了各元素的外框位置和尺寸、行带和列带分布、字形高度和笔画宽度、取样颜色、头图亮度剖面，全部除以 3 换算成 pt。
- `src/` 只用来定位对应的样式行。
- 状态栏、灵动岛和 Home 指示条没有计入；三屏都没有多出来的浮动播放条或横幅。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 分区间距偏大，下半屏整体下移** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-screen.tsx:140`)
   - **Evidence**: 画布 `#141115` 和 16 pt 左右边距一致。三个分区标题上方的间距，参考约 20 pt，候选约 32 pt。偏移逐段累加：Start browsing 标题 y 195.3 → 203，卡片 229.7 → 237；Discover 标题 396 → 415，卡片 435 → 449；Browse all 标题 646.7 → 672，卡片 681.7 → 705.3。顶栏和搜索条反而高了约 4 pt：头像顶边 75 → 70.7，搜索条顶边 127 → 123。全屏用的是系统字体，`src/` 里没有任何 `fontFamily`，同样字高下文字比参考宽 5–13%。
   - **Impact**: 屏幕下半部分比参考低 14–24 pt，Browse all 卡片在底栏上方露出的高度明显变少，整屏节奏更松。

2. **[Start browsing grid] 卡片插图被放大并裁掉** (`compare/s1-start-browsing.png`, `src/features/search-home/components/tilted-artwork.tsx:20`)
   - **Evidence**: 卡片 173×66 pt、15 pt 列距、14 pt 行距、四个底色和约 25° 倾角都对得上。插图内容放大了约 1.5 倍：Podcasts 封面上的字母高度，参考约 6.7 pt，候选约 10 pt。参考能看到整张封面，候选只剩 “GOO / HAN” 一角，画面发糊。标签左内距参考 10 pt，候选 13.3 pt；标签更宽，Music 40.7 → 44 pt，Podcasts 65 → 70 pt。
   - **Impact**: 四张卡右下角的封面看起来像被放大截断的色块，认不出完整封面。

3. **[Discover something new] 标签换行，底部遮罩过重** (`compare/s1-discover.png`, `src/features/search-home/components/discover-card.tsx:57`)
   - **Evidence**: 卡片 109.7×190 pt、16 pt 间距，和参考的 110×191 pt 基本一致。“Music for you” 在参考里是一行，宽 77.3 pt；候选折成两行，占 30.3 pt 高。标签字形更宽：`#avoidant` 61 → 67.3 pt，`#sad girl` 52 → 58.7 pt。标签左、下内距参考都是 14 pt，候选是 10.7 和 10.3 pt。底部遮罩更黑：距底边 2 pt 处的平均亮度，参考 22–51，候选 5–12。
   - **Impact**: 第一张卡的标题多出一行，三张卡的标题基线不再对齐，卡片底部明显更暗。

4. **[Browse all] 标题不换行，插图裁切不同** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/components/browse-all-card.tsx:41`)
   - **Evidence**: 卡宽 173 pt、15 pt 列距、顶部渐变色 `#8D7004` 和 `#5F7E0A` 与参考的 `#8F7601`、`#618208` 接近。“2025 in Podcasts” 在参考里折成两行，第一行 “2025 in” 宽 52.7 pt；候选是一行，宽 132.7 pt。标签字高 11 → 12.3 pt，“2025 in Music” 宽 98 → 107 pt，左内距 10.5 → 13 pt。参考的倾斜插图从卡顶下方约 21 pt 开始，能看清 “2025” 字样；候选从约 33 pt 开始，只露出放大的局部，看不出 “2025”。
   - **Impact**: 右侧卡片的标题排版和参考不一样，两张卡的 2025 插图都认不出来。

5. **[Bottom tab bar] 图标样式和参考不一致，文字偏上** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:41`)
   - **Evidence**: 四个标签等距，位置和参考一致。Home 参考是简单的描边房子，候选带烟囱和实心门；选中的 Search 参考是圆环加实心圆心，候选是普通加粗放大镜；Your Library 参考是两条竖线加一条斜放的描边条，候选是一排书。图标更小：高 17.7–19.3 pt，参考 20–22 pt；Create 加号 18.7 pt，参考 22 pt。标签 y 801.3–809，参考 806–814，高了约 4.7 pt；图标到文字的间距 7.3 pt，参考 9.7 pt。未选中颜色 `#B3B3B3`，参考约 `#C9C6C9`；同一个颜色值 `src/theme/tokens.ts:14` 也让第二、三屏的所有次要文字比参考的约 `#C2BFC2` 更暗。
   - **Impact**: 三屏底栏有三个图标一眼就能看出不是同一套，未选中项更灰。

6. **[Sticky search header & filter chips] 搜索框多了放大镜，筛选条偏上偏窄** (`compare/s2-header-chips.png`, `src/features/search-results/components/search-header.tsx:49`)
   - **Evidence**: 面板 `#211E21`、底边 y 155、搜索框 32 pt 高、颜色 `#373438`、筛选条 32 pt 高和 8 pt 间距都一致。搜索框里多了一个 12.7×13.3 pt 的放大镜，参考没有；`laufey` 起点从 x 28.7 移到 51.7。搜索框宽 307.3 → 300.7 pt。清除按钮参考是 `#C2BFC2` 细线，候选是纯白粗线，x 299.7 → 292.7。`Cancel` 宽 38 → 46.3 pt，字高 9.7 → 11 pt。筛选条 y 115–147 → 111–143，高了 4 pt。筛选条更窄：Songs 69 → 63，Artists 71.3 → 65.3，Albums 77.7 → 70.7，Playlists 80.3 → 75.7 pt，左右内距 16.7 → 12.7 pt，文字更粗。因此 `Profiles` 在候选里完整显示，起点 x 322.7；参考在 x 345.7 起被屏幕边缘截成 “Profil”。
   - **Impact**: 搜索框多出一个图标，输入文字右移 23 pt，筛选条一行的右端露出内容和参考不同。

7. **[Featuring Laufey carousel] 封面说明文字由粗体变成常规体** (`compare/s2-featuring.png`, `src/features/search-results/components/featuring-carousel.tsx:68`)
   - **Evidence**: 封面 114×114 pt、14 pt 间距、两行截断都对。说明文字参考是粗体，笔画约 2.0 pt；候选是常规体，约 1.33 pt。两行行距 18 → 15.7 pt。标题 y 307.3 → 311，封面 y 338–453 → 345–459，低了约 7 pt。
   - **Impact**: 三个封面下的标题明显变细变弱，层级和参考不同；这一段连同下面的列表整体下移几个点。

8. **[Full-bleed artist hero] 返回箭头偏低偏粗，头图压得太暗** (`compare/s3-hero-header.png`, `src/features/artist-profile/components/artist-hero.tsx:53`)
   - **Evidence**: 头图满宽并延伸到状态栏下，取景一致。返回箭头参考 8.3×15.3 pt、笔画 2 pt、x 26.7、y 60.3–75.7；候选 11.7×19.7 pt、笔画 4 pt、x 20.7、y 71–90.7，中心低了约 13 pt，见 `src/features/artist-profile/artist-profile-screen.tsx:64`。渐变更重：左侧人像区域 y 180–280 的平均亮度是参考的 56–82%。参考的照片一直保留到 y 318 的硬边，y 317 处仍是 `#1E0909`；候选在 y 305 前就完全融成 `#111111`，没有下边缘。标题 `Laufey` 宽 142.3 → 157 pt，大写字高 34 → 36.7 pt。
   - **Impact**: 人像下半部分的脸被压暗，头图和正文之间没有分界；返回箭头更大更粗，位置明显偏下。

9. **[Listener count & action row] 左侧按钮组挤在一起，更多按钮变灰** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/components/artist-action-row.tsx:113`)
   - **Evidence**: 预览缩略图 32×40 pt、Follow 72×32 pt、播放键 49 pt 和 `#1ED860` 都一致。Follow 的 x 72–144.3 → 64–136，左移 8 pt；`•••` 的 x 171.3–189.3 → 153.7–172，左移 17.6 pt，颜色从 `#FFFFFF` 变成 `#B3B3B3`。随机播放图标 23×20 → 21.7×17 pt，参考是细线交叉箭头，候选是粗线实心箭头。听众数文字 y 330.3 → 325.3，高了 5 pt，宽 140 → 149.7 pt。缩略图边框 `#A8A8A8` → `#8A868E`。
   - **Impact**: 左边三个控件间距比参考紧，更多按钮不再是白色，随机播放图标换了样子。

10. **[Artist content tabs] 标签行下移约 14 pt，下划线偏粗** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/components/artist-tab-strip.tsx:60`)
    - **Evidence**: 四个标签的横向位置和参考相差不到 3 pt，选中项粗体白字加绿色下划线的结构一致。标签文字 y 415–427 → 429–441，下划线 y 438–440 → 452.3–455.3。操作行到标签的间距 13.4 → 29.6 pt。下划线厚 2.0 → 3.0 pt，两端变成圆角。标签字高 11.3 → 10.7 pt。它把下面的 Popular 区一起推低约 16 pt：标题 y 464.7 → 480，第一行 499.7 → 515.7。
    - **Impact**: 操作行和标签之间多出一截空白，首屏第 5 首歌被底栏遮住得更多。

### Low
1. **[Top bar & avatar] 相机图标偏小偏右，标题略右移** (`compare/s1-header-search.png`, `src/features/search-home/components/search-home-top-bar.tsx:30`)
   - **Evidence**: 头像 33×33 pt、`#1AE68E`、标题字高 17.3 pt 都对得上。相机图标 24.3×20 → 20×15.7 pt，线条更细，多了一个闪光灯小点，右边缘 x 369.3 → 375。标题起点 x 57 → 62，头像到标题的间距 9 → 13 pt。头像里的 `A` 参考是 11.3×12.7 pt 的细体，候选是 10×11.3 pt 的半粗体。
   - **Impact**: 并排看才会发现相机更小更靠边，标题和头像之间略松。

2. **[Search entry bar] 放大镜偏小，占位文字不是纯黑** (`compare/s1-header-search.png`, `src/features/search-home/components/search-entry-bar.tsx:49`)
   - **Evidence**: 搜索条 361×48 pt、白底和圆角一致。放大镜 21.7×21 → 17.7×18 pt，线条更粗，左边缘 x 33 → 30。占位文字参考是 `#000000`，候选是 `#373438`。
   - **Impact**: 图标更小更重，占位文字比参考淡一档。

3. **[Top artist result row] 名字加粗，认证徽章偏大** (`compare/s2-artist-event.png`, `src/features/search-results/components/top-artist-row.tsx:91`)
   - **Evidence**: 头像 48 pt、行位置 y 171–219、Follow 73×35 pt 都和参考一致。`Laufey` 的笔画 1.67 → 2.33 pt，宽 47.3 → 50.7 pt；参考图里它和下一行的活动标题同样粗细。徽章 10×10.3 → 13.7×13.7 pt。
   - **Impact**: 艺人名比参考更重，蓝色徽章大一圈。

4. **[Upcoming event row] 日历块文字和加号按钮比例不同** (`compare/s2-artist-event.png`, `src/components/catalog/event-row.tsx:71`)
   - **Evidence**: 日历块 48×48 pt、`#211E21`、圆角和行位置一致。`Dec` 参考是粗体，宽 16.7 pt，笔画 1.67 pt；候选是常规体，宽 19.3 pt，笔画 1.33 pt。`12` 16.3×12.7 → 21×13.7 pt。加号圆圈直径 16.7 → 20 pt，x 360–376.7 → 355–375。副标题宽 246 → 255.7 pt，圆点两侧空隙更大。
   - **Impact**: 日期块里月份变轻、日期变宽，右侧加号大一圈。

5. **[Mixed results list] 右侧图标偏大偏左，标题略粗** (`compare/s2-results-list.png`, `src/features/search-results/components/search-result-row.tsx:54`)
   - **Evidence**: 行距 64 pt、封面 48 pt、标题和副标题的起点 x 76–77 都一致；歌曲行有 `•••` 和加号、专辑和歌单行只有加号，也对。`•••` 的 x 319.3–335.3 → 312.7–329.3，左移 6.6 pt。加号圆圈 16.7 → 20 pt。标题笔画 1.67 → 2.0 pt，`From The Start` 宽 104.3 → 109.3 pt。
   - **Impact**: 并排看时右侧两枚图标更大、位置更靠左，标题稍重。

6. **[Popular tracks list] 行内内容右移 6 pt，序号和播放数排版不同** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/components/popular-track-row.tsx:96`)
   - **Evidence**: 行距 64 pt、封面 48 pt、第 3 行的视频图标和 `Video •` 前缀、底部渐隐都和参考一致。封面 x 41.7–90.3 → 48–96，标题起点 x 103.3 → 109.3，`•••` x 352–370 → 358.7–375.3，都右移约 6 pt。`•••` 颜色 `#878787` → `#B3B3B3`，更亮。序号字高 9.3 → 10.7 pt，更粗。标题到播放数的行距 24.7 → 21 pt。播放数更宽：第 1 行 72.3 → 79 pt，第 3 行 129.3 → 145.7 pt。
   - **Impact**: 并排看时每行内容整体靠右，两行文字更挤，右侧的点更显眼。

COUNTS: H=0 M=10 L=6
