## Coverage
- 对比图：`compare/` 下 14 张全部看过，包括 3 张 overview 和 11 张局部图；`reference/` 与 `rendered/` 的 3 对整屏图用 Pillow 逐屏测量。
- 测量方法：按背景色差求各元素的纵向与横向边界，按亮度或颜色阈值求文字、图标、按钮的包围盒，逐点取色比较渐变与描边；圆角和插图裁切用 3 倍放大裁图核对。所有数值为 iOS pt，即图像像素除以 3。
- 测量范围：16 个组件的位置、尺寸、间距、圆角、颜色、字重和换行。状态栏、灵动岛、Home 指示条、文案内容和 2pt 以内的差异不计。
- 源码只用于定位，`src/` 行号指向产生差异的样式。

## Findings

### High
None.

### Medium
1. **[Screen 1 layout & canvas] 分区间距偏大，下半屏整体下移 10–12pt** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-screen.tsx:105`)
   - **Evidence**: 分区之间的间距参考约 20pt，候选约 28pt：搜索框到 Start browsing 标题 20.3 → 28.0，宫格到 Discover 标题 19.7 → 28.0，Discover 卡片到 Browse all 标题 21.0 → 28.7。累计后 Discover 标题顶部 396.0 → 407.0，Browse all 标题 648.0 → 660.0，Browse all 卡片顶部 683.0 → 693.3。
   - **Impact**: 纵向节奏比参考松，Browse all 卡片在底栏上方可见高度从约 114pt 降到约 101pt，两处标题位置误差超过 8pt。
2. **[Start browsing grid] 斜置插图被放大裁切，卡片圆角偏大** (`compare/s1-start-browsing.png`, `src/features/search-home/tilted-artwork.tsx:15`)
   - **Evidence**: 卡片尺寸一致，均为 173×66pt。参考的斜置封面完整可见，Podcasts 卡能读出完整的 GOOD HANG；候选同一位置内容放大约 1.4 倍，只剩 GOO / HA，封面左上角标志被裁掉，画面发虚。卡片圆角参考约 4pt，候选约 6–8pt，`browse-category-grid.tsx:59`。标签左内边距 9.3 → 13.3pt。
   - **Impact**: 四张分类卡的插图一眼可见与参考不同，封面主体被裁掉。
3. **[Discover something new] 首卡标题折成两行，标签偏大，底部遮罩过重** (`compare/s1-discover.png`, `src/features/search-home/discover-card-row.tsx:73`)
   - **Evidence**: Music for you 参考单行，宽 77.3pt，位于 y 601.3–613.0；候选折成两行，宽 63.0pt，位于 y 590.3–620.7。#avoidant 宽 61.0 → 67.3pt，#sad girl 宽 52.0 → 58.7pt，放大 10–13%。候选底部渐变为 0→0.8 黑、占卡片下半部，`discover-card-row.tsx:38`，卡片底边几乎融进背景；参考遮罩很淡，底边清晰。卡片尺寸基本一致，110×191.3 对 109.7×190.3pt。
   - **Impact**: 换行和字号不一致，三张卡下半部明显比参考暗。
4. **[Browse all] 标题换行不一致，插图在卡内下移约 26pt** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-all-grid.tsx:64`)
   - **Evidence**: 2025 in Podcasts 参考折成两行，宽 54.7pt、高 27.7pt；候选单行，宽 132.7pt、高 12.3pt。2025 in Music 宽 98.7 → 107.0pt。插图顶部距卡片顶部参考约 18pt，候选约 44pt，候选沿用 64pt 的斜置图并贴在卡片右下角，`browse-all-grid.tsx:40`，大部分沉到底栏后面。卡片圆角参考约 4pt，候选约 6–8pt。标签内边距左 9.7 → 13.0pt。
   - **Impact**: 两张卡的文字排布和插图位置都与参考不同，首屏能看到的 2025 图形明显变少。
