## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张全屏图，以及 `compare/` 下全部 14 张对比图：3 张 overview、4 张 s1、4 张 s2、3 张 s3。
- 用 Pillow 在 1179×2556 原图上测量，数值均为 iOS pt，即像素除以 3。测量内容：
  - 各组件的行列包围盒：位置、宽高、间距、行距。
  - 画布、面板、卡片、描边、文字的取色。
  - 卡片、输入框、封面、日期块的圆角。
  - Browse all 卡片与底部标签栏的纵向渐变剖面，艺人头图按 20 pt 分段的平均亮度。
  - 标题文字的笔画密度，用来比较字重。
- `src/` 只用于定位差异对应的组件和样式行。状态栏和 Home 指示条未计入。

## Findings

### High
None.

### Medium
1. **[Browse all] 卡片是纯色平涂，缺少向下变暗的渐变，且偏矮** (`compare/s1-browse-all-tabs.png`, `src/features/discover/browse-category-tile.tsx:38`, `src/features/discover/search-discover-screen.tsx:192`)
   - **Evidence**: 参考图 `2025 in Music` 卡片在 x=40 处由 y=688 的 `#907304` 渐变到 y=736 的 `#67530A`、y=760 的 `#362D10`；候选图从 y=688 到 y=768 一直是 `#8F7204`。`2025 in Podcasts` 同理，参考 `#62800B` → `#43560F` → `#293111`，候选恒为 `#61800A`。参考图第二行 `Podcasts` 被渐变压暗，候选图是纯白。卡片底边参考约在 y=789，高约 107 pt；候选在 y=784，高 98.7 pt，矮约 8%。卡片顶边低 3 pt，682.3 对 685.3。标签左内边距 13 pt 对参考 10.6 pt，字宽大 4%，100.7 对 96.4。`2025` 配图的裁切和摆位不同：参考是竖向贴右的高图，候选是 72 pt 方图从卡片中部斜出。
   - **Impact**: 两张卡片看起来是亮黄、亮绿的实心色块，而不是参考图里向底部融进深色的渐变卡片，这一屏下半部的色调明显更亮更平。

2. **[Bottom tab bar] 图标样式不同、整体偏低，内容渐隐太短太弱** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:14`, `src/app/(tabs)/_layout.tsx:40`)
   - **Evidence**: 三屏一致。图标字形不同：`Home` 是带烟囱和门的房子，参考是简洁描边房子；`Your Library` 是一排书，参考是两竖条加一块斜板；激活态 `Search` 是普通粗放大镜，参考的镜片内有实心圆。图标纵向范围 785.5–805 对参考 775.5–796.5，中心低约 9 pt；高度 18.7–20.7 对参考 20–22。文字 811.5–822 对参考 806–816，低 5.5 pt；图标到文字的间距 6 pt 对 9.5 pt。文字宽度大 5–9%：`Search` 36 对 33，`Your Library` 64 对 58.6，`Create` 34.3 对 32.3。渐隐：以艺人页第 5 行封面对第 2 行同一封面的亮度比衡量，参考在 y=756 已降到 0.55、之后约 0.4；候选到 y=768 仍是 1.00，y=780–796 才降到 0.6–0.7。首页候选卡片在 y=770–782 仍是 `#8E7104` → `#614E0A`，到 y=784 突变为 `#121014`。没有多余的迷你播放条。
   - **Impact**: 标签栏图标一眼能看出不是同一套，整排图标和文字更贴近屏幕底部；被遮住的列表行透出来更亮，搜索结果页和艺人页的 `Santa Baby` 标题与 `Search` 图标叠在一起，仍清晰可读。

