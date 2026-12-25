## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张全屏图，以及 `compare/` 下全部 14 张对比图：3 张 overview 和 11 张分区裁切。
- 用 Pillow 在 3× 原图上量了各元素的包围盒、行列分段、取样颜色和平均亮度，下文数值都已换算成 iOS pt。量过的内容包括：画布和面板底色、各区块的上下位置、头像、标题、搜索条、卡片和封面尺寸、卡片文字内边距、渐变和遮罩亮度、底栏图标和文字、屏二搜索框和筛选胶囊、各行头像封面和右侧图标、屏三头图亮度曲线、标题、返回箭头、操作行各按钮、标签下划线、热门列表的序号封面和播放数、底部渐隐的可见比例。
- 截图环境带来的三处差异没有计入 findings：
  - 三张候选图右上角都有一个 52×52 pt 的蓝色齿轮悬浮按钮，位置 x 331–383、y 59–111。`src/` 里找不到对应代码，判断是开发工具浮层。它盖住了屏一的相机图标和屏二的 `Cancel`，这两处只能从源码确认存在，无法做像素比对。
  - 屏二和屏三的候选图整体右移，屏二约 6.5 pt，屏三约 3.3 pt，左侧露出上一屏的窄条，顶部两角是圆角。两屏偏移量不同，源码里也没有产生偏移或圆角的样式，判断是转场动画还没停稳时截的图。屏二、屏三的 x 坐标都已扣掉这个偏移再比较。
  - 状态栏和 Home 指示条按规则排除。
- 候选画布色 `#141115`、屏二面板色 `#211E21`、屏三底色 `#111111`、16 pt 水平边距、各卡片和封面的尺寸都与参考一致，差值在 2 pt 以内。没有发现迷你播放条之类的多余界面。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 卡片插图被放大裁切** (`compare/s1-start-browsing.png`, `src/features/search-home/start-browsing-tile.tsx:36`)
   - **Evidence**: 参考里每张卡片右下角是一张完整的倾斜小封面，能看到整张图和圆角。候选的倾斜角度一致，约 25°，但图片内容放大了约 1.5 倍：`Podcasts` 封面上 "GOO" 三个字母参考宽约 23 pt，候选约 35 pt，只剩 "GOO / HAN" 露在卡片里，`Music`、`Audiobooks`、`Live Events` 同样只露出封面的一角。卡片文字左内边距参考 8.5–9 pt，候选 13 pt；上内边距参考 13 pt，候选 15 pt。文字宽度大约多 8%，`Music` 为 44 对 40.7 pt。卡片尺寸 173×66 pt、列间距 15 pt、行间距 14 pt 和四个底色都对得上。
   - **Impact**: 四张卡片的插图一眼看上去像被放大截断的色块，认不出原封面。

2. **[Browse all] 2025 插图被放大，渐变和文字处理不同** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-all-tile.tsx:18`)
   - **Evidence**: 参考的倾斜插图能看清竖排的 "2025" 字样和条纹图案，顶角在卡片顶边下方约 18 pt。候选的插图放大了约 2 倍，只剩一个大圆环形状，顶角在卡片顶边下方约 29 pt。参考的卡片顶部约 18 pt 保持纯色再往下渐暗，候选从顶边就开始渐暗，同一深度比参考暗约 15%，例如进入卡片 53–58 pt 处参考为 `#43560D`、候选为 `#39460F`。`2025 in Podcasts` 的第二行在参考里被渐变压暗，最亮像素是 `#E5F0CC`，候选是纯白。文字行距参考 22 pt，候选 19.4 pt；左内边距参考 10.3 pt，候选 13 pt；`2025 in Music` 宽 107 对 98.6 pt。卡片宽 173 pt 和列间距一致。
   - **Impact**: 两张年度卡片的插图认不出是 "2025"，卡片整体比参考更暗更平。

3. **[Bottom tab bar] 图标形状不对，整体偏高** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:15`)
   - **Evidence**: `Home` 参考是描边房子，候选是实心房子。`Your Library` 参考是两条竖线加一个斜角矩形，候选是一排书本的实心图标。选中的 `Search` 参考是粗环放大镜，候选是细线放大镜。图标高度参考 20–22 pt，候选 18–19.4 pt，小 10–15%；图标区参考 y 775.5–797，候选 y 772–790.5，中心高 5 pt。文字参考 y 806–814，候选 y 797.5–805，高 8.7 pt；图标到文字的间隔参考 9.5 pt，候选 7.3 pt。底部渐隐的起点比参考低约 30 pt 而且更陡：屏二第四行副标题在 y≈742 处，参考已经压暗到约 64%，候选还是 100%；屏三第五行封面在 y≈756 处，参考可见约 30%，候选约 50%。四个标签的水平位置、选中白色和未选中灰色都一致，三屏表现相同。
   - **Impact**: 底栏四个图标里有三个轮廓和参考不一样，整排图标和文字明显靠上，上方内容的淡出范围更短。

4. **[Sticky search header & filter chips] 搜索框里多了放大镜图标** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:44`)
   - **Evidence**: 参考的搜索框里只有 `laufey` 和右侧的 `×`，文字距搜索框左边 12 pt。候选在最左边多了一个 13 pt 宽的放大镜图标，文字被推到距左边约 33 pt。`laufey` 字样参考宽 42.7 pt、高 14.7 pt，候选宽 38.3 pt、高 13.7 pt，小约 10%，字重更粗。`×` 参考 12.3 pt 细线，候选 10.7 pt 粗线。筛选胶囊参考 y 115–147，候选 y 111–143，高 4 pt；面板下沿参考 155 pt，候选 153 pt。胶囊文字比参考粗。搜索框 307×32 pt、胶囊高 32 pt、间距 8 pt、填充色 `#373438` 和 `#403E41` 都一致。`Cancel` 被开发浮层盖住，没法比对。
   - **Impact**: 搜索框的构成和参考不同，查询文字的起始位置右移了约 21 pt。

