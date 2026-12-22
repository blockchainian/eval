## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张整屏图，以及 `compare/` 下全部 14 张对比图：3 张 overview 和 11 张局部图。
- 用 Pillow 在 3× 原图上量了各元素的包围盒、行列投影、圆角拟合和取色，数值都换算成 iOS pt。量过的内容：三屏画布色和 16 pt 边距；Screen 1 的头像、标题、相机、搜索条、三个分区标题、四张分类卡及标签、三张 Discover 卡及标签、两张 Browse all 卡及标签；三屏底部 tab 的图标和文字；Screen 2 的顶栏面板、输入框、筛选 pill、艺人行、活动行、Featuring 封面和标题、四行结果的封面、文字和右侧图标；Screen 3 的 hero 高度和底部亮度曲线、返回箭头、大标题、听众数、操作行五个控件、tab 文字和下划线、Popular 标题和四行曲目。
- 没有发现参考图里不存在的悬浮播放条、横幅或抽屉。状态栏、灵动岛和 home indicator 的差异按规则不计。
- 脚本和裁剪图在 `.scratch/`。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 卡片插图被放大裁切，圆角偏大** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:125`)
   - **Evidence**: 参考图里倾斜封面完整露出左上角和左下角，`GOOD HANG` 字样完整，字高约 7.5 pt。候选图同一位置的封面内容放大到约 1.5 倍，字高约 11.7 pt，只剩 `GOO / HAN`，Music 卡的 `TODAY'S TOP HITS` 看不到，画面发糊，封面左上角被卡片顶边切掉。卡片圆角拟合值参考约 4–5 pt，候选约 8–8.5 pt。标签宽度偏大 5–12%：`Music` 45.7 对 41 pt，`Podcasts` 72.7 对 65 pt，`Live Events` 88.7 对 81.3 pt。卡片尺寸 172.7×65 对 173×66 pt、四个底色都吻合。
   - **Impact**: 四张卡右下角的插图一眼看上去更大更糊，封面文字被截断，卡片更圆。

2. **[Browse all] 标签折成两行，插图大小和位置不同** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:129`)
   - **Evidence**: 参考图 `2025 in Music` 是一行，宽 100 pt，字高 12 pt，顶部在 y=696。候选图折成 `2025 in / Music` 两行，字高 13 pt 且更粗，顶部在 y=691.3。参考图 `2025 in Podcasts` 第二行被渐变压暗，候选图两行都是纯白。参考图插图是贴右边的窄长倾斜条，可见宽约 56 pt，一直延伸到卡片底部。候选图是更大的倾斜方块，可见宽约 71 pt，带圆角，位置偏卡片中部。参考图卡面从顶部 `#8C7207` 渐变到 y=720 的 `#7F6509`，候选图到 y=720 仍是纯色 `#8F7204`。卡片顶边 679.7 对 682 pt。
   - **Impact**: 两张卡的标题换行和层次变了，右侧插图的形状明显不同。

3. **[Bottom tab bar] 图标换成了另一套，文字和图标整体偏高** (`compare/s2-results-list.png`, `src/app/(tabs)/_layout.tsx:41`)
   - **Evidence**: 三屏一致。`Home` 参考图是无烟囱的描边房子，候选图是带烟囱和门的房子。激活的 `Search` 参考图是粗环加实心内圆，候选图是细线放大镜。`Your Library` 参考图是两条竖线加一个斜矩形，候选图是一排书。文字顶边 y=800 对 806 pt，高了 6.3 pt。图标 y=773–793 对 775.7–796.5 pt，高了约 3 pt，图标到文字的间距 7 对 9.5 pt。文字宽度偏大 5–9%：`Your Library` 64 对 59 pt。未激活色 `#B3B3B3` 对约 `#C8C6C9`，偏暗。四个 tab 的水平位置吻合。
   - **Impact**: 底栏四个图标里有三个轮廓不同，激活态不够突出，整排内容离底边更远。

