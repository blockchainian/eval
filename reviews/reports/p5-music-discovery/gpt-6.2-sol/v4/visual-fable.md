## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张整屏图，均为 1179×2556 像素，按 3 像素 = 1 pt 换算；并逐张查看了 `compare/` 下 3 张总览图和 11 张分区对比图。
- 用 Pillow 和 numpy 在整屏图上做了测量，脚本和裁图只写在 `.scratch/`：各元素的包围盒、行列色块游程、文字与图标的宽高、圆角起点、取色、底部渐变区逐行亮度、封面插图边缘倾角。
- `src/` 只用来定位样式行号，没有运行任何代码。
- 以下主尺寸和颜色已核对且一致：S1 画布 `#141115` 与 16 pt 左右边距，搜索条 361×48 pt，Start browsing 卡 173×66 pt，Discover 卡约 110×190 pt；S2 顶部面板 `#211E21`、搜索框 `#373438`、胶囊 `#403E41` 高 32 pt，行高 64 pt、封面 48×48 pt；S3 播放键 `#1ED860` 49×49 pt。
- 未计入的内容：状态栏与灵动岛、Home 指示条；以及三张候选图右上角同一位置的蓝色齿轮悬浮钮，位于 x 335–379、y 63–107 pt，直径 44 pt。`src/` 里没有任何组件或图标绘制它，判断为开发构建的调试悬浮钮，属于截图环境产物，不算候选实现的自造界面。
- 受该悬浮钮遮挡而无法目视核对的两处：S1 右上角相机图标完全被盖住；S2 的 `Cancel` 只露出左缘 x 331.7–336.3 pt，参考图中它位于 x 338–376.3 pt。这两处没有计入问题数。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 顶部整体上移约 11 pt，分区节奏与参考不同** (`compare/overview-screen-1.png`, `src/screens/search-home.tsx:179`)
   - **Evidence**: 头像顶边参考 y=75.3 pt，候选 64.7 pt，上移 10.6 pt；搜索条参考 y 127–175 pt，候选 115–163 pt，上移 12 pt。标题到内容的间距偏小：Start browsing 15.4→13 pt，Discover 21→13.3 pt，Browse all 20→16.3 pt。分区之间的间距偏大：搜索条到 Start browsing 20.3→24 pt，卡片到 Discover 20→28 pt，Discover 卡到 Browse all 21.3→29 pt，对应 `search-home.tsx:221` 和 `:229-232`。画布色 `#141115` 与 16 pt 左右边距一致。
   - **Impact**: 顶栏和搜索条贴近状态栏，标题与自己的内容挨得更紧、分区之间更松，整屏纵向节奏和参考不一样。

2. **[Search entry bar] 占位文字变成粗体，放大镜偏小偏粗** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:87`)
   - **Evidence**: 占位文字参考为常规字重，宽 217.3 pt，起点 x=64.7 pt；候选为粗体，宽 231.3 pt，起点 x=58.7 pt，左移 6 pt，对应 `:223-228` 的 700 字重。放大镜参考 21×21 pt 细线、x=33.3 pt；候选 17.7×18 pt 粗线、x=30 pt，小约 16%。搜索条本身的尺寸、底色和圆角一致。
   - **Impact**: 搜索条里的提示语从轻量提示变成了粗体强调，图标也更小更重，一眼看上去比参考更重。

3. **[Start browsing grid] 倾斜插图比参考大约 21%，画面被裁掉** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:257`)
   - **Evidence**: 以 Music 卡为例，参考插图边长约 53 pt，左下角落在卡内、距卡底约 15 pt，可见宽度 56 pt，封面内容完整；候选插图边长 64 pt，左下角被卡片裁掉，可见宽度 64.7 pt，封面内容被放大裁切，Podcasts 卡上的 `GOOD HANG` 只剩 `GOO` 和 `HA`。倾角两边都约为 25°。标签左内边距参考 8.7 pt，候选 13.3 pt，对应 `:252`；标签 `Music` 字宽 40.7→44 pt。卡片尺寸 173×66 pt、四个底色、15 pt 列距和 14 pt 行距一致。
   - **Impact**: 四张卡右下角的封面明显更大更糊，文字和人物被切掉；标签也往里缩了一截。

4. **[Discover something new] 底部遮罩过黑，标签偏大且位置偏左** (`compare/s1-discover.png`, `src/screens/search-home.tsx:158`)
   - **Evidence**: 三张卡距底边 8 pt 处的平均亮度，参考为 62、25、29，候选为 20、8、9；距底边 45 pt 处参考 69、23、88，候选 41、13、52，对应 `:159` 的 0.72 黑色遮罩。标签 `Music for you` 参考宽 77.3 pt、高 11.7 pt，候选宽 90.3 pt、高 13.3 pt，约大 15%；标签左内边距参考 13 pt，候选 9.3 pt，对应 `:290`。卡片尺寸、16 pt 间距和圆角一致。
   - **Impact**: 卡片下三分之一几乎全黑，参考里还能看清的鞋子和草地在候选里消失；标签字更大、更靠左。