5. **[Upcoming event row] 场馆文字被截断，日历块文字样式不同** (`compare/s2-artist-event.png`, `src/features/search-results/upcoming-event-row.tsx:51`)
   - **Evidence**: 参考的副标题完整显示 `Event • Madison Square Garden, New York`，宽 246 pt，右端在 x 323。候选显示成 `Event • Madison Square Garden, New Y…`：行尾给按钮留了 44 pt 热区加 12 pt 间距，文字可用宽度约 253 pt，字又更宽，于是出现省略号。日历块里的 `Dec` 参考是白色粗体，候选是灰色 `#B3B3B3` 常规体。`12` 参考宽 16.3 pt，候选宽 19.7 pt，字距更松。右侧 `+` 圆形按钮参考直径 16.7 pt，候选 20 pt，大 20%。日历块 48×48 pt、底色 `#211E21` 和行的上下位置一致，差值约 2 pt。
   - **Impact**: 城市名显示不全，日历块里月份的强调程度比参考弱。

6. **[Full-bleed artist hero] 返回箭头和艺人名的大小位置不对** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:51`, `src/features/artist-profile/artist-back-button.tsx:25`)
   - **Evidence**: 返回箭头参考是 8.3×15.4 pt 的细线，y 60.3–75.7。候选是 11.4×19.7 pt 的粗线，y 71–90.7，大约 30%，中心低 13 pt。艺人名 `Laufey` 参考宽 142.4 pt，y 263.3–307；候选宽 165.7 pt，y 268.3–314.3，宽 16%，笔画更粗，低 5–7 pt，到下方听众数的间隔从 23 pt 缩到 15 pt。头图下三分之一更暗：y 200–260 的平均亮度参考是 54、55、35、33，候选是 45、43、27、24，低 18–27%。头图的裁切比例、约 318 pt 的高度和向 `#111111` 的过渡一致。
   - **Impact**: 艺人名比参考更大更重更靠下，返回箭头明显更粗更低，人像下半部偏暗。

7. **[Listener count & action row] Follow 和更多按钮向左挤了 12–14 pt** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-row.tsx:113`)
   - **Evidence**: 预览缩略图到 `Follow` 的间隔参考 24 pt，候选 12 pt，`Follow` 左边从 x 72 移到 x 60。`•••` 的中心参考在 x 180，候选在 x 166，左移 14 pt；颜色参考是白色，候选是灰色 `#B3B3B3`。缩略图边框参考是浅灰 `#ADADAD`，候选是深灰 `#6A6570`，边框几乎看不出来。随机播放图标参考 22.7×20 pt，候选 21.7×17 pt，左移约 3 pt。缩略图 32×40 pt、`Follow` 72×32 pt、播放按钮 49 pt 和 `#1ED860`、听众数文字的位置都一致。
   - **Impact**: 左侧三个控件比参考挤得更紧，缩略图的描边和更多按钮都比参考暗。

### Low
1. **[Screen 1 layout & canvas] 全局字体不同，区块标题偏低** (`compare/overview-screen-1.png`, `src/theme/tokens.ts:39`, `src/features/search-home/search-home-screen.tsx:102`)
   - **Evidence**: 参考用的是一款几何感的无衬线字体，候选全部是系统字体 SF，三屏都一样，同字号下文字宽 5–10%，正文类文字普遍比参考粗一档。屏一区块标题的上下间距分配不同：标题上方参考约 20–21 pt，候选约 28 pt；标题下方参考约 20 pt，候选 13–17 pt。结果是 `Start browsing` 低 3.7 pt，`Discover something new` 低 9 pt，`Browse all` 低 8 pt，而卡片区块本身只偏 0–5 pt。画布色、16 pt 边距和顶部安全区一致。
   - **Impact**: 并排看能看出字形不同，标题更贴近下方的卡片。

2. **[Top bar & avatar] 头像字母偏小偏粗，标题右移 5 pt** (`compare/s1-header-search.png`, `src/features/search-home/search-top-bar.tsx:53`)
   - **Evidence**: 头像里的 `A` 参考是 11.4×12.6 pt 的常规字重，候选是 8.7×10 pt 的半粗体，矮约 21%。`Search` 标题参考 x 57–128，候选 x 62–138.3，右移 5 pt，宽 7%。头像直径参考 31.7 pt，候选 33 pt，颜色一致。相机图标被开发浮层盖住，没法比对。
   - **Impact**: 头像字母显得更小更重，标题离头像略远。