5. **[Bottom tab bar] 图标形态不符，标签上移 5pt** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:12`)
   - **Evidence**: Home 参考为线框房子，候选为实心房子 `house.fill`；Your Library 参考为三条线框竖条，候选为实心书本 `books.vertical.fill`；Search 选中态参考为粗环加实心内圆，候选为普通放大镜；Create 加号宽 22.0 → 18.7pt。图标高度 20.7 → 18.0pt。标签 y 806.0–816.3 → 801.0–811.0。三屏底栏表现相同。
   - **Impact**: 四个图标里三个的轮廓和实心线框风格与参考不同，一眼可辨。
6. **[Sticky search header & filter chips] 搜索框内多出放大镜图标** (`compare/s2-header-chips.png`, `src/features/search-results/search-results-header.tsx:35`)
   - **Evidence**: 参考搜索框内只有文字，laufey 起点 x 28.3pt；候选在 x 27.3–40.3 多了一个 13pt 的放大镜，文字起点推到 x 51.0pt，右移 22.7pt。清除按钮参考为 12.3pt 的灰色细线，候选为 10.7pt 的白色粗线。Cancel 宽 38.0 → 44.0pt，增大 16%，字重更重，`search-results-header.tsx:138`。搜索框宽 307.3 → 302.7pt，搜索框到筛选条间距 16 → 12pt。筛选条高度和颜色一致。
   - **Impact**: 凭空多出一个图标，查询文字位置明显右移。
7. **[Full-bleed artist hero] 底部渐变过重，返回箭头下移 13pt，标题偏大** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero-header.tsx:26`)
   - **Evidence**: 参考图片保持到 y 318 处硬切，只有很淡的压暗；候选叠了 170pt 高、渐变到背景色的遮罩，x=100 处亮度为参考的 72%、51%、42%，对应 y 200、240、260，到 y 300 已完全变成背景色，没有硬边。返回箭头参考 8.3×15.3pt，位于 x 26.7、y 60.3–75.7，细线；候选 10.0×18.0pt，位于 x 21.7、y 72.0–90.0，粗线，`artist-profile-screen.tsx:71`。标题 Laufey 宽 142.3 → 157.3pt，增大 10.5%，底边 307.0 → 314.3pt。
   - **Impact**: 人脸和图片下半部明显变暗，头图与内容区的分界消失，返回箭头位置误差超过 8pt。
8. **[Listener count & action row] Follow 和更多按钮左移 12–14pt** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-row.tsx:117`)
   - **Evidence**: 缩略图到 Follow 的间距参考 24pt，候选 12pt。Follow x 72.0–144.3 → 60.0–132.0，更多按钮 x 171.3–189.3 → 157.7–174.3。随机播放图标 22.7×20.0 → 19.7×15.7pt。缩略图描边参考为浅灰 167,167,167，候选为暗紫灰 106,101,112，`artist-action-row.tsx:124`。听众数文字宽 140.0 → 154.3pt，增大 10%，颜色 194 → 179。播放按钮 48 → 49pt，整行下移 3pt。
   - **Impact**: 左侧三个控件的横向节奏比参考紧，位置误差超过 8pt，缩略图描边明显偏暗。
9. **[Artist content tabs] 未选中标签加粗，下划线加粗并下移 7pt** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-content-tabs.tsx:66`)
   - **Evidence**: Clips、Events、Merch 参考为常规字重，候选为 600 字重；颜色 190 → 179。标签起点 Clips 85.0 → 89.0，Events 145.3 → 153.3，Merch 218.3 → 225.7。下划线参考 2pt 厚、直角端、位于 y 438–440；候选 3pt 厚、圆角端、位于 y 445–448，`artist-content-tabs.tsx:77`。标签文字整体下移 4.7pt。
   - **Impact**: 选中与未选中的字重对比被削弱，Events 位置误差 8pt，下划线厚度多 50%。
