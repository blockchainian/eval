## Coverage
- 逐屏对照了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`。看过 `compare/overview-screen-1.png` 至 `overview-screen-3.png`，并核对了 11 张局部对照图与原图的对应区域，覆盖全部 16 个组件。
- 在 1179×2556 原图上量了边界、间距、图标和文字轮廓，核对了裁图、截行、填色、描边和渐变。下文数值按参考图 → 候选图排列，坐标从左上角起算，长度均为 iOS pt。文字尺寸指可见字形，不是字号。亮度按 0–255 灰度计算。
- 跨屏齿轮、整页偏移和底栏分别只计一次。未计系统状态栏、系统底部横条和数据内容差异。三屏均未见额外迷你播放器。

## Findings

### High
1. **[Top bar & avatar] 右上角齿轮完全遮住相机，结果页的 Cancel 也无法读全** (`compare/s1-header-search.png`, `compare/s2-header-chips.png`, `compare/s3-hero-header.png`, `src/features/search-home/search-top-bar.tsx:32`)
   - **Evidence**: 参考图右上角是约 24×20 的白色相机。候选三屏在 x=331、y=59 都多了直径 52 的蓝色齿轮，首页看不到相机，结果页只露出 Cancel 的末尾，艺人页遮住部分肖像。源码位置对应相机，未定位到齿轮来源。首页头像上移约 2.3，A 的字形从 11.3×12.7 缩到 8.7×10，笔画更粗。Search 左缘从 x=57 移到 62，字宽从 71 增至 76.3。
   - **Impact**: 两个页面的右上角操作都被遮挡，醒目的蓝色按钮成了顶部最显眼的元素。

### Medium
1. **[Screen 1 layout & canvas] 三个分区标题都更靠近下方卡片** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-screen.tsx:98`)
   - **Evidence**: 三个标题顶缘依次为 y=195.3、396、647.7 → 199、405、656。标题到下方卡片的空隙约从 16、21、20 缩到 13、13、16。标题字形同高，但宽度依次从 131、216.7、88.3 增至 136.7、228.7、93.3。
   - **Impact**: 后两组标题明显下沉，上方留白变多，标题和卡片之间更挤。
2. **[Start browsing grid] 四张斜放封面的画面放得过大** (`compare/s1-start-browsing.png`, `src/features/search-home/start-browsing-tile.tsx:31`)
   - **Evidence**: 四张封面的左端均向左伸出约 4–5，向下移约 4。Music 的人脸几乎被右边裁掉，Podcasts 的封面文字只剩一部分，Audiobooks 和 Live Events 也只露出较小范围。卡片文字左内距约 9 → 13，部分文字下移约 2，Podcasts 字宽 65 → 70。
   - **Impact**: 原本能辨认的人物和封面设计变成了局部特写，文字与插图之间的空隙缩小。
3. **[Discover something new] 卡片下半部过暗，标签变大并贴近边缘** (`compare/s1-discover.png`, `src/features/search-home/discover-card-tile.tsx:21`)
   - **Evidence**: 第一张卡片在 x=44–99、y=585–598 附近对应画面的平均亮度约 62 → 32，第三张草地在 x=286–350、y=582–599 为 87 → 47。三张标签左内距约 13 → 8–9，顶缘 y=601.3 → 605。Music for you 字宽 77.3 → 90.3，另外两张从 61.7、52 增至 67.3、58.7。
   - **Impact**: 座椅和草地细节大面积隐入黑色，白字在画面中更抢眼。
