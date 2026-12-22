## Coverage
- 对比了 `compare/` 下 3 张总览图和 11 张细节图，并用 Pillow 直接在 `reference/` 与 `rendered/` 的 1179×2556 原图上测量，数值均为 iOS pt。
- 测量内容：各区块与文字的外接框、卡片与缩略图尺寸和圆角、图标尺寸、行距、背景与文字颜色、文字笔画占比、头图逐行平均亮度。
- 状态栏、灵动岛和 Home 指示条按规则未计入。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 区块间距偏大，下半屏整体下移** (`compare/overview-screen-1.png`, `src/screens/search-home-screen.tsx:125`)
   - **Evidence**: 上一区块底到下一标题顶的间距，参考约 20 pt，候选 32 pt。标题顶部 y：Start browsing 195.3 → 203.0，Discover something new 396.0 → 415.0，Browse all 648.0 → 672.0；Browse all 卡片顶 682.7 → 705.3。顶栏和搜索框反而上移 4 pt。
   - **Impact**: 越往下偏得越多，Browse all 下移约 24 pt，首屏露出的卡片少了一截。
2. **[Start browsing grid] 卡片配图被放大裁切且发糊** (`compare/s1-start-browsing.png`, `src/features/discover/tilted-artwork.tsx:24`)
   - **Evidence**: 参考配图完整显示整张封面，带圆角和投影，Podcasts 卡能读到完整的 “GOOD HANG”；候选同一位置的图约放大 1.5 倍，只剩 “GOO / HAN”，人脸被切掉，边缘模糊。标题左内边距 10 pt → 13.3 pt。卡片本身 173×66 pt 一致。
   - **Impact**: 四张分类卡的配图一眼看上去就是放大的局部，不是参考里的完整小封面。
3. **[Discover something new] 标题偏大，底部遮罩过暗** (`compare/s1-discover.png`, `src/features/discover/discover-new-card.tsx:31`)
   - **Evidence**: “Music for you” 宽 77.3 pt → 90.3 pt，字高 11.7 → 13.3 pt，大约大 14–17%；标题左内边距 13 pt → 9.3 pt。距卡片底 31 pt 处三张卡的平均亮度，参考 52 / 21 / 61，候选 24 / 10 / 27。圆角约 8 pt → 10 pt。卡片尺寸 110×191 pt 一致。
   - **Impact**: 卡片下半截明显更黑，标题更大更靠左。
4. **[Browse all] 标题换行和配图位置不一致** (`compare/s1-browse-all-tabs.png`, `src/features/discover/browse-all-card.tsx:38`)
   - **Evidence**: 参考 “2025 in Podcasts” 折成两行，候选是一行，右端到 x=342 pt。参考配图从卡片顶下方约 18 pt 开始，占满右侧；候选从约 42 pt 才开始，只露出一个角。标题左内边距 10 pt → 13 pt。
   - **Impact**: 右卡标题排版不同，两张卡的 “2025” 配图几乎看不到。
5. **[Bottom tab bar] 图标样式不对** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:34`)
   - **Evidence**: 三屏一致。Home 参考是线框房子，候选是实心房子；Your Library 参考是两竖线加斜框，候选是实心书本；Search 选中态参考是粗圆环，候选是细线放大镜；Create 加号 22 pt → 18.7 pt。图标高 20.6–22 pt → 18–19.4 pt，文字上移 1.7 pt。未选中颜色约 #C5C5C5 → #B3B3B3，Screen 1/2 底部底色 #141115 → #111111。
   - **Impact**: 底栏四个图标里有三个换了造型，整体偏小偏暗。
6. **[Sticky search header & filter chips] 搜索框多了放大镜，筛选条位置偏移** (`compare/s2-header-chips.png`, `src/features/search-results/search-field.tsx:36`)
   - **Evidence**: 参考输入框里没有前置图标，“laufey” 从 x=28.3 pt 起；候选加了 13 pt 的灰色放大镜，文字被推到 51.3 pt。输入框宽 307.3 → 300.7 pt，清除按钮左移 11 pt，Cancel 宽 38.3 → 46 pt，大约大 20%。筛选条上移 6 pt，每个窄约 8%，Songs 64.7 → 59 pt；第 5 个 Profiles 参考被屏幕边缘截断，起点 347.7 pt，候选完整显示，起点 324.7 pt。
   - **Impact**: 头部多了一个参考里没有的图标，文字和筛选条的横向位置都对不上。
7. **[Top artist result row] 歌手名变粗，认证徽章偏大** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:106`)
   - **Evidence**: “Laufey” 参考是常规字重，竖笔宽约 1.7 pt；候选是粗体，约 2.3 pt，字宽 46.6 → 50.7 pt。蓝色徽章 10 pt → 13.7 pt，右移 4 pt。头像、副标题和 Follow 按钮位置一致。
   - **Impact**: 这一行的标题比参考重很多，层级和下面的结果行不再一致。
