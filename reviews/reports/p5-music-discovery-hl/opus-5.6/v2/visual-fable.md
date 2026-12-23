## Coverage
- 对比了 `reference/` 和 `rendered/` 的三张整屏图，以及 `compare/` 下全部 14 张对比图：3 张 overview，加上 s1 的 4 张、s2 的 4 张、s3 的 3 张局部图。
- 用 Pillow 脚本在 1179×2556 原图上逐组件测量，结果都换算成 iOS pt：各元素的边界框位置和宽高、卡片与封面的圆角轮廓、倾斜封面的边缘走向和角点、填充色与文字色取样、分区域的平均亮度和 95 分位亮度。
- 16 个组件全部量过。画布色、16 pt 边距、各区块纵向位置、顶部栏、搜索栏、Discover 卡片、第二屏头部与筛选条、艺人行、活动行、Featuring 轮播、第三屏头图和标签页，与参考的偏差都在 2 pt 以内，不单列。
- 状态栏、灵动岛和 Home 指示条按规则排除。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 倾斜封面被放大并裁掉** (`compare/s1-start-browsing.png`, `src/features/discover/browse-category-grid.tsx:43`)
   - **Evidence**: 参考图 Music 卡的封面可见边长约 56 pt，顶角落在卡片内 y≈231 pt，四角有圆角和柔和阴影，能看到封面左上角的标志和完整人脸。候选图封面按 64 pt 渲染，大约 14%；顶角伸出卡片上沿被裁掉，左角在 x=135.0 pt，参考是 132.7 pt；没有阴影。封面内容被放大且发虚，四张卡都只露出封面中间一块：Music 的人脸、Podcasts 的 `GOOD HANG` 字样、Live Events 的人物都被切掉。倾斜角两边一致，约 25°。卡片的位置、172.7×64 pt 尺寸、四种底色、圆角和标题位置与参考的偏差在 1 pt 内。
   - **Impact**: 四张分类卡右下角的封面看起来是放大的模糊局部，认不出原封面，这一块和参考一眼就能看出不同。

2. **[Browse all] `2025` 封面裁切过紧且偏小偏暗** (`compare/s1-browse-all-tabs.png`, `src/features/discover/browse-category-grid.tsx:66`)
   - **Evidence**: 参考图封面可见边长约 68 pt，顶角在 x=162.2、y=701.9 pt，能看到整排 `2025` 和下方条纹。候选图可见边长约 60 pt，小约 12%；顶角在 x=160.6、y=706.3 pt，低约 4 pt；内容被放大到只剩两个数字。封面区域 x 140–189、y 700–760 pt 的 95 分位亮度是 110，参考是 162；最亮像素 #B8A669，参考是 #E9E2A3。候选卡片是纯色填充，向下变暗全靠底部栏的渐变遮罩，封面也跟着被压暗；参考图的封面浮在卡片渐变之上，保持明亮。卡片宽度、15 pt 列距、圆角、顶部色 #8F7204 与 #61800A、标题位置和换行都与参考一致。
   - **Impact**: 两张高卡片上的 `2025` 图案变成一块偏暗的局部特写，认不出年份字样。

### Low
1. **[Screen 1 layout & canvas] 全局字体不是参考字体** (`compare/s1-header-search.png`, `src/theme/tokens.ts:41`)
   - **Evidence**: 候选没有指定字体，三屏都用系统字体，`g`、`y`、`t`、`a` 等字形与参考不同。同一段文字的宽度随之变化，候选对参考分别是：`Start browsing` 125.0 对 130.3 pt，`Discover something new` 209.7 对 217.0 pt，`Browse all` 85.0 对 88.0 pt，搜索占位文字 211.3 对 217.3 pt，`Featuring Laufey` 143.0 对 148.3 pt，`Popular` 65.0 对 67.3 pt；第三屏大标题 `Laufey` 宽 145.7 对 142.3 pt，字高 41.7 对 43.7 pt。换行、字号层级和基线位置没有变化。
   - **Impact**: 并排看时文字的字形和疏密不同，标题普遍窄 3%–4%。

2. **[Bottom tab bar] 渐变遮罩起点偏高，压暗了栏上方的内容** (`compare/s2-results-list.png`, `src/components/navigation/tab-bar-backdrop.tsx:7`)
   - **Evidence**: 第二屏第 4 行歌单封面在 y 708–756 pt，候选与参考的平均亮度之比从顶部的 0.93 一路降到底部的 0.47，y 748–752 pt 处是 47 对 87；标题 `Best Laufey songs` 最亮像素 #D7D6D7，参考是 #F3F0F3。第三屏第 4 行封面在 y 692–740 pt，y 704 pt 以上两边亮度相同，往下逐渐变暗，y 732 pt 处是 63 对 91。离底部更远的第 3 行封面两边亮度完全一致。四个标签的图标高 22 pt，位置、字号、选中态白色与参考的偏差在 2 pt 内，没有多出的迷你播放条。
   - **Impact**: 紧贴底部栏上方那一行的封面在候选图里下半截发灰，参考图里还是全亮。

3. **[Mixed results list] 歌曲行封面多了圆角** (`compare/s2-results-list.png`, `src/features/search/search-result-row.tsx:32`)
   - **Evidence**: 参考图 `From The Start` 和 `Lover Girl` 的 48×48 pt 封面是直角。候选图这两行封面四角有约 3–4 pt 圆角，`Lover Girl` 左上角第一行像素从 x=19.3 pt 才开始，参考从 x=16.0 pt 开始。副标题分隔点两侧空隙略宽，`Song • Laufey` 宽 81.3 对 79.7 pt。64 pt 行距、封面位置、标题与副标题位置、`•••` 和 `⊕` 的位置与大小都和参考一致，偏差在 1 pt 内。
   - **Impact**: 放大并排看，歌曲封面的边角比参考更圆。

4. **[Listener count & action row] Follow 胶囊和随机播放图标略大** (`compare/s3-actions-tabs.png`, `src/features/artist/artist-action-bar.tsx:84`)
   - **Evidence**: `Follow` 胶囊 74.3×33 pt，参考 72.3×32 pt；右侧 `•••` 因此右移 2.3 pt，起点 x 173.7 对 171.3 pt。随机播放图标 23.7×22 pt，参考 23×20 pt，顶边高出 2.3 pt。播放三角 13.3×15.3 pt，参考 14.7×16.7 pt。听众数文字、32×40 pt 预览缩略图及其边框、48 pt 绿色播放按钮的位置、大小和颜色与参考一致。
   - **Impact**: 并排看时操作行中间的元素有约 2 pt 的大小和位置出入。

5. **[Popular tracks list] 行尾 `•••` 偏亮，播放数排得偏宽** (`compare/s3-popular-tracks.png`, `src/features/artist/popular-track-row.tsx:65`)
   - **Evidence**: 行尾 `•••` 候选是 #B3B3B3，参考约 #7F7F7F，比播放数文字更暗。播放数的数字间距更宽：第 1 行宽 77.0 对 72.3 pt，第 2 行 74.3 对 64.7 pt。第 3 行 `Video •` 后的空隙 7.3 对 3.3 pt，整行右端在 x 242.7 pt，参考是 231.7 pt。64 pt 行距、序号、48 pt 封面及圆角、标题位置和视频图标与参考一致。
   - **Impact**: 并排看时右侧三点更抢眼，第二行数字更松散。

COUNTS: H=0 M=2 L=5
