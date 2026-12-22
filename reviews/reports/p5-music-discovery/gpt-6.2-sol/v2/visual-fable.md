## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张整屏图，以及 `compare/` 下全部 14 张对比图：3 张 overview、4 张 s1、4 张 s2、3 张 s3。
- 用 Pillow 和 numpy 在 1179×2556 原图上量了各元素的包围盒、取样颜色、圆角行内缩、文字墨迹占比和分段亮度，数值全部换算成 iOS pt。脚本放在 `.scratch/`。
- 量过的内容：画布色与左右边距；三屏各区块标题、卡片、行、封面、按钮、图标的位置和尺寸；Start browsing 插图的倾角和露出范围；Browse all 渐变取样；底部标签栏图标、文字和后方内容的透出亮度；搜索结果页顶部面板分界、搜索框、筛选胶囊；艺人页头图分段亮度、标题、返回箭头、操作行、标签页下划线、Popular 列表。
- 状态栏、灵动岛、Home 指示条、fixture 文案和小于 2 pt 的差异都没有计入。

## Findings

### High
None.

### Medium
1. **[Search entry bar] 占位文字变成粗体，放大镜偏小偏细** (`compare/s1-header-search.png`, `src/screens/search-discover-screen.tsx:107`)
   - **Evidence**: 搜索条本身一致，都是 361×48 pt、x=16、白底、约 6 pt 圆角。参考图的 `What do you want to listen to?` 是常规字重，宽 217.7 pt，纯黑；候选是粗体 `fontWeight: '700'`，宽 231.3 pt，颜色 `#141115`。放大镜参考 21.7×21 pt、粗描边，候选 18.3×18.3 pt、细描边，小约 15%，见 `search-discover-screen.tsx:65`。图标左缘 33.0 → 30.3 pt，文字左缘 64.7 → 61.7 pt。
   - **Impact**: 白色搜索条里唯一一行字从轻量提示变成了重磅粗体，搜索条的视觉重心明显变重。

2. **[Browse all] `2025 in Music` 折成两行，插图位置偏低，卡片整体下移** (`compare/s1-browse-all-tabs.png`, `src/screens/search-discover-screen.tsx:113`)
   - **Evidence**: 参考图 `2025 in Music` 是单行，宽 100 pt，y=696–708；候选折成 `2025 in` 和 `Music` 两行，y=701–713.7 与 720–732.7，原因是 `tileLabel` 限宽 `65%`。`2025 in Podcasts` 两边都是两行，行距参考约 22 pt，候选约 19.3 pt。倾斜的 `2025` 插图在参考图里从卡片顶部下方约 20 pt 处开始，亮部 y≈702；候选从 y≈729 开始，低约 27 pt，露出面积更小，见 `search-discover-screen.tsx:114`。卡片顶边参考 y≈682，候选 y=688，低约 6 pt。卡片向下变暗的渐变也更弱：x=60 处 y=760 参考 `#362C12`，候选 `#5A4806`。卡片宽 173 pt、列距 15 pt、顶部色 `#8F7304` 与 `#62820C` 一致。
   - **Impact**: 第一张卡的标题多出一行，插图缩在右下角，两张卡看起来和参考图的版式不一样。

3. **[Bottom tab bar] 渐变遮罩太弱导致内容透出并与图标重叠，Home 和 Your Library 图标样式不对** (`compare/s2-results-list.png`, `src/app/(tabs)/_layout.tsx:20`)
   - **Evidence**: 参考图里标签栏后面的内容几乎被压黑：屏 3 第 5 行标题在 y=760–772 的最高亮度只有 63，封面 47；候选同位置标题亮度 170、封面 101，到 y≈800 才压到 30 左右。结果是屏 2 的 `Santa Baby` 行和屏 3 的第 5 行在候选里清晰可见，文字压在 `Search` 图标上，`•••` 和 `⊕` 压在 `Create` 图标上。图标方面，参考的 Home 是描边房子，候选是实心 `house.fill`，见 `_layout.tsx:38`；参考的 Your Library 是三条竖线，候选是实心书本 `books.vertical.fill`，见 `_layout.tsx:56`；参考的 Search 激活态是粗环放大镜，候选是细线放大镜。图标高度参考 21–22 pt，候选约 19 pt；图标顶边 775.5 → 779 pt，文字 806 → 804.5 pt；文字灰度 `#BBBBBB` → `#B3B3B3`。四个标签的水平位置一致，没有多出来的迷你播放条。
   - **Impact**: 三屏底部都能看到列表内容和标签图标叠在一起，Home 与 Your Library 的图标轮廓一眼就和参考图不同。

