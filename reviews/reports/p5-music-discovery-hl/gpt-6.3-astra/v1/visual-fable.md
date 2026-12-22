## Coverage

对照 `reference/`、`rendered/` 三屏原图和 `compare/` 的 14 张对比图，逐个组件看过并用 Pillow/numpy 量过，数值都是 iOS pt，写法是“候选 vs 参考”。三屏的深色主题、画布色、整体结构和纵向节奏都对得上，没有多出来的悬浮条、横幅之类的东西。

| # | 组件 | 结论 |
|---|---|---|
| 1 | Screen 1 layout & canvas | Low |
| 2 | Top bar & avatar | Low |
| 3 | Search entry bar | 无发现，白底条 361×48pt、圆角、图标和占位文字位置差都不到 2pt |
| 4 | Start browsing grid | Medium |
| 5 | Discover something new | Low |
| 6 | Browse all | Medium |
| 7 | Bottom tab bar | Medium，三屏共用只计一次 |
| 8 | Sticky search header & filter chips | 无发现，头部底色 #211e21、高 155pt、输入框 32pt、胶囊 32pt 都一致，最大偏差约 2.5pt |
| 9 | Top artist result row | Low |
| 10 | Upcoming event row | Low |
| 11 | Featuring Laufey carousel | 无发现，封面 112.7 vs 114.0pt、间距和标题位置差不到 2pt，截断点差异归到全局字体 |
| 12 | Mixed results list | Low |
| 13 | Full-bleed artist hero | 无发现，头图裁切和渐变逐段亮度一致，名字 142.7×42.3 vs 142.3×43.7pt，返回箭头低 1.7pt |
| 14 | Listener count & action row | Low |
| 15 | Artist content tabs | 无发现，四个标签位置差不到 1.7pt，下划线 44×2pt 一致 |
| 16 | Popular tracks list | Low |

按规则排除的内容：状态栏时间和信号图标、候选截图里的灵动岛黑条、底部 Home 指示条、fixture 文案、视口以下内容。

## Findings

### High

无。

### Medium

1. **[Start browsing grid] 分类卡片的封面图被放大约 1.4–1.5 倍，内容被裁掉** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:25`)
   - **Evidence**: 卡片本身对得上，两行都是 y 231.3–295.3 和 311.3–375.3pt，宽 172.7pt，四个底色和参考差不超过 2 级。封面框的位置和倾角也接近，Music 封面最左点 x 133.7 vs 132.3pt，左缘倾角 24.0° vs 25.5°。问题在框里的图：拿参考封面局部去候选里做模板匹配，最佳缩放是 Music 1.4 倍、Podcasts 1.5 倍、Audiobooks 1.4 倍，相关系数 0.89–0.98，对照用的 Discover 卡片是 1.0 倍。参考里能看全的封面，包括左上角标、"TODAY'S TOP HITS" 字样和完整的 "GOOD HANG"，候选里只剩放大的一块，"GOOD HANG" 变成 "GOO / HAN"，而且发糊。卡片标题偏宽属于全局字体，记在 Low 1。
   - **Impact**: 四张卡片的封面一眼就能看出裁切不对，封面认不全。

2. **[Browse all] 年度卡片的封面框偏大，往左多伸出约 13pt** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:143`)
   - **Evidence**: 封面深色区域最左点，2025 in Music 是 x 129.0 vs 142.3pt，2025 in Podcasts 是 317.7 vs 330.7pt，两张都左移 13pt。封面顶点 y 702.7 vs 708.0pt，高了 5pt，顶点 x 153.0 vs 165.7pt。封面里的数字也大一圈，"0" 字内孔的横向暗区约 16.7 vs 10.3pt，参考能看到竖排的整串 "2025"，候选只露出顶上一两个数字。卡片顶边 684.0 vs 682.3pt，低 1.7pt。图像放大裁切和 Start browsing 是同一个原因，已在上一条计。
   - **Impact**: 封面占掉卡片更大一块并压近标题，年度封面的识别度明显下降。

