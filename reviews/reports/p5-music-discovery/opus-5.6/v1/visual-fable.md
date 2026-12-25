## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张整屏图，以及 `compare/` 下全部 14 张对比图：3 张 overview 和 11 张局部图。
- 用 Pillow 在 1179×2556 原图上测量，全部换算成 iOS pt：页面底色、各区块上下左右边界、文字和图标的包围盒、圆角内缩量、关键颜色、底部渐隐的逐行亮度；另做了每屏 8pt 网格的差异图，确认没有漏掉的差异区域。
- 无差异或差异低于 2pt、因此没有列为发现的组件：**Screen 1 layout & canvas**（底色同为 #141115，各区块纵向位置差 ≤1pt）、**Top bar & avatar**（头像 32pt、#1be68f 一致）、**Search entry bar**（361×48pt，圆角、图标、文字位置一致）。
- **Browse all** 的封面问题与 **Start browsing grid** 同源，按合并规则只在后者报告一次。
- Screen 1 的相机图标和 Screen 2 的 Cancel 在候选图里被 Expo Go 齿轮完全盖住，无法比较；源码里两者都存在。
- 状态栏、Home 指示条、Expo 齿轮未计入。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 分类卡封面被放大裁切** (`compare/s1-start-browsing.png`, `src/features/discover/browse-tile.tsx:35`)
   - **Evidence**:
     - 封面内容放大约 1.6 倍：Podcasts 卡上字母 "G" 的高度，参考约 7.8pt，候选约 12.2pt。
     - 参考图能看到完整的倾斜封面：Music 的人脸、Podcasts 的整行 "GOOD HANG"、Live Events 的歌手；候选图只剩局部：Music 看不到人脸，Podcasts 只剩 "GO / HA"，Live Events 只剩麦克风架，画面也明显更糊。
     - 封面框本身位置接近：Music 卡封面左边缘在卡顶下 24pt 处，参考 x=143.7pt，候选 x=145.7pt。差异来自框内图片的缩放和裁切。
     - 同一组件也用于 Browse all，两张 "2025" 封面同样放大约 1.6 倍，见 `compare/s1-browse-all-tabs.png`。
     - 卡片标题偏宽 6–8%：Music 参考 40.7pt、候选 44.0pt；Podcasts 65.0pt、70.0pt；Live Events 81.3pt、85.7pt；2025 in Music 100.0pt、107.0pt。
     - 卡片高度参考 65–66pt，候选 64pt。
   - **Impact**: 六张卡片的封面都认不出原图主体，一眼就能看出和参考图不一样。

### Low
1. **[Discover something new] 卡片圆角偏大，标签偏宽** (`compare/s1-discover.png`, `src/features/discover/discover-card-button.tsx:40`)
   - **Evidence**:
     - 圆角：卡片顶边下 1pt 处的内缩量，参考 3.3–4.0pt，候选 5.0–5.5pt，对应半径约 6–7pt 和约 10pt。
     - 标签 "Music for you" 参考宽 77.3pt，候选 83.0pt；"#sad girl" 52.0pt、54.0pt。
     - 标签顶边参考 y=601.3pt，候选 y=600.0pt。
     - 卡片尺寸 110×191pt、位置和图片一致。
   - **Impact**: 并排看时卡片四角更圆，标签文字略宽。
2. **[Bottom tab bar] 渐隐起点偏高，图标尺寸略有出入** (`compare/s2-results-list.png`, `src/app/(tabs)/_layout.tsx:89`)
   - **Evidence**:
     - 渐隐：候选从 y≈690pt 开始压暗内容，参考到 y≈756pt 仍未压暗。Screen 2 第 4 行缩略图在 y 708–756pt 的亮度比参考低 8% 到 55%；Screen 3 第 4 行在 y 692–740pt 低 8% 到 33%。
     - 图标：Search 参考 21.0pt，候选 22.3pt；Create 21.5pt、22.7pt，且笔画更细；Library 高 19.7pt、21.3pt；Home 高 20.7pt、19.3pt。
     - 标签 "Your Library" 参考宽 59.0pt，候选 62.3pt。
     - 图标和标签的纵向位置、选中态颜色一致。三屏表现相同。
   - **Impact**: 列表最后一行可见内容比参考图暗，图标大小并排看略有差别。
3. **[Sticky search header & filter chips] 输入框和筛选项有 2–3pt 偏移** (`compare/s2-header-chips.png`, `src/features/search-results/components/search-input-bar.tsx:66`)
   - **Evidence**:
     - 输入框右缘参考 x=323.3pt，候选 x=321.3pt。
     - 清除图标参考 x=299.7pt，候选 x=297.3pt。
     - 筛选项逐个右移，第 5 个的起点参考 x=350.7pt，候选 x=354.0pt。
     - header 高 155pt、底色 #211e21、输入框 #373438、筛选项 #403e41 均一致。
   - **Impact**: 并排看时右侧的筛选项略微靠右。
