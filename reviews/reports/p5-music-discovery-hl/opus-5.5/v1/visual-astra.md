## Coverage

核对了 Search Home、Search Results、Artist Profile 三屏的原图和全部 14 张对照图，覆盖 16 个组件。Screen 1 layout & canvas 的底色、整体布局和左右边距与参考图一致。三屏均未见额外的迷你播放器、横幅或抽屉。

下文数值均按参考图 → 候选图排列。长度以 pt 计，原图像素除以 3。文字量可见字形外框，图片倍率按相同局部图案匹配，颜色取同一区域的 RGB 值。共用底栏、关注按钮和加号各记一次。已排除系统栏、文案和计数内容差异。

## Findings

### High

无。

### Medium

1. **[Start browsing grid] 四张斜封面放得过大，主体被裁掉** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile.tsx:65`)
   - **Evidence**: 四张封面内部图案均放大到约 1.43–1.45 倍。Music 和 Podcasts 顶角的标志消失，右侧人脸和封面字样被截去更多。Music 封面左边缘在屏幕 y=271.3 处从 x=136 移到 130.7，分类名宽度从 40.7 增至 43.3。
   - **Impact**: 四张卡的配图都只剩局部，人物和标题更难辨认。

2. **[Discover something new] 卡底过暗，标签占幅过大** (`compare/s1-discover.png`, `src/features/search-home/discover-card.tsx:33`, `src/features/search-home/discover-card.tsx:65`)
   - **Evidence**: 三个标签宽度依次从 77.3、61.3、52 增至 91、69.3、60。首张标签右侧余量从约 19 缩至 5。首卡文字下方的背景中位色从 RGB 83/70/59 降至 41/34/29。前两张卡的上角更方，顶边起点距左侧约 9–10，候选约 4。
   - **Impact**: 标签更抢眼，人物腿部和草地细节被暗层盖住。

3. **[Browse all] 年度卡封面裁得过紧，双行标题更挤** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile.tsx:75`, `src/features/search-home/browse-tile.tsx:60`)
   - **Evidence**: 两张大卡的封面图案分别放大到约 1.98 和 1.94 倍。年度数字只露出几个局部，右下条纹减少。右卡两行字的顶端间距从 22.3 缩至 19.3，第二行上移约 6.3。
   - **Impact**: 年度图案不再完整，文字集中在卡片上方。

4. **[Bottom tab bar] 渐变遮罩开始得晚，导航图标换了造型** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:15`, `src/app/(tabs)/_layout.tsx:54`)
   - **Evidence**: 首页 y=730 处左卡底色从 RGB 111/90/9 变为 143/114/4，候选仍保留原色。另两屏的第四行也更亮。艺人页底栏从与页面一致的 #111111 变为 #141115。选中的搜索图标从白芯双环变为空心单环，资料库从三条书脊变成带细节的书本，首页图标多了烟囱。图标上沿约低 2–3，资料库标签宽度从 59 增至 64。
   - **Impact**: 下方内容更透，导航与列表的分隔变弱，选中态也不如参考图突出。

5. **[Sticky search header & filter chips] 搜索框变短，筛选项逐个右移** (`compare/s2-header-chips.png`, `src/features/search-results/search-field-header.tsx:114`, `src/components/ui/pill-button.tsx:51`)
   - **Evidence**: 搜索框从 307.3 × 32 变为 301.7 × 34，圆角更小。清除键中心左移约 10，Cancel 字宽从 38.3 增至 45。筛选行下移 2，Playlists 左缘从 257.7 移到 267.3，第五项从 345.7 移到 360.3。
   - **Impact**: 第五个筛选项可见宽度从 47.3 缩至 32.7，只能看到开头几个字母。

6. **[Top artist result row] 认证标记放大，勾号由亮变暗** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:39`, `src/components/ui/follow-button.tsx:50`)
   - **Evidence**: 蓝章宽度从 10.7 增至 13.7，内部勾号由浅蓝色变为接近背景的 #141115。Follow 按钮高度从 34 缩至 32，字宽从 38.7 增至 42.7。艺人页同款按钮也有字宽差异。
   - **Impact**: 蓝章相对名字偏大，勾号反差方向改变，关注按钮内的留白减少。

7. **[Featuring Laufey carousel] 封面下的标题变大，第三项提前截断** (`compare/s2-featuring.png`, `src/features/search-results/featuring-shelf.tsx:73`)
   - **Evidence**: 前两张卡的标题宽度从 79.3、76.7 增至 94、87，字形顶部上移约 2.3。第三张第二行由「presents Best Po…」变为「presents Best…」。分区标题宽度也从 148.7 增至 157.3。
   - **Impact**: 卡片文字更突出，同样的两行空间能展示的标题更短。

