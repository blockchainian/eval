## Coverage

对照了 `reference/`、`rendered/` 三屏原图和 `compare/` 的 14 张并排图，所有尺寸用 Pillow/numpy 在 1179x2556 原图上量出，再除以 3 换算成 pt。三屏的画布底色、分区顺序和纵向位置都对得上，各区块起始位置偏差不超过 1.7 pt，没有发现参考图里没有的悬浮条、横幅或抽屉。iOS 状态栏、灵动岛和 Home 指示条不在评审范围内。

| # | 组件 | 结论 |
|---|---|---|
| 1 | Screen 1 layout & canvas | Low：全局字体不是参考字体 |
| 2 | Top bar & avatar | Low：相机图标字形和位置 |
| 3 | Search entry bar | 无差异，条尺寸、圆角、图标、文字范围都在 1 pt 内 |
| 4 | Start browsing grid | Medium：封面图被放大裁切 |
| 5 | Discover something new | Low：底部遮罩偏暗，标签偏高 |
| 6 | Browse all | Medium：封面图变形放大且模糊 |
| 7 | Bottom tab bar | Medium：图标字形和尺寸不对 |
| 8 | Sticky search header & filter chips | Low：输入框、清除按钮、胶囊位置小偏移 |
| 9 | Top artist result row | 无差异，头像、名称、认证标、Follow 按钮偏差都小于 2 pt |
| 10 | Upcoming event row | Low：日期数字偏宽，副标题变长 |
| 11 | Featuring Laufey carousel | 无独立差异，卡片尺寸差 1 pt；标题变宽和截断点变化归到第 1 项的字体问题 |
| 12 | Mixed results list | Low：歌曲缩略图多了圆角，省略号和加号偏大 |
| 13 | Full-bleed artist hero | Low：艺人名偏粗偏宽 |
| 14 | Listener count & action row | Low：省略号、随机播放图标、Follow 按钮 |
| 15 | Artist content tabs | 无独立差异，下划线颜色一致；后三个标签右移 2.3–2.7 pt 来自第 1 项的字体问题 |
| 16 | Popular tracks list | Low：播放数偏宽，分隔点间距偏大 |

## Findings

### High

无。

### Medium

1. **[Start browsing grid] 磁贴封面图被放大裁切** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:111`)
   - **Evidence**: 四张磁贴的封面框旋转角度和参考一致，但框里的图片内容被放大了约 1.5–2 倍。Music 封面底部白色条纹的间距从 4.3–5.7 pt 变成 8.7 pt，人脸和 “TODAY'S TOP” 字样被裁掉；Podcasts 封面的 “GOOD HANG” 只剩 “GOO / HAN”。封面左边缘比参考右移 3.3–3.7 pt（Music 397→407 px，Podcasts 962→973 px）。磁贴本身的位置、尺寸、圆角和底色与参考一致。
   - **Impact**: 四张封面一眼看上去都是局部特写，认不出原封面，和参考的完整小封面差别明显。

2. **[Browse all] 封面图变形放大且模糊，第二行标题行距偏紧** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:113`)
   - **Evidence**: 参考里是一张清晰的方形 “2025” 封面，候选的封面框变成竖长方形，内容被放大到只剩一团模糊的黑黄色块，“2025” 字样读不出来；封面深色区域左边缘比参考左移 4.7 pt（439→425 px），顶部也更靠上。“2025 in / Podcasts” 两行的行距从 22.3 pt 缩到 19.3 pt。标题 “Browse all” 和磁贴顶边都比参考高 1.3 pt。磁贴底部渐隐区略亮，y=2300 px 处参考 (42,35,16)，候选 (54,43,16)。封面内容被放大的根因和 Start browsing 相同，这里另有竖长框造成的变形。
   - **Impact**: 两张年度封面完全认不出，是这一区最显眼的差别。

3. **[Bottom tab bar] 图标字形和尺寸不对，整体偏低** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:36`)
   - **Evidence**: 四个图标里三个字形不同。Home 在参考里是无烟囱的简笔房子，候选是带烟囱、屋檐外伸的房子；Your Library 在参考里是两条竖线加一个斜框，候选是一排书本；选中的 Search 在参考里是带粗环的加重放大镜，候选是普通放大镜。图标尺寸偏大：Home 19.7x20.3→24.7x21.3 pt（宽 +25%），Search 21x20.7→23.7x23.7 pt（+13%），Library 19.7x19.7→24.7x21.7 pt（宽 +25%），Create 21.7→23.7 pt（+9%），加号线宽 2→3.3 pt。图标顶边低 1.3–2.7 pt，底边低 3.7–4.3 pt，文字标签低 1.3–1.7 pt。颜色、四等分布局和渐隐背景与参考一致。三屏共用，只在这里报一次。
   - **Impact**: 底栏在三屏上都能一眼看出图标换了一套，而且更大更粗。

### Low

1. **[Screen 1 layout & canvas] 全局正文字体不是参考字体** (`compare/overview-screen-1.png`, `src/theme/tokens.ts:33`)
   - **Evidence**: 候选全程用系统字体，源码里没有任何 `fontFamily`。字号和行数与参考一致，但字宽不同：磁贴标签宽 7–8%（Music 40.7→43.7 pt），Discover 卡片标签宽 9%（77→84 pt），Featuring 卡片标题宽 11%（“This Is Laufey” 79→87.7 pt），第三张卡的截断点从 “Best Po…” 变成 “Best…”，底栏 “Your Library” 宽 8.5%，“Winter Wonderland” 反而窄 3%（141→137 pt）。第 3 屏加粗的 “Music” 标签宽了 3 pt，后面三个标签因此右移 2.3–2.7 pt。Screen 1 的画布底色 (20,17,21) 和各区位置与参考一致。
   - **Impact**: 要并排看才能发现字形和字距不同，层级和换行都没变。

2. **[Top bar & avatar] 相机图标字形不同且偏左** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:55`)
   - **Evidence**: 候选的相机多了一个闪光灯圆点，机身圆角更大、线条更粗；参考是不带圆点的直角机身。图标左移 2.3 pt（x 1036→1029 px），尺寸 23.7x19.7→24x18.7 pt。头像和 “Search” 标题的位置、尺寸与参考一致。
   - **Impact**: 右上角图标细看不是同一个。