4. **[Sticky search header & filter chips] 顶栏面板高了 9 pt，输入框和 pill 偏高** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:154`)
   - **Evidence**: `#211E21` 面板底边在 y=164，参考在 y=155。输入框 307×34 pt，参考 307×32 pt。pill 高 34 pt，参考 32 pt，位置 y=121–155 对 115–147，低了 6 pt。输入框到 pill 的间距 19 对 16 pt。`×` 图标 x=295–308 对 299.7–312，偏左 4.7 pt，笔画更细。pill 宽度、8 pt 间距和各处底色都吻合。面板变高让下方整屏内容下移 6–9 pt，这部分不在其他条目重复计。
   - **Impact**: 顶栏更厚，筛选 pill 和列表整体下沉。

5. **[Upcoming event row] 副标题折成两行，日期块圆角偏大** (`compare/s2-artist-event.png`, `src/features/discovery/catalog-actions.tsx:84`)
   - **Evidence**: 参考图 `Event • Madison Square Garden, New York` 是一行，宽 246 pt。候选图在 `New` 后换行，`York` 落到第二行，第一行止于 x=302。日期块 48×48 pt 和底色吻合，圆角拟合值 9 对 4.5 pt。`Dec` 宽 19.7 对 16.3 pt，`12` 宽 19.3 对 16 pt，都宽了约 20%。右侧 `+` 偏左 13 pt，根因同 Medium 6。
   - **Impact**: 活动行变成三行文字，比参考图拥挤，日期块更圆。

6. **[Mixed results list] 右侧操作图标整体偏左 13–19 pt，封面多了圆角** (`compare/s2-results-list.png`, `src/components/ui/music-controls.tsx:59`)
   - **Evidence**: `⊕` 在 x=347.3–363.3，参考在 x=360–376.7，偏左 13 pt，右边距 29.7 对 16.3 pt，不再和 `Follow` 的右边对齐。`•••` 在 x=300–316，参考在 x=319.3–335.3，偏左 19.3 pt。两个图标的间距 31.3 对 24.7 pt。歌曲和专辑封面参考图是直角，候选图圆角约 5.5 pt。副标题和图标颜色 `#B3B3B3` 对约 `#C4C1C4`，偏暗。行高 64 pt、封面 48 pt 和标题位置吻合。
   - **Impact**: 每一行右侧的图标明显往里缩，右边缘对不齐。

7. **[Full-bleed artist hero] 返回箭头偏低偏大，大标题更粗更宽** (`compare/s3-hero-header.png`, `src/screens/artist-profile.tsx:149`)
   - **Evidence**: 返回箭头 10.3×19 pt，参考 8.3×15.3 pt，大了 24%。中心 y=78.2 对 68，低了 10 pt。`Laufey` 宽 151.7 对 142.3 pt，宽了 6.6%，竖笔粗 9.7 对 8 pt。hero 高度 318 对 319.3 pt、图片裁切、标题左边距和基线、底部亮度曲线都吻合。
   - **Impact**: 返回箭头更靠下更显眼，艺人名更黑更挤。

### Low
1. **[Screen 1 layout & canvas] 全局用系统字体，分区间距有 2–3.5 pt 偏差** (`compare/overview-screen-1.png`, `src/screens/search-home.tsx:119`)
   - **Evidence**: 源码没有加载任何自定义字体，三屏文字都是系统字体，字形比参考图的几何无衬线体更宽。分区标题宽了约 6%：`Start browsing` 138.3 对 130.7 pt，`Discover something new` 229.7 对 216.7 pt，`Browse all` 94 对 88.3 pt。Discover 卡标签宽了 7–12%：`Music for you` 87 对 77.3 pt。Start browsing 两行卡的间距 16 对 14.3 pt。Discover 卡顶边 433.3 对 435 pt，高 190 对 192 pt。`Browse all` 标题 y=644.3 对 647.7，高了 3.4 pt。画布 `#141115`、16 pt 边距和顶部安全区间距吻合。
   - **Impact**: 并排看时文字普遍更宽更重，下半屏略微上移。