3. **[Sticky search header & filter chips] 搜索框偏高偏窄，`Cancel` 偏大，头部面板多出 10 pt** (`compare/s2-header-chips.png`, `src/features/search/search-results-screen.tsx:326`, `src/features/search/search-results-screen.tsx:345`)
   - **Evidence**: 搜索框 297.7×36 pt，位于 y=69–105；参考 307.3×32 pt，位于 y=67–99。高度多 12.5%，宽度少 9.6 pt，圆角约 6 pt 对参考约 8 pt。`Cancel` 宽 43.3 pt、大写高 11 pt，参考 38 pt 和 9.3 pt，约大 15–18%，左缘 330 对 338。清除按钮 `×` 在 x=287–298.7，参考 299.7–312。筛选胶囊尺寸和间距吻合，都是 32 pt 高、8 pt 间距，但位置在 y=121–153，参考 115–147，低 6 pt；胶囊文字宽 5% 且更粗。`#211E21` 面板底边在 y=165，参考在 y=155，面板下方到胶囊的留白 12 pt 对 8 pt。面板多出的 10 pt 把下方所有内容整体下推。
   - **Impact**: 头部更厚重，搜索框和 `Cancel` 都比参考大一号，深浅分界线下移，整屏内容相对参考下沉。

4. **[Full-bleed artist hero] 返回箭头低 16–18 pt 且更粗，头图下半部被压暗并完全融进背景** (`compare/s3-hero-header.png`, `src/features/artist/artist-hero-header.tsx:40`, `src/features/artist/artist-hero-header.tsx:51`)
   - **Evidence**: 返回箭头在 y=76–94，尺寸 10×18 pt，笔画为半粗；参考在 y=60.3–75.7，尺寸 8.3×15.3 pt，细线。头图按 20 pt 分段的平均亮度，在 y=140–260 区间候选为 48、44、37、35、27、23，参考为 61、59、53、53、40、34，暗 21–34%。参考头图在 y≈318–320 有清晰的底边，x=380、y=306 处是 `#342315`；候选在同一点已是 `#131211`，约从 y=304 起就是纯 `#111111`，看不到头图底边。`Laufey` 标题吻合：高 42.3 对 43.7，宽 146.7 对 142，位置差不到 3 pt。
   - **Impact**: 头图整体更暗，下三分之一像蒙了一层黑雾，人物脸部和地毯细节明显变弱；返回箭头的位置和粗细一眼可见不同。

5. **[Listener count & action row] `Follow` 和 `•••` 左移 12–14 pt，随机播放图标小 20–28%，预览缩略图偏小** (`compare/s3-actions-tabs.png`, `src/features/artist/artist-action-bar.tsx:176`, `src/features/artist/artist-action-bar.tsx:179`, `src/features/artist/artist-action-bar.tsx:119`)
   - **Evidence**: 缩略图到 `Follow` 的间距 12 pt，参考 24 pt。`Follow` 在 x=58–134，宽 76 pt；参考在 x=72–144.3，宽 72.3 pt；描边 `#6A6570` 比参考 `#7D7D7D` 暗。`•••` 在 x=159.7–176.3，参考 171.3–189.3。随机播放图标 18.3×14.3 pt，参考 23×20 pt，且字形不同。缩略图外框 30×38 pt，描边约 1.5 pt、颜色 `#8A868E`；参考 32×40 pt，描边 2 pt、颜色 `#A9A9A9`。听众数文字在 y=327–339，参考 330.3–342，高 3 pt。播放按钮吻合：48 pt，`#1ED760` 对 `#1ED860`，x 位置一致；整行高 2.3 pt。
   - **Impact**: 左侧三个控件挤在一起，`Follow` 紧贴缩略图；右侧随机播放图标明显偏小偏细。

### Low
1. **[Screen 1 layout & canvas] 全局字体不是参考字体，区块间距有 4–6 pt 漂移** (`compare/overview-screen-1.png`, `src/theme/tokens.ts:48`, `src/features/discover/search-discover-screen.tsx:268`)
   - **Evidence**: 画布 `#141115` 与 16 pt 左右边距吻合，没有多余的界面元素。三屏文字都用系统默认字体，字母 `a`、`y`、`g` 的字形和字距与参考的几何无衬线体不同，源码中没有设置 `fontFamily`。间距：搜索条顶边 123 对参考 127；搜索条到 `Start browsing` 标题 25.3 对 20.3；`Discover something new` 标题到卡片 15.3 对 20.7；卡片到 `Browse all` 标题 26.3 对 20.7。
   - **Impact**: 并排看时文字气质不同，各区块上下留白略不均匀；结构和层级一致。

