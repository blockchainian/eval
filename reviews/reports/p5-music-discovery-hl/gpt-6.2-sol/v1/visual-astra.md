## Coverage

核对了 Search Home、Search Results、Artist Profile 的 3 组原图、3 张总览和 11 张局部对比图，覆盖全部 16 个组件。Screen 1 layout & canvas 和 Search entry bar 未见达到报告门槛的差异。三屏都没有多出的迷你播放器、横幅或抽屉。

下文均按参考图 → 候选图排列。坐标从屏幕左上角起算，长度按原图像素除以 3 换算为 pt。文字量可见字形的外框，封面缩放按相同局部图案匹配。已排除系统栏、样例文案和计数差异。

## Findings

### High

无。

### Medium

1. **[Start browsing grid] 四张斜封面放大，人物被裁到卡外** (`compare/s1-start-browsing.png`, `src/screens/search-home.tsx:111`)
   - **Evidence**: 四张封面内部图案的线性尺寸均为原来的约 1.4 倍。Music 同一块人物和衣服从约 26.9 × 25.9 pt 放大到 37.3 × 36.0 pt。Music 和 Podcasts 左上角的小标志消失，右侧人脸只剩一部分。Live Events 的歌手也几乎移出右边界。Podcasts 标题宽从 65.3 增至 70.0 pt。
   - **Impact**: 四张卡都丢失了用来辨认类别的主体细节，尤其是上排两张人像。

2. **[Discover something new] 卡片下半部压得过暗** (`compare/s1-discover.png`, `src/screens/search-home.tsx:78`)
   - **Evidence**: 在 y=593 pt 处，取每张卡中央 91 × 8 pt、避开文字的区域，RGB 通道均值从左到右分别为 59 → 38、24 → 15、70 → 43，满值 255。第一张在 y=621 pt 处更从 59 降至 25。三张标签顶边从约 601.3 提到 598.7 pt，首张标签宽从 77.3 增至 84.3 pt。
   - **Impact**: 标签背后的鞋面、家具和草地提前隐入黑色，底部文字更突出，照片细节更难看清。

3. **[Browse all] 年度封面的数字和条纹只剩局部** (`compare/s1-browse-all-tabs.png`, `src/screens/search-home.tsx:113`)
   - **Evidence**: 两张斜图内部图案都放大到约 2 倍。右卡同一块图案从约 20.1 × 15.9 pt 变成 40.0 × 31.7 pt，原先连续的数字和多道条纹被裁开。左卡标题宽从 100.0 增至 107.0 pt，右卡两行文字顶边间距从 22.3 缩至 19.3 pt。
   - **Impact**: 两张年度卡片的封面图案都难以辨认，右卡标题也更拥挤。

4. **[Bottom tab bar] 三屏共用图标换了轮廓，选中标记变空心** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:36`, `src/app/(tabs)/_layout.tsx:45`, `src/app/(tabs)/_layout.tsx:54`)
   - **Evidence**: Search 镜片内的白色实心圆消失，图标从 21.3 × 21.0 增至 24 × 24 pt。Home 多了屋檐和烟囱，Your Library 的简线书脊换成带细节的书本，两者都从约 20 加宽到 25 pt。Create 从 22 增至 24 pt，笔画更粗。四个图标中心整体下移约 3 pt。底部渐隐也有差别，第三屏第五首歌名在 y=764–768 pt 的左段红通道峰值从 68 升至 91。
   - **Impact**: 底栏图形更重，选中项失去了区别于其他线框图标的实心标记，后方列表也更显眼。

5. **[Featuring Laufey carousel] 标题变宽，第三张提前截断** (`compare/s2-featuring.png`, `src/screens/search-results.tsx:168`)
   - **Evidence**: 第一张标题宽从 79.7 增至 88.0 pt，约增加 10%。第二张从 76.7 增至 81.7 pt。第三张第二行由 “presents Best Po…” 提前截成 “presents Best…”。
   - **Impact**: 相同卡宽下，首张标题占位更大，末张能展示的歌单名更短。

6. **[Full-bleed artist hero] 艺名明显加粗、变宽** (`compare/s3-hero-header.png`, `src/screens/artist-profile.tsx:126`)
   - **Evidence**: Laufey 左边缘基本不变，字形总宽从约 142.3 增至 151.0 pt。L 的竖笔从约 8.0 增至 9.7 pt。末尾 y 从直斜尾变成弯钩，字底上移约 2.3 pt。
   - **Impact**: 艺名在头图里更抢眼，白字覆盖了更多肖像区域。

7. **[Listener count & action row] 预览图裁得更紧，播放和随机播放图形变重** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:68`, `src/screens/artist-profile.tsx:76`, `src/screens/artist-profile.tsx:94`)
   - **Evidence**: 左侧预览框内同一处窗格从约 19.9 × 27.9 放大到 23.3 × 32.7 pt，底部几乎贴框。绿色圆钮内的三角从 15.0 × 17.3 增至 17.3 × 19.7 pt。随机播放图标左移约 4 pt，断开的交叉线变成相连的线，箭头填实。Follow 外框高从 32 增至 34 pt，听众说明宽从 140.0 增至 144.7 pt。
   - **Impact**: 预览画面少了边缘细节，右侧播放控件在整行中更突出。

