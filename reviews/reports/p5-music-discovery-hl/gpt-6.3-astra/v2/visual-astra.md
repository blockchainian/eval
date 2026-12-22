## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，检查了全部 16 个组件。看过 `compare/` 的 3 张总览图，并逐像素核对了 11 张局部对比图与原图对应区域。
- 按 1179×2556 原图测量边界、间距、文字可见范围、图标轮廓和圆角，采样填色与渐隐区域，用相同图案的局部匹配估算图片缩放。以下均为参考图 → 候选图，尺寸和坐标用 iOS pt 表示，原图像素除以 3。字宽指字形占宽。三屏均未见额外播放器或横幅。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 四张斜放封面的内容放大，人物被裁掉** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:41`, `src/screens/search-home.tsx:197`)
   - **Evidence**: 四张封面内部的图案放大到约 1.42–1.46 倍。Music 和 Podcasts 的人脸在右侧被截去大半，顶部小标消失，底部封面字样只剩一部分。Audiobooks 的耳机和 Live Events 的歌手也被裁得更紧。Music、Podcasts、Live Events 标签分别宽约 41 → 44、65.3 → 70、81.7 → 85 pt。
   - **Impact**: 卡片网格仍然对齐，但右侧封面只露出局部，人物和封面标题更难辨认。
2. **[Browse all] 两张年度封面的数字残缺，图块偏上** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:195`, `src/screens/search-home.tsx:206`)
   - **Evidence**: 两张封面内的数字和条纹放大到约 1.55 倍，斜排的 2025 只剩部分数字。图块左下角约从 (132, 762)、(321, 762) 移到 (128, 754)、(316, 754) pt。2025 in Music 字宽约 100 → 107 pt，Podcasts 一行约 65 → 70 pt。
   - **Impact**: 年份图案不再完整，封面下沿提前结束，卡片底部露出更多纯色背景。
3. **[Listener count & action row] 预览图失去内边距，随机播放图标缩小** (`compare/s3-actions-tabs.png`, `src/screens/artist-header.tsx:59`, `src/screens/artist-header.tsx:78`, `src/screens/artist-header.tsx:133`)
   - **Evidence**: 32×40 pt 外框和 2 pt 灰边不变，参考图边框与图像间另有 2 pt 黑色留白，候选图像贴着灰边，窗户图案放大到约 1.32 倍。随机播放图标从 22.7×20 缩至 18.3×14.3 pt，箭头更细，三个圆点总宽从 18 缩至 15 pt。听众文字宽约 140 → 144.7 pt。
   - **Impact**: 预览图显得更满，播放键旁的随机播放按钮明显变小、变轻。
4. **[Popular tracks list] 播放量排得更宽，视频和更多图标偏小** (`compare/s3-popular-tracks.png`, `src/screens/artist-track.tsx:45`, `src/screens/artist-track.tsx:61`, `src/screens/artist-track.tsx:79`, `src/screens/artist-header.tsx:172`)
   - **Evidence**: 前两行相同数字的字宽约 72.3 → 79、64.7 → 76.3 pt。第三行分隔点后留白增大，数字起点 x 从 163 移到 167.3 pt，末端从 231.3 移到 245.7 pt。视频图标从 12×10.7 缩至 10×7.7 pt，右侧三点总宽从 18 缩至 15 pt。Popular 标题宽 67.7 → 70.7 pt，前两首歌名分别宽 104 → 106.7、141.7 → 137.7 pt。
   - **Impact**: 播放量横向拉长，尤其是第三行，视频标志和行尾操作图标显得更弱。