4. **[Sticky search header & filter chips] 搜索框里多了放大镜，`Cancel` 变粗变大，清除按钮变白** (`compare/s2-header-chips.png`, `src/screens/search-results-screen.tsx:43`)
   - **Evidence**: 参考图搜索框内只有 `laufey` 和 `×`，文字左缘 x=28.3；候选在左侧加了一个 13×13 pt 的白色放大镜，文字被推到 x=49.3，右移 21 pt。`Cancel` 参考为常规字重、宽 38.3 pt、字高 9.7 pt；候选为粗体、宽 47 pt、字高 11.3 pt，大约 20%，见 `search-results-screen.tsx:138`。`×` 参考 12.7 pt、灰色 `#C2BFC2`，候选 10.7 pt、纯白。搜索框宽 307.3 → 299.7 pt，高 32 pt 和填充色 `#373438` 一致。筛选胶囊高 32 pt、间距 8 pt、填充色 `#403E41` 一致，但每个窄 2.5–4.5 pt，整排上移 4 pt，y=115 → 111，所以第五个 `Profiles` 在候选里完整露出，参考图里被裁成 `Profil`。`#211E21` 面板下边界 155 → 153 pt。
   - **Impact**: 搜索框多了一个参考图没有的图标，`Cancel` 比参考图抢眼得多，顶部区域一眼能看出不同。

5. **[Upcoming event row] 副标题折成两行，`Dec` 的样式不对** (`compare/s2-artist-event.png`, `src/components/music/catalog-row.tsx:30`)
   - **Evidence**: 参考图 `Event • Madison Square Garden, New York` 是单行，y=265–277，右缘 x=323.7；候选在 `New` 后换行，`York` 落到第二行，三行文字占满 y=232–280，标题顶边从 244 上移到 232.3，高了约 12 pt。日历块里的 `Dec` 参考是白色粗体、宽 16.7 pt、字高 7.7 pt；候选是灰色 `#B3B3B3` 常规字重、宽 22.3 pt、字高 9.3 pt。`12` 参考 16.3×13 pt，候选 19×13.7 pt。日历块本身一致，48×48 pt、`#211E21`、约 4 pt 圆角，位置上移 3 pt。副标题灰度 `#C4C1C4` → `#B3B3B3`。右侧 `+` 按钮的偏移和放大与结果列表同源，记在 Mixed results list 里。
   - **Impact**: 这一行从两行文字变成三行，显得拥挤；日历块里月份从白色粗体小字变成灰色大字，层级反了。

6. **[Mixed results list] 右侧操作图标整体左移 13–17 pt，`⊕` 放大，`•••` 变白** (`compare/s2-results-list.png`, `src/components/music/catalog-row.tsx:64`)
   - **Evidence**: `⊕` 参考 17.3×16.7 pt，x=359.7–377，右缘贴齐 16 pt 边距；候选 21×21 pt，x=344.7–365.7，距右边 27.3 pt，中心左移 13 pt，大约 21–26%，来源是 `size={25}`。`•••` 参考 x=318.7–335.7、灰色 `#C1BEC1`；候选 x=301.7–320、纯白 `#FFFFFF`，左移约 16.5 pt。`•••` 与 `⊕` 的间距参考 24 pt，候选 24.7 pt，说明是整组左移。行距 64 pt、封面 48×48 pt、标题宽度都一致，例如 `From The Start` 104.3 对 106.7 pt；各行整体上移 3–4 pt。副标题灰度 `#C4C1C4` → `#B3B3B3`，标题到副标题的行距 21.3 → 21.7 pt。
   - **Impact**: 右侧图标列不再贴右边距，离屏幕边缘多出一截空白，圆形加号也明显更大。

7. **[Full-bleed artist hero] 头图上下都被压暗，底部硬边消失，返回箭头下移 13 pt，标题宽了 16%** (`compare/s3-hero-header.png`, `src/screens/artist-profile-screen.tsx:112`)
   - **Evidence**: 分段平均亮度，左半屏：y=0–40 参考 52–68，候选 26–32；y=180–260 参考 79、83、70、62，候选 58、53、39、30，脸部区域暗了约 30–50%。全宽 95 分位亮度在 y=200–260 参考 154、135、128，候选 96、72、57。候选在顶部加了一层 `#11111148` 暗罩，底部渐变也更重。参考图头图在 y=318 有一条清晰的下边界，候选从 y≈280 起就完全融进 `#111111`，没有边界。返回箭头参考 8.3×15.3 pt，位于 x=26.7、y=60.3；候选 11×19 pt，位于 x=20.3、y=71.7，中心下移约 13 pt、左移 5 pt，大约 25%，见 `artist-profile-screen.tsx:69` 和 `:210`。`Laufey` 标题参考宽 142.3 pt、y=263.3–307；候选宽 165 pt、y=268.3–314.3，宽 16%，底边低 7 pt，几乎贴到头图底部，见 `artist-profile-screen.tsx:211`。头图是全出血并延伸到状态栏下，这点一致。
   - **Impact**: 头图整体比参考图暗，人脸发灰；标题更宽更靠下，返回箭头掉到状态栏下方更远的位置。