3. **[Discover something new] 卡片底部遮罩偏暗，标签偏高** (`compare/s1-discover.png`, `src/screens/search-home.tsx:78`)
   - **Evidence**: 三张卡片上半部分亮度与参考一致，底部明显更暗：最底一条的平均亮度从 57 / 25 / 30 降到 25 / 12 / 13，标签上方一段从 68 / 23 / 81 降到 49 / 17 / 58。标签文字比参考高 2.7 pt（顶边 1804→1796 px）。卡片底边短 1.7 pt（1880→1875 px）。
   - **Impact**: 卡片下半截比参考发黑，第三张草地图最明显。

4. **[Sticky search header & filter chips] 输入框、清除按钮和胶囊有小偏移** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:155`)
   - **Evidence**: 输入框比参考低 2 pt（y 201–296→207–302 px），宽度 307→305 pt。清除 “X” 左移 6.3 pt，离输入框右边的距离从 11.3 pt 变成 15.3 pt，线条略粗。“Cancel” 左移 2 pt。胶囊从第二个起逐个右移 2–4 pt（最后一个 1052→1064 px）。头部底色、输入框和胶囊的填充色、胶囊高度 26.3 pt 与参考一致。
   - **Impact**: 并排看能发现 “X” 更靠里，其他偏移很小。

5. **[Upcoming event row] 日期数字偏宽，副标题变长** (`compare/s2-artist-event.png`, `src/features/discovery/catalog-row.tsx:46`)
   - **Evidence**: 日期块里的 “12” 宽度从 16 pt 变成 19.3 pt（+20%），两个数字之间明显拉开。副标题 “Event • Madison Square Garden, New York” 长了 9.7 pt（右端 969→997 px），分隔点两侧的空隙更大。右侧加号 16.3→17.3 pt，线条略粗。日期块的尺寸和底色与参考一致。
   - **Impact**: 细看日期数字松散，副标题更长。

6. **[Mixed results list] 歌曲缩略图多了圆角，省略号和加号偏大** (`compare/s2-results-list.png`, `src/screens/search-results.tsx:132`)
   - **Evidence**: 参考里歌曲缩略图是直角，候选的 “From The Start” 和 “Lover Girl” 带约 3 pt 圆角；歌单缩略图圆角 2.3→3.3 pt；专辑缩略图两边都是直角。省略号左移 2.7 pt（958→950 px），圆点 2.3→3 pt。加号 16.3→17.3 pt，线条更粗。各行比参考低 1.3–1.7 pt。
   - **Impact**: 并排看缩略图边角和右侧图标的轻重不一样。

7. **[Full-bleed artist hero] 艺人名偏粗偏宽** (`compare/s3-hero-header.png`, `src/screens/artist-profile.tsx:126`)
   - **Evidence**: “Laufey” 宽度 142→150.7 pt（+6%），字母 L 的竖笔宽 8→9.7 pt（+21%），字顶高 1 pt，下伸部底边高 2 pt。返回箭头低 1 pt，线条略粗。主图内容、裁切和高度与参考逐像素一致。
   - **Impact**: 标题比参考更黑更挤，要并排看才明显。

8. **[Listener count & action row] 省略号、随机播放图标和 Follow 按钮有出入** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:77`)
   - **Evidence**: 省略号圆点 3→4.3 pt，明显更粗。随机播放图标换成粗线实心箭头的字形，左移 4 pt（858→846 px）。Follow 按钮 72x31.7→73.7x33.7 pt，高了 2 pt。整行比参考低 1.7 pt。播放按钮的尺寸 48 pt、绿色 (30,216,96) 和预览缩略图与参考一致。
   - **Impact**: 这一行的线性图标整体比参考重。

9. **[Popular tracks list] 播放数偏宽，分隔点间距偏大** (`compare/s3-popular-tracks.png`, `src/features/discovery/catalog-row.tsx:40`)
   - **Evidence**: 播放数用了等宽数字，“937,554,546” 长了 6.7 pt（72→78.7 pt），“Video • 126,318,780” 长了 14.3 pt（129→143.3 pt），分隔点两侧空隙从 4.3 / 3.7 pt 变成 6 / 7.3 pt。行尾省略号圆点 2.3→3.3 pt。序号、封面、标题的位置和封面圆角与参考一致，各行偏差不超过 1 pt。
   - **Impact**: 副标题一行比参考松散，并排看能发现。

COUNTS: H=0 M=3 L=9

