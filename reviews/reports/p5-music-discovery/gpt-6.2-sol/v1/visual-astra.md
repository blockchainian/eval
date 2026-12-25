## Coverage
- 逐屏对比了 `reference/` 与 `rendered/` 下同名的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`。用 `compare/overview-screen-1.png`、`overview-screen-2.png`、`overview-screen-3.png` 查整体布局，并逐一核对了下文引用的 11 张原尺寸局部对照图。覆盖全部 16 个组件。
- 在 393 × 852 pt 的 3× 原图上量边界、间距、文字和图标的可见范围，取样比较底色、描边和渐变。下文按参考图 → 候选图列数值，坐标从左上角起算。文字宽高指可见字形，不代表字号。共用浮层只在遮挡最严重的结果页计一次，底栏和连带位移也各自合并。

## Findings

### High
1. **[Sticky search header & filter chips] 蓝色齿轮遮住 Cancel，搜索框和筛选项也有变化** (`compare/s2-header-chips.png`, `compare/s1-header-search.png`, `compare/s3-hero-header.png`, `src/screens/search-results/search-header.tsx:39`, `src/screens/search-results/search-header.tsx:80`, `src/screens/search-results/search-header.tsx:181`)
   - **Evidence**: 三屏右上角都多了蓝底白齿轮，中心约在 (357, 85) pt，蓝色圆面直径 44 pt，含外圈约 52 pt。结果页的 Cancel 原在 x≈338–376 pt，现在只露出部分 C。首页原有的 24 × 20 pt 白色相机也看不见了，艺人页同一位置原本只有照片。源码行号对应被遮的按钮和搜索控件，未定位到齿轮本身。搜索框宽约 307 → 303 pt，左侧多出约 13 pt 的白色放大镜，laufey 加粗，起点 x≈28 → 50 pt。清除符号中心 x≈306 → 297 pt，灰色细叉变成白色粗叉。面板底边 y=155 → 152 pt，筛选条顶边 y=115 → 110 pt。各项字重增加，左右留白缩小，Songs 宽 69 → 66 pt，Profiles 起点 x≈346 → 335 pt，露出的文字更多。
   - **Impact**: 结果页右侧操作已无法读出，首页相机也被完全遮住。搜索词和筛选项比原图更抢眼。

### Medium
1. **[Screen 1 layout & canvas] 首页内容起点偏高，分区留白不均** (`compare/overview-screen-1.png`, `compare/s1-header-search.png`, `src/screens/search-home.tsx:179`, `src/screens/search-home.tsx:229`)
   - **Evidence**: 画布仍为 #141115，左右边距仍为 16 pt。头像顶边 y≈75 → 65 pt，白色搜索条顶边 127 → 115 pt，首排卡片顶边 231 → 219 pt。两组卡片之间到下一节标题的空白都从约 20–21 pt 增至 28–29 pt。三个标题下方到卡片的距离依次从约 17、21、21 pt 缩至 13、13、16 pt。
   - **Impact**: 顶栏和第一组卡片整体靠上，后两节标题离上一组内容更远，更贴近自己的卡片。

2. **[Search entry bar] 提示文字明显加粗，放大镜缩小** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:87`, `src/screens/search-home.tsx:211`)
   - **Evidence**: 同为约 361 × 48 pt 的白条，放大镜从约 21 × 21 pt 缩到 18 × 18 pt，笔画更粗，左缘 x≈33 → 30 pt。提示文字从常规字重变为粗体，起点 x≈65 → 59 pt，字宽约 217 → 231 pt。
   - **Impact**: 提示语成了搜索条内最醒目的元素，图文整体更靠左。

