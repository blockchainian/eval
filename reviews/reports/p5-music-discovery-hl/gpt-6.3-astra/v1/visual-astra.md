## Coverage

已核对三屏全部 16 个组件、3 张总览和 11 张局部对照图。尺寸和坐标取自两组 1179 × 2556 原图，按 3 倍换算为 pt，原点在左上角。下文均按参考图 → 候选图排列。

Screen 1 layout & canvas 未见达到门槛的差异。三屏均未见额外的应用浮层、横幅或迷你播放器。系统状态区和底部手势条不计。相同文字只比较排版，不比较内容或数值。

## Findings

### High

无。

### Medium

1. **[Start browsing grid] 四张斜放封面都裁得过紧** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:134`, `src/screens/search-home.tsx:144`)
   - **Evidence**: 对齐封面内相同图案后，四张图的局部比例约为原图的 1.41～1.44 倍。Music 的脸几乎全在右边界外，Podcasts 的人脸和底部字样被截，Audiobooks 少了右侧图案，Live Events 只剩部分侧脸。分类名也更宽，Podcasts 从 65 变为 70 pt。
   - **Impact**: 两列网格位置吻合，但四张卡都少了辨认封面的关键细节。

2. **[Browse all] 年度封面只露出放大的数字局部** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:143`)
   - **Evidence**: 左右大卡的斜排数字原本能看到上端的 2 和下方的 0。候选图从 0 中间开始裁。左卡 0 的深色内孔横宽约 7.7 → 14 pt，右卡约 7.7 → 14.7 pt。两张图右下方的条纹也只剩几段。
   - **Impact**: 两张年度封面的年份图案都难以辨认，右侧大块暗色更显眼。

3. **[Bottom tab bar] 选中态缺少实心圆，两个导航图标换了造型** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:47`, `src/app/(tabs)/_layout.tsx:56`, `src/app/(tabs)/_layout.tsx:65`)
   - **Evidence**: 三屏的 Search 镜圈内都少了直径约 9.3 pt 的白圆。Home 从平直轮廓变为带屋檐、烟囱和实心门的房子，宽 20 → 22.7 pt。Your Library 从两条竖线加斜顶书脊变成一排带装饰线的书，宽 20.3 → 22.3 pt。
   - **Impact**: 当前页的白色标记变弱，三个常驻图标的轮廓与参考图明显不同。

### Low

1. **[Top bar & avatar] 相机右上角多了白点** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:45`)
   - **Evidence**: 相机外框内多了约 2.3 pt 的圆点，外框和镜头线条也更细，顶部折角更圆。
   - **Impact**: 标题右侧的相机看起来更轻，内部细节更多。

2. **[Search entry bar] 放大镜镜圈偏小** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:53`)
   - **Evidence**: 在镜圈中部横向量外径，约为 18.7 → 16.3 pt。手柄末端位置接近，候选图的手柄占比更大。
   - **Impact**: 搜索框左端的圆形轮廓不够饱满。

3. **[Discover something new] 卡片底部压暗过多，标题略低** (`compare/s1-discover.png`, `src/screens/search-home.tsx:70`, `src/screens/search-home.tsx:155`)
   - **Evidence**: 在 y=622～624 pt 取各卡中央约 67 pt 宽的无字区域，三卡平均 RGB 依次为 69/57/47 → 37/30/25、39/28/23 → 21/15/13、35/25/14 → 19/14/8。首卡文字下沿从 y=613 移到 615 pt，字宽 77.3 → 81.3 pt。
   - **Impact**: 鞋底、地面和草地的暗部细节变少，白字更贴近卡底。

4. **[Sticky search header & filter chips] 清除键和末端筛选项略靠左** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:88`, `src/screens/search-results.tsx:146`)
   - **Evidence**: 清除叉号中心 x≈305.8 → 303.5 pt。Songs 起点一致，Playlists 左缘 x=257.7 → 255.3 pt，下一项左缘 x=345.7 → 343.3 pt。
   - **Impact**: 右边缘多露出下一个筛选项的一部分字母。

