## Coverage
- 逐一对比了 `reference/` 和 `rendered/` 下同名的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，覆盖全部 16 个组件。
- 查看了 `compare/overview-screen-1.png`、`compare/overview-screen-2.png`、`compare/overview-screen-3.png` 和下文引用的全部 11 张局部对照图。
- 在 393 × 852 pt 的原图上测量底色、留白、文字与图标的可见边界、卡片位置、封面裁切和渐变亮度。坐标从屏幕左上角起算，像素值除以 3 换算为 pt，数值按参考图 → 候选图排列。灰度范围为 0–255。
- 忽略小于 2 pt 的几何差异、字体抗锯齿、系统状态栏、主屏幕指示条和数据文案差异。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 分区留白变大，下半屏标题逐渐下移** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-screen.tsx:105`)
   - **Evidence**: 搜索框底到首个分区标题的距离约 20 → 28 pt，分类网格底到下一标题也约 20 → 28 pt。Discover 和 Browse all 标题顶部分别下移 11 和 12.3 pt。
   - **Impact**: 分区之间更松，底部可见的浏览内容减少。

2. **[Top bar & avatar] 相机缩小靠右，标题离头像更远** (`compare/s1-header-search.png`, `src/features/search-home/search-home-top-bar.tsx:42`, `src/features/search-home/search-home-top-bar.tsx:58`)
   - **Evidence**: 相机从 24 × 20 pt 缩至约 20 × 16 pt，左缘右移约 10 pt，轮廓变细且多了右上角圆点。头像字母更粗，Search 左缘从 57 移到 62 pt。
   - **Impact**: 标题与头像的间隔变宽，右侧相机的视觉分量减轻。

3. **[Search entry bar] 放大镜变小变粗，搜索框偏高** (`compare/s1-header-search.png`, `src/features/search-home/search-entry-bar.tsx:23`, `src/features/search-home/search-home-screen.tsx:102`)
   - **Evidence**: 白框顶部从 127 移到 123 pt。放大镜从约 21 × 21 pt 缩至 18 × 18 pt，左缘向左约 3.3 pt，手柄和提示字都更粗。
   - **Impact**: 搜索框更靠近顶栏，框内图标与文字的比例改变。

4. **[Start browsing grid] 斜放封面放大，人物被大幅裁掉** (`compare/s1-start-browsing.png`, `src/features/search-home/tilted-artwork.tsx:15`, `src/features/search-home/browse-category-grid.tsx:56`)
   - **Evidence**: Music 和 Podcasts 封面的人脸被右边缘截去大半，Live Events 只剩小部分侧脸和麦克风。Music 标题左侧内距约 9 → 13 pt。
   - **Impact**: 四张卡片只露出更局部的画面，人物和封面标识更难辨认。

5. **[Discover something new] 首卡标题折行，卡底过暗** (`compare/s1-discover.png`, `src/features/search-home/discover-card-row.tsx:38`, `src/features/search-home/discover-card-row.tsx:73`)
   - **Evidence**: Music for you 从一行变成两行，you 单独占一行。首卡距底部约 6–11 pt、屏幕横坐标 45–100 pt 区域的平均灰度约 66 → 19。
   - **Impact**: 三张卡的标题不再齐行，底部鞋子、座椅和草地的细节被黑色渐变遮住。

6. **[Browse all] 右卡标题少一行，斜图沉入导航栏** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-all-grid.tsx:40`, `src/features/search-home/browse-all-grid.tsx:58`, `src/features/search-home/tilted-artwork.tsx:26`)
   - **Evidence**: 2025 in Podcasts 从两行变成一行。卡片顶部约 683 → 693 pt，左卡斜图最高处约 702 → 737 pt。
   - **Impact**: 标题横跨右卡，斜图上方留白增大，两张封面的年份和条纹大多隐入底部渐变。

7. **[Bottom tab bar] 线框图标变实心，标签上移** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `src/app/(tabs)/_layout.tsx:12`, `src/components/navigation/tab-bar-fade.tsx:8`)
   - **Evidence**: Home 和 Your Library 由线框变为实心，Search 的双环变成单个粗环。Home 标签顶部约 806 → 802 pt。第二屏底栏下的歌曲名和封面也更透亮。
   - **Impact**: 未选中项更抢眼，图标与标签挨得更近，列表内容干扰底栏阅读。

