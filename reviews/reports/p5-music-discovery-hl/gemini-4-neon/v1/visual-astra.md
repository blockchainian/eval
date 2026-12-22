## Coverage

逐一核对了三屏原图、渲染图和 14 张对照图，覆盖全部 16 个组件。Screen 1 layout & canvas 的画布底色均为 `#141115`，左右主边距均为 16 pt，区块顺序一致。三屏均未见额外的播放器、横幅或抽屉。

下文数值按原图 → 候选图排列，坐标从屏幕左上角起算，3 px 折合 1 pt。文字量可见字形外框，封面放大比例按相同图案的局部匹配估算。共享底栏和第二屏共用的圆圈加号各计一次。

## Findings

### High

无。

### Medium

1. **[Start browsing grid] 四张斜封面都放大裁切，顶部留白增多** (`compare/s1-start-browsing.png`, `src/screens/search-discover-screen.tsx:178`, `src/screens/search-discover-screen.tsx:387`)
   - **Evidence**: 四张封面内部图案放大到原图的约 1.30–1.34 倍。Music 封面上缘从约 231 pt 降到 238.7 pt，距卡顶从约 0 pt 增至 9 pt。Podcasts 顶部标志消失，右侧人脸和底部字样被裁掉更多。Audiobooks 标签向右、向上各约 2 pt。
   - **Impact**: 四张卡的右上角都多出一块纯色，封面主体和文字露得更少。

2. **[Browse all] 年度封面裁得过紧，卡片提前结束** (`compare/s1-browse-all-tabs.png`, `src/screens/search-discover-screen.tsx:418`, `src/screens/search-discover-screen.tsx:432`)
   - **Evidence**: 两张封面的图案均放大到约 1.6 倍，上缘从约 702 pt 降到 710.3 pt。卡片同从 683 pt 开始，底边从约 789 pt 提至 783 pt。右卡第二行 Podcasts 的字顶从 718.3 pt 提至 714 pt。
   - **Impact**: 原图沿斜边排列的年份数字只剩局部，底部弧线也少了，两行标题更挤。

3. **[Bottom tab bar] 选中图标缺少实心圆，其他图标轮廓也不同** (`compare/s1-browse-all-tabs.png`, `src/components/ui/music-tab-bar.tsx:22`, `src/components/ui/music-tab-bar.tsx:58`, `src/components/ui/music-tab-bar.tsx:105`)
   - **Evidence**: 三屏的 Search 放大镜都从细环加直径约 9.3 pt 的白色圆心变成粗空环。Home 多了烟囱和实心门，Your Library 从两条竖线加一册斜书变成三本带细节的书，Create 加号宽度从 22 pt 缩到 19.3 pt。渐变中段遮得更深，首页左卡纯色区在 x=43、y=744 pt 处由 `#59470F` 变为 `#4D3E0D`。
   - **Impact**: 选中态的标志变了，未选中图标的线条粗细和细节也与原图不一致，底栏后方的内容更早变暗。

4. **[Upcoming event row] 日期数字明显变宽，月份变灰** (`compare/s2-artist-event.png`, `src/screens/search-results-screen.tsx:590`, `src/components/ui/save-toggle-button.tsx:35`)
   - **Evidence**: 同一日期数字的字形宽度从 16.3 pt 增至 19.7 pt，约宽 21%，顶部从 259.7 pt 提至 257.3 pt。月份从 `#FFFFFF` 变为 `#BAB7BA`。场馆行宽度从 246 pt 增至 255.3 pt。此处和下方结果共用的圆圈加号直径从 16.7 pt 增至 18.7 pt，圆心向左约 3.3 pt。
   - **Impact**: 日历块更突出日期数字，月份弱化。场馆文字和加号之间的空隙从约 37 pt 缩至 22 pt。

### Low

1. **[Top bar & avatar] 头像字母偏粗，相机多了一个点** (`compare/s1-header-search.png`, `src/screens/search-discover-screen.tsx:127`, `src/screens/search-discover-screen.tsx:304`)
   - **Evidence**: 头像 A 笔画更粗，Search 字形总宽由 71 pt 增至 74.3 pt。相机左沿由 345.3 pt 移至 343.3 pt，外框更细、更圆，镜头右上多了白点。
   - **Impact**: 左侧文字稍重，右侧相机的轮廓更轻。

2. **[Search entry bar] 提示文字偏右，放大镜和文字偏粗** (`compare/s1-header-search.png`, `src/screens/search-discover-screen.tsx:143`, `src/screens/search-discover-screen.tsx:343`)
   - **Evidence**: 白框高度均为 48 pt。提示文字由 x=64.7 pt 移至 67 pt，宽度由 217.3 pt 增至 222.3 pt。放大镜手柄和提示文字的笔画都更粗。
   - **Impact**: 图文间隔变大，提示文字的末端向右多伸出约 7 pt。

