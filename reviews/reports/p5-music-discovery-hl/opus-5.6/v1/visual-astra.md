## Coverage
- 逐屏对照了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，并检查了 `compare/` 下的 3 张总览和 11 张局部对照图，覆盖全部 16 个组件。
- 在原图上量了边距、控件外框、图标与文字边界、封面定位点和渐变区域的 RGB。坐标从屏幕左上角起算，长度均为 iOS pt，按图像像素除以 3 换算。下文先列参考图，再列候选图。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 四张斜放封面都放大裁切了** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile.tsx:67`)
   - **Evidence**: Live Events 的麦克风头右端从 x≈351 移到 x≈361，卡片右边缘仍在 x≈377。Music 右上角原本能看到歌手的双眼和嘴，候选图只留下脸侧和头发。
   - **Impact**: 人物被挤出卡片，Podcasts 的封面字样和 Audiobooks 的插画也只露出更小一部分。
2. **[Browse all] 两张年度封面的数字过大，条纹被裁掉** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile.tsx:73`)
   - **Evidence**: 2025 in Music 斜放封面上，数字 0 的黑色内孔宽约 7.7 和 13.7 pt，中心从约 (156, 729) 移到 (168, 713)。Podcasts 封面的数字也放大到贴近上沿。
   - **Impact**: 参考图能看出连续的年份数字和右下条纹，候选图主要露出放大的单个数字，条纹几乎消失。

### Low
1. **[Top bar & avatar] 相机图标多了白点，轮廓更细** (`compare/s1-header-search.png`, `src/features/search-home/search-home-header.tsx:33`)
   - **Evidence**: 在 y=88 处，参考图的镜头和右边框之间是空的，候选图在 x≈364.3–367.0 处多出约 2.7 pt 宽的白点。机身四角也更圆。
   - **Impact**: 右上角的相机多了一处亮点，外框显得更轻。
2. **[Discover something new] 三张推荐卡底部偏暗** (`compare/s1-discover.png`, `src/features/search-home/discover-carousel.tsx:38`)
   - **Evidence**: 在首卡文字下方 x=38–97、y=617–626 的区域，平均 RGB 从 (72, 59, 50) 降到 (43, 36, 30)。第三张卡同一高度、x=280–354 的平均 RGB 从 (36, 26, 15) 降到 (22, 16, 9)。
   - **Impact**: 白字下方的裤腿和草地更接近黑色，照片细节变少。
3. **[Bottom tab bar] 三屏底栏图标更靠近文字，图形也不同** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:34`, `src/components/navigation/tab-bar-fade.tsx:13`)
   - **Evidence**: Home 图标底边到标签顶端的间距从约 10 缩到 7.3 pt，房子多了屋檐和烟囱，门洞变成实心。Create 加号从约 22 缩到 19.3 pt。艺人页底栏空白处 (7, 829) 的底色从 #111111 变为 #141115。
   - **Impact**: 三屏的图标和标签都排得更紧，艺人页底栏还带有正文背景里没有的紫色调。
4. **[Top artist result row] Follow 按钮稍扁** (`compare/s2-artist-event.png`, `src/components/catalog/follow-button.tsx:38`)
   - **Evidence**: 按钮外框宽度都约为 72 pt，高度从 34 降到 32 pt，上下边界从 y=178–212 收到 y=179–211。
   - **Impact**: 文字上下的留白略少，按钮相对左侧头像显得更矮。
5. **[Upcoming event row] 日期数字偏宽、位置偏高** (`compare/s2-artist-event.png`, `src/components/catalog/event-row.tsx:71`)
   - **Evidence**: 日期块内的 12 从约 16.3 × 13 变为 18.3 × 11.7 pt，数字底边从 y≈272.7 上移到 y≈270，月份顶端仍在 y≈246.3。
   - **Impact**: 数字更扁、更靠近月份，日期块下方留白变多。
6. **[Featuring Laufey carousel] 卡片标题变宽，末项提前省略** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:70`)
   - **Evidence**: This Is Laufey 的字面宽度从约 79.3 增到 84 pt。第三张卡的第二行从 “presents Best Po…” 变为 “presents Best P…”。
   - **Impact**: 同样的两行空间里，最后一张卡少显示了一个字母。
7. **[Mixed results list] 两张单曲封面由直角变成圆角** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:40`)
   - **Evidence**: From The Start 和 Lover Girl 的封面都是约 48 pt 见方。参考图左上角直接填满，候选图在封面顶部向内约 3 pt 才出现图像，四角都露出底色。
   - **Impact**: 参考图的单曲和专辑都是直角封面，候选图中单曲的轮廓更像下方的歌单。
8. **[Full-bleed artist hero] 艺人名更粗更宽，照片下半部偏暗** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:22`, `src/theme/tokens.ts:36`)
   - **Evidence**: Laufey 的左边缘都在 x≈18.3，右边缘从 x≈160.7 延伸到 x≈167.3，末尾 y 的斜直下伸笔画变成了弯钩。面部 x=105–157、y=220–247 的平均 RGB 从 (130, 82, 65) 降到 (112, 71, 56)。
   - **Impact**: 白色名字更抢眼，后方脸部和发丝的层次更暗。
9. **[Listener count & action row] 预览缩略图放大，随机播放箭头变实心** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-actions.tsx:49`, `src/features/artist-profile/artist-actions.tsx:81`)
   - **Evidence**: 同为 32 × 40 pt 的预览框内，窗户亮部的下缘从 y≈391.7 延伸到 y≈394.3，几乎贴到下边框。右侧随机播放图标的两个开放箭头变成实心三角形。
   - **Impact**: 左侧窗景少了一圈暗边，右侧箭头尖端更醒目。
10. **[Popular tracks list] 更多按钮偏亮，视频标记后的间距偏大** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:79`, `src/features/artist-profile/popular-track-row.tsx:94`)
   - **Evidence**: 第一行省略号中点 (361, 524) 从 #7A7A7A 变为 #B3B0B3。第三行 Video 后的分隔点到首个数字的空隙从约 3.3 增至 7.3 pt。
   - **Impact**: 每行右侧的三个点更显眼，第三行的视频标记和播放量之间更松散。

COUNTS: H=0 M=2 L=10