3. **[Start browsing grid] 四张斜封面放大，人物和封面字样被裁得更多** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:247`, `src/screens/search-home.tsx:257`)
   - **Evidence**: 四张斜图原本贴近卡顶，现在上方空出约 6–7 pt。左列封面最左端 x≈132 → 124 pt，右列约 321 → 312 pt。Music 的人脸、Podcasts 的封面字和 Live Events 的歌手都只剩局部。四个标签右移约 4 pt、距卡顶约 13 → 15 pt，卡角过渡约 3 → 5 pt。标题字宽约 131 → 137 pt。
   - **Impact**: 原图右下角能辨认的小封面变成局部特写，四张卡的文字也更靠里。

4. **[Discover something new] 三张竖卡下半部压暗过多，标签放大** (`compare/s1-discover.png`, `src/screens/search-home.tsx:158`, `src/screens/search-home.tsx:286`)
   - **Evidence**: 对齐卡顶后，在第三张图 x=302 pt、距卡顶约 148 pt 的 10 × 10 pt 区域，衣服均色从 #817778 变为 #474140。首卡同高度 x=23 pt 处从 #382C27 变为 #1F1815。三个标签左留白约 12–13 → 8–9 pt，Music for you 字宽约 77 → 90 pt，#sad girl 约 52 → 59 pt。分区标题宽约 217 → 228 pt。
   - **Impact**: 人物衣服和座椅细节明显变暗，底部白字占据更多画面。

5. **[Browse all] 播客标题从两行变一行，年度封面裁切过大** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:126`, `src/screens/search-home.tsx:267`, `src/screens/search-home.tsx:279`)
   - **Evidence**: 参考图在 2025 in 后换行，候选图把 2025 in Podcasts 排成一行，末尾紧贴斜图。两张卡距顶 40 pt 处的斜图左缘分别为 x≈150 → 133 pt、339 → 321 pt，年份图案被截去大半。两卡上部更暗，距卡顶 23 pt、x=20 和 210 pt 处的均色分别为 #8E7104 → #836904、#617F0D → #597509。Browse all 标题字宽约 88 → 93 pt。
   - **Impact**: 右卡失去原来的两行层次，放大的年份图案和标题挤在一起。

