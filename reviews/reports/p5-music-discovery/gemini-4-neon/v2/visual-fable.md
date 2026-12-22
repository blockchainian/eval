## Coverage
- 对比了 `compare/` 下全部 14 张图：3 张 overview 和 11 张局部对比图。
- 用 Pillow 直接在 `reference/` 和 `rendered/` 的 1179×2556 原图上量了各元素的包围盒、行列色块和亮度，数值都按像素 ÷ 3 换算成 iOS pt。自制的放大裁切图和脚本放在 `.scratch/`。
- Screen 1 量了：头像、标题、相机图标、搜索栏及其图标和占位文字、三个分节标题、Start browsing 四张卡片及标签和插图、Discover 三张卡片及标签、Browse all 卡片顶部和标签及插图、底栏四个图标和文字、底栏渐变下的内容亮度。
- Screen 2 量了：顶部面板分界线、搜索框及其内容、Cancel、筛选 pill 及文字、艺人行、活动行、Featuring 标题和封面及说明文字、结果列表的封面和文字及右侧图标。
- Screen 3 量了：hero 分段平均亮度和底部过渡、返回图标、大标题、听众数、操作行各元素、标签页文字和下划线及分隔线、Popular 标题、曲目行的序号和封面及文字和图标。
- 状态栏、灵动岛、`Expo Go` 返回标记和 home indicator 属于系统 chrome，没有计入。
- 源码只用来定位样式所在行。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 分节纵向节奏不对，下半屏整体下移 9–17 pt** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-screen.tsx:314`)
   - **Evidence**: 分节标题上方的间距 reference 约 20–21 pt，candidate 约 28 pt；标题下方的间距 reference 为 16.5 / 20.3 / 19.7 pt，candidate 为 13.0 / 13.3 / 16.7 pt。累计结果：搜索栏 y=127.0→131.0；`Start browsing` 标题 y=195.3→207.0，卡片顶 230.5→239.0；`Discover something new` 标题 y=396.0→413.0，卡片顶 435.0→445.3；`Browse all` 标题 y=648.0→664.7，卡片顶 682.0→696.0。画布色 `#141115`、左右 16 pt 边距和顶部安全区一致，没有多出来的悬浮条或横幅。
   - **Impact**: 标题离上一节更远、离自己的内容更近，首屏露出的 `Browse all` 卡片比 reference 少约 14 pt。

2. **[Top bar & avatar] 相机图标明显偏小偏细，标题右移** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:152`)
   - **Evidence**: 相机图标 reference 24.0×20.0 pt、x=345.3–369.3、粗描边；candidate 18.3×14.3 pt、x=356.0–374.3、细描边，宽小 24%、高小 29%，右移约 5 pt。`Search` 标题左缘 x=57.0→62.0，宽 70.7→74.3 pt，头像到标题的间距 9→13 pt。头像里的 `A` reference 是常规字重，candidate 是粗体。头像直径和颜色 `#1BE68F` 吻合。
   - **Impact**: 右上角图标看起来像次要的小图标，顶栏左右两端的视觉分量不再平衡。

3. **[Search entry bar] 放大镜偏小，占位文字变成半粗体** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:310`)
   - **Evidence**: 放大镜 reference 21.0×21.0 pt、粗描边，candidate 16.0×16.0 pt、细描边，小 24%。占位文字 reference 是常规字重，candidate 是半粗体，对应源码 `fontWeight: '600'`；文字左缘 x=64.7→60.7。白色底条 361×48 pt、圆角和颜色吻合。
   - **Impact**: 图标轻、文字重，强调关系和 reference 相反，占位文字读起来像已输入的内容。

4. **[Start browsing grid] 卡片插图放大且被裁掉更多** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-category-card.tsx:131`)
   - **Evidence**: reference 的倾斜插图边长约 55 pt，左上角完整落在卡片内，`Podcasts` 卡能看到完整的 `GOOD HANG`；candidate 的插图边长不小于 62 pt，上沿被卡片顶边切掉，只露出 `GOO HAN`，其余三张卡同样只剩局部。插图横向占位 56.3→61.3 pt。标签左内边距 9.3→13.3 pt，例如 `Music` x=25.3→29.3。卡片 173×66 pt、列距 15 pt、行距 14 pt、四个底色和约 25° 倾角吻合。
   - **Impact**: 四张卡的封面都认不出是什么，卡片右侧显得拥挤。

5. **[Discover something new] `Music for you` 折成两行，标签字形偏宽** (`compare/s1-discover.png`, `src/features/search-home/discover-vertical-card.tsx:65`)
   - **Evidence**: reference 的 `Music for you` 是单行，宽 77.3 pt，y=601.3–613.0；candidate 折成 `Music for` / `you` 两行，y=592.7–603.3 和 612.7–623.0。同字号下字形更宽：`#avoidant` 61.4→67.3 pt，宽 10%；`#sad girl` 52.0→58.6 pt，宽 13%。标签左内边距 13.7→10.7 pt。卡片 110×191 pt、间距和圆角吻合。
   - **Impact**: 第一张卡的标签比另外两张高出一行，三张卡的文字基线不再对齐。

