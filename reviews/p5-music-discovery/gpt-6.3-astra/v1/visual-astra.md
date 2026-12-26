三屏的主要布局接近参考，但首页封面过度裁切、底栏图标及渐隐、歌手操作行和播放量排版仍有明显差异。三张候选截图还共同出现了参考没有的 52×52 pt 蓝色齿轮浮层，遮住首页相机及结果页 Cancel；源码中未发现该浮层的实现，因此未将其归为候选代码缺陷。

Full review comments:

- [P2] 恢复 Start browsing 四张卡片的封面取景比例 — src/screens/search-home.tsx:17-17
  对照 `s1-start-browsing.png`，四张倾斜封面的内部图案均被放大约 40%。例如 Podcasts 封面中圆形字母的宽度从参考的约 7 pt 增至 10.3 pt，Music 和 Live Events 的人物面部被右边缘大幅裁掉，Audiobooks 也少显示了部分插画。应调整 `compactTile.art` 的取景范围，在保留倾角和卡片边界的同时恢复完整构图。此外，分区标题宽约 127.7 pt，参考为 131 pt；Music 和 Podcasts 标签分别宽约 2 和 2.7 pt。

- [P2] 恢复 Browse all 年度封面的完整数字构图 — src/screens/search-home.tsx:18-18
  对照 `s1-browse-all-tabs.png`，两张年度卡片的倾斜封面均放大约 65%，导致参考中可辨认的连续数字及右侧条纹只剩局部。以左卡数字 0 的内孔为例，参考宽约 7.7 pt，候选约 12.7 pt，中心还向右上方偏移约 8、19 pt。应重新调整 `largeTile.art` 的缩放和定位。左卡标题也从参考的 100 pt 增宽至 103.3 pt，右卡第二行增宽约 2.4 pt。

- [P2] 还原底部导航的图标轮廓、标签间距和渐隐效果 — src/app/(tabs)/_layout.tsx:20-28
  三屏共用的底栏与 `s1-browse-all-tabs.png` 不符：Home 多出烟囱和实心门，Search 缺少镜片内的白色圆点，Your Library 从三条简洁书脊变成带细节的书本，宽度由 20.3 pt 增至 23.3 pt。四个标签整体上移约 4.3 pt，压缩了图文间距。渐隐也未匹配参考：在歌手页 y=770 pt 处，第五首歌的标题亮部约为 `#4C4A4D`，参考为 `#393939`，且底栏背景为 `#141115` 而非该页的 `#111111`。应匹配各图标轮廓、下调标签并按页面校准渐变。

- [P2] 放大歌手操作行的随机播放图标并恢复白色更多按钮 — src/screens/artist-profile.tsx:61-66
  对照 `s3-actions-tabs.png`，随机播放图标的可见轮廓仅约 20×15.7 pt，参考为 22.7×20 pt；候选的交叉线更细，箭头由空心折线变成实心三角。旁边的更多按钮也由参考的白色变成 `#AAAAAA`，削弱了操作层级。应匹配参考的随机播放轮廓，并为歌手操作行单独设置白色圆点。

- [P2] 收紧 Popular 播放量排版并恢复视频和更多图标的层级 — src/screens/artist-profile.tsx:89-97
  对照 `s3-popular-tracks.png`，播放量数字明显偏宽：第二行从参考的 64.7 pt 增至 74.3 pt，第三行含 Video 的副标题从 129.3 pt 增至 140.7 pt。第三行视频图标仅约 10.7×8.3 pt，参考为 12×10.7 pt，分隔点与数字之间也额外留白。各行更多按钮则从约 `#7F7F7F` 提亮至 `#AAAAAA`。应校准数字字体和字距、视频前缀间距及列表专用的圆点颜色。

- [P3] 校准 Discover 分区标题与首张卡片的文字宽度 — src/screens/search-home.tsx:167-167
  对照 `s1-discover.png`，分区标题的可见宽度约 214 pt，参考为 216.7 pt；首张卡片的 `Music for you` 标签则从参考的约 77.3 pt 增至 80.7 pt，使文字右侧留白减少。应分别校准标题和卡片标签的字体度量，保留现有三列卡片构图。

- [P3] 恢复搜索结果艺人认证勾的浅色前景和关注按钮高度 — src/screens/search-results.tsx:30-37
  对照 `s2-artist-event.png`，蓝色认证徽章内部的勾在候选中透出 `#141115` 深色背景，参考则为浅蓝色亮勾，实测亮部达到 `#9DECFF`。同时该行 Follow 外框仅高 32 pt，参考约 34 pt。应使用带独立浅色勾的徽章，并为搜索结果行设置对应的按钮高度，避免改变歌手页的 32 pt 按钮。

- [P3] 恢复活动行圆形添加图标的加号比例与笔画 — src/components/library.tsx:49-53
  对照 `s2-artist-event.png`，候选圆形添加图标内部的加号横臂仅宽约 7 pt，参考约 9.3 pt，外圈和十字笔画也更细，圆内留白因此增大。应调整 `SaveButton` 的图标轮廓和笔重；同一图标差异也出现在下方混合结果列表中。

- [P3] 校准 Featuring Laufey 的标题字距和歌单截断位置 — src/screens/search-results.tsx:177-181
  对照 `s2-featuring.png`，分区标题从参考的 148.7 pt 收窄至 144.3 pt，而 `This Is Laufey` 标签从 79.7 pt 增宽至 83.3 pt。第三张歌单的第二行因此提前截断为 `presents Best P…`，参考仍能显示 `presents Best Po…`。应调整标题和歌单文字的字体度量及可用宽度，使两行截断位置一致。

- [P3] 对齐混合搜索结果的封面边角和更多按钮位置 — src/screens/search-results.tsx:63-72
  对照 `s2-results-list.png`，参考前三行封面呈直角，候选额外裁圆，尤其 `Lover Girl` 左上角首行可见图像向内缩约 3 pt。歌曲行的更多按钮中心也从参考的 x≈327.3 pt 移至 x≈324.2 pt，且圆点由约 `#B5B2B5` 变暗为 `#AAAAAA`。应按结果类型匹配封面边角，并将歌曲更多按钮向右移约 3 pt、恢复其灰度。

- [P3] 匹配歌手大标题的字形及末尾 y 的笔画轮廓 — src/screens/artist-profile.tsx:202-202
  对照 `s3-hero-header.png`，候选的 Laufey 虽然整体宽度接近参考，但末尾 y 使用了向左回钩的粗弧形下伸笔画，参考为斜直收尾。在 y=300 pt 处，该笔画的水平覆盖宽度约 15.3 pt，参考仅 8.7 pt；中间 u 和 f 的位置也向右偏约 2–3 pt。应选用更接近参考的展示字体和字距，而不是整体缩放标题。
