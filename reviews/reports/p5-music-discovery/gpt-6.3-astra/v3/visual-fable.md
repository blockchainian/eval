## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张整屏图，以及 `compare/` 下全部 14 张对比图：3 张 overview，`s1-header-search`、`s1-start-browsing`、`s1-discover`、`s1-browse-all-tabs`、`s2-header-chips`、`s2-artist-event`、`s2-featuring`、`s2-results-list`、`s3-hero-header`、`s3-actions-tabs`、`s3-popular-tracks`。
- 用 Pillow 在 `1179×2556` 原图上按颜色和亮度阈值取包围盒，数值都换算成 iOS pt：画布与面板底色，各区块的上下边界，卡片与封面的宽高、间距和圆角，标题与正文的字宽和字高，图标包围盒与中心点，底栏四个 tab 的图标和文字位置，渐变区的取样颜色。
- 另外在 `.scratch/` 里裁了原始分辨率的局部图，核对分类卡封面、Discover 卡底部渐变、艺人页返回箭头和头图底边。
- `src/` 只用来定位样式行。状态栏和 home indicator 没有计入。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 右上角多出蓝色齿轮悬浮按钮，区块间距偏大** (`compare/overview-screen-1.png`, `compare/s1-header-search.png`, `src/screens/search-home.tsx:132`)
   - **Evidence**: 三张 rendered 图在 x 335–379、y 63–107 pt 处都有一个 44×44 pt 的蓝色圆形齿轮按钮，外圈还有光晕，reference 里没有。它在 Screen 1 完全盖住相机图标，在 Screen 2 盖住 `Cancel` 只露出一个 `C`，在 Screen 3 压在头图上。`src/` 里找不到这个按钮，看起来是截图时开发工具的悬浮层。画布色一致，都是 `#141115`，左右边距都是 16 pt。区块节奏不一致：搜索栏到 `Start browsing` 的间距 reference 20.3 pt、candidate 26.6 pt；卡片到下一个标题的间距 reference 19.7 / 21 pt、candidate 26.6 / 27.6 pt；结果是 `Discover something new` 标题低 6.6 pt，`Browse all` 标题低 7.6 pt、卡片低 7 pt，而顶栏高 3.6 pt、搜索栏高 6 pt。全局字体是系统 SF，reference 是几何无衬线体，同字号下标题宽约 5–6%：`Start browsing` 130.3 → 137.7 pt。
   - **Impact**: 每屏右上角都多一个显眼的蓝色按钮，还挡住相机图标和 `Cancel`；首页上半部更挤、下半部整体下移，字形观感也不同。
2. **[Search entry bar] 占位文字过粗，放大镜偏小偏粗** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:54`, `src/screens/search-home.tsx:131`)
   - **Evidence**: 搜索栏尺寸一致，都是 361×48 pt、白底。占位文字 reference 是常规字重，宽 217.3 pt，起点 x 64.7；candidate 是半粗体，宽 226.3 pt，起点 x 61.7。放大镜 reference 是细线 21×21 pt，x 33.3–54.3；candidate 是粗线 18.4×19 pt，x 30.3–48.7，小约 12%。整条栏高 6 pt，reference y 127–175，candidate y 121–169。
   - **Impact**: 搜索栏里的文字和图标明显更黑更重，不像 reference 那样轻。
3. **[Start browsing grid] 斜放封面放大并被多裁掉一截，标签偏大** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:143`)
   - **Evidence**: 卡片位置和尺寸一致，173×66 pt，列距 15、行距 14，四个底色都对。reference 的斜放封面边长约 54 pt，左边两个角都在卡内，能看到大半张封面，比如完整的 `GOOD HANG`。candidate 封面边长约 64 pt，大约 18%，并且下沉，左下角被卡片底边裁掉，只剩封面左上一块，`GOOD HANG` 只剩 `GO HA`。标签更粗更大：`Music` 宽 40.3 → 44.7 pt，高 11 → 12.6 pt；`Live Events` 宽 81 → 85.7 pt；标签左内边距 9.7 → 12.3 pt。
   - **Impact**: 四张卡的配图看起来被放大裁切，内容认不全，标签也更抢眼。