2. **[Top bar & avatar] 相机图标偏小偏右，标题更宽，头像字母更粗** (`compare/s1-header-search.png`, `src/features/discover/search-discover-screen.tsx:93`, `src/features/discover/search-discover-screen.tsx:237`)
   - **Evidence**: 相机图标 20×15.7 pt，位于 x=355–375；参考 24.3×20 pt，位于 x=345–369.3，小 17–22%，右移 5.7 pt，线条更细。`Search` 标题宽 78 pt、起点 x=60.7；参考宽 71.6 pt、起点 x=56.7，字高同为 18.3 pt。头像 32 pt 对 33.3 pt，颜色 `#1AE68E` 对 `#1DE58F`，都在容差内；字母 `A` 是粗体，参考是常规体。整条顶栏高 1.3–3 pt。
   - **Impact**: 并排时能看出相机图标更小更靠边，标题略宽。

3. **[Search entry bar] 放大镜图标偏小，占位文字偏粗** (`compare/s1-header-search.png`, `src/features/discover/search-discover-screen.tsx:135`, `src/features/discover/search-discover-screen.tsx:262`)
   - **Evidence**: 白色搜索条 361×48 pt、圆角约 6 pt，与参考一致。放大镜 17×17 pt，参考 21.7×21.7 pt，小 22%。占位文字起点 x=61.7 对 64.3，宽 222.6 对 218，字重更粗。
   - **Impact**: 搜索条内图标略显单薄，文字略重，需并排才能看出。

4. **[Start browsing grid] 卡片矮 2 pt，标签内边距偏大，配图偏小** (`compare/s1-start-browsing.png`, `src/features/discover/search-discover-screen.tsx:156`, `src/features/discover/browse-category-tile.tsx:70`)
   - **Evidence**: 卡片 173.7×64 pt，参考 173.7×66 pt；列距 14 对 15，行距 14 对 14.3，圆角约 6 pt，四种底色吻合。标签左内边距 13.3 pt 对 10 pt，顶部偏移 15.7 对 14.3。配图是 56 pt 方图，顶角距卡片顶边约 6.7 pt，右下角可见圆角；参考配图更大，顶角贴到卡片顶边，底部被裁掉，带投影。`Music` 配图在候选图里更糊。
   - **Impact**: 卡片略扁，文字略靠内，右下角配图小一圈。

5. **[Discover something new] 卡片略大、间距偏窄、标签偏大偏低** (`compare/s1-discover.png`, `src/features/discover/search-discover-screen.tsx:283`, `src/features/discover/discover-story-card.tsx:57`)
   - **Evidence**: 卡片 112.3×194.7 pt，参考 110.3×191.3 pt；卡片间距 12 pt 对 15.3 pt；顶边 431.3 对 435.7。`Music for you` 标签宽 84.4 pt 对 77.3 pt，大 9%；标签底边距卡片底边 10.3 pt 对 14 pt；左内边距 11.3 对 13.3。
   - **Impact**: 三张卡片更挤一点，标签文字略大并更贴近底边。

6. **[Top artist result row] 名字偏粗、认证徽章偏大、`Follow` 略宽且描边偏暗** (`compare/s2-artist-event.png`, `src/features/search/search-top-artist-row.tsx:56`, `src/features/search/search-top-artist-row.tsx:113`)
   - **Evidence**: 头像 48 pt 吻合。`Laufey` 宽 49.3 pt 对 46.6 pt，字重是半粗，参考是常规体。认证徽章 12.7×12.7 pt，参考 9.7×9.3 pt。`Follow` 76×32 pt，参考 72.7×32 pt；描边 `#6A6570` 对 `#7F7D80`。本行比头部面板的 10 pt 位移还多下移 2 pt。
   - **Impact**: 名字和徽章比参考更抢眼，按钮描边稍弱。

7. **[Upcoming event row] 日期块圆角偏大、数字偏宽，副标题偏宽** (`compare/s2-artist-event.png`, `src/components/ui/event-date-badge.tsx:25`, `src/components/ui/event-date-badge.tsx:37`)
   - **Evidence**: 日期块 48×48 pt、`#201D20`，与参考 `#211E21` 吻合；圆角约 6 pt，参考约 4 pt。`12` 宽 20.7 pt 对 16.7 pt，字距更松。副标题宽 255.4 pt 对 246 pt，圆点两侧空隙更大，起点 x=75.3 对 77.3。`+` 按钮 18.3 pt 对 16.7 pt。头像到日期块的间距 18.3 对 16.3。
   - **Impact**: 日期块更圆润，文字整体略松散。

