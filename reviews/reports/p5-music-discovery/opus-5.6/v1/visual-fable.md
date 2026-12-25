## Coverage
- 对比了 `compare/` 的 3 张 overview 和 11 张局部图，并用 Pillow 脚本直接在 `reference/` 与 `rendered/` 的 1179×2556 原图上测量，脚本在 `.scratch/`。数值都是 iOS pt，写作「参考 → 候选」。
- 测量方法：按颜色阈值取元素包围盒，量位置、尺寸、间距；圆角轮廓；笔画粗细；亮度分带；颜色采样；Screen 3 头图做了互相关对齐，结果 dx=0、dy=0。
- 测量确认一致的部分：画布 `#141115`、左右 16 pt 边距、搜索栏 361×48、Start browsing 卡片 173×66 及 15/14 pt 间距和四个底色、Discover 卡片约 110×191 及 16 pt 间距、Browse all 卡片宽 173；Screen 2 的搜索框与 chip 颜色、chip 高 32 与间距 8、头像 48、日历块 48、Follow 73×34、封面 114 及间距 14、列表行距 64；Screen 3 的缩略图 32×40、Follow 72×32、播放键 49 与 `#1ED860`、行距 64、头图裁切。
- `src/` 只用来定位样式行。状态栏、灵动岛、Home 指示条按规则不计。
- 三屏右上都有一个蓝色齿轮浮钮，盖住了 Screen 1 的相机图标和 Screen 2 的 `Cancel`，这两处无法核对。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 多出齿轮浮钮，分区间距偏大，全局字体不同** (`compare/overview-screen-1.png`, `src/features/search-home/discover-sections.tsx:55`)
   - **Evidence**: 三屏右上角都有一个直径约 50 pt 的蓝色圆形齿轮按钮，白色齿轮位于 x 344–369、y 72–98，参考图没有；`src/` 里搜不到对应组件，可能是截图构建带的开发浮层。顶部整体上移 4 pt：头像顶 75 → 70.7，搜索栏 127–175 → 123–171。每个分区标题上方的间距是 20–21 → 32–33 pt，误差逐段累加：`Start browsing` 标题 195.3 → 203，卡片 230 → 237；`Discover something new` 标题 396 → 415，卡片 435.5 → 449.3；`Browse all` 标题 648 → 672，卡片 683 → 705.3。全局字体不是参考那款几何无衬线体，`src/` 没有任何 `fontFamily`；同字号下 `Discover something new` 宽 216.3 → 224.3 pt。画布色与 16 pt 边距一致，没有迷你播放条。
   - **Impact**: 右上角多出一个显眼的蓝色按钮并遮住原有控件；首页下半部分整体下沉 14–24 pt，`Browse all` 卡片露出的部分更少；全屏文字观感偏宽偏紧。
2. **[Start browsing grid] 倾斜封面偏大，标签内缩偏多** (`compare/s1-start-browsing.png`, `src/features/search-home/start-browsing-card.tsx:20`)
   - **Evidence**: 参考封面可见左边长约 52 pt、倾角 25°，顶角贴着卡片上沿；候选封面按 64 pt 渲染，实测左边长至少 60 pt、倾角约 26°，大了约 20%，并带一圈参考没有的投影，`src/features/search-home/tilted-artwork.tsx:33`。封面因此被裁掉更多，`GOOD HANG` 只剩 `GO` / `HA`。标签左内缩 9.7 → 13.4 pt，大写字顶距卡片上沿 13.5 → 15 pt，字高 11 → 12.3 pt。卡片尺寸、间距、底色一致。
   - **Impact**: 四张卡的封面明显放大且只露出一角，标签位置偏右下。
3. **[Discover something new] 首卡标签折成两行，蒙层过重** (`compare/s1-discover.png`, `src/features/search-home/discover-artwork-card.tsx:52`)
   - **Evidence**: `Music for you` 参考一行，y 601.3–613；候选折成两行，y 598.3–628.7。标签大写字高 9.3 → 10.7 pt，约大 15%；左内缩 13 → 10.7 pt；`#avoidant` 基线距卡片底 16.5 → 13.5 pt。底部蒙层更黑，第二张卡底部 14 pt 的平均亮度 26.5 → 11.8，上方 20 pt 一带 22.5 → 12.4，`src/features/search-home/discover-artwork-card.tsx:29`。卡片尺寸、间距一致。
   - **Impact**: 第一张卡的标签变成两行，三张卡下半部分的画面明显更暗。