10. **[Popular tracks list] 列表整体下移 8pt、右移 6pt，更多按钮过亮** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:95`)
    - **Evidence**: Popular 标题顶部 465.0 → 472.7，各行封面顶部 500 → 508、564 → 572、628 → 636、692 → 700。封面左边 x 42.0 → 48.0，标题左边 x 103.7 → 109.7。序号高 9.3 → 10.7pt，字重更重。更多按钮颜色 135 → 179，圆点直径 2.7 → 3.3pt。副标题颜色 190 → 179，标题与副标题间距 13 → 10pt。行高 48pt、行距 64pt 一致。
    - **Impact**: 整个列表相对参考错位，纵向误差正好到 8pt，参考里很淡的更多按钮在候选里变得显眼。

### Low
1. **[Top bar & avatar] 相机图标偏小偏细，头像字母加粗** (`compare/s1-header-search.png`, `src/features/search-home/search-home-top-bar.tsx:43`)
   - **Evidence**: 相机图标 24.0×20.0 → 20.0×15.7pt，右边缘 369.3 → 375.0，线条更细，右上角多一个闪光灯圆点。头像 32 → 33pt，字母 A 参考为常规字重，候选为 700，`search-home-top-bar.tsx:71`。标题 Search 宽 67.7 → 74.3pt，大写高度一致。
   - **Impact**: 右上角图标比参考轻，不仔细看不明显。
2. **[Search entry bar] 放大镜偏小偏粗，占位文字偏重，整条上移 4pt** (`compare/s1-header-search.png`, `src/features/search-home/search-entry-bar.tsx:24`)
   - **Evidence**: 搜索条尺寸和圆角一致，361×48pt，y 127.0 → 123.0。放大镜 21.3 → 17.7pt，线条更粗，x 33.0 → 30.0。占位文字参考为常规字重，候选为 500，`search-entry-bar.tsx:50`。
   - **Impact**: 细节偏差，整体形态正确。
3. **[Top artist result row] 艺人名加粗，认证徽章偏大** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:95`)
   - **Evidence**: Laufey 参考为常规字重，候选为 700。认证徽章约 11 → 14pt，`top-artist-row.tsx:44`。Follow 按钮尺寸一致，72.7×34 对 73×35pt，描边颜色 130,127,130 → 106,101,112，更暗更细。头像 47.3pt 一致，整行下移 2pt。
   - **Impact**: 标题比参考重，按钮描边略淡。
4. **[Upcoming event row] 添加图标偏大，日期字样字重和宽度不符** (`compare/s2-artist-event.png`, `src/components/music/library-save-button.tsx:36`)
   - **Evidence**: 添加图标 16.0 → 20.0pt，x 360.3–376.3 → 355.0–375.0。日期块 48×48pt 和底色一致；Dec 参考为粗体，候选为 500 字重，`event-row.tsx:72`；日期文字块宽 16.7 → 19.7pt。标题字重更重，副标题宽 246.0 → 255.3pt，分隔点两侧间距更大。
   - **Impact**: 右侧图标比参考大一圈，日期块内的层次略有不同。
5. **[Featuring Laufey carousel] 卡片标题字重反了，整体下移 6pt** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:72`)
   - **Evidence**: 卡片标题参考为粗体，候选为 500 字重；两行标题块高 29.3 → 27.3pt，第二行截断多掉一个字符。区块标题顶部 307.3 → 313.0，卡片顶部 339.0 → 345.3。卡片尺寸 113.3pt 一致，第三张卡左移约 1.7pt。
   - **Impact**: 标题强调程度比参考弱，位置有小幅偏移。
6. **[Mixed results list] 添加图标偏大，封面多了圆角，标题偏重** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:91`)
   - **Evidence**: 添加图标 16.7 → 20.0pt，更多按钮 x 319.3–335.3 → 312.7–329.3，左移约 6.6pt。封面参考接近直角，候选圆角 3pt。标题参考为常规字重，候选为 500，`search-result-row.tsx:101`；副标题颜色 196 → 179。行距 64pt 一致，整体下移 2.3pt。
   - **Impact**: 行内图标和文字比参考重，结构正确。

COUNTS: H=0 M=10 L=6