5. **[Browse all] 标题不换行并压住插图，卡片底边生硬** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:279`)
   - **Evidence**: `2025 in Podcasts` 在参考中折成两行，第一行宽 54.7 pt；候选是一行，宽 132.7 pt，尾部叠在倾斜插图上，`2025 in Music` 的尾部也压到插图。参考卡片的渐变从顶色一路淡到接近画布色，约 y=787 pt 处与背景融为一体；候选渐变只到 `#31280C` 和 `#252D0E`，在 y=782 pt 留下一条清晰底边，对应 `:127-130`。候选插图更大，对应 `:267-272`。标题左内边距 9.7→13 pt。顶色 `#8A6E04` 对 `#8F7103`、`#5D7B09` 对 `#617F0B`，差别很小。卡宽 173 pt 和 15 pt 间距一致。
   - **Impact**: 第二张卡的标题断行和参考不同，两张卡的标题都和插图打架；卡片像被齐刷刷截断，而不是淡出到底部栏下面。

6. **[Bottom tab bar] 图标样式不同，渐变遮罩太弱导致内容透出来压住图标** (`compare/s2-results-list.png`, `src/screens/discovery-tabs.tsx:13`)
   - **Evidence**: 图标轮廓不同：Home 参考是无烟囱的描边小屋 20×20.7 pt，候选是带烟囱的小屋 20×18 pt；Your Library 参考是三竖条 20×20 pt，候选是书本图标 19.7×17.7 pt；Search 参考是粗环放大镜 21.3×21 pt，候选 19.3×19.3 pt；Create 参考 22×22 pt，候选 18.7×18.7 pt，小约 15%，对应 `:41`、`:50`、`:59`、`:68`。文字标签参考 y 806–814 pt，候选 803.3–811 pt，高出约 2.7 pt；未选中色参考约 `#C6C6C6`，候选 `#B3B3B3`。渐变遮罩参考从约 y=724 pt 开始，到 778 pt 时下方文字最亮只剩 `#2A282B`；候选从约 y=748 pt 才开始，S2 第五行标题在 y=760 pt 仍有 `#C0C0C1`，副标题在 778 pt 仍有 `#514F52`，对应 `src/hooks/use-tab-clearance.ts:4` 的 24 pt 渐变高度。S3 同样：参考最亮 `#444444`，候选 `#908F91`。底栏底色候选为 `#121014`，与画布差别很小。四个标签的横向位置一致，没有自造的迷你播放条。
   - **Impact**: 三屏底部栏的图标一眼能看出不是同一套；S2 和 S3 里 `Santa Baby` 一行清楚地透在底栏后面，文字和加号与 Search、Create 图标叠在一起，参考里这行几乎看不见。

7. **[Sticky search header & filter chips] 搜索框里多了一个放大镜图标** (`compare/s2-header-chips.png`, `src/screens/search-results/search-header.tsx:37`)
   - **Evidence**: 参考搜索框内只有文字 `laufey`，起点 x=28.3 pt；候选在 x 26.3–39.3 pt 多了一个放大镜，文字起点被推到 x=50.3 pt，右移 22 pt。搜索框宽度参考约 306 pt，候选约 301.5 pt。清除键参考 12.3×12.3 pt 细线，距框右缘 10.3 pt；候选 10.7×10.7 pt 粗线，距右缘 15.7 pt，对应 `:69`。查询文字和胶囊文字候选为半粗体，参考为常规体，对应 `:152` 和 `:196`。胶囊行参考 y 115–147 pt，候选 110–142 pt，上移 5 pt；胶囊各窄 1–3.3 pt，累计使 `Playlists` 左移 10 pt。顶部面板底边参考 155 pt，候选 152 pt。面板、搜索框、胶囊的底色和 32 pt 高度、8 pt 间距一致。
   - **Impact**: 搜索框左侧凭空多出一个图标，查询词位置明显右移；文字整体偏粗，胶囊行略高。

