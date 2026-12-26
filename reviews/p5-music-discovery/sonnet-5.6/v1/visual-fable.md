## Coverage
- 对比了 `compare/` 全部 14 张图：3 张 overview 和 11 张分区图。又从 `reference/` 与 `rendered/` 的 3 对整屏图按相同 pt 框裁切放大，裁切图和测量脚本都在 `.scratch/`。
- 测量用 Pillow 逐像素完成，单位为 iOS pt，即图像像素 ÷ 3。测了每个组件的包围盒、圆角半径、文字与图标的宽高、关键颜色，以及底部标签栏遮罩的透过率。透过率用同一张封面在第 2 行和第 5 行的亮度比算出。
- 三屏的画布底色、区块纵向位置和主要容器尺寸都与参考图一致，偏差在 2 pt 内：首页底色 `(20,17,21)`，搜索条 361×48 pt 位于 y127，分类卡片、Discover 卡片、筛选 chip、头像和 48 pt 缩略图均对齐。
- 候选的三张截图右上角都有一个 44 pt 的蓝色齿轮悬浮按钮，位于 x335–379、y63–107。`src/` 里没有任何组件绘制它，判断是截图环境的开发工具浮层，未计入 Findings。它完全盖住了首页相机图标和搜索结果页 Cancel 的位置，参考图中两者分别在 x345–369 和 x338–376。源码在 `src/features/search-home/search-home-header.tsx:31` 和 `src/features/search-results/search-header.tsx:56` 渲染了这两个元素，但截图里无法验证其外观，所以 **Top bar & avatar** 不出结论；头像本身 32 pt、位置一致。
- **Browse all** 的差异与 Start browsing grid 同根因，已并入该项；它被标签栏遮罩影响的部分并入 Bottom tab bar。
- 状态栏、Home 指示条和由数据决定的文案未纳入评审。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 卡片右下角封面图被放大裁切，且没有圆角和阴影** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile.tsx:68`)
   - **Evidence**: 参考图的封面是完整的小方图，带约 4 pt 圆角和投影，顺时针倾斜约 25°，能看到整张封面，例如 Podcasts 卡片上完整的 “GOOD HANG”。候选的封面内容放大到约 1.4 倍：按字宽估算，“GOOD” 在参考图约 29 pt，候选约 42 pt。封面被裁成只剩 “GOO / HAN”，边缘是直角硬边，没有投影，画面发糊。四张卡片都如此，Browse all 的两张 “2025 in …” 卡片同样，露出的图案部分和角度与参考不同。卡片圆角也偏大：参考约 3.4–4.6 pt，候选约 5.7 pt，见 `browse-tile.tsx:59`。卡片的位置、尺寸和底色一致，偏差在 2 pt 内。
   - **Impact**: 分类卡片上的封面看起来像被放大的局部贴图，认不出完整封面，卡片观感与参考明显不同。

2. **[Bottom tab bar] 底部渐变遮罩太弱太短，列表内容透出来和标签叠在一起** (`compare/s2-results-list.png`, `src/app/(tabs)/_layout.tsx:31`)
   - **Evidence**: 参考图的深色渐变从约 y715 pt 开始，到标签栏处几乎完全遮住内容：歌手页第 5 行封面的透过率在 y756 为 29%，y774 为 11%，y792 为 6%。候选在 y760 以上完全不遮，y771 为 63%，y795 仍有 31%；搜索结果页 y771–795 处参考为 13%→5%，候选为 57%→27%。结果是搜索结果页第 5 行标题 “Santa Baby” 的最高亮度从参考的 41 变成 142，歌手页第 5 行标题从 69 变成 255，并与 “Home”“Search”“Create” 标签及图标重叠；参考中被压暗的内容在候选里是全亮的，例如首页 “2025 in Podcasts” 第二行为 235 对 255，搜索结果页 “Playlist” 副标题为 124 对 179。其他差异：Home 图标轮廓不同，参考是无烟囱的圆角描边房子，20×20.7 pt，候选是带烟囱和实心门的房子，20×18 pt，见 `src/components/tab-bar/tab-icons.tsx:10`；Create 加号从 22 pt 缩到 18.7 pt，约小 15%，见 `tab-icons.tsx:35`；四个标签文字整体上移 2.3 pt，从 y806 到 y804；未选中项的颜色偏暗，亮度 199 对 179。
   - **Impact**: 三个页面底部都能看到列表内容穿过标签栏，文字与标签互相干扰；参考图里标签栏区域是干净的深色渐隐。

### Low
1. **[Screen 1 layout & canvas] 全局字体与参考不同，次级文字偏暗** (`compare/overview-screen-1.png`, `src/theme/tokens.ts:41`)
   - **Evidence**: 候选全部使用系统字体，`src/` 中没有设置 `fontFamily`；参考是字形更窄的几何无衬线体。同字号下候选文字宽 3–11%：页面标题 “Search” 71→74.7 pt，Discover 标签 “Music for you” 77.3→84.3 pt，Featuring 卡片标题 “This Is Laufey” 79.3→88 pt，播放量 “937,554,546” 72.3→78.7 pt，标签栏 “Your Library” 59→64 pt。这也让 Featuring 第三张卡片的截断点从 “presents Best Po…” 变成 “presents Best…”。副标题里的圆点分隔符两侧间距更宽。次级文字灰度偏暗：参考亮度约 190–195，候选为 179，即 `tokens.ts:14` 的 `#B3B3B3`。画布底色与区块位置一致。
   - **Impact**: 三屏文字整体略宽、字形不同，灰色文字稍暗；层级和换行结构保持一致，需并排对比才明显。