4. **[Browse all] 标题字号大约 30%，`2025 in Music` 被挤成两行** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:149`)
   - **Evidence**: 卡宽 173 pt、列距 15 pt、顶部颜色都对，`#8F7304` 和 `#62820C` 一侧取样为 `#8D7004` 和 `#5F7E0A`。标题数字高 reference 11.7 pt、candidate 15.4 pt。reference 的 `2025 in Music` 是一行，宽 99.4 pt；candidate 折成 `2025 in` / `Music` 两行。`2025 in Podcasts` 两边都是两行，但 candidate 行宽 83.7 pt，reference 64.3 pt。标题左内边距 9 → 12 pt。渐变下半段更暗：卡顶下 60 pt 处 reference `#5D4C0B`、candidate `#463705`，下 90 pt 处 `#251D12` 对 `#141210`。右侧 `2025` 配图更大：卡顶下 35 pt 处可见宽度 reference 36 pt、candidate 45.7 pt，只露出图形的一小块。卡片整体低 7 pt，原因见 Screen 1 layout & canvas。
   - **Impact**: 两张卡的标题又大又粗，换行方式和 reference 不同，配图也认不出是同一张。
5. **[Bottom tab bar] Home 和 Your Library 用了实心图标，reference 是线框图标** (`compare/s1-browse-all-tabs.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:34`, `src/app/(tabs)/_layout.tsx:52`)
   - **Evidence**: 三屏底栏表现相同。reference 的 Home 是线框房子，Your Library 是两竖线加一个斜框的线框图标，选中的 Search 是粗环放大镜；candidate 的 Home 是实心房子，Your Library 是实心书本，Search 是细线放大镜。四个 tab 的水平中心一致，误差在 0.6 pt 内。图标低 2.3–3.3 pt，reference y 775.7–796.4，candidate y 778–798；文字高 1.6–2 pt，reference y 806–814，candidate y 804.3–812；图标到文字的间距 9.9 → 7 pt。加号 22 → 19.4 pt。未选中颜色 reference 约 `#C4C2C5`，candidate `#B3B3B3`。底栏底色 candidate 从 y≈740 起是 `#100F11`，reference 在 Screen 1/2 保持 `#141115`、Screen 3 保持 `#111111`。没有多出的迷你播放条。
   - **Impact**: 底栏四个图标里有三个的造型和 reference 不一样，一眼能看出来。
6. **[Sticky search header & filter chips] 输入框窄 9 pt，清除按钮和 Cancel 左移** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:193`, `src/screens/search-results.tsx:202`)
   - **Evidence**: 面板色 `#211E21`、输入框色 `#373438`、输入框高 32 pt、y 67–99 都一致。输入框宽 reference 306 pt，x 16–322.3；candidate 297 pt，x 16–313。清除按钮 reference 是细线、灰色 `#C2BFC2`，x 299.3–312.3；candidate 是粗线纯白，x 285.7–298，左移约 14 pt。`Cancel` 起点 reference x 338，candidate x 328.7，并且是半粗体；它大部分被齿轮按钮挡住，见 Screen 1 layout & canvas。筛选胶囊宽度一致，69 / 71.3 / 77 / 81 pt，间距 8 pt，高 32 pt，但整体高 2 pt，reference y 115–147，candidate y 113–145；文字略粗，`Playlists` 宽 45.6 → 49.4 pt。面板底边 reference y 155，candidate y 157。
   - **Impact**: 输入框右端和清除按钮明显靠左，清除按钮更亮更粗。
7. **[Featuring Laufey carousel] 封面标题字重偏细，整块下移约 8 pt** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:220`, `src/screens/search-results.tsx:225`)
   - **Evidence**: 封面尺寸和间距一致，114×114 pt，列距 14 pt。封面下的标题 reference 是粗体，candidate 是中等字重；两行标题的行距 reference 18 pt，candidate 15.7 pt；第三项截断位置 `presents Best Po…` 变成 `presents Best P…`。`Featuring Laufey` 标题宽 148.4 → 156 pt，低 5.7 pt，reference y 307.3，candidate y 313。封面低 8.3 pt，reference y 339–452.7，candidate y 347.3–461；标题文字低 8 pt。原因是活动行到标题的间距 24.3 → 28 pt，标题到封面的间距 13 → 15.3 pt。封面 reference 是直角，candidate 有约 3 pt 圆角。
   - **Impact**: 封面下的名字不再是粗体，层次变弱；整个轮播连同下面的列表往下挪了一截。
8. **[Full-bleed artist hero] 返回箭头低 12 pt 且更粗，头图底部提前变黑** (`compare/s3-hero-header.png`, `src/screens/artist-header.tsx:38`, `src/screens/artist-header.tsx:66`)
   - **Evidence**: 头图都铺满到状态栏下，底边都在 y≈318 pt。返回箭头 reference 是细线 8.3×15.4 pt，中心 y 68；candidate 是粗线 10.3×17.3 pt，中心 y 80.3，背后还有一个很淡的 34 pt 深色圆底。`Laufey` 大标题宽 142.4 → 156 pt，约大 9.5%，字更粗；y 263.3–307 对 261.3–307.3。底部渐变更重：x 380 处 y 296 reference `#362118`、candidate `#191513`，y 308 `#302116` 对 `#141312`；reference 在 y 318 有一条清楚的图片底边，candidate 是完全融进 `#111111`。
   - **Impact**: 返回箭头位置和粗细都不对；头图下三分之一比 reference 暗，看不到清楚的底边。
