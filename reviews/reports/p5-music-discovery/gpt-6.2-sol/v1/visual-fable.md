## Coverage
- 看了 `compare/` 下全部 14 张对比图，并在 `reference/` 和 `rendered/` 的 6 张 3x 原图上取数。
- 用 Pillow 量了各区块的纵向位置、卡片和图标外框、文字外框宽高、笔画密度、取样颜色和遮罩亮度比，数值都换算成 pt。脚本和放大图在 `.scratch/`。
- 16 个组件都有覆盖。状态栏、灵动岛、Home 指示条和文案内容没有计入。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 顶部内容上移，区块间距偏大** (`compare/overview-screen-1.png`, `src/screens/search-home.tsx:84`)
   - **Evidence**: 头像顶边 y=75 → 64.7pt，搜索框 y=127 → 115pt，上移 10–12pt。搜索框到 Start browsing 标题的间距 20 → 28pt，网格到 Discover 标题 20.5 → 28pt，Discover 卡片到 Browse all 标题 21 → 28.7pt。Start browsing 卡片因此上移 6pt，Browse all 标题下移 4.7pt。背景色都是 #141115。
   - **Impact**: 首屏上半部分明显靠上，区块之间被撑开，纵向节奏和参考不同。
2. **[Search entry bar] 占位文字用了粗体** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:90`)
   - **Evidence**: 占位文字笔画密度 0.064 → 0.101，参考是常规体，候选是 700 字重；文字宽 217 → 231pt。放大镜 21 → 17.7pt，左边距 17.3 → 14pt。搜索框 361×48pt、圆角约 4pt，两边一致。
   - **Impact**: 占位文字一眼看去又黑又粗，放大镜小一圈。
3. **[Start browsing grid] 卡片配图放大且位置偏下** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:96`)
   - **Evidence**: 卡片约 173×65pt，两边一致，倾斜角都是 24–25°。配图内容放大约 1.6 倍：Podcasts 封面上 GOOD 字样目测宽约 29 → 50pt。参考的配图顶部被卡片裁掉，左下角在卡片底边上方约 12pt 露出；候选的配图左上角在卡片顶边下方约 7pt 露出，底部被裁掉。标题字宽 Music 40.3 → 44pt、Podcasts 64.4 → 70pt，左内边距 9 → 11.7pt。
   - **Impact**: 四张卡片的封面都只露出局部，参考能看到接近完整的封面。
4. **[Discover something new] 第一张卡片标题折成两行** (`compare/s1-discover.png`, `src/screens/search-home.tsx:102`)
   - **Evidence**: Music for you 在参考里是一行，y=601–613pt；候选折成两行，y=584–614pt。标题字宽 #avoidant 61 → 67.3pt、#sad girl 52 → 58.6pt，大 10–13%。卡片底部 20pt 的平均亮度 59/31/33 → 21/13/14，底部遮罩更重。卡片约 110×191pt，两边一致。
   - **Impact**: 第一张卡片多出一行标题，三张卡片的标题不再齐平，卡片底部更黑。
5. **[Browse all] 卡片配图明显偏大** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:97`)
   - **Evidence**: 卡片顶边下方 30pt 处，配图可见宽度 34 → 54pt，左边缘多伸出 20pt。Browse all 标题 y=648 → 652.7pt，卡片顶边 y=682 → 686pt。2025 in Music 字宽 98 → 102.7pt。
   - **Impact**: 2025 图案占到卡片宽度的约三成，参考只占约两成。
6. **[Bottom tab bar] 图标不是同一套，底部遮罩偏弱** (`compare/s2-results-list.png`, `src/app/(tabs)/_layout.tsx:22`)
   - **Evidence**: 候选的 Home 带烟囱和实心门，Your Library 是书本图形，选中的 Search 是细线放大镜；参考分别是简洁房子轮廓、两竖条加一块斜条、粗环放大镜。图标尺寸 Home 20×20.6 → 20×18pt、Library 20×20 → 19.7×17.7pt、Create 22 → 18.6pt，顶边下移 3pt，文字标签上移 2pt，未选中亮度约 200 → 179。标签栏下面的内容更亮：屏 2 第 5 行标题最高亮度 43 → 144，屏 3 第 5 行缩略图 67 → 133。
   - **Impact**: 三个屏的标签栏图标一眼能看出不同；列表内容透过标签栏清楚可见，和 Search、Create 图标叠在一起。
7. **[Sticky search header & filter chips] 输入框多了放大镜，Cancel 和筛选条变粗** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:77`)
   - **Evidence**: 候选在输入框左侧多了一个 13pt 放大镜，参考没有；查询文字起点 x=28.5 → 49.5pt，字宽 43 → 37pt。Cancel 字宽 38.3 → 44.3pt，笔画密度 0.28 → 0.34。筛选条高 28 → 30.6pt，顶边 y=117 → 111.7pt，文字笔画密度 0.30 → 0.36，Artists 字宽 38 → 41.3pt。清除图标 12.3 → 10.6pt，亮度 194 → 255。头部底边 y=155 → 151pt。输入框高 32pt、颜色 #373438，两边一致。
   - **Impact**: 输入框里多出一个图标，查询文字变小并右移，Cancel 和筛选条更粗更抢眼。
8. **[Top artist result row] 艺人名变粗，认证徽标偏大** (`compare/s2-artist-event.png`, `src/components/ui/catalog-row.tsx:54`)
   - **Evidence**: 艺人名笔画密度 0.22 → 0.32，字宽 46.6 → 50.6pt，参考是常规体。认证徽标 10 → 13.7pt。Follow 边框 #7e7b7f → #b3b3b3，按钮约 73×34pt，两边一致。整行上移 7pt。头像都是 48pt。
   - **Impact**: 艺人名比参考重，蓝色徽标更大，Follow 边框更亮。