6. **[Bottom tab bar] 底部渐变太浅，内容透过导航图标** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/screens/discovery-tabs.tsx:9`, `src/screens/discovery-tabs.tsx:41`, `src/screens/discovery-tabs.tsx:86`)
   - **Evidence**: 首页 (20, 770) pt 附近卡面从 #261F12 变为 #3F330B。艺人页 x=105–129、y=773–776 pt 范围内，第五行歌名最亮处约 #313131 → #908F91，文字与 Search 图标相叠。结果页末行封面和副标题也明显透出。三屏底色统一变成 #121014，参考图分别接近 #141115、#141115、#111111。 Home 从粗线空门洞变成细线、带烟囱和实心门。Search 从白色实心镜心变成空心粗环。Your Library 从两竖线加斜边书脊变成四本描边书。加号约 22 → 19 pt。图标下方的标签上移约 3 pt，Search 标签顶边 y≈806 → 803 pt。
   - **Impact**: 底栏与列表的分隔变弱，尤其是艺人页，歌名穿过放大镜。选中和未选中图标的轮廓也与原图不同。

7. **[Top artist result row] 首行贴近面板，艺人名加粗，关注按钮靠右** (`compare/s2-artist-event.png`, `src/screens/search-results.tsx:105`, `src/screens/search-results.tsx:154`, `src/screens/search-results/result-rows.tsx:109`, `src/components/ui/music-actions.tsx:106`)
   - **Evidence**: 面板底边到头像顶边约 16 → 8 pt，连同面板高度变化，头像顶边 y≈171 → 160 pt。Laufey 从常规字重变粗，字宽约 47 → 51 pt，蓝色认证章左缘 x≈129 → 134 pt，白勾更突出。Follow 右侧留白约 16 → 8 pt，描边从约 #7E7B7F 变为 #6A6570。
   - **Impact**: 首行和后续内容整体提前约 11 pt，艺人名和右侧按钮的视觉重心也发生变化。

8. **[Featuring Laufey carousel] 封面说明变细变紧，后续列表再上移约 9 pt** (`compare/s2-featuring.png`, `compare/s2-results-list.png`, `src/screens/search-results/featuring-carousel.tsx:29`)
   - **Evidence**: 分区标题宽约 149 → 156 pt。封面下缘到说明文字约 12 → 10 pt，说明从粗体变为较细的字形。This Is Laufey 宽约 79 → 84 pt。第三张说明的两行起点间距约 18 → 16 pt，第二行从 “presents Best Po…” 提前截为 “presents Best P…”。末行文字底边到首张歌曲封面约 22 → 19 pt。从分区标题顶边到首张歌曲封面约 208.7 → 199.3 pt。
   - **Impact**: 说明文字的层次减弱，轮播区被压短，下面的歌曲列表露出更多。

9. **[Mixed results list] 各行标题更重，右侧操作向左收** (`compare/s2-results-list.png`, `src/screens/search-results/result-rows.tsx:56`, `src/screens/search-results/result-rows.tsx:91`, `src/screens/search-results/result-rows.tsx:115`, `src/components/ui/music-actions.tsx:93`)
   - **Evidence**: 行距仍为 64 pt。主标题普遍加粗，From The Start 宽约 104 → 111 pt，A Very Laufey Holiday 约 156 → 165 pt，Best Laufey songs 约 129 → 137 pt。首行副标题宽约 79 → 84 pt。前三张封面从近直角变成约 3 pt 圆角。歌曲省略号中心 x≈327 → 319 pt，宽约 16 → 18 pt。各行圆加号中心 x≈368–369 → 363 pt。
   - **Impact**: 标题更突出，文字和操作区之间的空白变少，右侧留白增大。

10. **[Full-bleed artist hero] 人像下半部偏暗，艺人名放大，返回箭头下移** (`compare/s3-hero-header.png`, `src/screens/artist/profile-header.tsx:56`, `src/screens/artist/profile-header.tsx:148`)
   - **Evidence**: 同为约 318 pt 高的通栏照片，(80, 245) pt 起 6 × 6 pt 的面部均色从 #9E8170 变为 #6E594E，接近底边的背景纹理也更暗。Laufey 字形约 142 × 44 → 160 × 46 pt，末尾 y 的斜直尾变成弯钩。返回箭头中心约 (31, 68) → (25, 81) pt，外框约 9 × 15 → 11 × 19 pt。
   - **Impact**: 人脸在大标题后方更难看清，返回箭头更靠左下，标题向右多占约 19 pt。

11. **[Listener count & action row] 左侧按钮挤向缩略图，随机播放图标缩小** (`compare/s3-actions-tabs.png`, `src/screens/artist/profile-header.tsx:165`, `src/screens/artist/profile-header.tsx:183`, `src/components/ui/music-actions.tsx:106`)
   - **Evidence**: 听众文字宽约 140 → 155 pt。短片外框拐角过渡约 6 → 4 pt，边框约 #A7A7A7 → #B3B3B3。Follow 左缘 x=72 → 64 pt，高 32 → 34 pt，边线约 #7D7D7D → #6A6570。省略号中心 x≈180 → 163 pt，白色变为 #B3B3B3。随机播放从约 23 × 20 pt 的粗弧线变成 18 × 14 pt 的细折线，中心向右约 5 pt。黑色播放三角约 15 × 17 → 17 × 20 pt，角更圆。
   - **Impact**: 左侧三个操作更集中，中间空白加大，随机播放与绿色播放键的大小反差更明显。

12. **[Artist content tabs] 标签栏下移，未选中项偏粗，末项靠左** (`compare/s3-actions-tabs.png`, `src/screens/artist/profile-header.tsx:217`)
   - **Evidence**: Music 顶边 y≈415 → 424 pt。四项字形均更窄，未选中项笔画更重，Merch 左缘 x≈218 → 211 pt。绿色下划线顶边 y=438 → 449 pt，平头直线变成圆头线。
   - **Impact**: 操作行下面空得更多，选中项与其他项的字重差别变小。下方 Popular 标题随之下移。

13. **[Popular tracks list] 播放量排得更宽，视频标识和菜单图标变样** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile.tsx:233`, `src/screens/artist/profile-rows.tsx:35`, `src/screens/artist/profile-rows.tsx:97`)
   - **Evidence**: Popular 字宽约 68 → 71 pt，标题底边到首张封面约 17 → 13 pt。曲名略粗，首曲字宽约 104 → 109 pt。前两行播放量宽约 72 → 79 pt、65 → 76 pt。第三行原为约 12 × 11 pt 的矩形内嵌播放三角，现为约 10 × 7 pt 的摄像机轮廓，Video 及播放量文字宽约 113 → 127 pt。右侧省略号中心 x≈361 → 355 pt，约 #7F7F7F → #B3B3B3。
   - **Impact**: 数字和菜单比原图更显眼，第三行的视频标记反而更小，播放信息横向占位明显增加。

### Low
1. **[Top bar & avatar] 头像字母加粗，Search 略靠右** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:179`, `src/screens/search-home.tsx:194`)
   - **Evidence**: 绿色圆头像中的 A 笔画更粗。Search 与头像之间约 9 → 13 pt，文字左缘 x≈57 → 62 pt，字宽约 71 → 76 pt。
   - **Impact**: 头像和标题之间略显松散，标题右端比原图更靠右。

2. **[Upcoming event row] 月份变灰，活动名加粗，圆加号靠左** (`compare/s2-artist-event.png`, `src/components/ui/event-row.tsx:47`, `src/components/ui/event-row.tsx:63`)
   - **Evidence**: 日历里的 Dec 从白色变为 #B3B3B3，字宽约 17 → 19 pt，距卡顶约 11 → 9 pt。Laufey 加粗，宽约 47 → 49 pt，场馆说明宽约 246 → 256 pt。右侧圆加号中心 x≈368 → 363 pt。
   - **Impact**: 月份的对比度降低，活动名稍突出，场馆说明末尾更接近加号。

COUNTS: H=1 M=13 L=2
