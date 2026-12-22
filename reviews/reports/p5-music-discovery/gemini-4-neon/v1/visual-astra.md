## Coverage
- 逐对比较了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，并查看了 `compare/` 的三张总览和全部 11 张局部对照图。共检查 16 个组件，首页画布和整体布局没有独立差异，共用底栏只计一次。
- 在 1179 × 2556 原图上量取可见边界、间距、文字行数及图标尺寸，用局部图像匹配估算封面缩放，按相同位置采样 RGB。坐标从左上角起算，3 px = 1 pt。下文均按参考图 → 候选图排列。

## Findings

### High
None.

### Medium
1. **[Search entry bar] 搜索框上移，放大镜缩小，提示字加粗** (`compare/s1-header-search.png`, `src/screens/search-home-screen.tsx:125`, `src/screens/search-home-screen.tsx:280`)
   - **Evidence**: 白框高度均为 48 pt，顶边从 y=127 移到 120 pt。放大镜从 21 × 21 缩到 16 × 16 pt，提示字从 x=64.7 移到 58.7 pt，笔画由 #000000 变为 #2B2B2B。
   - **Impact**: 搜索框更靠近顶栏，粗体提示字比左侧图标更抢眼。
2. **[Start browsing grid] 斜放封面放大，人物被裁掉** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile-card.tsx:63`, `src/features/search-home/browse-tile-card.tsx:116`)
   - **Evidence**: 首张卡宽度约为 173 pt，两图基本一致。对齐封面细节后，Live Events 的麦克风局部从 17 × 7 放大到约 27.7 × 11.3 pt，Podcasts 的字母 G 局部从 11 × 14 放大到约 18.3 × 23.3 pt。
   - **Impact**: Music 和 Podcasts 的人物面部被右边缘截去，Live Events 中原本可见的歌手和举起的手臂只剩小部分。
3. **[Discover something new] 首张标题换行，图片底部过暗** (`compare/s1-discover.png`, `src/features/search-home/discover-vertical-card.tsx:37`, `src/features/search-home/discover-vertical-card.tsx:69`)
   - **Evidence**: Music for you 从一行变成两行，文字可见高度从 11.7 增至 30.3 pt。按卡顶对齐，首张文字下方鞋面区域的 RGB 中位值从 #4F4036 降到 #14110E。
   - **Impact**: 首张标题比另外两张多占一行，三张卡底部的画面细节都被深色渐变压暗。
4. **[Browse all] 年度音乐标题换行，封面下沉** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile-card.tsx:90`, `src/features/search-home/browse-tile-card.tsx:122`)
   - **Evidence**: 2025 in Music 从一行变成两行，文字可见高度从 11.7 增至 32.3 pt。左卡顶边从 y=683 移到 677 pt，斜图顶端却从约 y=702 移到 712 pt，距卡顶从约 19 增至 35 pt。
   - **Impact**: 两张卡的标题都占了两行，年度封面的数字更多地藏在底栏渐变里。
5. **[Sticky search header & filter chips] 输入框多出放大镜** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:42`, `src/features/search-results/search-header.tsx:190`)
   - **Evidence**: 参考图直接显示查询词。候选图在左侧增加了 13 × 13 pt 的放大镜，laufey 起点从 x=28.3 移到 51 pt。筛选按钮顶边从 y=115 移到 111 pt。
   - **Impact**: 查询词明显右移，筛选行也更贴近输入框。
6. **[Upcoming event row] 同一场地信息提前截断** (`compare/s2-artist-event.png`, `src/features/search-results/upcoming-event-row.tsx:41`, `src/components/ui/save-circle-button.tsx:41`)
   - **Evidence**: 副标题均从约 x=77 pt 开始，参考图完整显示 New York，候选图在 New Y… 处省略。右侧加号圆圈直径从 16.7 增至 20 pt，左缘从 x=360 移到 353 pt。
   - **Impact**: 候选图同一行里看不全城市名，右侧按钮也更显眼。
7. **[Full-bleed artist hero] 渐变遮暗人脸，返回键下移** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero-header.tsx:40`, `src/features/artist-profile/artist-hero-header.tsx:63`)
   - **Evidence**: 以 (102, 209) pt 为中心、边长约 8.3 pt 的脸部方形区域，RGB 中位值从 #CD9F86 降至 #755C50。返回箭头中心从 y=68 移到约 85 pt。
   - **Impact**: 艺名上方的五官和右下角背景明显变暗。返回键离屏幕顶部更远。
