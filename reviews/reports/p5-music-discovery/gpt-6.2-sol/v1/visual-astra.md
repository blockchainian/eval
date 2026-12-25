## Coverage
- 逐一对比了 `reference/` 和 `rendered/` 中的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，并核对了 `compare/` 的 3 张整屏概览和 11 张原分辨率局部图。
- 以下均按参考图 → 候选图排列。原图为 1179×2556，坐标以左上角为原点，像素除以 3 换算为 iOS pt。测量了可见边界、文字宽度与行距、图标和间距，取样 RGB 及 0–255 灰度。封面放大率用相同图案局部平移、缩放匹配估算，指图内内容。
- Screen 1 layout & canvas 的底色均为 `#141115`，左右边距均为 16 pt，区块排列一致。未计入系统栏及小于约 2 pt 的几何偏差。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 四张斜放封面都裁掉了主要细节** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:98`, `src/screens/search-home.tsx:129`)
   - **Evidence**: 两列卡片仍约为 172.5×64 pt，但四幅图案依次放大约 42%、44%、42%、44%。Music 的脸和底部字标、Podcasts 的人脸和节目名被右边缘截去，Audiobooks 只剩局部插画，Live Events 的歌手大半移出画面。Music、Podcasts、Live Events 的文字宽度分别从 41、65.3、81.7 pt 增至 44、70、85.7 pt。
   - **Impact**: 原图能辨认的封面主体和标题，在候选图里只露出一部分。
2. **[Discover something new] 三张卡片下半部过暗，标签上移** (`compare/s1-discover.png`, `src/screens/search-home.tsx:59`, `src/screens/search-home.tsx:139`)
   - **Evidence**: 在 y=615–625 pt 避开文字取样，三张卡片底部平均灰度依次为 64 → 27、27 → 12、29 → 12。标签顶边约从 y=601.3 移到 598.7 pt，Music for you 宽约 77 → 84 pt，#sad girl 宽 52 → 55 pt。区块标题宽 216.7 → 221.3 pt。
   - **Impact**: 人物腿部、房间和草地细节被暗色渐变压掉，白字更抢眼，首张标签离右边更近。
3. **[Browse all] 年度封面放大并向左下偏移** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:128`, `src/screens/search-home.tsx:133`)
   - **Evidence**: 两张图案分别放大约 46% 和 50%。斜图上尖角约从 (162, 702)、(350, 702) 移到 (157, 707)、(344, 707) pt，底角完整露出。2025 in Music 宽 100 → 107 pt，右卡两行文字顶边间距从 22.3 缩到 19.3 pt，Podcasts 上移约 4.3 pt。
   - **Impact**: 原图连续的年度数字和条纹被裁成大块局部，右侧标题两行更挤。
4. **[Bottom tab bar] 三屏底部遮罩偏淡，选中与未选中图标都变了** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:26`, `src/app/(tabs)/_layout.tsx:43`)
   - **Evidence**: 首页 (96, 754) pt 底色从 `#42370d` 变为 `#624e0a`，彩卡底边在图标后形成明显横切线。结果页 Playlist 字样最亮处约为 `#7e7b7f` → `#9a999a`，艺人页第五首歌名左段峰值灰度 68 → 143。Home 从开口门洞变为实心门加烟囱，宽 20 → 23.3 pt。Search 白色实心镜心变空心，外框约 21 → 23.3 pt，手柄更粗。Your Library 从两竖线加斜顶轮廓变成多本书，宽 20 → 23.3 pt。Create 加号笔画更粗。Search 图标下沿至标签的空隙约 9.3 → 5 pt，Your Library 标签宽 59 → 62.3 pt。
   - **Impact**: 下层卡片和曲名透到导航图标后，选中态的实心标记消失，图标与标签挨得更近。
5. **[Featuring Laufey carousel] 卡片标题变宽，第三张提前截断** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:170`, `src/screens/search-results.tsx:232`)
   - **Evidence**: 区块标题宽 148.7 → 151.3 pt。前两张卡片标题宽 79.7 → 88、76.7 → 82 pt。第三张两行顶边间距 18 → 16 pt，第二行上移 3.3 pt，从 “presents Best Po…” 变成 “presents Best…”。
   - **Impact**: 同一行可见的标题内容变少，两行标题也更紧。
6. **[Listener count & action row] 预览图裁得更紧，随机播放图标缩小** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:171`, `src/screens/artist-profile.tsx:183`, `src/screens/artist-profile.tsx:286`)
   - **Evidence**: 同为 32×40 pt 的预览框内，窗景放大约 34%，窗顶在 x=37 pt 处从 y=368.7 升至 365 pt。随机播放图标从 23×20 缩至 20×16 pt，中心左移约 2.5 pt，断开的曲线和空心箭头变成连续交叉线和实心箭头。播放三角的尖角变圆，更多按钮的三点更粗。听众文字宽 140 → 144.7 pt。
   - **Impact**: 预览里的亮窗占比增大，随机播放标记在绿色播放键旁显得更小。

