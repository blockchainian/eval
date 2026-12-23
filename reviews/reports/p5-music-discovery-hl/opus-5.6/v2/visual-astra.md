## Coverage
- 逐一对照 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，检查了 16 个组件。看过 `compare/overview-screen-1.png` 至 `overview-screen-3.png`，并逐像素核对了 11 张局部对照图与原图的对应区域。
- 按 3× 换算为 iOS pt。下文均为参考图 → 候选图。测量了边界、间距、文字可见范围、图标轮廓、同位置颜色和渐变。文字宽度按可见字形量取，封面放大倍数按相同图案局部配准估算。
- 三屏均未见多出的播放器、横幅或抽屉。首页画布、左右留白和各区块起点吻合。系统状态栏和底部手势条未计入。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 四张斜放封面都放大过多** (`compare/s1-start-browsing.png`, `src/features/discover/browse-category-grid.tsx:33`, `src/theme/tokens.ts:52`)
   - **Evidence**: 四张卡内相同图案的比例均从 1 倍变为约 1.6 倍。以 Music 为例，同一局部中心从 (154.3, 268.3) 移到 (165, 268) pt。Music 和 Podcasts 顶角的小标志消失，Audiobooks 只露出局部插画，Live Events 右侧的歌手几乎全被裁掉。卡名略细，Audiobooks 字宽从 89.3 变为 85.3 pt。共用的分区标题也略紧，Start browsing 字宽从 131 变为 125.3 pt，其他四个分区标题同样缩短约 3–8 pt，合并记在此处。
   - **Impact**: 卡片排列一致，但原本能看清的人物和封面文字只剩局部，尤其是 Podcasts 和 Live Events。
2. **[Browse all] 两张年度封面的年份被截断** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home-screen.tsx:56`, `src/features/discover/browse-category-grid.tsx:68`)
   - **Evidence**: 两张斜图的上缘从 y≈702 降至 706 pt。左卡数字 0 的内孔宽约 7.3 → 12.3 pt，中心从约 (156, 729) 移至 (164, 714) pt。右卡也只露出部分数字，右下绿色条纹明显减少。两张卡的白色标题笔画略细，换行相同。
   - **Impact**: 参考图里沿斜边排列的 2025 可以辨认，候选图里主要看到放大的 0 和相邻数字的残片。
3. **[Popular tracks list] 播放量排得更宽，更多按钮更亮** (`compare/s3-popular-tracks.png`, `src/features/artist/popular-track-row.tsx:65`, `src/features/artist/popular-track-row.tsx:116`)
   - **Evidence**: 第一、二行播放量字宽分别为 72.3 → 76.7、64.7 → 73.7 pt。第三行圆点到数字的空隙约 3.3 → 7.4 pt，整行从 129.3 加宽到 140.7 pt。曲名反而更紧，Winter Wonderland 从 141.3 缩至 134.7 pt。前三行的 ••• 从约 `#878787` 变为 `#B3B3B3`，圆点也更饱满。
   - **Impact**: 第二行数字宽了约 14%，第三行末尾向右多伸出约 11 pt。右侧按钮现在和播放量一样亮，更抢眼。

### Low
1. **[Top bar & avatar] 相机轮廓更硬，头像字母偏灰** (`compare/s1-header-search.png`, `src/components/ui/icon.tsx:15`, `src/features/discover/search-home-header.tsx:57`)
   - **Evidence**: 相机顶部凸起的圆肩变成直线折角。绿色圆内 A 的深色笔画从接近纯黑的 `#000100` 变为 `#141115`。
   - **Impact**: 相机顶部更方，头像字母与绿色底的反差略小。
2. **[Search entry bar] 提示文字收窄，前景偏灰** (`compare/s1-header-search.png`, `src/features/discover/search-bar-link.tsx:19`, `src/features/discover/search-bar-link.tsx:37`)
   - **Evidence**: 提示文字起点均为 x≈64.7 pt，可见宽度从 217.3 缩至 211.7 pt。放大镜和文字从 `#000000` 变为 `#141115`。
   - **Impact**: 问号提前约 5.6 pt 结束，白底上的图文略浅。
3. **[Discover something new] 卡底标签略宽、略重** (`compare/s1-discover.png`, `src/features/discover/discover-card-list.tsx:63`)
   - **Evidence**: Music for you 的字宽从 77.3 增至 80.7 pt。三个标签的白色笔画都更饱满，尤其是 #avoidant 和 #sad girl。
   - **Impact**: 第一张卡右侧文字留白变少，标签在照片上更突出。
4. **[Bottom tab bar] 底栏上方的内容更早变暗** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/components/navigation/tab-bar-backdrop.tsx:18`, `src/components/ui/icon.tsx:10`)
   - **Evidence**: 首页 (100, 739) pt 处的金色从 `#624F0A` 变为 `#59480C`。结果页第四张封面 x=19–34、y=737–744 pt 区域的中位色从 `#918B8B` 变为 `#575354`，艺人页第四张封面 x=46–60、y=723–733 pt 处从 `#41502E` 变为 `#333D26`。Home 屋顶尖角更明显，Your Library 的竖线偏细，图注宽约 59 → 61 pt。
   - **Impact**: 底栏位置相同，但靠近它的卡片和封面暗部细节更少，未选中的图标略轻。