8. **[Listener count & action row] 关注和更多按钮挤向左侧** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:183`, `src/features/artist-profile/artist-action-bar.tsx:120`)
   - **Evidence**: Follow 左缘从 x=72 移到 64 pt，更多按钮中心从 x=180.3 移到 166 pt。随机播放图标从 22.7 × 20 缩到 18.3 × 14.3 pt。
   - **Impact**: 左侧操作更集中，更多与随机播放之间留白变大，随机播放符号也弱了许多。
9. **[Artist content tabs] 标签和选中线下移** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:165`, `src/features/artist-profile/artist-tab-strip.tsx:70`)
   - **Evidence**: Music 字形顶边从 y=415 移到 429 pt，绿色选中线顶边从 y=438 移到 457 pt。
   - **Impact**: 操作行与标签之间多出一段空白，绿色选中线也离文字更远。
10. **[Popular tracks list] 曲目下移，封面和文字列右移** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile-screen.tsx:285`, `src/features/artist-profile/popular-track-row.tsx:112`)
   - **Evidence**: Popular 顶边从 y=464.7 移到 482.7 pt。前四张封面顶边从 y=500、564、628、692 变为 519、583、647、711 pt，封面左缘从 x=42 移到 48 pt。
   - **Impact**: 行距仍为 64 pt，但整组曲目下移了 19 pt。序号与封面间距增大，第五首歌名落在底栏图标后面。

### Low
11. **[Top bar & avatar] 头像和标题间距变宽，相机轮廓变小** (`compare/s1-header-search.png`, `src/screens/search-home-screen.tsx:105`, `src/screens/search-home-screen.tsx:236`)
   - **Evidence**: 头像右缘到 Search 首字母的空隙从 9 增至 13 pt。相机可见轮廓从 24 × 20 缩至 20 × 15.7 pt。
   - **Impact**: 标题离头像稍远，右侧相机图标更轻。
12. **[Bottom tab bar] 选中图标和书架轮廓不同** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:78`, `src/app/(tabs)/_layout.tsx:88`)
   - **Evidence**: 三屏选中的 Search 均从白色实心镜片变为空心细圈。首页镜片内部 (146, 784) pt 从 #FFFDFE 变为 #131114。Your Library 从三条简线变成带书脊细节的书本。
   - **Impact**: 四个标签的位置基本一致，选中图标的白色面积更小，书架图标更繁复。
13. **[Top artist result row] 认证勾由亮变暗** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:48`)
   - **Evidence**: 蓝色认证章里的勾从浅蓝色变成近黑色，勾内采样分别为 #9DECFF 和 #141115。徽章中心从约 x=135 移到 139.7 pt。
   - **Impact**: 艺名旁的勾从亮色高光变成深色镂空效果。
14. **[Featuring Laufey carousel] 封面和标题略低，封面多了圆角** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:64`, `src/features/search-results/featuring-carousel.tsx:85`)
   - **Evidence**: 三张封面顶边从 y=339 移到 343 pt，第一张标题顶边从 y=464 移到 468 pt。参考图为直角，候选图首张封面的顶边在左上角内缩约 2 pt。
   - **Impact**: 整排封面和标题略向下偏，方形封面的边角更圆。
15. **[Mixed results list] 结果行略低，封面边角和加号不同** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:110`, `src/components/ui/save-circle-button.tsx:43`)
   - **Evidence**: 前三张封面顶边从 y=516、580、644 移到 521、585、649 pt，直角变成圆角。首行加号圆圈直径从 16.7 增至 20 pt。
   - **Impact**: 列表整体低了 5 pt，右侧重复出现的加号更醒目。

COUNTS: H=0 M=10 L=5