### Low
1. **[Screen 1 layout & canvas] 字体不同，区块标题上下留白分配不对** (`compare/overview-screen-1.png`, `src/screens/search-discover-screen.tsx:108`)
   - **Evidence**: 画布 `#141115` 和 16 pt 左右边距一致，没有多余的界面元素。候选没有设置字体，用的是系统字体，参考图是几何无衬线体，所以三屏的标题普遍宽 5–8%，例如 `Start browsing` 130.7 → 136.7 pt、`Discover something new` 216.7 → 228.3 pt、`Featuring Laufey` 149.3 → 156.7 pt，这一条只在这里记一次。头部和搜索条整体高 4 pt，头像中心 y=91 → 87.2，搜索条 127–175 → 123–171。区块标题反而偏低：`Start browsing` 195.3 → 198，`Discover something new` 396 → 404，`Browse all` 647.7 → 655.7。标题上方间距参考约 20 pt，候选约 27 pt；标题下方间距参考约 20 pt，候选约 14 pt。
   - **Impact**: 并排看时标题离上一块更远、离自己的卡片更近，字形也更宽。

2. **[Top bar & avatar] 相机图标偏小偏细，`A` 变粗，标题右移** (`compare/s1-header-search.png`, `src/screens/search-discover-screen.tsx:51`)
   - **Evidence**: 相机图标参考 24×20 pt、粗描边，x=345.3–369.3；候选 20×15.7 pt、细描边并带闪光点，x=355–375，小约 17–21%，右移约 6 pt。头像尺寸和颜色一致，33×33 pt、`#1BE68F`；里面的 `A` 参考是常规字重深色字，候选是纯黑粗体，见 `search-discover-screen.tsx:99`。`Search` 标题字高一致 17.7 pt，左缘 57 → 62 pt，宽 71 → 76.3 pt。
   - **Impact**: 并排看时右上角相机更小更轻，头像里的字母更重。

3. **[Start browsing grid] 倾斜插图更大、位置更靠左下，没有圆角和投影** (`compare/s1-start-browsing.png`, `src/screens/search-discover-screen.tsx:114`)
   - **Evidence**: 卡片尺寸、间距、颜色一致：173×66 pt，列距 15 pt，行距 14 pt，四色取样与参考一致；位置差 1 pt 以内。倾角两边都约 25°。插图左下角在卡片内的位置，参考 x≈116、y≈51，候选 x≈108、y≈57，向左多伸 8 pt、向下多 6 pt，露出面积大约 8–10%。参考图插图有小圆角和投影，候选是直角且无投影。标签文字宽 5–8%，例如 `Music` 40.7 → 44 pt，左缘 25.3 → 27.7 pt。
   - **Impact**: 并排看时封面图裁得更狠，例如 `GOOD HANG` 的字被切掉更多。

4. **[Discover something new] 卡片文字偏大偏低，底部遮罩更重** (`compare/s1-discover.png`, `src/screens/search-discover-screen.tsx:121`)
   - **Evidence**: 三张卡一致，110×191 pt、间距 16 pt、约 10 pt 圆角，顶边 435.5 → 437 pt。文字 `Music for you` 参考宽 77.3 pt、字高 11.7 pt，位于 x=29、y=601.3；候选宽 90.3 pt、字高 13.3 pt，位于 x=25.3、y=605.7，宽约 17%，左移 3.7 pt，下移 4.4 pt。底部遮罩第二张卡 y=570–600 的平均亮度参考 22–23，候选 12–15，见 `search-discover-screen.tsx:79`。
   - **Impact**: 并排看时卡片底部文字更大更贴底，卡片下半截更黑。