8. **[Full-bleed artist hero] 艺人名更大更重，照片下半部更暗** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:26`, `src/theme/tokens.ts:66`, `src/screens/artist-profile-screen.tsx:100`)
   - **Evidence**: Laufey 字形外框从 142.3 × 43.7 增至 156.3 × 48，底部留白从约 11 缩至 7.7。人脸上 y=250 附近同一区域的中位色从 RGB 161/129/112 降至 131/104/91。返回箭头更粗，高度从 15.3 增至 18。
   - **Impact**: 名字覆盖更多人像，脸部暗下去后，白字在首屏更抢眼。

9. **[Listener count & action row] 听众数与操作行挤近，预览图裁得更紧** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-actions.tsx:41`, `src/features/artist-profile/artist-actions.tsx:95`)
   - **Evidence**: 听众数下移约 3，操作行上移约 2.3，两者到播放圆钮上沿的垂直空隙从约 10 缩至 4.7。预览框仍为 32 × 40，窗户图案放大至约 1.35 倍，边框从 RGB 167/167/167 变为 138/138/138。随机播放图标高度从 20 缩至 17，播放三角高度从 16.7 增至 18.7。
   - **Impact**: 听众数下方留白减半，预览图丢失周边细节，播放键比其他操作更突出。

10. **[Popular tracks list] 排名和播放量偏大，主副行间距缩小** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:95`, `src/features/artist-profile/popular-track-row.tsx:124`)
   - **Evidence**: 首行排名高度从 9.3 增至 11.3，前两行播放量字宽从 72.3、64.7 增至 84.3、81.3。首行歌名和播放量之间的空隙从约 13 缩至 9。第三行含视频标记的副行宽度从 129.3 增至 155。右侧省略号从 #858585 提亮至 #B3B3B3。
   - **Impact**: 排名接近歌名字高，播放量和更多操作更显眼，歌名的主次优势减弱。

### Low

1. **[Top bar & avatar] 标题略宽，相机图标多了圆点** (`compare/s1-header-search.png`, `src/features/search-home/search-home-header.tsx:34`)
   - **Evidence**: Search 字宽从 71 增至 74.3。相机右上角多一个实心圆点，外框与镜头的线条更细。
   - **Impact**: 顶栏布局一致，右侧图标看起来更轻。

2. **[Search entry bar] 提示文字偏粗，放大镜略小** (`compare/s1-header-search.png`, `src/features/search-home/search-bar-link.tsx:25`, `src/features/search-home/search-bar-link.tsx:49`)
   - **Evidence**: 提示文字宽度从 217.3 增至 222.7，字形内深色面积约增加三成。放大镜外框从约 21 × 21 缩至 19.3 × 19.3，手柄更粗。
   - **Impact**: 同一白色输入框内，提示文字的视觉分量增加。

3. **[Upcoming event row] 日期字面变宽，添加图标变细** (`compare/s2-artist-event.png`, `src/components/music/event-row.tsx:62`, `src/components/ui/save-button.tsx:18`)
   - **Evidence**: 日期块内月份宽度从 16.7 增至 19.7，日号从 16.3 增至 18.3。场地副行从 246 延展至 254。右侧圆加号轮廓更细，混合结果列表中也相同。
   - **Impact**: 日期块留白略少，右侧添加操作更轻。

4. **[Mixed results list] 列表略靠上，方形封面变成圆角** (`compare/s2-results-list.png`, `src/features/search-results/result-row.tsx:64`, `src/features/search-results/result-row.tsx:76`)
   - **Evidence**: 首张封面顶边从 y≈516 移到 513，后续行同样上移约 3。前三张封面由直角变为圆角。首行副标题的分隔点两侧空隙从约 4–5 增至 7，省略号中心左移约 4.3。
   - **Impact**: 列表与上方轮播略靠近，缩略图轮廓和行内疏密有细微差别。

5. **[Artist content tabs] 后几个标签右移，选中线偏高** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tabs.tsx:78`, `src/features/artist-profile/artist-tabs.tsx:90`)
   - **Evidence**: Clips、Events、Merch 左缘分别右移约 2.3、4.3、6.3。Music 下方绿线上移 3.3，宽度从 44 增至 46.3，线条更粗。
   - **Impact**: 标签行横向更铺开，绿线更贴近文字。

COUNTS: H=0 M=10 L=5
