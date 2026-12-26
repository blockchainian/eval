三屏整体布局接近参考图，但分类封面裁切、轮播文字截断、艺人操作图标和播放量排版仍有明显差异。三张实现截图右上角还均存在直径约 52 pt 的蓝色齿轮浮层，遮住了首页相机和结果页 Cancel；未在候选源码中找到其来源，因此未将该遮挡归为候选代码缺陷。

Full review comments:

- [P2] 缩小 Start browsing 卡片中的倾斜封面，恢复主体构图 — src/features/discover/browse-tile.tsx:35-39
  四张分类卡片的封面均被明显放大并过度裁切。原图中 Music 能看到人物面部，Podcasts 能看到主持人及节目名称，Live Events 能看到演唱者；实现中这些主体大部分或全部消失。以 Live Events 为例，麦克风头部从原图约 x=349 pt 移至 x=366 pt。应调整 `BrowseTile` 的封面缩放和裁切位置，而不是将现有图片直接填满 68 pt 的旋转方框。

- [P2] 恢复 Browse all 年度卡片的 2025 图案及条纹构图 — src/features/discover/browse-tile.tsx:8-14
  两张年度卡片右下角的数字和条纹没有按参考图呈现。以左卡为例，原图数字 0 的内孔约宽 8 pt、中心位于 y=729 pt，实现约宽 14 pt、中心位于 y=712 pt；完整的斜排 2025 变成局部数字，右侧条纹也大幅减少。应为 `regular` 卡片单独校准封面尺寸和锚点，恢复原图的数字排列及可见面积。

- [P2] 收紧 Featuring Laufey 卡片标题排版，匹配参考截断位置 — src/features/search-results/components/featuring-carousel.tsx:63-66
  轮播标题的字形明显偏宽。`This Is Laufey` 的文字宽度由原图约 80 pt 增至 88 pt，`Laufey Radio` 由约 77 pt 增至 82 pt；第三张卡片第二行因此从原图的 `presents Best Po…` 提前截断为 `presents Best…`。应调整卡片标题的字体度量和字距，使相同宽度内的两行文字与参考图一致。

- [P2] 校准艺人操作行的播放、随机播放图标及预览缩略图 — src/features/artist-profile/playback-controls.tsx:42-48
  播放按钮中的黑色三角形从原图约 14.7×16.7 pt 缩至 12×14.7 pt，而随机播放图标高度从约 20 pt 增至 24 pt，左右图标的视觉比例相反。左侧预览图也直接贴到了边框，缺少原图约 2 pt 的深色内间距；Follow 按钮宽度由约 72 pt 增至 76 pt，连带将更多操作图标右移约 3 pt。应分别校准图标尺寸、预览内边距及按钮宽度。

- [P2] 恢复 Popular 列表播放量的紧凑排版和更多按钮的弱化色 — src/features/artist-profile/track-play-count.tsx:27-32
  播放量文字横向占用明显偏大：第二行从原图约 65 pt 增至 76 pt，第三行含 Video 前缀的整行从约 129 pt 增至 144 pt。右侧更多操作圆点也由原图约 `#828282` 提亮至 `#B3B3B3`，削弱了标题、播放量和操作按钮之间的层次。应校准 `TrackPlayCount` 的数字字体度量及字距，并为热门歌曲行指定参考图中的较暗图标色。

- [P3] 减轻底部导航栏渐变对上方内容的遮暗 — src/app/(tabs)/_layout.tsx:18-25
  三屏共用的底部渐变过早、过强地压暗了列表封面。第二屏播放列表封面在 x=17–63 pt、y=732–736 pt 范围内的平均颜色由原图 `#B4B1AD` 降至 `#83807E`；第三屏第四首歌曲封面在 y=729–733 pt 的对应区域也从 `#565E48` 降至 `#434939`。应调整 `TabBarFade` 的透明度曲线，使导航图标上方仍保留参考图中的封面细节。

- [P3] 减轻艺人头图中 Laufey 标题的字重并收窄字形 — src/theme/tokens.ts:37-40
  头图构图和标题左边缘基本一致，但实现中的 Laufey 明显更粗，尤其是字母 L、u 和 y。相同起点下，标题可见宽度从原图约 142 pt 增至 151 pt，白色字形覆盖面积也增加约 21%。应降低 `heroTitle` 的字重并重新校准字距，恢复原图的标题轮廓。

- [P3] 收窄艺人内容标签的选中项及下划线 — src/features/artist-profile/artist-tabs.tsx:44-55
  Music 的选中下划线从参考图的 44 pt 增至约 47.3 pt，后续 Clips、Events、Merch 的左边缘分别向右偏移约 3.3、4.7、5.4 pt。应收紧选中标签的文字宽度及各标签的横向占位，避免偏差沿整行累积。

- [P3] 调整搜索结果首位艺人的 Follow 胶囊比例 — src/components/ui/pill-button.tsx:51-56
  第二屏 Follow 按钮右边缘与参考图对齐，但外框由原图约 72.3×34 pt 变为 76×32 pt，左边缘从 x=305 pt 移至 x=301 pt，整体显得更宽扁。应为搜索结果中的描边按钮校准高度和水平内边距，保留参考图的胶囊比例。

- [P3] 收紧活动行日期数字与场馆副标题的排版 — src/components/catalog/event-row.tsx:52-58
  日历中的 12 比参考图更宽，可见宽度由约 16.3 pt 增至 18.3 pt；活动副标题的分隔点两侧也留白过多，使 Madison 的起点从约 x=120 pt 移至 x=124 pt，整行末尾从约 x=323 pt 延伸到 x=333 pt。应校准日期数字的字体度量及副标题分隔符间距。

- [P3] 减小混合结果中歌曲封面的圆角并收紧副标题间距 — src/features/search-results/components/search-result-row.tsx:32-35
  From The Start 和 Lover Girl 的封面在实现中出现约 4 pt 的明显圆角，而原图对应边角接近直角；歌曲副标题中的分隔点两侧也更疏，首行 `Song • Laufey` 的可见宽度从约 79 pt 增至 84 pt。应恢复这些封面的参考裁切轮廓，并减少副标题分隔符两侧的留白。

- [P3] 收紧 Discover something new 卡片的底部标签 — src/features/discover/discover-card-button.tsx:44-48
  三张卡片的图片和底部明暗基本吻合，但第一张 `Music for you` 的文字宽度从原图约 77 pt 增至 84 pt，右侧留白相应减少；第三张 `#sad girl` 也宽约 2 pt。应调整 `styles.label` 的字距和字体度量，使底部标签保持参考图中的紧凑程度。

- [P3] 校准搜索结果页输入框和筛选胶囊的横向尺寸 — src/features/search-results/components/search-input-bar.tsx:88-96
  输入框宽度从参考图约 307.3 pt 缩至 305.3 pt，清除图标随之左移约 2 pt。筛选胶囊的宽度偏差则逐项累积，Profiles 的左边缘从 x=345.7 pt 移至 x=348.7 pt，使右侧露出的标签文字更少。应微调输入框与取消按钮的宽度分配，并收紧筛选按钮文字占位。