8. **[Upcoming event row] 副标题折成两行** (`compare/s2-artist-event.png`, `src/components/music/event-row.tsx:31`)
   - **Evidence**: 参考 “Event • Madison Square Garden, New York” 一行，宽 246 pt；候选在 “New” 后换行，“York” 落到第二行，标题因此上移 6 pt。日期块里 “Dec” 由粗体变成中等字重，“12” 宽 16.6 → 22.7 pt。加号圆圈 16.7 pt → 20 pt。
   - **Impact**: 这一行变成三行文字，垂直对齐和参考不同。
9. **[Featuring Laufey carousel] 歌单标题字重偏细** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:76`)
   - **Evidence**: 参考封面下标题是粗体，候选是中等字重，笔画占比 0.305 → 0.246。两行标题行距 18 pt → 15.7 pt。区块标题和封面下移 7 pt。封面 113 pt 和间距一致。
   - **Impact**: 封面下的标题不再醒目，和参考的粗体标题差别一眼可见。
10. **[Full-bleed artist hero] 头图过暗且底部没有硬边** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:24`)
    - **Evidence**: 整行平均亮度 y=200 pt 处 51.7 → 40.1，y=250 pt 处 33.9 → 23.5。参考头图在 y≈317 pt 有一条清晰的下边界，候选一路渐变融进背景。歌手名宽 142.4 → 158 pt，大约大 11%，更粗，下移 7 pt。返回箭头 8.3×15.4 → 10.3×19 pt，中心下移 13 pt、左移 6 pt。
    - **Impact**: 人脸区域明显更暗，头图和下方内容之间没有分界，标题和返回箭头都更大、位置更低。
11. **[Listener count & action row] Follow 和更多按钮左移** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-row.tsx:94`)
    - **Evidence**: 预览缩略图到 Follow 的间距 24 pt → 12 pt，Follow 左边 72 → 60 pt；更多按钮左边 171.3 → 158.7 pt，颜色 #FFFFFF → #B3B3B3。随机播放图标 23×20 → 20×15.7 pt。听众数文字宽 140 → 149 pt，颜色 #C2C2C2 → #B3B3B3。播放按钮和缩略图一致。
    - **Impact**: 左侧一组按钮挤在一起，更多按钮变暗，随机播放图标偏小。
12. **[Artist content tabs] 标签间距偏窄，下划线偏粗** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tab-strip.tsx:49`)
    - **Evidence**: 标签间隔约 26.5 pt → 22 pt，Clips 左边 84.7 → 81 pt，Events 145.3 → 137 pt，Merch 218.3 → 204.3 pt。整排下移 7.3 pt。下划线 2 pt 直角 → 3 pt 圆角，顶边 438 → 443.7 pt。
    - **Impact**: 后两个标签明显靠左，整排更低，选中线更粗。

### Low
1. **[Top bar & avatar] 相机图标偏小，头像字母变粗** (`compare/s1-header-search.png`, `src/features/discover/search-home-top-bar.tsx:37`)
   - **Evidence**: 相机图标 24.3×20.3 → 20×15.7 pt，线条更细、造型不同，右边 369.3 → 375 pt。头像 32 → 33 pt，字母 A 由常规变粗体。标题左边 57 → 61.7 pt，宽 70.7 → 75 pt。整排上移约 4 pt。
   - **Impact**: 并排看能发现相机更小更靠右，标题略右移。
2. **[Search entry bar] 放大镜偏小，占位文字偏粗** (`compare/s1-header-search.png`, `src/features/discover/search-entry-bar.tsx:46`)
   - **Evidence**: 放大镜宽 21 → 17.7 pt，笔画更粗，左边 33.3 → 30 pt。占位文字笔画占比 0.193 → 0.239，起点 64.7 → 62.7 pt。搜索框 361×48 pt 和圆角一致。
   - **Impact**: 文字看着更重，图标略小。
3. **[Mixed results list] 行尾图标偏大偏左** (`compare/s2-results-list.png`, `src/components/music/save-button.tsx:25`)
   - **Evidence**: 加号圆圈 16.7 → 20 pt，中心左移 5.3 pt；更多按钮左边 319.3 → 310.7 pt。缩略图圆角约 2 → 4 pt。副标题颜色 #C4C1C4 → #B3B3B3，标题到副标题的行距 21.3 → 19.7 pt。各行下移 4 pt。
   - **Impact**: 并排看行尾图标更大更靠里，封面圆角更明显。
4. **[Popular tracks list] 整列右移，行内文字更紧** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:103`)
   - **Evidence**: 封面左边 42 → 48 pt，标题左边 102.3 → 108.7 pt，各行下移 6.7 pt。标题到播放数的行距 24.6 → 20.3 pt。序号高 9.4 → 11 pt。更多按钮颜色 #878787 → #B3B3B3。封面 48 pt 和行高 64 pt 一致。
   - **Impact**: 并排看列表整体右移约 6 pt，两行文字贴得更近，更多按钮更亮。

COUNTS: H=0 M=12 L=4
