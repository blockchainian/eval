## Coverage
- 逐一比对了 `reference/` 和 `rendered/` 中的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，并对照 `compare/` 的 3 张整屏图和 11 张原分辨率局部图，覆盖全部 16 个组件。
- 在 393×852 pt、3× 原图上量了边界、间距、文字和图标的可见范围、封面裁切与倾角，并对照填色和渐变。下文按参考图 → 候选图列出，坐标从左上角算起，长度单位为 pt。文字尺寸指可见字形。跨屏共用样式和连带位移只记一次。

## Findings

### High
1. **[Screen 1 layout & canvas] 蓝色齿轮挡住相机和取消按钮** (`compare/s1-header-search.png`, `compare/s2-header-chips.png`, `compare/s3-hero-header.png`)
   - **Evidence**: 三张候选图都在 x=331–383、y=59–111 多了一个直径 52 的蓝色齿轮。首页参考图在这里显示 24×20 的白色相机，候选图中已看不清。结果页的 Cancel 原本完整可读，现在只露出部分 C。艺人页同一位置的肖像也被盖住。
   - **Impact**: 首页相机无法辨认，结果页按钮文字无法读出。

### Medium
1. **[Search entry bar] 放大镜偏小，提示文字更重** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:149`, `src/features/search-home/search-home-screen.tsx:281`)
   - **Evidence**: 白框顶边从 y=127 移到 131，高度从 48 减到 46。放大镜从 21×21 缩到 16×16。提示文字起点从 x=64.7 左移到 60.7，笔画更粗，字行宽度从 217.3 增到 222.7。
   - **Impact**: 输入框略扁，左侧图标相对文字显得小，图文整体更靠左。

2. **[Start browsing grid] 斜封面放大，卡片间距收窄** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-category-grid.tsx:86`, `src/features/search-home/browse-category-grid.tsx:112`, `src/features/search-home/search-home-screen.tsx:299`)
   - **Evidence**: 两列间距约 16→12，行距约 16→12，左列文字内缩约 9→13。两组分类网格共用的斜图倾角约 25°→22°。Audiobooks 耳机和 Live Events 麦克风局部放大约 1.7 倍，Music 和 Podcasts 的人脸及封面字样被裁得更多。首页三处分区标题都缩小，Start browsing、Discover something new、Browse all 的字宽分别从 131、217、88 减至 122、204、83。首个标题距搜索框底边约 20→25，标题下沿距卡片约 17→15。
   - **Impact**: 四张卡片挤得更紧，右侧只剩封面局部，分区标题的强调也减弱了。

3. **[Discover something new] 竖卡变宽变短，底部明显变暗** (`compare/s1-discover.png`, `src/features/search-home/discover-card-row.tsx:33`, `src/features/search-home/discover-card-row.tsx:50`)
   - **Evidence**: 卡片约 110×191→113×183，间距约 16→10。标题下沿到卡顶约 21→15。第三张图的 Pub 距卡顶约 22→16。首卡标签宽约 77→84，距卡底约 14→11。首卡底部同一相对位置的 42×4 区域均色从 #4A3E35 变为 #171411。
   - **Impact**: 三张图的纵向取景更紧，人物和背景下半部细节更难看清，下一组卡片的起点也提前了约 10。

4. **[Browse all] 首卡标题换行，年份图案裁切过多** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-category-grid.tsx:107`, `src/features/search-home/search-home-screen.tsx:183`)
   - **Evidence**: 参考图的 2025 in Music 一行排完，候选图把 Music 单独放在第二行。右卡两行文字的顶边间距约 22→19。两张斜图都只剩放大的部分数字，左卡数字 0 的内孔高度约 9→18。分区标题到卡片的间距约 21→18。
   - **Impact**: 左右卡片都变成两行标题，右下角更难辨认完整年份。

5. **[Bottom tab bar] 渐变开始过低，导航图标轮廓不同** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:14`, `src/app/(tabs)/_layout.tsx:47`)
   - **Evidence**: 首页 x=30 处，参考图从 y=722 到 760 由 #7C6207 渐暗至 #362D10，候选图一直是 #8F7204，约 y=769 才开始变暗。右卡在 (210,745) 也从 #3E4C0F 变为 #61800A。结果页第四行和艺人页第四首在底栏上方仍很亮。底栏底色从首页和结果页的 #141115、艺人页的 #111111 变为约 #110F12。图标顶边普遍下移约 3，Home 多出烟囱和实心门，Search 从双圈变为单圈，Your Library 从三条书脊变为多本描边书，Create 约 22→20。标签略粗，Your Library 字宽约 59→64。
   - **Impact**: 卡片和列表临近导航时才突然变暗，内容边缘更抢眼，选中项和书库的图形也不一样。

6. **[Sticky search header & filter chips] 搜索框变窄变高，筛选项与背景接近** (`compare/s2-header-chips.png`, `src/features/search-results/search-header.tsx:157`, `src/features/search-results/search-header.tsx:189`)
   - **Evidence**: 面板底边 y=155→157。搜索框约 307×32→298×36，清除符号左移约 9。laufey 字宽 43→40，字顶下移 2。框底到筛选项的间距 16→10。筛选项底色 #403E41→#2A272B，面板仍为 #211E21。文字略粗，前几个胶囊各窄约 2–3，Profiles 左边缘从 x=345 移到 339。
   - **Impact**: 输入框占据更多垂直空间，筛选项边界变得不明显，右侧露出的末项更多。