4. **[Browse all] 标题折行，`2025` 封面裁切不对** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-all-card.tsx:27`)
   - **Evidence**: `2025 in Music` 参考一行，y 696.3–707.3；候选折成 `2025 in` / `Music` 两行，y 720.3–746。参考的倾斜封面很大，从卡片上沿下方约 20 pt 一直延伸到标签栏后面，能读出竖排的 `2025`；候选是 76 pt 的小方块，深色主体从上沿下方约 31 pt 才开始，只看到一个黄色圆环，读不出 `2025`。标签左内缩 9.7 → 13.4 pt。卡片宽度、渐变色一致。
   - **Impact**: 左卡标题多一行，两张卡的 `2025` 图案认不出来。
5. **[Bottom tab bar] 图标样式不同且偏小，文字偏高** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:69`)
   - **Evidence**: 三屏一致。`Home` 参考是无烟囱的线框房子，候选带烟囱；`Search` 选中态参考是粗圆环放大镜，候选是普通加粗放大镜；`Your Library` 参考是两条竖线加一个斜框，候选换成了书本图形；`Create` 的加号 22 → 18.7 pt。图标高 20–22 → 17.7–19.3 pt，约小 14%。文字 y 806–816 → 801.3–811，高了 4.7 pt。四个标签的水平位置、文字颜色、渐变遮罩一致，没有迷你播放条。
   - **Impact**: 底栏图标一眼能看出换了一套，尤其是 `Your Library`，整组图标偏小、文字偏上。
6. **[Sticky search header & filter chips] 搜索框多了放大镜，chip 偏窄** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:36`)
   - **Evidence**: 候选搜索框左侧多一个 13 pt 的放大镜图标，x 27.3–40.3，参考没有；`laufey` 起点 28.3 → 51.3 pt。搜索框宽 307.3 → 302.7，y 67–99 → 69–101。清除按钮参考是 12.3 pt 的细灰叉，候选是 10.7 pt 的粗白叉。chip 宽 69/71/77/80 → 63/65.3/70.7/75.7，左右内边距约 17 → 13 pt，`src/features/search-results/filter-chips.tsx:67`；第五个 chip 起点 345.7 → 322.7，参考里 `Profiles` 被屏幕边裁掉，候选完整显示。chip 行 y 115–147 → 113–145。顶部面板底边 155 → 159 pt。`Cancel` 被齿轮浮钮盖住，只露出一个 `C`，起点约 332，参考为 338。
   - **Impact**: 搜索框里多一个图标、文字右移 23 pt，chip 排得更挤，最右侧多露出一整个 `Profiles`。
7. **[Upcoming event row] 副标题被截断** (`compare/s2-artist-event.png`, `src/components/music/event-row.tsx:49`)
   - **Evidence**: 参考完整显示 `Event • Madison Square Garden, New York`，末尾在 x 323.3；候选显示为 `…New Y…`，在 x 322.7 处出省略号，而右侧加号从 353.7 才开始。`Dec` 笔画 1.67 → 1.33 pt，参考偏粗、候选偏细；标题 `Laufey` 候选更粗。加号 16.7 → 18.3 pt，中心 x 368.4 → 362.9，左移 5.5 pt。日历块 48×48、颜色、圆角一致。
   - **Impact**: 场馆地点读不全，行尾出现省略号。
8. **[Full-bleed artist hero] 底部渐变过重，返回箭头和标题偏低** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:50`)
   - **Evidence**: 参考的照片一直亮到 y≈317，然后硬切到 `#111111`；候选在 x=300 处 y=290 就已是 `#111010`，看不到头图底边。全宽平均亮度：y 160–210 为 57.1 → 48.8，y 210–250 为 42.9 → 31.0，y 250–280 为 43.1 → 25.9。返回箭头 8.3×15.3 → 10.3×19 pt，大约 24%；位置 x 26.7、y 60.3 → x 19.7、y 71.7，下移 11 pt、左移 6 pt，`src/features/artist-profile/artist-profile-screen.tsx:66`。标题 `Laufey` y 263.3–307 → 270–314.3，下移 7 pt；宽 142.4 → 151.3 pt。头图裁切与高度一致。
   - **Impact**: 人像下半部分，尤其是脸部，明显发暗，头图和正文之间没有分界；返回箭头更大更靠下。
9. **[Listener count & action row] `Follow` 和 `•••` 左移，缩略图边框偏暗** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-row.tsx:102`)
   - **Evidence**: `Follow` 胶囊 x 72–144.3 → 60–132，左移 12 pt，与缩略图的间距 24 → 12 pt。`•••` 中心 x 180.3 → 165.8，左移 14.5 pt，点径 3 → 3.7 pt。缩略图边框 `#A9A9A9` → `#6A6570`，`src/features/artist-profile/clip-preview-button.tsx:45`。随机播放图标 22.7×20 → 20×15.7 pt，笔画更粗。`Follow` 边框 `#7D7D7D` → `#6A6570`。整行上移 1.7 pt。缩略图、胶囊、播放键的尺寸和播放键位置一致。
   - **Impact**: 左侧三个控件挤在一起，缩略图的浅灰描边变成不显眼的暗色，随机播放图标偏小。