5. **[Top artist result row] 认证勾变暗，关注按钮边框更细** (`compare/s2-artist-event.png`, `src/features/search/search-items.tsx:20`, `src/components/library-controls.tsx:106`)
   - **Evidence**: 蓝章的浅色勾变为深色，勾内分别可见 RGB 157/236/255 和 20/17/21。Follow 外框高 34 → 32 pt，侧边描线约 1 → 0.7 pt。第三屏共用的 Follow 也有同样的细描线。
   - **Impact**: 蓝章里的勾不如参考图醒目，关注按钮的轮廓更轻。

6. **[Upcoming event row] 活动类型与场馆之间留白偏宽** (`compare/s2-artist-event.png`, `src/features/search/search-items.tsx:78`, `src/components/library-controls.tsx:56`)
   - **Evidence**: 从 Event 末笔到 Madison 首笔，含分隔点的间距约 11.3 → 14.3 pt。右侧圆圈内加号横笔宽约 9.3 → 7.3 pt，下面混合结果的同款加号也如此。
   - **Impact**: 场馆名起点略靠右，圆圈里的加号更小。

7. **[Featuring Laufey carousel] 卡片标题变宽，末卡更早截断** (`compare/s2-featuring.png`, `src/features/search/search-items.tsx:43`, `src/features/search/search-items.tsx:127`)
   - **Evidence**: This Is Laufey 字宽约 79.3 → 83.3 pt。第三张卡第二行从「presents Best Po…」变成「presents Best P…」，省略号起点 x=375.3 → 371 pt。
   - **Impact**: 同样两行标题，最后一张少显示一个字母。

8. **[Mixed results list] 前三张方形封面多了圆角** (`compare/s2-results-list.png`, `src/features/search/search-items.tsx:108`)
   - **Evidence**: 参考图前三张封面是直角，第四张歌单才有圆角。候选图前三张也切圆，首张上边缘相对左边界向内缩约 2.7 pt。
   - **Impact**: 歌曲、专辑封面和拼图歌单之间的外形区别消失。

9. **[Full-bleed artist hero] 艺名末尾的 y 改成弯钩** (`compare/s3-hero-header.png`, `src/features/artist/artist-header.tsx:90`)
   - **Evidence**: 参考图的 y 沿斜线平直收尾，候选图向左回钩。以 y=302.7 pt 的水平截面量，尾笔横跨约 8.7 → 13.3 pt。
   - **Impact**: 大标题整体位置接近，末字下缘的轮廓更圆、更厚。

10. **[Listener count & action row] 随机播放箭头变实心，听众行排得更宽** (`compare/s3-actions-tabs.png`, `src/features/artist/artist-header.tsx:60`, `src/features/artist/artist-header.tsx:94`)
   - **Evidence**: 随机播放图标从交叉处断开的线条和开口箭头变为连续交叉线和实心三角，图形高 20 → 17 pt。同一行听众文字宽 140 → 144.7 pt。
   - **Impact**: 播放键旁的图标更扁，听众信息的右端略向外延伸。

11. **[Artist content tabs] 末项文字略收窄** (`compare/s3-actions-tabs.png`, `src/features/artist/artist-header.tsx:124`)
   - **Evidence**: Music 的左缘都在 x=17.3 pt，Merch 的右缘从 x=261.7 收到 259.7 pt。
   - **Impact**: 标签行末端比参考图短约 2 pt，选中下划线仍对齐。

12. **[Popular tracks list] 副标题数字间距更宽，更多按钮偏右** (`compare/s3-popular-tracks.png`, `src/features/artist/artist-row.tsx:32`, `src/features/artist/artist-row.tsx:95`, `src/components/library-controls.tsx:94`)
   - **Evidence**: 相同数字排成等宽后，前两行副标题宽分别为 72.3 → 79 pt、64.7 → 76.3 pt。第三行视频框高 10.7 → 8.3 pt。每行三点图标宽 18 → 15 pt，中心 x=361 → 365.2 pt。
   - **Impact**: 副标题显得更松，右侧三点更紧凑、更靠近屏幕边缘。

COUNTS: H=0 M=3 L=12