7. **[Top artist result row] 头像、认证徽章和关注按钮偏大** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:79`, `src/components/ui/follow-pill-button.tsx:53`)
   - **Evidence**: 圆头像直径 48→54，姓名和副标题起点右移 6，脱离了下方各行的文字列。姓名笔画更粗。蓝色徽章宽约 12→14，浅色勾变成深色勾。两屏共用的 Follow 宽约 72→80，结果页按钮高度约 34→32。头像增高 6，加上面板多出的 2 和头像到日历间距从 16 增至 18，日历顶边累计下移 10。
   - **Impact**: 首行更突出，文字错列，后面的活动和推荐内容也往下推。

8. **[Featuring Laufey carousel] 方封面过大，第三项被屏幕右边截断** (`compare/s2-featuring.png`, `src/features/search-results/featuring-carousel.tsx:62`)
   - **Evidence**: 封面边长约 113→127，直角变为小圆角，间距约 16→13。第三张从 x≈274 完整显示到 387，变成从 x≈297 开始只露出约 96。标题字重变轻，This Is Laufey 字宽约 79→86。第三项首行原本止于 Pop Rising，候选图把 presents 排到首行，右侧文字和封面上的红色年份一起被截掉。连同上方行高变化，首个混合结果封面从 y≈516 移到 540。
   - **Impact**: 原来能同时看全的三张封面只剩两张完整，第三项说明失去可见的行尾，下面的列表少露出约 24。

9. **[Full-bleed artist hero] 返回箭头下移，肖像下半部过暗** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero-header.tsx:32`, `src/features/artist-profile/artist-hero-header.tsx:46`, `src/features/artist-profile/artist-hero-header.tsx:91`)
   - **Evidence**: 箭头中心 y=68→85，轮廓约 9×15→11×18，笔画加粗。肖像略放大，眼部特征约左移 3、下移 6。对齐面部后，参考图中心在 (91,247) 的 16×16 区域均色由 #957665 降到 #59483E。参考图到 y≈318 仍有背景纹理，候选图下沿逐渐融入 #111111。Laufey 顶边 y≈263→272，字高约 44→41，末尾 y 的斜直下伸笔画变为弯钩。
   - **Impact**: 返回箭头更低更重，脸部和背景暗部细节减弱，艺人名更扁、更靠下。

10. **[Listener count & action row] 预览图缺少内边距，播放和随机播放比例失衡** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:88`, `src/features/artist-profile/artist-action-bar.tsx:220`, `src/features/artist-profile/artist-action-bar.tsx:252`)
   - **Evidence**: 听众数字行宽约 140→145。操作行中心 y=376→382。预览框 32×40→34×42，灰边变细，边框内原有的 2 点黑色留白消失。预览到 Follow 的空隙 24→14。更多按钮从白色变为 #B3B3B3。随机播放图标约 23×20→18×14，中心左移约 8，箭头变成实心。绿色播放圆直径 48→52，三角形约 15×17→17×19，填色从近黑变为 #111111。
   - **Impact**: 左侧预览贴边，右侧播放按钮比随机播放图标更抢眼。

11. **[Artist content tabs] 操作行下方多出明显空白** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-action-bar.tsx:270`)
   - **Evidence**: 播放圆底边到 Music 字顶约 15→34。未选中的 Clips、Events、Merch 笔画加粗。绿色下划线从平头变为圆头，顶边 y=438→463。连同操作行的变化，Popular 标题从 y≈465 移至 492。
   - **Impact**: 标签与操作行分得过远，整个曲目区被推低，第五首更多内容落到底栏后面。

### Low
1. **[Top bar & avatar] 头像字母更粗，标题偏右** (`compare/s1-header-search.png`, `src/features/search-home/search-home-screen.tsx:251`)
   - **Evidence**: 头像顶边 y=75→77，A 更粗、更紧凑。Search 左边缘 x=57→61，顶边 y≈82→84，字宽约 71→74。
   - **Impact**: 头像和标题之间略松，整组略低。

2. **[Upcoming event row] 日期字形更宽，日历圆角更明显** (`compare/s2-artist-event.png`, `src/components/ui/event-calendar-badge.tsx:25`, `src/features/search-results/upcoming-event-row.tsx:59`)
   - **Evidence**: 日历仍为 48×48，底色从 #211E21 变为 #242126，圆角约 4→6。Dec 字宽约 17→19，12 等高但字宽约 16→21。Laufey 笔画更粗，活动说明的分隔点两侧更松，行宽约 246→255。
   - **Impact**: 日期和姓名显得更重，说明文字离右侧按钮更近。

3. **[Mixed results list] 封面圆角和右侧操作列有偏差** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:133`, `src/components/ui/save-toggle-button.tsx:50`)
   - **Evidence**: 前三张封面从近直角变成约 4 的圆角。主标题略小且笔画略重，A Very Laufey Holiday 字宽约 156→153，首行副标题字宽约 79→84。歌曲的三点中心 x≈327→321。列表与活动行共用的圆加号直径约 17→18，中心从 x≈368–369 移到 365。
   - **Impact**: 封面边角更圆，操作图标整体更靠左，主副标题的字级差略小。

4. **[Popular tracks list] 排名与封面拉开，播放次数更贴近歌名** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/artist-profile-screen.tsx:414`, `src/features/artist-profile/artist-track-row.tsx:117`)
   - **Evidence**: Popular 字底到首张封面约 17→21。排名数字稍粗，中心从 x≈23 移到 21，封面和文字列则从 x=42、102 移到 46、106。歌名略紧，Winter Wonderland 字宽约 141→134。首行歌名与次数的净间距约 13→10，次数字宽约 72→79。第三行视频图标高约 11→8，Video 和次数的总字宽约 113→127。右侧三点中心 x=361→367，宽 18→15，亮度从约 #878787 升到 #B3B3B3。
   - **Impact**: 排名与封面之间更空，曲目文字上下更紧，右端三点更亮、更靠边。

COUNTS: H=1 M=11 L=4
