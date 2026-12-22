## Coverage
- 对照了 `reference/` 与 `rendered/` 中 Search Home、Search Results、Artist Profile 的 3 对原图，以及 `compare/` 中的 3 张总览和 11 张局部图。覆盖全部 16 个组件，共用底栏只计一次。
- 在 1179 × 2556 px 原图上测量可见轮廓、文字边界、间距、换行和图像区域的平均 RGB。坐标从屏幕左上角起算，像素除以 3 得到 pt。下文数值均按原图、候选图的顺序列出。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 首页各节标题上方留白过多** (`compare/overview-screen-1.png`, `src/screens/search-home.tsx:150`)
   - **Evidence**: 搜索框底边到 Start browsing、第二排卡片底边到 Discover 的间距均从约 20.3 pt 增至 27.7 pt。Browse all 标题顶端从 y=647.7 移至 658 pt。
   - **Impact**: 标题离上一块内容更远，下方两节的标题明显偏低。

2. **[Search entry bar] 搜索提示语过粗** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:147`)
   - **Evidence**: 白框同高 48 pt。相同提示语的可见宽度从 217.3 增至 231.3 pt，RGB 三通道均低于 120 的文字面积从约 601 增至 1022 pt²。
   - **Impact**: 原图的常规字重变成了醒目的粗体，提示语和栏目标题抢眼程度接近。

3. **[Start browsing grid] 倾斜封面放大，主体被裁掉** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:161`)
   - **Evidence**: Music 和 Podcasts 的封面左端分别从 x≈132、321 移至 125、313 pt，卡片右边界基本不变。Music 人脸只剩一部分，Podcasts 封面底部的字也被截去。
   - **Impact**: 四张卡片右侧都更拥挤，原图中能辨认的封面细节消失了。

4. **[Discover something new] 卡片下半部渐变过暗** (`compare/s1-discover.png`, `src/screens/search-home.tsx:47`)
   - **Evidence**: 对齐首张图上沿后，取 x=40–96 pt、距图顶约 136–158 pt 的区域，平均 RGB 从 (76, 66, 62) 降至 (41, 36, 33)。首张图的标签宽度也从 77.3 增至 89.7 pt。
   - **Impact**: 人物腿部和座椅细节暗了很多，底部白字更突出。

5. **[Browse all] 首卡标题换行，封面沉到底部** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:159`, `src/screens/search-home.tsx:165`)
   - **Evidence**: 原图的「2025 in Music」在一行内，候选图的 Music 单独占第二行。斜封面顶端距卡顶从约 19 增至 44 pt。
   - **Impact**: 两张卡片都成了双行标题，右侧封面大半落在底栏暗部。

6. **[Bottom tab bar] 三屏底栏的图标样式和选中标记不同** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:39`, `src/app/(tabs)/_layout.tsx:48`, `src/app/(tabs)/_layout.tsx:57`)
   - **Evidence**: Home 和 Your Library 从空心轮廓变成实心图标，选中的 Search 放大镜丢了白色圆心。放大镜内亮色面积从约 197 降至 100 pt²。
   - **Impact**: 未选中的两个图标更重，当前搜索页的选中标记反而变弱。

7. **[Sticky search header & filter chips] 输入框多出放大镜** (`compare/s2-header-chips.png`, `src/features/search/search-header.tsx:29`)
   - **Evidence**: 原图直接显示查询词，候选图前面多了约 13.3 pt 宽的放大镜。「laufey」起点从 x=28.3 移至 52.3 pt。
   - **Impact**: 查询词右移 24 pt，输入框左侧的构图明显不同。

8. **[Upcoming event row] 活动地点末词单独换行** (`compare/s2-artist-event.png`, `src/components/library-actions.tsx:122`, `src/components/library-actions.tsx:145`)
   - **Evidence**: 原图的活动类型和地点在同一行。候选图将 York 挤到下一行，整组文字从 y=244–277.3 pt 扩至 237.7–284.7 pt。
   - **Impact**: 日期旁的两行文字变成三行，几乎占满日期块的高度。