2. **[Top bar & avatar] 标题偏宽，相机图标偏小** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:112`)
   - **Evidence**: `Search` 宽 81 对 71 pt，宽了 14%，起点 x=59 对 57。相机 21.7×17 对 24×20 pt，小了 10–15%，笔画更细，右边 x=366 对 369.3。头像 34 对 32–33 pt，颜色 `#1AE68E` 吻合。
   - **Impact**: 标题更粗更长，相机图标略小略细。

3. **[Search entry bar] 圆角偏大，放大镜偏小偏细** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:115`)
   - **Evidence**: 圆角拟合值 11.5 对 7.5 pt，源码是 10 pt 连续曲线，规格是 6 pt。放大镜 17.7×17.7 对 21×21 pt，小了 16%，环宽约 1.5 对 2 pt。搜索条 361×48 pt、位置和占位文字起点吻合。
   - **Impact**: 搜索条更圆，放大镜更轻。

4. **[Top artist result row] 文字偏左 4 pt，认证徽章略大** (`compare/s2-artist-event.png`, `src/screens/search-results.tsx:172`)
   - **Evidence**: `Laufey` 和 `Artist` 起点 x=73.7 对 77.7，偏左 4 pt，和下面各行的 77.7 不对齐。徽章 11 对 9.7 pt。副标题 `#B3B3B3` 对约 `#C1BEC1`。头像 48 pt、`Follow` 74×34 对 72.7×34 pt、徽章蓝色吻合。
   - **Impact**: 艺人名和下面几行的文字左边缘错开一点。

5. **[Featuring Laufey carousel] 封面多了圆角，第三张被右边距切掉** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:183`)
   - **Evidence**: 参考图封面是直角，候选图圆角约 5 pt。参考图第三张封面完整，x=273.3–388.3。候选图横向列表被裁在 x=377，第三张只露出 103 pt，右侧 `2025` 被切。封面 112.7 对 114.3 pt，间距 16.3 对 14.3 pt。第三张标题截断点不同：`presents Best…` 对 `presents Best Po…`。标题到封面间距 14.3 对 12.7 pt。
   - **Impact**: 封面更圆，轮播在右侧 16 pt 处硬切而不是延伸到屏幕边。

6. **[Listener count & action row] Follow 略高，随机播放图标偏小且字形不同** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:169`)
   - **Evidence**: `Follow` 74×34 对 72.3×32 pt。随机播放图标 20.7×16.3 对 23×20 pt，是另一种字形，颜色 `#B3B3B3` 对 `#C4C4C4`。`•••` 在 x=166.7–185，参考在 x=171.3–189.3，偏左 4.6 pt。缩略图边框 `#B3B3B3` 对 `#A7A7A7`。缩略图 32×40 pt、播放按钮 48 pt 和 `#1ED860`、听众数文字位置吻合。
   - **Impact**: 并排看时随机播放图标更小，Follow 稍胖。

7. **[Artist content tabs] 下划线离文字更远，整排偏低** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:234`)
   - **Evidence**: tab 文字 y=418–433 对 415–429.7，低了 3 pt。下划线 y=445.7–447.7 对 438–440，低了 7.7 pt，文字到下划线间距 12.7 对 8.3 pt。下划线宽 46.3 对 44 pt，厚度 2 pt 和颜色吻合。`Merch` 起点 214.7 对 218.3 pt。tab 行变高让 Popular 列表下移 6.7 pt。
   - **Impact**: 绿色下划线和 `Music` 之间的空隙更大，下方列表略微下沉。

8. **[Popular tracks list] 标题偏重，播放数字距更宽，更多图标更亮更大** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:238`)
   - **Evidence**: `Popular` 宽 73.7 对 67.3 pt，宽了 9.5%。播放数 `937,554,546` 宽 79 对 72.3 pt，宽了 9%。第 3 行 `Video • 126,318,780` 整体宽 143.7 对 129.3 pt。`•••` 圆点 3.7 对约 3 pt，颜色 `#B3B3B3` 对 `#878787`，位置 x=345.7–364 对 352–370，偏左 6.3 pt。行高 64 pt、序号位置、封面 48 pt 和标题位置吻合。
   - **Impact**: 并排看时右侧三个点更抢眼，数字更松。

COUNTS: H=0 M=7 L=8