9. **[Upcoming event row] 副标题折成两行，月份样式和加号位置不同** (`compare/s2-artist-event.png`, `src/components/ui/catalog-row.tsx:102`)
   - **Evidence**: 副标题在参考里是一行，宽 246pt；候选在 x=302pt 处折行，York 掉到第二行。月份在参考里是白色 Dec，候选是灰色大写 DEC，亮度 255 → 179，字宽 16.6 → 20.6pt；日期 12 字宽 16.3 → 19pt。加号 16.7 → 18.3pt，中心 x=368.3 → 354.8pt，左移 13.5pt。标题顶边相对日期块顶边 8.7 → 0.7pt。
   - **Impact**: 这一行多出一行文字，标题贴到日期块顶部，加号离右边缘更远。
10. **[Featuring Laufey carousel] 卡片标题由粗体变成常规体** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:157`)
    - **Evidence**: 标题笔画密度 0.29–0.33 → 0.18–0.22。封面到标题的间距 11.3 → 9pt，两行标题行距 17.7 → 15.6pt。区块标题字宽 148.4 → 156pt。封面都是约 114pt，整个区块上移 3–4pt。
    - **Impact**: 三张卡片下面的标题明显变细，层级比参考弱。
11. **[Mixed results list] 行尾图标左移，更多按钮变白** (`compare/s2-results-list.png`, `src/components/ui/music-ui.tsx:73`)
    - **Evidence**: 加号中心 x=368.3 → 354.8pt，左移 13.5pt，尺寸 16.7 → 18.3pt。更多按钮中心 x=327.3 → 310.8pt，左移 16.5pt，圆点 2.6 → 3.7pt，颜色 #b6b3b6 → #ffffff。各行上移 9–10pt，行距都是 64pt。副标题亮度约 197 → 179，字宽 79.3 → 83.6pt。缩略图都是 48pt，候选圆角约 3pt，参考接近直角。
    - **Impact**: 右侧两列图标离右边缘更远，三个点更大更亮，列表整体靠上。
12. **[Full-bleed artist hero] 头图被渐变压暗，标题偏大，返回箭头偏低** (`compare/s3-hero-header.png`, `src/screens/artist-profile.tsx:46`)
    - **Evidence**: 候选叠了上下两段渐变：左侧 y=200–260pt 的脸部区域亮度是参考的 0.49–0.64 倍，右上角 y=0–60pt 是 0.59–0.78 倍。参考头图底边在 y≈319pt，边界清楚；候选在 y≈308pt 前已渐隐成背景色。艺人名字宽 142.4 → 158pt，字高 43.7 → 46pt。返回箭头 8.3×15.4 → 10.3×19pt，中心 y=68 → 81pt，下移 13pt，背后多了一块很淡的深色圆底。
    - **Impact**: 人物脸部明显变暗，头图底部没有清晰边界，标题更大，返回箭头更大更靠下。
13. **[Listener count & action row] 随机播放图标偏小，更多按钮左移** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:65`)
    - **Evidence**: 随机播放图标 23×20 → 18.3×14.3pt。更多按钮中心 x=180.6 → 167.2pt，左移 13.4pt，圆点 3 → 4pt。听众数文字宽 140 → 154.7pt，亮度 194 → 179。Follow 按钮 72.3×32 → 73×34pt，左移 4pt。预览缩略图 32×40pt 和播放按钮 48–49pt 两边一致。
    - **Impact**: 随机播放图标小一圈，三个点更靠近 Follow，听众数一行更宽。
14. **[Artist content tabs] 标签和下划线下移，下划线更粗** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:162`)
    - **Evidence**: 标签文字顶边 y=415 → 423.7pt，下移 8.7pt。下划线 y=438 → 449pt，下移 11pt，厚 2 → 3pt，宽都是 44pt；文字到下划线的间距 11 → 14pt。未选中标签字宽 Events 46.3 → 43.3pt、Merch 43.3 → 40.3pt，亮度约 188 → 179，对比图里笔画比参考粗。
    - **Impact**: 标签栏离操作行更远，绿色下划线更粗更低，未选中标签更小更粗。
15. **[Popular tracks list] 更多按钮由暗灰变纯白，行内细节有偏差** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:127`)
    - **Evidence**: 更多按钮颜色 #848484 → #ffffff，圆点 2.7 → 3.7pt，左移 6pt。各行下移 4.3pt，缩略图 x=42 → 46pt，标题 x=104 → 107.3pt。序号字高 9.3 → 10.6pt。播放数字宽 72.3 → 79pt，标题到副标题的行距 24.3 → 22pt。Video 图标在参考里是带播放三角的方框，候选是摄像机轮廓。Popular 标题下移 7.7pt。
    - **Impact**: 每行右侧的三个点从低调的灰色变成醒目的白色，整列略微右移下移，Video 图标不同。

### Low
1. **[Top bar & avatar] 相机图标偏小，头像字母偏粗** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:47`)
   - **Evidence**: 相机图标 24×20 → 20×15.7pt，线条更细。头像到标题的间距 9 → 13pt，标题字宽 71 → 76.3pt。头像字母 A 的深色像素占比 0.085 → 0.105，参考是常规体，候选是粗体。头像 32 → 33pt，颜色一致。
   - **Impact**: 并排看能看出相机图标小一圈、标题略靠右，结构和层级不变。

COUNTS: H=0 M=15 L=1