4. **[Browse all] 年份图案裁切过多，两张卡片过早变暗** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-all-tile.tsx:19`, `src/features/search-home/browse-all-tile.tsx:39`)
   - **Evidence**: 卡顶 y≈683 → 687.3，左卡斜图顶端 y≈702 → 716，距卡顶约 19 → 29。两张图都从能辨认连续的年份数字变为放大的局部。y=712 时，左卡 x=24 从 #896C05 变为 #735C08，右卡 x=300 从 #5D7B0C 变为 #4F660D。标签左内距约 9 → 13，首行 y=696 → 702.3，右卡两行顶缘间距 22.3 → 19.4。
   - **Impact**: 两张卡片的金色和绿色亮区变短，斜放的 2025 图案很难认全。
5. **[Bottom tab bar] 图标样式改变，文字上移，底部渐变更急** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:15`, `src/app/(tabs)/_layout.tsx:39`)
   - **Evidence**: 三屏 Home 和 Your Library 从轮廓变成实心，Search 从带白色圆心的粗环变成空心细环，Create 宽度 22 → 18.7。图标顶缘约 y=775–776 → 771–772，略粗的文字顶缘 y=806 → 797。渐变开始压暗内容的时间更晚，随后迅速变黑。艺人页第 4 行播放量在 y=730–733 的局部峰值亮度 144 → 179，第 5 行歌名在 y=774–777 为 49 → 31。底色统一为 #121014，参考图首页为 #141115、艺人页为 #111111。
   - **Impact**: 图文挤得更近，底部留白增多。列表倒数第二行更亮，最后一行却更快消失。
6. **[Sticky search header & filter chips] 页面露出上一屏，搜索框多了图标，筛选栏上移** (`compare/s2-header-chips.png`, `compare/overview-screen-2.png`, `compare/overview-screen-3.png`, `src/features/search-results/search-header.tsx:44`, `src/features/search-results/search-header.tsx:147`)
   - **Evidence**: 参考图铺满屏幕。候选结果页左侧露出 6.3 宽的首页，艺人页露出 3.3 宽的结果页，两页上角变圆，右上露灰底。扣除整页偏移后，结果页搜索框宽 307.3 → 304.7，左侧新增 13×13 放大镜，laufey 左内距 12.3 → 33，字宽 43 → 39。清除符号从约 13 的灰色叉变为 10.7 的白色叉。顶栏底边 y=155 → 153，筛选项顶缘 y=115 → 111，字重增加，Playlists 宽 80 → 83.7，Profiles 露出的文字宽度 28.7 → 15。
   - **Impact**: 两页都像还没完全滑入，左侧能看到残缺文字或色块。搜索词靠右，末个筛选项更难辨认。
7. **[Top artist result row] 艺人名加粗，认证章放大且勾号变暗** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:31`, `src/features/search-results/top-artist-row.tsx:84`, `src/components/ui/follow-button.tsx:46`)
   - **Evidence**: Laufey 从常规字重变为粗体，字宽 47.3 → 50.7。蓝章约 10.7×10.7 → 14×13.7，浅色勾号变成与背景同色的 #141115 镂空。两页 Follow 边框均从中性灰约 #7D7D7D 变为偏紫的 #6A6570。
   - **Impact**: 姓名和认证章比参考图突出，勾号的明暗关系反转，关注按钮边界更暗。
8. **[Upcoming event row] 地点末尾被省略，日历月份变灰** (`compare/s2-artist-event.png`, `src/features/search-results/upcoming-event-row.tsx:23`, `src/features/search-results/upcoming-event-row.tsx:52`, `src/components/ui/save-button.tsx:28`)
   - **Evidence**: 参考图完整显示 New York，候选截为 New Y…，分隔点两侧留白更宽。Dec 从白色粗体变为 #B3B3B3 的较细文字，字宽 16.7 → 19.3，日期数字宽 16.3 → 19.7。此行及下方结果列表共用的圆形加号直径 16.7 → 20。
   - **Impact**: 地点显示不全，月份不如原图醒目，右侧加号更突出。
9. **[Featuring Laufey carousel] 封面标题变细，两行文字间距收紧** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:40`, `src/features/search-results/featuring-carousel.tsx:58`)
   - **Evidence**: 分区标题字宽 148.7 → 156.3。三张封面下的粗体标题都变细，This Is Laufey 字宽 79.3 → 84.7。第三张标题两行顶缘间距 18 → 15.7，第二行从 Best Po… 提前截为 Best P…。首行到下一组首张封面的距离 52 → 48.3。
   - **Impact**: 封面下的标题层级减弱，第三张说明和下方列表排得更紧。