8. **[Featuring Laufey carousel] 封面间距偏窄、封面多了圆角、标题偏宽** (`compare/s2-featuring.png`, `src/features/search/search-featuring-carousel.tsx:71`, `src/features/search/search-featuring-carousel.tsx:80`)
   - **Evidence**: 封面 113.7×113.7 pt 吻合。间距 12.3–12.7 pt，参考 15 pt；第三张封面右缘 382 对 388。封面圆角约 4 pt，参考是直角。`This Is Laufey` 标题宽 88 pt 对 79.4 pt，大 11%，`Laufey Radio` 81.4 对 76；第三张第二行截断成 `presents Best P…`，参考是 `presents Best Po…`。轮播到列表首行的间距 26.6 对 21.3。
   - **Impact**: 三张封面靠得更近、四角变圆，标题更粗更宽。

9. **[Mixed results list] 行距 62 pt 而不是 64 pt，标题偏粗，封面圆角偏大** (`compare/s2-results-list.png`, `src/features/search/search-result-row.tsx:115`, `src/features/search/search-result-row.tsx:127`, `src/features/search/search-result-row.tsx:138`)
   - **Evidence**: 封面顶边依次为 535.3、597.3、659.3、721.3，行距 62 pt；参考为 515.3、579.3、644、707.3，行距 64 pt。封面 48 pt 吻合，圆角约 4 pt，参考约 0–2 pt。标题宽度一致，103 对 103.6，但亮笔画占比 0.163 对 0.121，字重明显更粗。`•••` 在 x=315.7–330.7，参考 319.3–335.3。`⊕` 18.3 pt 对 16.7 pt，右缘一致。歌曲行有 `•••` 加 `⊕`、专辑和歌单行只有 `⊕`，与参考一致。
   - **Impact**: 列表更紧凑，标题更重，封面角更圆。

10. **[Artist content tabs] 标签和下划线低约 7 pt，下划线偏粗且两端是圆头** (`compare/s3-actions-tabs.png`, `src/features/artist/artist-tab-strip.tsx:57`, `src/features/artist/artist-tab-strip.tsx:74`)
    - **Evidence**: 标签文字在 y=422–436.3，参考 414.7–430；操作行到标签的间距 24.3 pt 对 14.4 pt。下划线在 y=445.3–448、厚 2.7 pt、两端圆头，参考在 y=438–440、厚 2 pt、平头；宽度 43.7 对 44，颜色 `#1ED760` 对 `#1ED861`。四个标签的横向位置差不超过 2.6 pt。这段位移把 `Popular` 区块一起下推。
    - **Impact**: 标签栏离操作行更远，下划线略粗。

11. **[Popular tracks list] 行距 62 pt，内容右移约 4 pt，`•••` 更亮更靠右，播放数偏宽** (`compare/s3-popular-tracks.png`, `src/features/artist/artist-popular-track-row.tsx:119`, `src/features/artist/artist-popular-track-row.tsx:105`, `src/features/artist/artist-popular-track-row.tsx:128`)
    - **Evidence**: 封面顶边依次为 507.7、569.7、631.7、693.7、755.7，行距 62 pt；参考为 499.7、563.7、628、692、756，行距 64 pt。`Popular` 标题在 y=473.7，参考 464.7，其中约 7 pt 来自上方标签栏。封面 x=46–94 对 42–90.3，标题起点 107.3 对 103.7，序号 x=22 对 20.3 且更粗。播放数宽 78.7 pt 对 72.3 pt，大 9%；标题到播放数的间距 10 pt 对 13 pt。`•••` 在 x=359.7–374.7、颜色 `#B3B3B3`，参考在 x=352–370、颜色 `#878787`。第 3 行的视频图标和 `Video •` 前缀都在。
    - **Impact**: 列表略紧、整体略偏右，右侧的 `•••` 比参考醒目。

COUNTS: H=0 M=5 L=11