9. **[Listener count & action row] Follow 和 `•••` 明显左移，`•••` 变灰，随机播放图标偏小** (`compare/s3-actions-tabs.png`, `src/screens/artist-header.tsx:88`, `src/screens/artist-header.tsx:137`)
   - **Evidence**: 预览缩略图一致，32×40 pt，边框 `#A7A7A7` 对 `#B3B3B3`。播放按钮一致，约 49×49 pt，`#1ED860`。`Follow` 胶囊尺寸一致，72–73×32 pt，但 x 72.2–144.5 变成 62.2–135.2，左移 10 pt。`•••` reference 是纯白，点径 3.4 pt，中心 x 180.5；candidate 是 `#B3B3B3`，点径 4.3 pt，中心 x 165.3，左移 15 pt。随机播放图标 reference 23×20 pt，candidate 20.7×16.3 pt，宽小 10%、高小 18%，线条造型也不同。听众数文字宽 140 → 154.7 pt，约大 10.5%，颜色 `#C2C2C2` 对 `#B3B3B3`。
   - **Impact**: 左边三个控件挤在一起，`•••` 不再是白色，右边的随机播放图标显得小。
10. **[Artist content tabs] 多出一条通栏分隔线，下划线低 11 pt，标签字号偏小** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:170`, `src/screens/artist-profile.tsx:188`)
    - **Evidence**: candidate 在 y 452 pt 有一条通栏的 `#393939` 细线，reference 没有。绿色下划线颜色和宽度一致，`#1ED860`、x 16–60，但 reference 厚 2 pt、y 438–440，candidate 厚 3 pt、y 449–452；标签底到下划线的距离 11 → 15.4 pt。标签字高 reference 11.4–12 pt，candidate 10–10.6 pt，约小 12%；未选中标签 reference 是常规字重，candidate 是半粗体，颜色 `#BBBBBB` 对 `#B3B3B3`。标签位置：`Music` x 17.5 → 18.5，`Clips` 84.8 → 89.5，`Events` 145.5 → 153.5，`Merch` 218.5 → 223.5；前两个间距 26.4 → 31.7 pt。标签整体低 7.3 pt，reference y 415–427，candidate y 422.3–433.6。这一行变高之后，下面的 `Popular` 标题和曲目行都低了 8–8.6 pt。
    - **Impact**: tab 栏下面多了一条线，绿色下划线离文字更远更粗，标签更小更密，下面的内容整体下移。

### Low
1. **[Top bar & avatar] 标题略大略偏右，头像字母偏粗** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:124`, `src/screens/search-home.tsx:125`)
   - **Evidence**: 头像颜色一致，`#1BE68F`，直径 reference 约 31–33 pt，candidate 33 pt。字母 `A` reference 是常规字重，candidate 是粗体。`Search` 标题宽 70.4 → 77.3 pt，约大 10%，起点 x 57.3 → 62；头像到标题的间距 9.3 → 13 pt。整行高 3.6 pt，头像中心 y 90.8 → 87.2。reference 的相机图标是 24×20 pt，x 345.3–369.3；candidate 里这个位置被齿轮按钮盖住，看不到，见 Screen 1 layout & canvas。
   - **Impact**: 并排看时标题稍大、离头像稍远，头像里的字母更黑。