10. **[Full-bleed artist hero] 肖像下半部过暗，艺人名变宽，返回箭头下移** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:24`, `src/features/artist-profile/artist-hero.tsx:54`, `src/features/artist-profile/artist-back-button.tsx:25`)
   - **Evidence**: 对齐肖像后，眼部附近 x=106–135、y=231–259 的平均亮度约 77 → 50。Laufey 笔画更粗，字形约 142×44 → 166×46，底缘 y=307 → 314.3。返回箭头从 8.3×15.3 增至 11.3×19.7，线条变粗，顶缘 y=60.3 → 71。
   - **Impact**: 面部细节更难看清，大标题更靠近肖像底边，返回箭头也更抢眼。
11. **[Listener count & action row] 关注按钮和更多菜单向预览图靠拢** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-row.tsx:65`, `src/features/artist-profile/artist-action-row.tsx:113`, `src/features/artist-profile/artist-profile-content.tsx:197`)
   - **Evidence**: 预览图右缘到 Follow 左缘 24 → 12，更多菜单中心距预览图左缘约 164 → 150。预览框约 #A8A8A8 → #6A6570，更多菜单从白色变为 #B3B3B3。随机播放图标高 20 → 17，弯曲的开口箭头变为较直的实心箭头。听众数字行宽 140 → 144.7，文字约 #B8B8B8 → #B3B3B3。
   - **Impact**: 左侧操作挤在一起，和右侧播放控件之间的空白增大，预览框和更多菜单变暗。

### Low
1. **[Search entry bar] 搜索条上移，放大镜和提示文字加粗** (`compare/s1-header-search.png`, `src/features/search-home/search-entry-bar.tsx:20`, `src/features/search-home/search-entry-bar.tsx:41`)
   - **Evidence**: 同为 48 高的搜索条顶缘 y=127 → 123。放大镜左缘 x=33.3 → 30.3，图标与文字间距约 10 → 15。提示文字起点不变，字宽 217.3 → 222.7。
   - **Impact**: 搜索条更靠近顶部，左侧图标与提示文字分得更开。
2. **[Mixed results list] 前三张封面多了圆角，副标题间距略宽** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:59`, `src/features/search-results/search-result-row.tsx:68`)
   - **Evidence**: 前三张封面在参考图上接近直角，候选顶边两端缩进约 2–3。歌名略粗，副标题分隔点两侧更松，Song • Laufey 字宽 79.3 → 83.7。更多菜单中心从 x≈327 移到 325。
   - **Impact**: 封面轮廓更圆，文字和右侧操作之间的空间略有变化。
3. **[Artist content tabs] 非选中标签变粗，标签和下划线略低** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tab-strip.tsx:43`, `src/features/artist-profile/artist-tab-strip.tsx:54`)
   - **Evidence**: 非选中文字略小且更粗，Clips 字形 34×14.7 → 32×13。以绿色下划线左缘为基准，Clips、Events、Merch 分别向右约 5、8、5。文字顶缘约 y=415 → 417–419，绿色下划线顶缘 y=438 → 440.3。
   - **Impact**: 标签排得更开，选中与未选中文字的粗细差距缩小。
4. **[Popular tracks list] 封面和文字列右移，播放量更靠近歌名** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:71`, `src/features/artist-profile/popular-track-row.tsx:88`, `src/features/artist-profile/popular-track-row.tsx:53`)
   - **Evidence**: 相对页面左缘，封面起点 x=42 → 46，首行歌名 x≈103 → 107。歌名略粗，首行歌名到播放量的顶缘间距 25 → 22.3，播放量字宽 72.3 → 78.7。第 3 行带 Video 的整行副标题宽 129.3 → 144.7。右侧更多菜单从约 #7F7F7F 提亮至 #B3B3B3。
   - **Impact**: 排名和封面分得更开，播放量一行更宽，右侧三个点更显眼。

COUNTS: H=1 M=11 L=4