6. **[Browse all] `2025` 插图位置和缩放不对，卡片渐变偏亮** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-category-card.tsx:127`)
   - **Evidence**: 在 x=180 处插图上沿距卡片顶 reference 约 28 pt、candidate 约 48 pt，低了约 20 pt；reference 能看到完整的倾斜 `2025` 字样和条纹，candidate 放大后只剩一个字形的局部。标签大写高 11.7→12.6 pt，`2025 in Music` 宽 99.3→104.7 pt，左内边距 9→13 pt，上内边距 14.0→15.7 pt。卡片底色在顶边下方 55 pt 处 reference 已降到 `#63510A`，candidate 仍是 `#735C03`。卡片宽 173 pt、间距 15 pt 和顶部颜色吻合。
   - **Impact**: 卡片上的年度主题图认不出来，卡片下半截比 reference 更亮更黄。

7. **[Bottom tab bar] 图标字形和大小不对，渐变遮罩太弱，内容透出来和图标重叠** (`compare/s2-results-list.png`, `src/app/(tabs)/_layout.tsx:15`)
   - **Evidence**: 图标字形不同：`Home` reference 是简洁的房屋轮廓，candidate 带烟囱和实心门；`Your Library` reference 是两竖加一个斜框，candidate 是一排书；`Search` 激活态 reference 是加粗圆环，candidate 是细描边；`Create` 加号更细。图标尺寸 reference 20–22 pt，candidate 17.7–19.7 pt，其中 `Create` 22.0→18.7 pt，小 15%。文字整体高 2.7 pt，y=806.3→803.7。渐变遮罩：Screen 2 底栏后面的 `Santa Baby` 标题峰值亮度 reference 约 40/255，candidate 约 123/255；reference 从 y≈700 起就开始压暗，`Playlist` 副标题亮度 123，candidate 仍是 167。Screen 3 的第 5 行同样清晰透出。四个 tab 的水平位置一致，没有多出来的迷你播放条。
   - **Impact**: 三个屏幕的底栏图标都压在清晰可读的列表文字和封面上，`Search` 图标和 `Santa Baby` 叠在一起，底栏看起来没有底。

8. **[Sticky search header & filter chips] 搜索框多了放大镜，文字和 pill 的字重字号不对** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:57`)
   - **Evidence**: candidate 在搜索框左侧多了一个 12 pt 的放大镜图标，x=27.7–39.7，reference 没有；查询文字左缘因此从 x=28.3 移到 50.3。`laufey` 宽 43.0→37.0 pt、高 15.3→13.0 pt，小约 14%。搜索框宽 307.3→299.3 pt，清除按钮 12.3→10.0 pt 并左移 9 pt。`Cancel` 宽 38.3→43.3 pt，大 13% 且更粗。pill 文字 reference 是常规字重，candidate 是半粗体，对应源码 `fontWeight: '600'`，`Playlists` 宽 46.0→51.0 pt。pill 整排高 4 pt，y=115.3–146.7→111.3–142.7。面板 `#211E21`、分界线 y=155、搜索框 `#373438` 和 32 pt 高、pill `#403E41` 和 8 pt 间距吻合。
   - **Impact**: 搜索框的构成和 reference 不同，`Cancel` 和 pill 比查询文字更抢眼。

9. **[Full-bleed artist hero] 照片整体压暗，返回图标低 19 pt** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero-header.tsx:38`)
   - **Evidence**: hero 分段平均亮度 y=150–180 为 62→51，y=180–210 为 54→40，y=210–240 为 45→31，y=240–270 为 35→24，中下部暗 18%–31%。reference 的照片一直可见到 y≈318 的硬边，candidate 在 y≈280 就已经完全融进 `#111111`。返回图标 y=60.3–75.7→79.3–94.7，低 19 pt，x 一致。`Laufey` 大标题宽 142.4→152.6 pt，宽 7%，位置一致。hero 高度和全出血布局吻合。
   - **Impact**: 人像的脸和手明显发灰发暗，照片下缘没有 reference 那条清楚的边界，返回按钮掉到了状态栏下面一截。