8. **[Sticky search header & filter chips] 多了前置放大镜，筛选项更紧** (`compare/s2-header-chips.png`, `src/features/search-results/search-results-header.tsx:35`, `src/features/search-results/search-filter-chips.tsx:63`)
   - **Evidence**: 参考图直接显示搜索词，候选图多了放大镜，搜索词左缘约 28 → 51 pt。清除键由灰变白，Cancel 加粗。Playlists 和 Profiles 文字均向左约 9 pt。
   - **Impact**: 输入文字明显右移，右边缘多露出一部分筛选文字。

9. **[Top artist result row] 认证徽章放大，艺人名加粗** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:44`, `src/features/search-results/top-artist-row.tsx:95`)
   - **Evidence**: 蓝色徽章宽约 10.7 → 13.7 pt，左缘右移约 4.3 pt。艺人名从常规字重变为粗体，Follow 边框更暗。
   - **Impact**: 艺人名和认证标识比参考图更突出，右侧按钮相对弱化。

10. **[Upcoming event row] 日期数字和添加键偏大** (`compare/s2-artist-event.png`, `src/components/music/event-row.tsx:76`, `src/components/music/library-save-button.tsx:36`)
    - **Evidence**: 同样的 48 pt 日期方块内，数字 12 宽约 16.3 → 20 pt，月份字重变轻。加号外圈直径约 16.7 → 20 pt，活动标题也更粗。
    - **Impact**: 日期和添加键在行内占比变大，月份与日号的粗细反差更强。

11. **[Mixed results list] 行末控件放大左移，封面改成圆角** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:80`, `src/features/search-results/search-result-row.tsx:91`, `src/components/music/library-save-button.tsx:36`)
    - **Evidence**: 首行加号外圈直径约 16.7 → 20 pt，更多按钮中心向左约 6.3 pt。前三行直角封面出现圆角，曲名和专辑名笔画更粗。
    - **Impact**: 每行右侧操作区更显眼，歌曲和专辑封面与下方歌单封面的形状区别减弱。

12. **[Full-bleed artist hero] 渐变压暗面部，返回键偏低** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero-header.tsx:25`, `src/features/artist-profile/artist-profile-screen.tsx:71`)
    - **Evidence**: 面部区域横坐标 61–151 pt、纵坐标 202–255 pt 的平均灰度约 105 → 64。返回箭头中心纵坐标 68 → 81 pt，笔画加粗。艺人名宽约 142 → 157 pt。
    - **Impact**: 眼睛和脸部轮廓明显变暗，白色大标题占据更多画面，返回键更靠下。

13. **[Listener count & action row] 听众数变宽，关注键和更多按钮偏左** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-profile-screen.tsx:176`, `src/features/artist-profile/artist-action-row.tsx:117`)
    - **Evidence**: 听众数整行宽约 140 → 154 pt。Follow 左缘 72 → 60 pt，三点中心约 180 → 166 pt。三点由白变灰，随机播放图标高度约 20 → 16 pt。
    - **Impact**: 左侧控件挤在缩略图旁，更多按钮与随机播放之间的空白增大。

14. **[Popular tracks list] 列表下移，封面和曲名整列偏右** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/artist-profile-screen.tsx:180`, `src/features/artist-profile/popular-track-row.tsx:95`)
    - **Evidence**: Popular 标题和前四张封面均下移 8 pt。首张封面左上角从 (42, 500) 移到 (48, 508) pt，曲名左缘约 103 → 109 pt。序号更大更粗。
    - **Impact**: 序号列占据更多横向空间，第四、五行更靠近底栏遮罩。

### Low
1. **[Featuring Laufey carousel] 封面略低，歌单名偏细** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:49`, `src/features/search-results/featuring-carousel.tsx:72`)
   - **Evidence**: 首张封面顶部约 339 → 345.3 pt，歌单名顶部约 464 → 470 pt。三张卡的标题都更细，第三张第二行的省略号更早出现。
   - **Impact**: 轮播与活动行的间隔略大，封面下方的名称不如参考图醒目。

2. **[Artist content tabs] 标签偏低，后几项逐渐右移** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-content-tabs.tsx:54`, `src/features/artist-profile/artist-content-tabs.tsx:66`)
   - **Evidence**: 标签文字下移约 5 pt，Clips 右移约 4 pt，Events 和 Merch 右移约 7–8 pt。未选中项更粗，绿色下划线顶部 438 → 445 pt，两端变圆。
   - **Impact**: 标签间距略宽，选中和未选中文字的字重差距缩小。

COUNTS: H=0 M=14 L=2