3. **[Bottom tab bar] 四个标签里有三个图标字形不对** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:47`)
   - **Evidence**: Home 在参考里是没有烟囱的单线房屋轮廓，20.0×20.7pt，候选是带烟囱和门的房子，22.7×19.3pt。Search 选中态在参考里是粗环加实心镜片，候选是普通空心放大镜，尺寸 21.7×21.7 vs 21.3×21.0pt。Your Library 在参考里是三条竖条且最后一条斜放，20.0×20.0pt，候选是一排书本，22.3×19.7pt。Create 一致。图标和文字的位置都在 1.5pt 以内，文字宽度差 1–3pt，底部渐变遮罩一致。未选中颜色 #b3b3b3 vs 约 #c2c2c4，归到全局次级灰，记在 Low 1。对应代码在 `_layout.tsx` 第 47、56、65 行。
   - **Impact**: 标签栏三屏都在，图标形状不对在每一屏都看得出来，选中态也少了加粗实心的强调。

### Low

1. **[Screen 1 layout & canvas] 全局字体和次级灰色跟参考有偏差** (`compare/overview-screen-1.png`, `src/theme/tokens.ts:7`)
   - **Evidence**: 画布色 #141115 一致，各分区纵向位置差不到 1pt。候选全用系统字体，`src` 里没有任何 `fontFamily`，参考是另一套字体，字形不同，同字号下普遍偏宽：卡片标题 "Music" 44.0 vs 41.0pt、"Podcasts" 70.0 vs 65.3pt、"Live Events" 85.7 vs 81.7pt、"2025 in Music" 107.0 vs 100.3pt，标签栏 "Your Library" 62.3 vs 59.0pt。第二屏轮播第三个标题的截断点也因此从 "Best Po…" 变成 "Best P…"。次级文字和图标统一是 #b3b3b3，参考实测在 #bdbdbd 到 #c4c4c4 之间，比如副标题 #c1bec1、听众数 #c2c2c2，候选整体暗约 6%。
   - **Impact**: 三屏所有文字的字形和字宽都有细微差别，次级信息略暗，要并排才看得出。

2. **[Top bar & avatar] 相机图标字形和大小不同** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:45`)
   - **Evidence**: 候选相机 23.3×18.3pt，线条更细，右上角多一个闪光点。参考 24.0×20.0pt，粗线，没有闪光点。标题 "Search" 宽 73.3 vs 71.0pt。头像 32pt 圆和位置一致。
   - **Impact**: 右上角图标显得更小更轻。

3. **[Discover something new] 卡片底部压得更暗，标题略低** (`compare/s1-discover.png`, `src/screens/search-home.tsx:70`)
   - **Evidence**: 三张卡片几何一致，都是约 110×191pt，起点 x 16.0 / 141.7 / 267.3pt。卡片下半段更暗，y 约 600pt 处平均亮度第二张 14 vs 31、第三张 34 vs 63，y 约 580pt 处第三张 65 vs 86。标题底边 615.0 vs 613.0pt，低约 2pt，"Music for you" 宽 81.3 vs 77.3pt。左上圆角顶行内缩 4.3 vs 3.0pt，圆角略大。
   - **Impact**: 图片下半截细节被压暗，文字位置和参考有一点错位。

4. **[Top artist result row] Follow 按钮矮 2pt，描边更细** (`compare/s2-artist-event.png`, `src/components/library-controls.tsx:100`)
   - **Evidence**: 按钮 72.0×32.0 vs 72.3×34.0pt，描边 0.67 vs 1.0pt，看着更细更淡。第三屏的同一个按钮高度一致，都是 32pt，描边同样是 0.67 vs 1.0pt，只在这里计一次。头像 48pt、名称、认证徽章的位置差不到 1pt。
   - **Impact**: 按钮存在感比参考弱一点。

5. **[Upcoming event row] 日期块里的字偏大、偏高** (`compare/s2-artist-event.png`, `src/features/search/search-items.tsx:113`)
   - **Evidence**: "Dec" 宽 18.0 vs 16.3pt，顶边 244.7 vs 246.3pt。"12" 宽 18.0 vs 16.0pt，顶边 258.3 vs 259.7pt。日期块 48×48pt 和底色 #211e21 一致。右侧加号左移 1.3pt。
   - **Impact**: 日期文字在块里更满，整体上移约 1.5pt。

6. **[Mixed results list] 封面缩略图多了圆角** (`compare/s2-results-list.png`, `src/features/search/search-items.tsx:108`)
   - **Evidence**: 参考的缩略图是直角，左上角逐行内缩都是 0。候选是圆角，顶行内缩 3.3pt，圆弧延续约 3.7pt。行尾 "⋯" 在 x 317.7–332.7 vs 319.3–335.3pt，左移约 2pt，窄 1pt。各行整体低 0.7–1.4pt。缩略图 48pt、标题和副标题位置一致。
   - **Impact**: 列表封面的边角形状和参考不同，并排能看出来。

7. **[Listener count & action row] 随机播放图标偏扁，字形不同** (`compare/s3-actions-tabs.png`, `src/features/artist/artist-header.tsx:60`)
   - **Evidence**: 随机图标 21.7×17.0 vs 22.7×20.0pt，矮 15%，箭头形状不一样。听众数文字宽 144.7 vs 140.0pt。"⋯" 宽 16.7 vs 18.0pt。预览缩略图 32×40pt、播放按钮 48pt 和颜色 #1ed760、各元素位置都一致。
   - **Impact**: 随机播放图标看着更小更平。

8. **[Popular tracks list] 播放量数字字距偏宽，视频图标偏小** (`compare/s3-popular-tracks.png`, `src/features/artist/artist-row.tsx:95`)
   - **Evidence**: 四行播放量文字宽度分别是 79.0 vs 72.3pt、76.3 vs 64.7pt、143.7 vs 129.3pt、79.0 vs 74.7pt，宽 6%–18%，字高一样，是等宽数字和圆点两侧空格造成的。视频图标 10.7×8.3 vs 12.0×10.7pt。行尾 "⋯" 宽 15.0pt 在 x 357.7–372.7，参考宽 18.0pt 在 x 352.0–370.0。各行低 1.0–1.4pt。序号、48pt 圆角封面和标题一致。
   - **Impact**: 第二行信息显得更松散，行尾菜单点更小更靠右。

COUNTS: H=0 M=3 L=8