8. **[Full-bleed artist hero] 返回箭头位置偏低偏大，艺人名偏宽偏重** (`compare/s3-hero-header.png`, `src/screens/artist/profile-header.tsx:62`)
   - **Evidence**: 返回箭头参考 8.3×15.3 pt，中心在 x=30.8、y=68 pt；候选 10.7×19 pt，中心在 x=24.7、y=81.2 pt，低 13 pt、偏左 6 pt、大约 25%，对应 `:155-158`。标题 `Laufey` 参考宽 142.3 pt、大写字高 34 pt；候选宽 160.3 pt、字高 36.7 pt，宽约 12.6%、高约 8%，笔画更粗，对应 `:159-164` 的 52 pt 和 800 字重。头图底部参考在 y=318 pt 有一条清晰边界，图像暗部 `#090404` 直接接 `#111111`；候选平滑淡入背景，没有边界。头图高度、标题左缘和基线位置一致。
   - **Impact**: 返回箭头明显掉到状态栏下方更远处，艺人名更大更黑，占宽多出约 18 pt。

9. **[Listener count & action row] 更多按钮左移约 17 pt 且变灰，随机播放图标偏小** (`compare/s3-actions-tabs.png`, `src/screens/artist/profile-header.tsx:183`)
   - **Evidence**: 三点按钮参考中心 x=180.3 pt、白色 `#FFFFFF`；候选中心 x=162.8 pt、灰色 `#B3B3B3`，左移 17.5 pt，对应 `src/components/ui/music-actions.tsx:26`。Follow 参考 x 72–144.3 pt、72.3×32 pt；候选 x 64–137 pt、73×34 pt，左移 8 pt、高 2 pt，对应 `music-actions.tsx:99-100`；缩略图到 Follow 的间距 24→16 pt。随机播放图标参考 22.7×20 pt 粗线，候选 18.3×14.3 pt 细线，小约 25%。播放三角参考 14.7×16.3 pt，候选 17.3×19.3 pt，大约 18%，对应 `:110`。听众数文字参考宽 140 pt、色约 `#C2C2C2`，候选宽 154.7 pt、色 `#B3B3B3`，宽约 10.5%。预览缩略图 32×40 pt 与 2 pt 边框、播放键 49 pt 与 `#1ED860` 一致。
   - **Impact**: 左侧三个控件挤在一起，三点按钮不再是白色；右侧随机播放图标又小又细，播放三角偏大。

10. **[Artist content tabs] 标签整体下移约 9 pt、字偏小偏粗，下划线更粗更远** (`compare/s3-actions-tabs.png`, `src/screens/artist/profile-header.tsx:229`)
    - **Evidence**: 标签文字参考 y 415–429.7 pt，候选 423.7–437 pt，下移 8.7 pt；下划线参考 y 438–440 pt、厚 2 pt，候选 449–452 pt、厚 3 pt 带圆头，下移 11 pt，文字到下划线的间距 8.3→12 pt，对应 `:238-247`。文字行高度参考 14.7 pt，候选 13.3 pt，小约 9%；四个词的宽度参考为 41、34.3、46.4、43.4 pt，候选为 39.4、32.3、43.4、40 pt。未选中标签参考为常规字重、色约 `#BEBEBE`，候选为半粗体、色 `#B3B3B3`，对应 `:229-233`。`Merch` 起点参考 x=218.3 pt，候选 211.3 pt，左移 7 pt；词间距参考均为约 26.5 pt，候选为 28、27.3、22.6 pt。下划线宽度 44 pt、绿色 `#1ED860` 和 `Music` 左缘一致。
    - **Impact**: 标签栏离操作行更远，字更小更粗，绿色下划线更粗且离文字更远；它还把下面的 Popular 列表一起推低了约 8–12 pt。

### Low
1. **[Top bar & avatar] 头像字母偏粗，标题略偏右偏宽** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:194`)
   - **Evidence**: 头像字母 `A` 参考为常规字重，候选为粗体，对应 `:194-198`。标题 `Search` 参考 x 57–128 pt、宽 71 pt，候选 x 62–138.3 pt、宽 76.3 pt，起点右移 5 pt、宽约 7.5%，字高同为 17.7 pt；头像到标题的间距 9→13 pt，对应 `:182`。头像 33×33 pt 和 `#1BE68F` 一致。相机图标被调试悬浮钮盖住，无法核对。
   - **Impact**: 并排对比时能看出字母更黑、标题离头像更远一点。

2. **[Top artist result row] 艺人名变粗，认证徽章偏大，Follow 按钮右移近 8 pt** (`compare/s2-artist-event.png`, `src/screens/search-results/result-rows.tsx:113`)
   - **Evidence**: 艺人名参考为常规字重、宽 46.7 pt，候选为粗体、宽 50.7 pt。认证徽章参考 10×10.3 pt，候选 12.7×12.7 pt，对应 `:34`。Follow 参考 x 305–377.3 pt，候选 x 312–385 pt，右移 7.7 pt，右边距只剩 8 pt，对应 `src/screens/search-results.tsx:156`；边框色参考 `#817E81`，候选 `#6A6570`。副标题色参考约 `#C1BEC1`，候选 `#B3B3B3`。本行到顶部面板的间距参考 15.3 pt，候选 8 pt。头像 48×48 pt、按钮约 73×34 pt 和徽章蓝色一致。
   - **Impact**: 并排看时名字更黑、徽章更大，Follow 按钮比下面几行的加号更靠右，不再对齐。