5. **[Top artist result row] 艺人名变粗，认证徽章偏大，整行上移** (`compare/s2-artist-event.png`, `src/components/music/catalog-row.tsx:102`)
   - **Evidence**: 参考图 `Laufey` 与下面活动行的标题同字重，墨迹占比 0.25，宽 47.3 pt；候选为粗体，墨迹占比 0.34，宽 50.7 pt。徽章参考约 12.3 pt、偏暗的蓝 `#2777E0`，候选 13.3 pt、`#1978F4`，与名字的间距 4.3 → 6.3 pt。`Artist` 灰度 `#C1BEC1` → `#B3B3B3`。头像 48×48 pt 一致，y=170.3 → 165；`Follow` 按钮 72.7×34 对 73×35 pt，y=178 → 171.7，整行上移 5–6 pt。
   - **Impact**: 并排看时艺人名更重，这一行离顶部面板更近。

6. **[Featuring Laufey carousel] 封面下的标题从粗体变成常规字重** (`compare/s2-featuring.png`, `src/screens/search-results-screen.tsx:152`)
   - **Evidence**: 封面一致，114×114 pt、间距 14 pt，y=338.5 → 340。标题文字参考是白色粗体，墨迹占比 0.30–0.37；候选是常规字重，墨迹占比 0.22–0.26。宽度和换行一致，`Pop Rising presents Best Po…` 都是两行；行距参考 18 pt，候选 15.6 pt，第一行 y=464 → 462.7。区块标题 y=307.3 一致。
   - **Impact**: 并排看时封面下方的名称显得更轻、更挤。

7. **[Listener count & action row] 随机播放图标偏小，`•••` 左移并变灰，听众数字偏大** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile-screen.tsx:135`)
   - **Evidence**: 随机播放图标参考 24×20 pt、`#C4C4C4`、粗线，候选 18.3×14.3 pt、`#B3B3B3`、细线，小约 25%。`•••` 参考 x=171.3–189.3、白色，候选 x=161.7–180、灰色 `#B3B3B3`，左移 9 pt。`Follow` 按钮 72.3×32 pt 一致，左缘 72 → 68 pt。`36.2M monthly listeners` 参考宽 140 pt、`#C2C2C2`、y=330.3，候选宽 154.7 pt、`#B3B3B3`、y=325.7，宽约 10%，高 4.6 pt，见 `artist-profile-screen.tsx:213`。预览缩略图 32×40 pt 一致，边框灰度 `#A8A8A8` → `#8A868E`。播放按钮一致，49×49 pt、`#1ED860`、黑色三角。
   - **Impact**: 并排看时随机播放图标明显更小，三点菜单离 `Follow` 更近且更暗。

8. **[Artist content tabs] 标签页整体下移，下划线离文字更远** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile-screen.tsx:221`)
   - **Evidence**: 文字顶边参考 y=415，候选 y=421.3，低 6.3 pt；绿色下划线参考 y=438–440、厚 2 pt，候选 y=448.3–451、厚 2.7 pt，低约 10.5 pt；文字到下划线的间距 11 → 15 pt。下划线宽 44 pt、x=16、颜色 `#1ED860` 一致。标签左缘：`Clips` 84.7 → 89.7，`Events` 145.3 → 153.3，`Merch` 218.3 → 223.7，间距大了 4–5 pt。未选中文字灰度 `#BDBDBD` → `#B3B3B3`。`Music` 粗体白字一致。
   - **Impact**: 并排看时标签页离操作行更远，下划线悬得更低。

9. **[Popular tracks list] 播放次数字距偏宽，视频图标样式不同，`•••` 偏亮偏左** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile-screen.tsx:229`)
   - **Evidence**: 行距 64 pt、封面 48×48 pt、标题宽度一致，例如 `From The Start` 104 对 106.7 pt。`Popular` 标题和各行整体低 6–8 pt，标题 464.7 → 472.7，首行封面 499.7 → 505，来源是上面标签页的下移。播放次数 `937,554,546` 参考宽 72.3 pt，候选 79 pt，宽约 9%；灰度 `#BEBEBE` → `#B3B3B3`；标题到次数的行距 25 → 22 pt。第 3 行参考是圆角矩形里带播放三角的图标，整行宽 129.3 pt；候选是摄像机图标，整行宽 144.3 pt，见 `artist-profile-screen.tsx:177`。序号数字高 9.3–9.7 → 10.7–11 pt。右侧 `•••` 参考 x=352–370、暗灰 `#878787`、点径 3 pt；候选 x=345.7–364、`#B3B3B3`、点径 4 pt，左移 6.3 pt。封面左缘 41.7 → 44 pt。第 5 行透出标签栏的问题记在 Bottom tab bar 里。
   - **Impact**: 并排看时数字更松散，三点菜单更显眼，视频行的小图标不是同一个。

COUNTS: H=0 M=7 L=9