10. **[Listener count & action row] `Follow` 和 `•••` 左移约 10 pt，随机播放图标偏小** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:173`)
    - **Evidence**: `Follow` pill x=72.0–144.3→62.0–134.0，缩略图到 pill 的间距 24→14 pt。`•••` x=171.3–189.3→162.7–177.7，左移 9–12 pt，整体宽 18→15 pt。随机播放图标 22.7×20.0→18.3×14.3 pt，宽小 19%、高小 28%，描边更细。听众数文字 y=330.3→325.0，高 5.3 pt，宽 140→150 pt，颜色峰值 194→167。缩略图 32×40 pt、pill 72×32 pt、播放按钮 49 pt 和 `#1ED860` 吻合。
    - **Impact**: 左侧三个控件挤在一起，随机播放图标在绿色播放键旁边显得很弱。

11. **[Artist content tabs] 标签页整体低 10–13 pt，底下多了一条分隔线** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-content-tabs.tsx:64`)
    - **Evidence**: 标签文字 y=415.0–429.7→425.3–439.7，低 10.3 pt；下划线 y=438.0–440.0→451.0–453.3，低 13 pt，文字到下划线的距离 8.3→11.3 pt。candidate 在 y≈453.5 多了一条贯穿全宽的细分隔线，reference 没有。未选中的标签 reference 是常规字重，candidate 是半粗体，颜色峰值 190→167。四个标签的宽度和 25 pt 间距、下划线宽 44 pt 和绿色吻合。这个偏移把下面的 `Popular` 标题和曲目行一起往下带了约 9.7 pt。
    - **Impact**: 标签页离操作行更远，多出来的横线把页面切成上下两块。

### Low
1. **[Top artist result row] 认证徽章偏大，名字偏粗** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:45`)
   - **Evidence**: 蓝色徽章 10.0×10.0→12.7×12.7 pt，x=130.0→133.3。`Laufey` 宽 46.6→49.3 pt，字重比 reference 重。头像 48 pt、`Artist` 副标题、`Follow` pill 72.3×34.0 对 73.0×35.0 pt 吻合。
   - **Impact**: 并排看时徽章和名字比 reference 略重。

2. **[Upcoming event row] 日历块的 `Dec` 变灰变宽，`+` 按钮略大** (`compare/s2-artist-event.png`, `src/components/ui/event-calendar-tile.tsx:37`)
   - **Evidence**: `Dec` reference 是白色粗体、宽 16.6 pt，candidate 是灰色中等字重、宽 19.3 pt；`12` 宽 16.7→20.7 pt，高度都是 13 pt。副标题里 `•` 两侧的空隙更大，整行宽 246.0→255.4 pt。`+` 圆形按钮 16.7→18.3 pt。日历块 48×48 pt、位置和 `#211E21` 吻合。
   - **Impact**: 日期块的月份不如 reference 醒目，其余要并排才看得出。

3. **[Featuring Laufey carousel] 说明文字不是粗体，封面多了圆角，整体低 4 pt** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:91`)
   - **Evidence**: 封面下的说明文字 reference 是粗体，candidate 是 `fontWeight: '500'`；`This Is Laufey` 宽 79.4→84.3 pt。reference 的封面是直角，candidate 有约 4 pt 圆角。标题 y=307.3→311.3，封面 y=339.0→343.7，这个 4 pt 偏移也带着下面的结果列表一起下移。封面 113–114 pt 见方、14 pt 间距和两行截断吻合。
   - **Impact**: 说明文字的分量比 reference 轻，封面四角略软。

4. **[Mixed results list] 封面圆角偏大，`+` 按钮略大** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:92`)
   - **Evidence**: 48 pt 封面的圆角 reference 约 1–2 pt，candidate 约 4 pt。`+` 圆形按钮 16.7→18.3 pt；`•••` x=319.3–335.3→315.7–330.7。副标题里 `•` 两侧空隙更大，`Song • Laufey` 宽约 79.7→84.0 pt。标题字重比 reference 略重。64 pt 行距、标题和副标题的字号、歌曲行双图标和专辑行单图标的构成吻合。
   - **Impact**: 并排才看得出封面四角更圆、右侧图标略大。

5. **[Popular tracks list] 序号偏大偏粗，视频图标是实心的，封面和文字右移 6 pt** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:64`)
   - **Evidence**: 序号高 9.3→10.9 pt、宽 6.7→8.3 pt，字重更重。第 3 行的视频图标 reference 是描边矩形加三角，candidate 是 `play.rectangle.fill` 实心矩形。封面 x=42.0→48.0，标题 x=103.7→109.3。标题到播放数的行距 24.6→21.3 pt；播放数 `937,554,546` 宽 72.3→80.7 pt。右侧 `•••` 中心右移约 6 pt，宽 18→15 pt，亮度峰值 135→179。封面圆角约 2→4 pt。64 pt 行距和 48 pt 封面吻合。底栏后面的渐变问题已记在 Bottom tab bar。
   - **Impact**: 序号比 reference 抢眼，行内元素略偏右、略挤，要并排对比才明显。

COUNTS: H=0 M=11 L=5