2. **[Search entry bar] 放大镜图标偏小偏细** (`compare/s1-header-search.png`, `src/features/search-home/search-bar-link.tsx:19`)
   - **Evidence**: 搜索条本身一致，361×48 pt，圆角约 5.7 pt。放大镜图标参考为 21×21 pt，候选为 18.3×18.3 pt，约小 13%，线条更细。占位文字起点从 x64.7 到 x65.7，宽度 217.3→222.7 pt。
   - **Impact**: 搜索图标比参考小一圈，分量感稍弱。

3. **[Discover something new] 卡片底部暗角偏重** (`compare/s1-discover.png`, `src/features/search-home/discover-card.tsx:19`)
   - **Evidence**: 卡片位置和尺寸一致，偏差在 2 pt 内。卡片底部 y590–626 的平均亮度，三张卡分别为参考 71.0 / 41.4 / 57.2，候选 46.1 / 29.5 / 36.9，暗约 30–35%；中段 y520–580 也暗约 5–12%。圆角参考约 8 pt，候选约 9.1 pt。
   - **Impact**: 三张卡片下半部分比参考更黑，照片细节被压掉一些。

4. **[Sticky search header & filter chips] 搜索输入框窄了 5 pt** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:124`)
   - **Evidence**: 输入框参考为 x16–323.3，宽 307.3 pt；候选为 x16–318.3，宽 302.3 pt。清除按钮 “×” 随之左移约 5.5 pt，从 x299.7 到 x294。头部底色 `(33,30,33)`、高度到 y155、输入框圆角 8 pt 和 5 个 chip 都一致，偏差不超过 1.5 pt。Cancel 被齿轮浮层盖住无法比对，推断是它的文字更宽挤窄了输入框。
   - **Impact**: 输入框右端比参考略短，并排对比才看得出。

5. **[Top artist result row] 认证徽章和 Follow 按钮偏大** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:20`)
   - **Evidence**: 认证徽章参考为 10×10.3 pt，候选为 13.7×13.7 pt，约大 37%，花边更粗，对勾是深色而非白色。Follow 按钮参考为 72.3×34 pt，候选为 76×33 pt，左边缘从 x305 左移到 x301，见 `src/components/ui/follow-button.tsx:37`；歌手页的 Follow 按钮同样是 72.3→76 pt。头像 48 pt 和名字位置一致。
   - **Impact**: 蓝色徽章比参考醒目，Follow 按钮略宽。

6. **[Upcoming event row] 日期块月份字偏大，加号图标偏大** (`compare/s2-artist-event.png`, `src/features/search-results/upcoming-event-row.tsx:42`)
   - **Evidence**: 日期块 48×48 pt、圆角约 3.4 pt 一致。“Dec” 参考宽 16.3 pt、高 7 pt，位于 y246.3；候选宽 19.7 pt、高 7.7 pt，位于 y244.3，宽约 20% 并上移 2 pt。“12” 宽 16→18 pt。右侧圆形加号参考为 16.3 pt，候选为 19.3 pt，约大 18%，见 `src/components/ui/save-button.tsx:27`；结果列表里的加号同样是 16.7→19.3 pt。副标题右端从 x323.3 延到 x332.7。
   - **Impact**: 月份字和加号都比参考大一号。