10. **[Artist content tabs] 下划线偏低偏粗，标签间距偏大** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-content-tabs.tsx:76`)
   - **Evidence**: 下划线 y 438–440 → 447.7–450.7，下移 9.7 pt，粗 2 → 3 pt，候选两端是圆角；宽度都是 44 pt。标签文字 y 415–429.7 → 422.3–436.7，下移 7.3 pt。标签之间的空隙约 26.5 → 30 pt，`Clips` 起点 85 → 89，`Events` 145.3 → 153.3，`Merch` 218.3 → 225.7。未选中标签笔画 1.67 → 2.0 pt，候选偏粗。`Music` 位置、绿色、灰色一致。
   - **Impact**: 标签行整体下沉，下划线离文字更远也更粗；下方 `Popular` 标题跟着下移 10 pt。

### Low
1. **[Top bar & avatar] 标题右移，头像字母偏粗** (`compare/s1-header-search.png`, `src/features/search-home/search-home-top-bar.tsx:44`)
   - **Evidence**: `Search` 起点 x 57 → 62，头像到标题的间距 9 → 13 pt。头像里的 `A` 参考是常规字重、高 12.7 pt，候选是粗体、高 11.3 pt，`src/features/search-home/viewer-avatar.tsx:36`。头像直径 32 → 33、颜色、标题字高 17.7 → 17.3 基本一致。相机图标被齿轮浮钮完全盖住，无法核对。
   - **Impact**: 并排看时标题略偏右，头像字母更粗更小。
2. **[Search entry bar] 放大镜偏小** (`compare/s1-header-search.png`, `src/features/search-home/search-entry-bar.tsx:21`)
   - **Evidence**: 放大镜 21×21 → 17.7×17.7 pt，约小 16%，起点 x 33.3 → 30；占位文字起点 64.7 → 62.7。搜索栏尺寸、圆角、颜色一致。
   - **Impact**: 并排看时图标偏小、内容略靠左。
3. **[Top artist result row] 名字偏粗，认证徽章偏大** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:98`)
   - **Evidence**: `Laufey` 笔画 1.67 → 2.33 pt。认证徽章 10.7 → 12.7 pt，约大 19%，`src/features/search-results/top-artist-row.tsx:46`。`Follow` 边框 `#7E7B7F` → `#6A6570`。头像 48、胶囊 73×34、副标题一致。
   - **Impact**: 并排看时名字更重、徽章更大。
4. **[Featuring Laufey carousel] 封面标题字重偏细，行距偏紧** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:70`)
   - **Evidence**: 封面标题参考是粗体，候选是中等字重，笔画 2.0 → 1.67 pt。两行标题的行距 17.3 → 15.7 pt。第三项第二行 `presents Best Po…` → `presents Best P…`。扣掉头部带来的 4 pt 后，分区标题仍多下移约 4 pt，307.3 → 315；封面多下移约 5 pt，338 → 347。封面 114、间距 14、两行截断一致。
   - **Impact**: 并排看时封面下的文字没有参考那么突出。
5. **[Mixed results list] 右侧图标左移，标题偏粗** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:65`)
   - **Evidence**: `•••` x 319.3–335.3 → 311.7–326.7，左移约 8 pt。加号 16.7 → 18.3 pt，中心 x 368.5 → 362.9，右边距 16 → 21 pt。标题笔画 1.67 → 2.0 pt，`From The Start` 宽 103.7 → 109 pt。封面 48、行距 64、副标题颜色、图标组合一致。
   - **Impact**: 并排看时右侧两列图标整体偏左，标题略重。
6. **[Popular tracks list] 序号偏大，`•••` 偏亮** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:104`)
   - **Evidence**: 序号字高 9.3–9.7 → 10.7–11 pt，约大 15%。行尾 `•••` 颜色 `#7F7F7F` → `#B3B3B3`，点径 2.7 → 3.3 pt，`src/features/artist-profile/popular-track-row.tsx:78`。播放次数字距更宽，`937,554,546` 宽 72.3 → 79 pt。封面和标题起点各右移约 2 pt，42 → 44、103.7 → 105.7。封面 48、行距 64、第 3 行的视频图标与 `Video •` 前缀、底部渐隐一致。
   - **Impact**: 并排看时序号更大，行尾的点更亮，数字更松。

COUNTS: H=0 M=10 L=6