9. **[Full-bleed artist hero] 头图渐变压暗面部，艺名过大** (`compare/s3-hero-header.png`, `src/features/artist/profile-header.tsx:60`, `src/features/artist/profile-header.tsx:133`)
   - **Evidence**: 面部 x=63–142、y=235–258 pt 区域的平均 RGB 从 (120, 83, 67) 降至 (65, 46, 38)。Laufey 字样宽度从 142.3 增至 164.3 pt。
   - **Impact**: 眼部和额头淡入黑色背景，更宽更重的白色艺名占据了头图下方。

10. **[Artist content tabs] 标签与播放控件之间空隙过大** (`compare/s3-actions-tabs.png`, `src/features/artist/profile-header.tsx:135`, `src/features/artist/profile-header.tsx:146`)
   - **Evidence**: 播放圆钮底边到 Music 字顶的垂直间距从 15 增至 28.3 pt。绿色下划线从 y=438 移至 461 pt，右侧还多出一条贯穿屏幕的灰线。
   - **Impact**: 整排标签明显远离操作区，选中标记也更靠下。

11. **[Popular tracks list] 曲目区整体下移约 24 pt** (`compare/s3-popular-tracks.png`, `src/features/artist/profile-header.tsx:151`, `src/screens/artist-profile.tsx:106`)
   - **Evidence**: Popular 标题顶端从 y≈465 移至 489 pt，首张封面从 y=500 移至 524.3 pt。前四行间距均为 64 pt，整体偏移延续了上方标签的位移。
   - **Impact**: 第四首歌的封面和播放量更深地落入底栏渐变，第五首歌名从底栏图标上方移到图标同一高度。

### Low
12. **[Top bar & avatar] 顶栏偏高，相机图标缩小** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:76`, `src/screens/search-home.tsx:134`)
   - **Evidence**: 头像中心从 y=91 移至 85.2 pt，Search 左端从 x=57 移至 62 pt。相机轮廓从 24 × 20 缩至 20 × 15.7 pt。
   - **Impact**: 头像和标题间距更宽，右侧相机显得更小、更轻。

13. **[Top artist result row] 艺人名和认证徽章更抢眼** (`compare/s2-artist-event.png`, `src/features/search/result-rows.tsx:27`)
   - **Evidence**: Laufey 从常规字重变为粗体，字宽从 47.3 增至 50.7 pt。蓝色徽章宽度从约 11 增至 14.3 pt，勾号由浅色变为深色。
   - **Impact**: 姓名与认证标记比原图更突出，和下方活动行的同名文字形成更强反差。

14. **[Featuring Laufey carousel] 封面与说明文字略低** (`compare/s2-featuring.png`, `src/features/search/result-rows.tsx:102`)
   - **Evidence**: 封面上沿从 y=339 移至 345.3 pt，首张说明文字从 y=464 移至 469.7 pt。第三张说明末尾由「Best Po…」变成「Best P…」。
   - **Impact**: 封面离标题稍远，末张说明少显示一个字母。

15. **[Mixed results list] 封面多了圆角，行尾控件略偏左** (`compare/s2-results-list.png`, `src/features/search/result-rows.tsx:95`, `src/components/library-actions.tsx:70`)
   - **Evidence**: 前三张 48 pt 方形封面由直角变为圆角。首行省略号中心从 x=327.3 移至 321.2 pt，加号外圈直径从 16.7 增至 19.3 pt。
   - **Impact**: 歌曲和专辑封面的边角与歌单一样圆，右侧按钮更显眼。

16. **[Listener count & action row] 操作行略低，关注按钮偏左** (`compare/s3-actions-tabs.png`, `src/features/artist/profile-header.tsx:135`)
   - **Evidence**: 月听众文字中心仍在 y≈336 pt，操作行中心从 y=376 移至约 381.7 pt。缩略图与 Follow 之间的间距从 24 缩至 18 pt。
   - **Impact**: 操作区离听众数稍远，左侧控件排得更紧。

COUNTS: H=0 M=11 L=5