7. **[Featuring Laufey carousel] 整块下移约 3.5 pt** (`compare/s2-featuring.png`, `src/features/search-results/featuring-list.tsx:34`)
   - **Evidence**: 标题 “Featuring Laufey” 从 y307.3 到 y310.7，下移 3.3 pt。卡片顶边从 y338.7 到 y342.3，下移 3.6 pt；卡片边长 114→112.7 pt。卡片标题从 y464.3 到 y466.7，下移 2.4 pt。卡片的横向位置和间距一致。
   - **Impact**: 轮播区比参考略低，与上方活动行的间距更大。

8. **[Mixed results list] 缩略图多了圆角，三点图标偏大偏左** (`compare/s2-results-list.png`, `src/components/ui/overflow-button.tsx:30`)
   - **Evidence**: 参考中歌曲和专辑的缩略图是直角，圆角约 0–1 pt，只有歌单拼图带约 4.6 pt 圆角；候选所有缩略图都是约 3.4–4.6 pt 圆角。三点图标的点径 3→3.7 pt，整组从 x319.3–335.3 变为 x314.7–333.3，左移约 4.6 pt。行高、缩略图位置和文字位置一致，偏差不超过 1.3 pt。
   - **Impact**: 封面边角比参考圆，更多按钮略大且偏左。

9. **[Full-bleed artist hero] 返回箭头偏大，底部暗角偏重** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:29`)
   - **Evidence**: 返回箭头参考为 8.3×15.3 pt，位于 x26.7、y60.3；候选为 11.7×20.7 pt，位于 x24、y57.7，约大 35%。Hero 底边在 y318、图片裁切和标题基线一致。底部渐变更黑：x333、y290–300 处参考为 `(34,14,12)`、`(36,13,12)`，候选为 `(20,8,7)`、`(20,7,7)`，见 `artist-hero.tsx:39`。标题 “Laufey” 宽 142.3→148.7 pt。
   - **Impact**: 返回箭头更显眼，照片下缘比参考暗。

10. **[Listener count & action row] 整行上移约 2.3 pt，三点偏灰，随机图标不同** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-actions.tsx:75`)
   - **Evidence**: 小封面顶边从 y356 到 y353.7，播放按钮从 y352 到 y349.7，听众数文字从 y330.3 到 y329。播放按钮 48 pt、小封面 32×40 pt 的尺寸和横向位置一致。三点图标参考是白色，亮度 255，候选是灰色，亮度 179，并右移 3.5 pt，从 x171.3 到 x174.7。随机播放图标参考为 22.7×20 pt 的细线开口箭头，候选为 21.7×17 pt、箭头是实心三角，见 `artist-actions.tsx:57`。
   - **Impact**: 操作行略靠上，三点按钮不如参考醒目，随机图标形状略扁。

11. **[Artist content tabs] 标签间距偏大，末项累计右移约 10 pt** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tabs.tsx:36`)
   - **Evidence**: 标签间隙参考约 26.5 pt，候选约 28.3 pt，加上字宽更大，起点逐项右移：Clips 从 x85 到 x89.3，Events 从 x145.3 到 x153，Merch 从 x218.3 到 x229。整行上移 3.3 pt，从 y415 到 y411.7。绿色下划线从 y438–440、宽 44 pt 变为 y435.7–437.7、宽 46.3 pt。选中态的白色粗体和绿色 `(30,216,96)` 一致。
   - **Impact**: 标签排得比参考松，右侧两项位置明显靠右，但结构相同。

12. **[Popular tracks list] 列表上移约 3 pt，三点图标偏亮偏大** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:110`)
   - **Evidence**: “Popular” 标题从 y465 到 y463。各行封面顶边从 y499.7 / 564 / 628 / 692 变为 y496.7 / 560.7 / 624.7 / 688.7，统一上移 3 pt。播放量与标题的间距略小，副标题从 y532.3 到 y528。三点图标参考亮度 135，候选为 179；点径 2.7→3.3 pt。序号、封面 48 pt 和圆角约 4.6 pt、行距 64 pt 一致。
   - **Impact**: 列表整体略高，行尾三点比参考更抢眼。

COUNTS: H=0 M=2 L=12