4. **[Top artist result row] Follow 按钮偏宽偏矮，认证徽章偏大** (`compare/s2-artist-event.png`, `src/components/ui/pill-button.tsx:51`)
   - **Evidence**:
     - Follow 按钮参考 72.3×34.0pt，候选 76.0×32.0pt；左缘参考 x=305.0pt，候选 x=301.0pt。
     - 认证徽章参考 10.0pt，候选 12.0pt，见 `src/features/search-results/components/top-artist-row.tsx:29`。
     - 头像 48pt、艺人名和 "Artist" 位置一致。
   - **Impact**: 按钮比例略扁，徽章略大，需并排比较才看得出。
5. **[Upcoming event row] 日期数字和副标题偏宽** (`compare/s2-artist-event.png`, `src/components/catalog/event-row.tsx:57`)
   - **Evidence**:
     - 日期 "12" 参考宽 16.7pt，候选 18.7pt，两个数字之间空隙更大。
     - 副标题参考宽 246.0pt，候选 255.3pt；右端参考 x=323.3pt，候选 x=332.7pt。多出的宽度在 "•" 两侧的空隙。
     - 日期块 48×48pt、底色 #211e21、加号图标一致。
   - **Impact**: 副标题更靠近右侧加号，日期数字看起来更松。
6. **[Featuring Laufey carousel] 标题偏宽，截断位置不同** (`compare/s2-featuring.png`, `src/features/search-results/components/featuring-carousel.tsx:63`)
   - **Evidence**:
     - "This Is Laufey" 参考宽 79.3pt，候选 88.0pt，宽 11%；"Laufey Radio" 76.3pt、81.3pt。大写字高参考 11.7pt，候选 12.3pt。
     - 第三个标题第二行，参考显示 "presents Best Po…"，宽 108.3pt；候选显示 "presents Best…"，宽 99.3pt。
     - 封面参考 113.3pt，候选 112.3pt，位置一致。
   - **Impact**: 封面下的标题更大更松，第三个标题少显示半个词。
7. **[Mixed results list] 缩略图多了圆角，更多按钮左移** (`compare/s2-results-list.png`, `src/features/search-results/components/search-result-row.tsx:68`)
   - **Evidence**:
     - 缩略图：参考为直角，候选有约 3–4pt 圆角。顶边下 0.3pt 处的内缩量，参考 0–1.0pt，候选 2.0pt。
     - "…" 按钮参考 x 319.3–335.3pt，候选 x 316.0–332.0pt，左移 3.3pt。
     - 副标题 "Song • Laufey" 参考宽 79.3pt，候选 83.7pt。
     - 行高、缩略图 48pt、标题和加号位置一致。
   - **Impact**: 并排看时缩略图四角是圆的，"…" 略靠左。
8. **[Full-bleed artist hero] 艺人名更粗更宽** (`compare/s3-hero-header.png`, `src/theme/tokens.ts:39`)
   - **Evidence**:
     - "Laufey" 参考宽 142.3pt，候选 151.0pt，宽 6%；白色像素多 21%，笔画更粗；字高一致。
     - 图片裁切、底部压暗、hero 底边 y=318pt、返回箭头均一致。
   - **Impact**: 标题比参考图更重，右端多伸出约 9pt。
9. **[Listener count & action row] 随机播放和播放图标的形状尺寸不同** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/playback-controls.tsx:36`)
   - **Evidence**:
     - 随机播放图标参考 22.7×20.0pt，候选 23.3×24.0pt，高 20%，笔画更细，箭头轮廓不同。
     - 播放三角参考 15.0×16.0pt，候选 12.7×14.7pt。绿色圆 48pt、#1ed860 一致。
     - Follow 按钮参考宽 72.3pt，候选 76.0pt，其后的 "…" 右移 3.7pt。
     - 听众数文字参考宽 140.0pt，候选 144.7pt。
   - **Impact**: 并排看时随机播放图标更高更细，播放三角偏小。
10. **[Artist content tabs] 选中项偏宽，后面的标签右移** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tabs.tsx:54`)
    - **Evidence**:
      - "Music" 参考宽 41.0pt，候选 44.0pt；下划线参考 44.0pt，候选 47.3pt。
      - Clips、Events、Merch 的起点分别右移 3.3pt、4.7pt、5.4pt：参考 x=85.0、145.3、218.3pt，候选 x=88.3、150.0、223.7pt。
      - 纵向位置、下划线 2pt 高和绿色一致。
    - **Impact**: 标签整体略微向右铺开。
11. **[Popular tracks list] 播放数偏宽，"…" 偏亮** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/track-play-count.tsx:31`)
    - **Evidence**:
      - 播放数："937,554,546" 参考宽 72.3pt，候选 79.0pt；"172,661,391" 64.7pt、76.3pt，宽 18%；"Video • 126,318,780" 129.3pt、143.7pt。数字之间空隙更大。
      - 序号字高参考 9.3pt，候选 10.7pt。
      - "…" 颜色参考 #878787，候选 #b3b3b3；宽参考 18.0pt，候选 16.7pt，见 `src/components/catalog/overflow-button.tsx:16`。
      - 行位置、缩略图 48pt 和圆角、标题一致。
    - **Impact**: 播放数看起来被拉开，右侧 "…" 比参考图更显眼。

COUNTS: H=0 M=1 L=11