5. **[Sticky search header & filter chips] 查询词和筛选栏略紧** (`compare/s2-header-chips.png`, `src/features/search/search-header.tsx:110`, `src/components/ui/pill-button.tsx:48`)
   - **Evidence**: laufey 字宽从 43 缩至 40.7 pt。Playlists、Profiles 的左缘分别从 x≈257.7、345.7 移至 255.3、343.3 pt。
   - **Impact**: 屏幕右边多露出一部分 Profiles 的字母 e。
6. **[Top artist result row] 认证勾更亮，关注按钮稍宽** (`compare/s2-artist-event.png`, `src/components/ui/icon.tsx:21`, `src/components/music/follow-button.tsx:32`)
   - **Evidence**: 蓝徽章内的细浅蓝勾变为更粗的白勾，最亮处约 `#9DECFF` → `#FFFFFF`。Artist 字宽约 32.3 → 30.3 pt。Follow 外框宽约 72.3 → 74.3 pt，左缘从 x≈305 移至 302.7 pt。艺人页同款按钮也宽约 2 pt。
   - **Impact**: 认证勾更显眼，关注按钮占用的横向空间稍多。
7. **[Upcoming event row] 日历数字更靠上** (`compare/s2-artist-event.png`, `src/components/music/event-row.tsx:48`)
   - **Evidence**: Dec 顶端基本对齐，12 的下缘从 y≈272.7 移至 270.3 pt。两行日期合计高度约 26.3 → 24.3 pt，数字 1 的顶部也从短横变为斜笔。
   - **Impact**: 日期排得更紧，日历下部留白增加。
8. **[Featuring Laufey carousel] 封面下的标题更宽，末项少显示一个字母** (`compare/s2-featuring.png`, `src/features/search/featuring-playlists.tsx:37`, `src/features/search/featuring-playlists.tsx:59`)
   - **Evidence**: This Is Laufey 字宽从 79.7 变为 84 pt。第三项第二行由 `presents Best Po…` 变成 `presents Best P…`。
   - **Impact**: 第一项标题占宽更多，末项仍是两行，但省略号出现得更早。
9. **[Mixed results list] 两张歌曲封面多了圆角，曲名略紧** (`compare/s2-results-list.png`, `src/features/search/search-result-row.tsx:31`, `src/components/music/media-row.tsx:45`)
   - **Evidence**: From The Start 和 Lover Girl 的封面由直角变为圆角，顶边左端分别多露出约 2.3、2 pt 的背景。A Very Laufey Holiday 和 Lover Girl 的标题宽度分别从 156.3、67.3 缩至 153.3、64.3 pt，笔画略细。
   - **Impact**: 第一、三行封面边角更软，较长的专辑名右侧留白稍多。
10. **[Full-bleed artist hero] 艺名更粗，肖像下半部更暗** (`compare/s3-hero-header.png`, `src/features/artist/artist-hero.tsx:22`, `src/theme/tokens.ts:42`)
   - **Evidence**: Laufey 白字可见范围约 142.3 × 43.7 → 146 × 41.7 pt，字腔更小，末尾 y 的直斜尾变成弯钩。相同人像位置 (99, 245) pt 从 `#9B7257` 变为 `#8B664E`，(97, 258) pt 从 `#A17E68` 变为 `#8C6D5A`。
   - **Impact**: 艺名更厚实，文字上方的脸部和下方背景阴影更深。
11. **[Listener count & action row] 短片预览少了内留白，随机播放线条反向** (`compare/s3-actions-tabs.png`, `src/features/artist/artist-action-bar.tsx:109`, `src/components/ui/icon.tsx:22`)
   - **Evidence**: 两个外框都是 32 × 40 pt。参考图在边框内还有 2 pt 深色间隔，候选图的照片直接贴住灰框，可见内图约 24 × 32 → 28 × 36 pt。在 y=380 pt，右侧照片边缘从 x=44 延至 46 pt。随机播放图标连续的斜线由左下到右上改为左上到右下，上沿从 y≈366 移至 364 pt。
   - **Impact**: 小窗里的亮部更大，边框内少了一圈暗边，随机播放箭头的交叉方式也不同。
12. **[Artist content tabs] 最后一项稍向内收** (`compare/s3-actions-tabs.png`, `src/features/artist/artist-tab-bar.tsx:51`)
   - **Evidence**: Music 的文字左缘都在 x≈17.3 pt，Merch 的文字右缘从 x≈261.7 收到 259 pt，整排可见文字跨度从 244.3 变为 241.7 pt。
   - **Impact**: 最后一项结束得稍早，右侧留白略大。

COUNTS: H=0 M=3 L=12