### Low

1. **[Top bar & avatar] 相机图标偏左，轮廓更圆** (`compare/s1-header-search.png`, `src/screens/search-home.tsx:55`)
   - **Evidence**: 相机左边缘从 x=345.3 移到 343.0 pt，机身转角更圆，右上多了一个小圆点。Search 字宽从 71.0 增至 73.3 pt。
   - **Impact**: 标题稍宽，相机离右边缘稍远，头像与标题的排列保持一致。

2. **[Sticky search header & filter chips] 清除按钮偏左，末枚筛选项露得更少** (`compare/s2-header-chips.png`, `src/screens/search-results.tsx:153`, `src/screens/search-results.tsx:157`, `src/components/ui/pill-button.tsx:48`)
   - **Evidence**: 搜索框顶边从 y=67 降至 69 pt，宽从 307.3 缩至 305.3 pt。清除叉号左边缘从 299.3 移到 293.0 pt。前四枚筛选项累计变宽，第五枚左边缘从约 345.7 移到 348.7 pt。
   - **Impact**: 叉号右侧留白更大，屏幕右边缘能看到的筛选文字变少。

3. **[Top artist result row] 认证徽章的勾变成深色** (`compare/s2-artist-event.png`, `src/screens/search-results.tsx:111`)
   - **Evidence**: 蓝色徽章内的浅蓝勾变成接近背景的深色镂空勾。勾线交叠处 x=135.7、y=186 pt 的 RGB 从 120、208、255 变为 20、17、21。
   - **Impact**: 徽章中心从亮色变成暗色，改变了名字旁的局部对比。

4. **[Upcoming event row] 日期数字和场馆说明排得更宽** (`compare/s2-artist-event.png`, `src/features/discovery/catalog-row.tsx:40`, `src/features/discovery/catalog-row.tsx:46`)
   - **Evidence**: 日期方块内数字宽从 16.3 增至 19.7 pt。分隔点两侧空隙加大，场馆名起点从 x=120.3 移至 124.3 pt。整行说明宽从 246.0 增至 255.3 pt。
   - **Impact**: 日期两侧留白缩小，场馆说明的末端更靠近添加按钮，仍完整显示。

5. **[Mixed results list] 歌曲封面多了圆角，更多按钮偏左** (`compare/s2-results-list.png`, `src/screens/search-results.tsx:132`, `src/screens/search-results.tsx:138`)
   - **Evidence**: 第一、三行的方形封面从直角变为圆角，顶边左端比直边向内收约 3 pt，第二行仍是直角。歌曲行的三点按钮中心从约 x=327.3 移至 324.2 pt。首行副标题中艺名起点从 117.7 移至 121.7 pt。
   - **Impact**: 前三张封面的边角不再一致，三点按钮与添加按钮之间更空。

6. **[Artist content tabs] 选中线变长，后续标签略向右移** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile.tsx:135`, `src/screens/artist-profile.tsx:138`)
   - **Evidence**: Music 字宽从 41 增至 44 pt，绿色下划线从 44 增至 46.3 pt。Clips、Events、Merch 的起点依次右移约 2.3、2.3、2.0 pt。
   - **Impact**: 选中项稍宽，整排标签向右延伸。

7. **[Popular tracks list] 视频标识缩小，分隔点两侧更松** (`compare/s3-popular-tracks.png`, `src/features/discovery/artist-sections.tsx:58`)
   - **Evidence**: 第三行视频图标从 12.0 × 10.7 缩至 10.7 × 8.7 pt。Video 后分隔点左边缘从 x=156.7 移到 159.0 pt，后续数字起点从 163.0 移到 168.7 pt。第二行曲名字宽从 141.3 缩至 137.7 pt。
   - **Impact**: 视频标识更轻，副行各段间距更宽，曲目行仍对齐。

COUNTS: H=0 M=7 L=7