3. **[Search entry bar] 搜索条偏高 4 pt，放大镜更小更粗** (`compare/s1-header-search.png`, `src/features/search-home/search-entry-bar.tsx:20`)
   - **Evidence**: 搜索条参考 y 127–175，候选 y 123–171。放大镜参考 21×21 pt 细线，左边在 x 33.3；候选 19.4×19.7 pt 粗线，左边在 x 30.3。占位文字起点一致，都在 x 64.7，候选字重更粗，宽 222.6 对 217.3 pt。尺寸 361×48 pt、白底和圆角一致。
   - **Impact**: 并排看搜索条略靠上，图标和文字比参考重。

4. **[Discover something new] 卡片文字位置偏移，底部遮罩更黑** (`compare/s1-discover.png`, `src/features/search-home/discover-card-tile.tsx:20`)
   - **Evidence**: 文字左内边距参考 13.3 pt，候选 9.3 pt；文字底边到卡片底边参考 14 pt，候选 9 pt，也就是文字左移 4 pt、下移约 5 pt。文字高度参考 11.7 pt，候选 13.3 pt，`Music for you` 宽 90.4 对 77.3 pt。底部遮罩更重：第一张卡片底部 3、10、25、40 pt 处的平均亮度参考是 53、59、74、62，候选是 15、27、25、35。卡片 110×191 pt、间距 16 pt 和圆角一致。
   - **Impact**: 三张卡片的底部比参考黑，文字更大更贴近左下角。

5. **[Top artist result row] 艺人名变粗，认证徽章偏大** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:84`)
   - **Evidence**: 参考图里的 `Laufey` 是常规字重，候选是粗体。蓝色认证徽章参考 10×10.3 pt，候选 13.7×13.6 pt，大约 35%。`Follow` 边框参考 `#827F82`，候选 `#6A6570`，略暗。头像 48 pt、`Follow` 约 73×35 pt 和行的位置一致，差值在 2 pt 以内。
   - **Impact**: 并排看第一行的名字和徽章比参考更抢眼。

6. **[Featuring Laufey carousel] 封面标题字重偏细** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:58`)
   - **Evidence**: 三个封面下方的标题参考是粗体，候选是中等字重。两行标题的行距参考 18 pt，候选 15.7 pt。第三个标题参考截到 `presents Best Po…`，候选截到 `presents Best P…`。封面 113 pt 见方、间距约 15 pt 和区块标题的位置一致。
   - **Impact**: 封面标题不如参考醒目。

7. **[Mixed results list] 列表整体偏高约 6 pt，加号图标偏大** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:67`, `src/components/ui/save-button.tsx:28`)
   - **Evidence**: 四行封面顶边参考在 y 516、580、644、708，候选在 y 510.3、574.3、638.3、702.3，行高都是 64 pt。标题参考是常规字重，候选是中等字重。右侧 `⊕` 参考直径 16.7 pt，候选 20 pt，大 20%。副标题颜色参考约 `#C5C2C6`，候选 `#B3B3B3`，圆点分隔符两侧的空隙更宽。封面 48 pt、歌曲行有 `•••` 加 `⊕`、专辑和歌单行只有 `⊕`，这些都一致。
   - **Impact**: 并排看列表略靠上，标题略粗，加号更大。

8. **[Artist content tabs] 未选中标签偏粗，间距偏宽** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tab-strip.tsx:52`)
   - **Evidence**: `Clips`、`Events`、`Merch` 参考是常规字重，候选是半粗体。`Music` 字样参考 41×12 pt，候选 39×11 pt，小约 8%。标签间隔参考 25–26.6 pt，候选约 30 pt，`Clips` 和 `Merch` 右移约 5 pt，`Events` 右移约 8 pt。文字和下划线都低 2.3 pt，下划线参考 y 438–440，候选 y 440.3–442.7。下划线宽 44 pt 和绿色一致。
   - **Impact**: 选中和未选中标签的粗细对比比参考弱，标签排得更散。

9. **[Popular tracks list] 封面和文字右移 4 pt，播放数字距偏宽** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:74`)
   - **Evidence**: 封面左边参考在 x 42，候选在 x 46；标题左边参考在 x 103.3，候选在 x 107.4；序号右移约 2 pt。播放数比参考高 3 pt，标题到播放数的间隔参考 12.6 pt，候选 10 pt。播放数用了等宽数字，`937,554,546` 宽 79 对 72.3 pt，第三行 `Video • 126,318,780` 整行宽 144.7 对 129.3 pt。标题参考是常规字重，候选是中等字重，宽约 5%。右侧 `•••` 参考是暗灰 `#878787`，候选是 `#B3B3B3`，更亮。行高 64 pt、封面 48 pt 和各行的上下位置一致，差值约 1.3 pt。
   - **Impact**: 并排看列表内容略靠右，数字更松，更多按钮比参考显眼。

COUNTS: H=0 M=7 L=9
