## Coverage
- 对照了 `reference/` 和 `rendered/` 中的三组原尺寸截图，逐一查看了 `compare/overview-screen-1.png` 至 `overview-screen-3.png` 和下列 11 张局部对照图。共检查 16 个组件，三屏底栏合并记录。
- 用 Pillow 读取 1179 × 2556 px 原图，测量可见边界、间距、图案位置、文字行数和像素颜色。坐标从屏幕左上角起算，像素除以 3 换算为 pt。下文均按原图、候选图的顺序比较，文字尺寸指可见字形范围。

## Findings

### High
None.

### Medium
1. **[Top bar & avatar] 顶栏上移，相机图标缩小** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:40`, `src/screens/search-home.tsx:85`)
   - **Evidence**: 头像中心从 y=91 移至 81.2 pt，Search 顶边从 y=82.3 移至 72.3 pt。相机轮廓从 24 × 20 缩至 20 × 15.7 pt。
   - **Impact**: 头像和标题更靠近屏幕上方，右侧相机显得偏小。

2. **[Search entry bar] 搜索框偏高，提示语过粗** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:89`)
   - **Evidence**: 两图搜索框都高 48 pt，顶边从 y=127 移至 115 pt。提示语由常规体变成粗体，字形总宽从 217.3 增至 231.3 pt。放大镜宽度从 21.3 缩至 17.7 pt。
   - **Impact**: 搜索框上移 12 pt，提示语比原图更抢眼，左侧图标的分量变轻。

3. **[Start browsing grid] 斜放封面的主体被裁掉** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:96`)
   - **Evidence**: 在 x=150 pt 处，Music 封面的白色斜线距卡顶约 43 pt，候选图约 60 pt。斜线下方的封面字样大半消失，右侧人脸只剩一部分。Podcasts 和 Live Events 也裁掉了更多人物。
   - **Impact**: 四张卡仍排成两列，但封面变成局部特写，人物和封面标题更难辨认。

4. **[Discover something new] 首张卡标题换行，底部压暗过多** (`compare/s1-discover.png`, `src/screens/search-home.tsx:65`, `src/screens/search-home.tsx:100`)
   - **Evidence**: 原图的 Music for you 只有一行，顶边在 y=601.3 pt。候选图的 Music for 从 y=584 pt 开始，you 单独占第二行。首卡底部从 (69, 614) pt 起的 3 × 3 pt 区域平均色从 #352E29 变为 #171311。
   - **Impact**: 首张卡的文字比另外两张多占一行，人物腿部和鞋子的细节也更暗。

5. **[Browse all] 年度封面放大，图案向左侵入卡面** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:97`)
   - **Evidence**: 2025 in Music 封面上方的黑色圆孔在原图 y=729 pt 附近横跨约 7 pt，中心约在 x=156 pt。候选图在 y=724 pt 附近横跨约 15 pt，中心约在 x=142 pt。右卡同样只露出放大的局部图案。
   - **Impact**: 两张卡都只看到一截放大的数字，原图右侧的细线和下方条纹大幅减少。

6. **[Bottom tab bar] 底栏遮罩过浅，列表内容透到导航图标下** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:22`)
   - **Evidence**: 在 x=108–134、y=771–792 pt 的第五行歌名区域，最亮像素在第二屏从 #2A282B 变为 #909090，第三屏从 #373737 变为 #909090。第一屏 x=45、y=770 pt 起的 3 × 3 pt 卡面平均色从 #241F12 变为 #3F340A。
   - **Impact**: 原图里几乎隐去的 Santa Baby 和行尾操作在候选图仍清楚可见，紧贴 Search 和 Create 图标。首页卡片也更明显地透过底栏。

7. **[Sticky search header & filter chips] 搜索框多出放大镜，筛选项横向收紧** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:77`, `src/screens/search-results.tsx:145`)
   - **Evidence**: 原图直接显示查询词，候选图左侧多了约 13 pt 宽的放大镜，查询词起点从 x=28.3 移至 49.3 pt。Profiles 胶囊左缘从 x=345.7 移至 334.7 pt。
   - **Impact**: 查询词明显右缩，下方筛选条在右边露出了更多第五项文字。

8. **[Top artist result row] 艺人行上移，姓名和认证标记过重** (`compare/s2-artist-event.png`, `src/screens/search-results.tsx:149`, `src/components/ui/catalog-row.tsx:54`)
   - **Evidence**: Follow 边框顶边从 y=178 移至 170 pt，姓名顶边从 y=180 移至 171.3 pt。Laufey 由常规体变成粗体，蓝色认证标记从约 11 增至 14.3 pt 宽，浅色对勾变成深色。
   - **Impact**: 首行更贴近筛选条，姓名和认证标记比原图突出。