2. **[Discover something new] 标签偏大并靠左 5 pt，底部遮罩更暗** (`compare/s1-discover.png`, `src/screens/search-home.tsx:73`, `src/screens/search-home.tsx:153`)
   - **Evidence**: 三张卡的宽度、间距和圆角基本一致：宽约 110–112 pt，间距 16 pt，高 192 对 190.7 pt。标签左内边距 reference 13.3–14 pt，candidate 8.3–9.3 pt。标签更宽：`Music for you` 77.3 → 86.7 pt，`#avoidant` 61 → 65 pt，`#sad girl` 52 → 56.4 pt；字高 9.4 → 10.6 pt。底部遮罩更重：第二张卡底部 30 pt 内的平均亮度 reference 21–31，candidate 7–10。卡片顶部低 2.3 pt。
   - **Impact**: 并排看时卡片底部更黑，文字稍大并贴近左边。
3. **[Top artist result row] 名字偏粗，认证徽章偏大** (`compare/s2-artist-event.png`, `src/screens/search-results.tsx:37`, `src/screens/search-results.tsx:218`)
   - **Evidence**: 头像一致，48×48 pt 圆形。`Laufey` reference 是常规到中等字重，宽 47.4 pt；candidate 是粗体，宽 50.7 pt。认证徽章蓝色部分 reference 10×10 pt，x 130–140；candidate 13.7×13.7 pt，x 135–148.7。`Artist` 副标题颜色 `#C1BEC1` 对 `#B3B3B3`。`Follow` 按钮 72.3×34 对 73×35 pt，边框 `#7E7B7F` 对 `#929092`，位置一致。整行低约 2 pt，头像 y 170.7 → 173。
   - **Impact**: 并排看时名字更粗，蓝色徽章更大。
4. **[Upcoming event row] 日历文字和加号偏大** (`compare/s2-artist-event.png`, `src/components/library-controls.tsx:62`, `src/components/library-controls.tsx:134`)
   - **Evidence**: 日历块一致，48×48 pt、`#211E21`。`Dec` 宽 16.7 → 21 pt、高 7 → 8.3 pt；`12` 宽 16.4 → 21 pt、高 13 → 14.3 pt。标题 `Laufey` 略粗，宽 47.4 → 49.4 pt。副标题宽 246 → 255.7 pt，右端 x 323.3 → 332.7，颜色 `#C5C2C6` 对 `#B3B3B3`。圆形加号直径 16.7 → 20 pt，中心 x 368.3 → 365，颜色 `#C2BFC2` 对 `#B3B3B3`。整行低约 2 pt。
   - **Impact**: 并排看时日历里的字和右侧加号都大一圈，副标题更长更暗。
5. **[Mixed results list] 右侧图标偏大偏左，副标题颜色偏暗** (`compare/s2-results-list.png`, `src/components/library-controls.tsx:62`, `src/components/library-controls.tsx:98`, `src/theme/tokens.ts:7`)
   - **Evidence**: 行距一致，64 pt；封面 48–49 pt，圆角相近；每行右侧图标的有无都对。圆形加号直径 16.6 → 20 pt，中心 x 368.5 → 364.8。`•••` 中心 x 327.5 → 321.2，左移 6 pt；点径 2.6 → 3.3 pt。图标和副标题颜色 reference 约 `#C2BFC2` / `#C4C1C4`，candidate `#B3B3B3`。标题字宽约大 5%，`From The Start` 104.4 → 109.4 pt。标题到副标题的行距 21.3 → 22 pt。各行低 5.3–6.3 pt，原因见 Featuring Laufey carousel。
   - **Impact**: 并排看时右侧图标更大、更靠左，灰色文字稍暗。
6. **[Popular tracks list] 序号和标题略重，播放数更宽，`•••` 更亮** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:193`, `src/screens/artist-profile.tsx:199`)
   - **Evidence**: 行距一致，64 pt；封面都是 48×48 pt，x 42 → 44。序号字高 9.3 → 10.6 pt。曲名起点 x 103.3 → 105.3，字重更重，`From The Start` 宽 104 → 109.4 pt。曲名到播放数的行距 25 → 22.4 pt。播放数宽 72.3 → 79 pt，颜色 `#BEBEBE` 对 `#B3B3B3`；第三行 `Video • 126,318,780` 宽 129.3 → 144.7 pt，视频图标和 `Video •` 前缀都在。`•••` reference 是暗灰 `#878787`，x 352–370；candidate 是 `#B3B3B3`，x 357.3–373。底部从 y≈738 起 candidate 压了一层更暗的底色 `#0C0C0D`–`#100F11`，reference 保持 `#111111`。`Popular` 标题和各行低 8–8.6 pt，原因见 Artist content tabs。
   - **Impact**: 并排看时列表文字稍重稍宽，右侧三个点更显眼。

COUNTS: H=0 M=10 L=6