### Low
1. **[Top bar & avatar] 相机轮廓变小，多了一个圆点** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:33`, `src/screens/search-home.tsx:115`)
   - **Evidence**: 相机外框约 24.3×20 → 21.7×17 pt，右上角多出白点，顶端凸起变扁。Search 宽 71.3 → 74 pt，头像内的 A 笔画略粗。
   - **Impact**: 右侧相机更小、更圆，左侧文字略显厚实。
2. **[Search entry bar] 放大镜缩小** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:42`, `src/screens/search-home.tsx:117`)
   - **Evidence**: 放大镜可见轮廓从约 21×21 缩到 18.3×18.3 pt，手柄变粗。输入面底色在 (22, 154) pt 为 `#fefefe` → `#fcfcfc`。
   - **Impact**: 同样高的白色搜索框里，图标周围留白更多。
3. **[Sticky search header & filter chips] 搜索框收窄，末尾筛选项右移** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:204`, `src/screens/search-results.tsx:214`)
   - **Evidence**: 搜索框宽 307.3 → 303 pt，清除叉号左缘 x=299.3 → 294.7 pt，笔画更粗。Cancel 左移约 2 pt。筛选项宽度差累积到最后，Profiles 左缘从 x=345.7 移至 348.7 pt。
   - **Impact**: 清除键更靠左，屏幕右边露出的末项文字更少。
4. **[Top artist result row] 认证勾从亮色变为深色** (`compare/s2-artist-event.png`, `src/screens/search-results.tsx:147`, `src/components/catalog/follow-button.tsx:25`)
   - **Evidence**: 勾线在 (134, 187) pt 从 `#6db6e3` 变为 `#141115`，蓝底在 (135, 184) pt 从 `#1879f5` 变为 `#1686f5`。Follow 外框左缘 x=305 → 303 pt，文字左缘 x=322 → 320 pt。
   - **Impact**: 蓝色徽章中间变成深色镂空，关注按钮略向左伸出。
5. **[Upcoming event row] 日期数字和场地文字排得更宽** (`compare/s2-artist-event.png`, `src/components/catalog/event-row.tsx:24`, `src/components/catalog/catalog-actions.tsx:46`)
   - **Evidence**: 日期 12 宽 16.3 → 19.7 pt，日期块底色 `#211e21` → `#232023`。分隔点两边更松，场地起点 x=120.3 → 124.3 pt，副标题总宽 246 → 255.3 pt。右端圆形加号的外圈更粗，中心十字更短。
   - **Impact**: 日期块里的数字占比增大，地点末尾离加号更近。
6. **[Mixed results list] 两张歌曲封面由直角变圆角** (`compare/s2-results-list.png`, `src/screens/search-results.tsx:181`, `src/components/catalog/catalog-actions.tsx:40`)
   - **Evidence**: From The Start 和 Lover Girl 的 48 pt 方形封面增加约 4 pt 圆角。前者标题宽 104.3 → 106.7 pt，歌曲副标题宽 79.3 → 84 pt，专辑副标题宽 88.3 → 91.7 pt，分隔点两侧更松。更多按钮左缘 x=319.3 → 315.3 pt，三点更粗，圆形加号外圈更粗、十字更短。
   - **Impact**: 歌曲封面与专辑封面的角形不再一致，行尾操作之间的空隙变大。
7. **[Full-bleed artist hero] 返回箭头向右上移，艺人名字形变化** (`compare/s3-hero-header.png`, `src/screens/artist-profile.tsx:223`, `src/screens/artist-profile.tsx:279`)
   - **Evidence**: 返回箭头左上角 (26.7, 60.3) → (33, 57.7) pt，线条更粗、端点更圆。Laufey 宽 142.3 → 146.7 pt，末尾 y 的直斜尾变成弯钩，底端从 y=307 升至 305 pt。
   - **Impact**: 同一张主图上，返回键更靠内，名字右端更宽、下沿略高。
8. **[Artist content tabs] 标签上移，选中线下移** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:295`)
   - **Evidence**: Music 文字顶部 y=415 → 412.7 pt，宽 41 → 44 pt。其余三项向右约 2.3–2.7 pt。绿线宽 44 → 46.3 pt，顶部 y=438 → 441.7 pt，和文字下沿的空隙 11 → 16.3 pt。
   - **Impact**: 绿线离 Music 更远，离下方 Popular 更近。
9. **[Popular tracks list] 整组上移，行尾三点变亮并左移** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:259`, `src/screens/artist-profile.tsx:300`, `src/components/catalog/catalog-actions.tsx:40`)
   - **Evidence**: Popular 顶部 y=464.7 → 461.3 pt，首张封面顶部 y=500 → 497.7 pt，后续各行同样上移约 2.3 pt。更多按钮中心 x=361 → 355.2 pt，宽 18 → 15.7 pt，点更粗，峰值颜色 `#878787` → `#b3b3b3`。Winter Wonderland 宽 141.7 → 137.7 pt，前两行播放量宽 72.3 → 79、64.7 → 76.3 pt。第三行视频图标高 10.7 → 8.3 pt，分隔点后留白增多，整行副标题宽 129.3 → 143.7 pt。
   - **Impact**: 列表更靠近标签栏，数字排得更松，右侧菜单更醒目。

COUNTS: H=0 M=6 L=9