### Low
1. **[Top bar & avatar] 相机轮廓更小更细** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:67`, `src/screens/search-home.tsx:158`)
   - **Evidence**: 相机可见轮廓从 24×20 缩至 20×15.7 pt，机身转角更圆，右上多一个白点。Search 字宽约 71 → 73.3 pt。
   - **Impact**: 标题略宽，右端相机周围的空白更多。
2. **[Discover something new] 卡片底部标签偏宽** (`compare/s1-discover.png`, `src/screens/search-home.tsx:219`)
   - **Evidence**: Music for you 字宽约 77.3 → 84.3 pt，#sad girl 约 52 → 55 pt。三张卡片的标签笔画略粗。
   - **Impact**: 第一张卡片的文字更靠近右边缘。
3. **[Bottom tab bar] 选中图标变空心，底下的内容更透** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:28`, `src/app/(tabs)/_layout.tsx:44`)
   - **Evidence**: 三屏的 Search 放大镜都少了直径约 10 pt 的白色圆心，外圈和手柄加粗。Home 多了烟囱和屋檐，门洞变实心。Your Library 最右的斜顶书脊变成矩形，Create 从 22×22 缩到 19.3×19.3 pt。Search 和 Your Library 标签分别宽 33 → 35、59 → 62.3 pt。渐隐中段遮盖较弱，首页 (90, 770) pt 的卡底从 `#261F11` 变为 `#352B10`，艺人页第五首歌名在 y=766–770 pt 的最亮处从 `#404040` 变为 `#5D5D5D`。
   - **Impact**: 选中态少了实心标记，导航背后的封面和歌名更显眼。
4. **[Top artist result row] 认证徽章的勾变暗** (`compare/s2-artist-event.png`, `src/screens/search-matches.tsx:32`)
   - **Evidence**: 蓝色徽章内的浅色勾变成深色镂空。在 (135.3, 186) pt 处，勾内颜色从浅蓝 `#80D9FF` 变成与背景相同的 `#141115`。
   - **Impact**: 徽章仍在，勾的明暗关系反转。
5. **[Upcoming event row] 场地副标题的分隔点两侧偏松** (`compare/s2-artist-event.png`, `src/components/controls.tsx:93`, `src/components/controls.tsx:129`)
   - **Evidence**: Event 末端均在 x=109 pt，场地名起点从 x=120.3 移至 124.3 pt，整行字宽约 246 → 255.3 pt。
   - **Impact**: 场地名往右延伸，末尾与加号之间的空白变少。
6. **[Featuring Laufey carousel] 第三张标题提前一个字母截断** (`compare/s2-featuring.png`, `src/screens/search-matches.tsx:53`, `src/screens/search-matches.tsx:124`)
   - **Evidence**: This Is Laufey 字宽约 79.7 → 83.3 pt。第三张标题仍占两行，第二行由「presents Best Po…」变成「presents Best P…」，可见宽度约 108.7 → 106.3 pt。
   - **Impact**: 同样的两行空间里，第三张卡片少显示一个字母。
7. **[Mixed results list] 前三张封面从直角变成圆角** (`compare/s2-results-list.png`, `src/screens/search-matches.tsx:111`, `src/components/controls.tsx:76`)
   - **Evidence**: 参考图前三张 48×48 pt 封面的直角延伸到边缘，候选图四角约有 3 pt 的圆弧。首行和第四行标题分别宽约 104.3 → 106.7、128.7 → 131 pt，歌曲和专辑副标题分别宽 79.7 → 84、88.3 → 91.7 pt。列表与活动行共用的圆加号笔画更细。
   - **Impact**: 前三张封面与下方圆角歌单的外形区别变小，副标题更松。
8. **[Full-bleed artist hero] 艺人名末尾字形不同** (`compare/s3-hero-header.png`, `src/screens/artist-header.tsx:125`)
   - **Evidence**: Laufey 的 y 从直斜下伸变成向左弯钩。在 y=303 pt 处，下伸笔画左缘从 x=140.3 移至 136 pt。
   - **Impact**: 大标题整体位置接近，末尾多出明显的回钩。
9. **[Artist content tabs] 标签组两端字宽略有不同** (`compare/s3-actions-tabs.png`, `src/screens/artist-header.tsx:167`)
   - **Evidence**: Music 的字形从 41 加宽到 43 pt，Merch 的右缘由 x=261.7 收至 259.3 pt。
   - **Impact**: 选中标签略宽，末项结束得稍早。

COUNTS: H=0 M=4 L=9