3. **[Discover something new] 标题变窄，卡片标签更贴左边** (`compare/s1-discover.png`, `src/screens/search-discover-screen.tsx:355`, `src/screens/search-discover-screen.tsx:409`)
   - **Evidence**: 区块标题宽度从 216.7 pt 缩至 208.7 pt。第一张 Music for you 宽度从 77.3 pt 增至 84.3 pt，后两张标签起点分别左移 2.6 pt 和 3.3 pt。
   - **Impact**: 标题收短，第一张标签右侧留白减少，后两张标签左侧留白减少。

4. **[Sticky search header & filter chips] 筛选项逐个向左偏移** (`compare/s2-header-chips.png`, `src/screens/search-results-screen.tsx:463`, `src/screens/search-results-screen.tsx:511`)
   - **Evidence**: 搜索框右边从 323.3 pt 延至 325.3 pt，清除图标向右约 2 pt，Cancel 左移 2 pt。Songs、Albums 的胶囊分别窄约 2 pt、3 pt，标签字重略增。Playlists 左沿从 257.7 pt 移至 251 pt，Profiles 从 345.7 pt 移至 338.7 pt。
   - **Impact**: 搜索框与取消按钮更近，屏幕右边多露出约 7 pt 的末项。

5. **[Top artist result row] 艺人名偏粗，认证勾由浅变深** (`compare/s2-artist-event.png`, `src/screens/search-results-screen.tsx:215`, `src/screens/search-results-screen.tsx:564`)
   - **Evidence**: Laufey 字形宽度由 47.3 pt 增至 49.3 pt，笔画加粗。蓝章左沿由 129.7 pt 移至 133.3 pt，勾的内部采样由浅蓝 `#9DECFF` 变为底色 `#141115`。
   - **Impact**: 姓名比原图更醒目，认证勾在蓝底上的明暗关系反转。

6. **[Featuring Laufey carousel] 封面出现圆角，末张标题更早截断** (`compare/s2-featuring.png`, `src/screens/search-results-screen.tsx:607`, `src/screens/search-results-screen.tsx:623`)
   - **Evidence**: 三张封面由直角变成小圆角，顶边从 339 pt 提至 337 pt，标题仍从约 464 pt 开始。区块标题宽度从 148.7 pt 缩至 143 pt，首张卡标题从 79.3 pt 增至 86 pt。第三张第二行从 “presents Best Po…” 变成 “presents Best P…”。
   - **Impact**: 图片与文字间距多了 2 pt，同样两行的末张标题少显示一个字母。

7. **[Mixed results list] 前三张封面多了圆角，更多按钮偏左** (`compare/s2-results-list.png`, `src/screens/search-results-screen.tsx:152`, `src/screens/search-results-screen.tsx:645`)
   - **Evidence**: 前三张 48 pt 方形封面从直角变成圆角。首行 From The Start 宽度从 104.3 pt 增至 109.3 pt，副标题宽度从 79.3 pt 增至 83.3 pt。行尾三点左沿从 319.3 pt 移至 315.7 pt。
   - **Impact**: 歌曲和专辑封面的边角与下方歌单趋同，文字和行尾控件之间的空白稍少。

8. **[Full-bleed artist hero] 艺人名字略宽，末字母收笔不同** (`compare/s3-hero-header.png`, `src/screens/artist-profile-screen.tsx:575`)
   - **Evidence**: 两张头图都结束于 y=318 pt。白色 Laufey 的宽度由 142.3 pt 增至 146.7 pt，末尾 y 从斜直收笔变成弯钩，最低点由 307 pt 提至约 304.7 pt。
   - **Impact**: 名字向右多占了一点照片，底部空隙稍大。

9. **[Listener count & action row] 听众文字更宽，更多按钮变灰** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile-screen.tsx:256`, `src/screens/artist-profile-screen.tsx:279`, `src/screens/artist-profile-screen.tsx:585`)
   - **Evidence**: 同一行听众文字宽度从 140 pt 增至 149.7 pt。Follow 右侧三点由 `#FFFFFF` 变成 `#BABABA`，随机播放图标的开口箭头变为实心三角，交叉线由弧线变为折线。
   - **Impact**: 听众文字延伸得更远，三点按钮的强调程度减弱。

10. **[Artist content tabs] 未选中标签加粗，间距收紧** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile-screen.tsx:647`, `src/screens/artist-profile-screen.tsx:660`)
   - **Evidence**: Music 的绿色下划线仍宽 44 pt。Clips、Events、Merch 的笔画都更粗，左沿分别向左移了 2 pt、3.4 pt、4.7 pt。
   - **Impact**: 选中项和其余标签的字重差别缩小，整排文字更紧。

11. **[Popular tracks list] 曲名和副行更近，行尾三点更亮** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile-screen.tsx:421`, `src/screens/artist-profile-screen.tsx:716`)
   - **Evidence**: 首行曲名与副行之间的可见空隙由 13 pt 缩至 10 pt。第三行视频图标到副行末尾的总宽由 129.3 pt 增至 145.7 pt。首行三点中心由 x=361 pt 移至 365.2 pt，最亮处由 `#878787` 变为 `#BABABA`。
   - **Impact**: 每首歌的两行文字更紧，右侧操作图标更靠边、更显眼。

COUNTS: H=0 M=4 L=11