9. **[Upcoming event row] 地点折行，York 单独占一行** (`compare/s2-artist-event.png`, `src/components/ui/catalog-row.tsx:59`, `src/components/ui/catalog-row.tsx:95`)
   - **Evidence**: 原图活动说明在 y=265.3–277.3 pt 内一行显示完整地点。候选图说明从 y=252.3 pt 开始，New 后换行，York 位于 y=267.7–277.3 pt。
   - **Impact**: 日期旁的两行信息变成三行，艺人名被挤到接近日历顶边。

10. **[Mixed results list] 结果整体上移，操作列偏左** (`compare/s2-results-list.png`, `src/screens/search-results.tsx:108`, `src/screens/search-results.tsx:119`, `src/components/ui/music-ui.tsx:73`)
   - **Evidence**: 前四张封面顶边从 y=516、580、644、708 pt 移至 506、570、634、698 pt。首行省略号中心从 x=327.2 移至 310.8 pt，加号中心从 x=368.3 移至 354.8 pt。
   - **Impact**: 列表提前 10 pt 开始，右侧操作按钮离屏幕边缘更远，底部多露出一截第五行。

11. **[Full-bleed artist hero] 渐变遮暗脸部，艺人名过宽** (`compare/s3-hero-header.png`, `src/screens/artist-profile.tsx:46`, `src/screens/artist-profile.tsx:149`)
   - **Evidence**: 脸部从 (110, 226) 和 (80, 248) pt 起的两个 10 × 10 pt 区域，平均色分别从 #A06E59 变为 #533B30、从 #A18371 变为 #423730。Laufey 字形宽度从 142.3 增至 158 pt。返回箭头中心从 y=68 移至 81.2 pt。
   - **Impact**: 人脸和照片下缘的纹理明显变暗，白色艺人名占据更多画面，返回箭头也更靠下。

12. **[Listener count & action row] 更多按钮靠近 Follow，随机播放图标缩小** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:62`, `src/screens/artist-profile.tsx:152`)
   - **Evidence**: Follow 右缘到省略号左缘的空隙从 27 缩至 16.7 pt，省略号中心从 x=180.3 移到 166.8 pt。随机播放图标从 22.7 × 20 缩至 18.3 × 14.3 pt。
   - **Impact**: 左侧按钮挤得更紧，右侧随机播放图标与绿色播放键的大小差距更明显。

13. **[Artist content tabs] 标签和选中线整体下沉** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:158`)
   - **Evidence**: Music 顶边从 y=415 移至 424 pt。绿色选中线同为 44 pt 宽，顶边从 y=438 移至 449 pt，厚度从 2 增至 3 pt。
   - **Impact**: 操作行和标签之间的空白变大，选中线更粗，也更靠近 Popular。

14. **[Popular tracks list] 标题下移，行尾菜单从灰色变成白色** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:127`, `src/screens/artist-profile.tsx:163`)
   - **Evidence**: Popular 顶边从 y=464.7 移至 472.7 pt。前三行封面均向右、向下各移 4 pt。三行省略号的最亮像素都从 #878787 变为 #FFFFFF，中心从 x=361 移至 354.8 pt。
   - **Impact**: 列表标题更靠下，右侧一列亮白菜单和歌名一样醒目。第三行 Video 前的矩形播放标记也换成了摄像机轮廓。

### Low
15. **[Screen 1 layout & canvas] 分区之间的留白偏大** (`compare/overview-screen-1.png`, `src/screens/search-home.tsx:84`)
   - **Evidence**: 首组网格底边到 Discover 标题的间距从约 20.3 增至 28 pt。推荐卡底边到 Browse all 标题的间距从约 20.7 增至 28.7 pt。
   - **Impact**: 两个分区标题都离上方卡片稍远，首页纵向排布更松。

16. **[Featuring Laufey carousel] 封面下方的标题变细，间距缩短** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:155`)
   - **Evidence**: 三张封面下的标题均由粗体变成常规体。首张封面底边从 y=452 移至 448 pt，文字顶边从 y=464 移至 457.7 pt，图文间距从 12 缩至 9.7 pt。
   - **Impact**: 标题更贴近封面，字重较轻，第三张标题仍按相同位置换行。

COUNTS: H=0 M=14 L=2