3. **[Upcoming event row] 月份变灰，标题偏粗，加号偏左偏大** (`compare/s2-artist-event.png`, `src/components/ui/event-row.tsx:47`)
   - **Evidence**: 日历块里的 `Dec` 参考为白色粗体 `#FFFFFF`、宽 16.7 pt，候选为灰色 `#B3B3B3`、宽 19.3 pt。标题参考常规字重、宽 46.7 pt，候选半粗体、宽 49.3 pt，对应 `:65`。副标题参考宽 246 pt、色约 `#C5C2C6`，候选宽 255.7 pt、色 `#B3B3B3`，分隔点两侧更松。加号参考直径 16.7 pt、x 360–376.7 pt，候选直径 18.3 pt、x 353.7–372 pt，中心左移 5.5 pt。日历块 48×48 pt、`#211E21`、圆角和 `12` 一致。
   - **Impact**: 并排看时月份不如参考醒目，右侧加号略大并且往里缩了一点。

4. **[Featuring Laufey carousel] 封面说明文字偏细、行距偏紧，分区矮了约 8 pt** (`compare/s2-featuring.png`, `src/screens/search-results/featuring-carousel.tsx:53`)
   - **Evidence**: 说明文字参考为白色粗体，候选为中等字重，对应 `:53-56`。两行说明的行距参考 18 pt，候选 15.7 pt；封面到说明的间距参考 11.3 pt，候选 8.7 pt，对应 `:47`。标题 `Featuring Laufey` 参考宽 148.3 pt，候选 156 pt。整个分区因此矮约 8 pt，加上前面几项的偏移，下面的结果列表整体上移 19.7 pt，第一行封面顶边从 y=515 pt 变为 495.3 pt。封面 114×114 pt、约 14–15 pt 间距、第三项折两行并截断都一致。
   - **Impact**: 并排看时说明文字不如参考醒目，列表整体靠上，底部多露出第五行。

5. **[Mixed results list] 标题偏粗，右侧操作图标偏左偏大** (`compare/s2-results-list.png`, `src/screens/search-results/result-rows.tsx:118`)
   - **Evidence**: 行标题参考为常规字重，候选为半粗体，`A Very Laufey Holiday` 宽 156.3→164.7 pt，`Best Laufey songs` 宽 128→137 pt。三点图标参考 16×3 pt、中心 x=327.3 pt、色约 `#C1BEC1`，候选 18.3×3.7 pt、中心 x=318.8 pt、色 `#B3B3B3`，左移 8.5 pt。加号参考直径 16.7 pt、右缘 x=376.7 pt，候选直径 18.3 pt、右缘 x=372 pt，中心左移 5.5 pt，对应 `src/components/ui/music-actions.tsx:92-94`。副标题参考宽 79.7 pt、色约 `#C4C1C4`，候选宽 84 pt、色 `#B3B3B3`。行高 64 pt、封面 48×48 pt、歌曲行有三点加加号而专辑和歌单行只有加号，都一致。
   - **Impact**: 并排看时每行标题更黑，右侧两个图标略大并整体往左挪了几 pt。

6. **[Popular tracks list] 视频图标样式不同，播放数偏宽，三点图标更亮更靠左** (`compare/s3-popular-tracks.png`, `src/screens/artist/profile-rows.tsx:35`)
   - **Evidence**: 第 3 行前缀图标参考是带播放三角的方框 12×10.7 pt，候选是摄像机图标 10.3×6.7 pt；该行副标题总宽 129.3→142.7 pt。播放数 `937,554,546` 参考宽 72.3 pt，候选 79 pt，字距更松；色约 `#BEBEBE` 对 `#B3B3B3`。序号字高参考 9.3 pt，候选 10.7–11 pt，对应 `:101`。标题参考常规字重，候选中等字重，`From The Start` 宽 103.3→109.3 pt，对应 `:116`。三点图标参考 18×3 pt、x 352–370 pt、暗灰 `#878787`，候选 18.3×3.7 pt、x 345.7–364 pt、`#B3B3B3`，左移 6 pt 且更亮。行高 64 pt、封面 48×48 pt、序号居中和行内纵向位置一致。
   - **Impact**: 并排看时第 3 行的小图标不是同一个，数字更松，右侧三点比参考更显眼。

COUNTS: H=0 M=10 L=6
