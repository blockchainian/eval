三屏的主要结构和素材基本匹配，但轮播封面裁切、首页卡片比例、底部渐变及艺人页纵向布局存在明显视觉偏差。候选截图右上角另有蓝色齿轮遮挡相机和 Cancel，未在候选源码中找到对应实现，因此未将其归为代码缺陷。

Full review comments:

- [P2] 提前底部导航栏的渐变起点并还原四个图标的轮廓 — src/app/(tabs)/_layout.tsx:11-17
  三屏的底部遮罩都开始得太晚。首页在 y=750 pt、x=80 pt 处，参考已渐暗至 `#4B3D0B`，候选仍为 `#8F7204`，导致彩色卡片和列表内容直接延伸到导航图标附近。应将渐变向上延伸，而非仅覆盖导航栏自身。另需还原 Home 的无烟囱轮廓、Search 的较细描边和 Your Library 的三条书脊造型；候选 Home 和 Library 图标高度分别约 18、17.7 pt，参考约 20.7、20 pt，Library 标签也由 59 pt 加宽至 64 pt。证据见 `s1-browse-all-tabs.png`、`s2-results-list.png` 和 `s3-popular-tracks.png`。

- [P2] 缩小 Featuring Laufey 轮播卡片以完整显示第三张封面 — src/features/search-results/featuring-carousel.tsx:62-73
  `s2-featuring.png` 中，参考首张封面约 113×113 pt，候选约 127×127 pt，放大约 12%；第三张封面起点由 x≈274 pt 移至 x≈296 pt，右侧约 31 pt 被截断，标题换行和省略位置也随之改变。候选还增加了明显的封面圆角，首张标题宽度由约 79 pt 增至 86 pt。应同步缩小卡片和封面、调整间距及标题字重，使三张封面在首屏完整呈现；这也能消除封面过高造成的后续列表下移。

- [P2] 收紧艺人操作栏与内容标签之间的垂直间距 — src/features/artist-profile/artist-action-bar.tsx:269-279
  `s3-actions-tabs.png` 中，播放按钮底边到 Music 字形顶部的空白由参考的约 15 pt 增至约 34 pt；Music 下划线也从 y=438 pt 移至 y≈463 pt，使 Popular 和曲目列表整体下移。应减少 `tabsRow` 上边距及标签按钮产生的额外留白，并减轻 Clips、Events、Merch 的字重，恢复参考中选中与未选中标签的层级。

- [P2] 减弱艺人头图遮罩并上移返回图标与展示标题 — src/features/artist-profile/artist-hero-header.tsx:32-36
  `s3-hero-header.png` 中，候选头图容器高 326 pt，参考约 318 pt，且遮罩过早压暗人物面部：对应脸颊区域的平均颜色由约 `#AB7D63` 降至 `#745646`。返回箭头中心从 y≈68 pt 移至 85 pt，字形由约 8.3×15.3 pt 增至 10.7×18 pt，描边也更粗；Laufey 标题顶部由 y≈263 pt 降至 272 pt，字形高度由约 44 pt 缩至 40 pt。应缩短头图、减弱渐变，分别校准返回按钮的顶部偏移和标题字号、底部定位。

- [P2] 还原搜索结果页输入框尺寸和筛选胶囊的明暗层级 — src/features/search-results/search-header.tsx:153-161
  `s2-header-chips.png` 中，搜索框由参考的约 307×32 pt 变为 298×36 pt，清除按钮随之左移约 10 pt，输入框与胶囊之间的间隔由 16 pt 缩至 10 pt。未选中胶囊实际为 `#2A272B`，明显暗于参考的 `#403E41`，与 `#211E21` 面板的区分不足；标签更粗、胶囊更窄，Profiles 起点提前约 7 pt。应恢复输入框尺寸、上下间距、胶囊背景和文字内边距，并将面板下沿从 y=157 pt 调回约 155 pt。

- [P2] 缩小首条艺人结果头像并恢复认证徽章和关注按钮比例 — src/features/search-results/top-artist-row.tsx:78-86
  `s2-artist-event.png` 中，头像由参考的 48×48 pt 放大至 54×54 pt，导致姓名和副标题右移约 6 pt，并增加后续内容的垂直偏移。姓名字重偏重，认证徽章由约 11×11 pt 放大至 14×14 pt，浅色对勾变为深色镂空；Follow 由约 72×34 pt 变为 80×32 pt。应恢复头像尺寸、徽章尺寸与对勾颜色，并为该行校准关注按钮的宽高。

- [P2] 减小 Start browsing 插图缩放并还原网格间距 — src/features/search-home/search-home-screen.tsx:160-165
  `s1-start-browsing.png` 中，Music 和 Podcasts 的对应画面局部放大约 1.65 倍，人物和封面文字被额外裁掉，Live Events 也只剩部分人物。插图倾角约 22° 而非参考的约 25°。候选卡片约 175×64 pt，列、行间距均为 12 pt，参考约 173×66 pt、15–16 pt 间距；标签左边距也由约 8 pt 增至 12 pt。应缩小并重新定位插图，同时恢复网格间距、卡片高度和标签内边距。

- [P2] 恢复 Discover 竖卡比例、列间距和底部遮罩强度 — src/features/search-home/discover-card-row.tsx:48-56
  `s1-discover.png` 中，参考卡片约 110×191 pt、间距 16 pt，候选约 114×183 pt、间距 10 pt，画面变宽变短，人物和背景裁切也随之改变。候选首卡底部同等相对区域的平均颜色约 `#181412`，参考约 `#483C33`，暗部细节明显损失；标签左边距少约 2 pt，首张文字宽度也由约 77 pt 增至 84 pt。应调整宽高比与间距、减弱底部黑色渐变并校准标签位置和字形宽度。

- [P2] 扩宽 Browse all 标题区域并缩小年度封面插图 — src/features/search-home/browse-category-grid.tsx:104-115
  `s1-browse-all-tabs.png` 中，参考的 `2025 in Music` 完整显示在一行，候选因标题宽度受限拆成两行；标题左边距也增加约 4 pt。年度插图明显放大并向左侵入，例如 y=745 pt 处，左卡插图边缘由 x≈140 pt 移至约 119 pt，数字和图案裁切更多。应为高卡调整标题可用宽度及插图尺寸、位置，让 Music 保持单行而 Podcasts 仍按参考换行。

- [P2] 校准艺人操作栏的预览框、关注按钮与播放控件 — src/features/artist-profile/artist-action-bar.tsx:217-226
  `s3-actions-tabs.png` 中，预览框由 32×40 pt 增至 34×42 pt，图片贴近边框，缺少参考的约 2 pt 内间隔；Follow 左边缘由 x=72 pt 移至 64 pt，宽度增至 80 pt，更多按钮由白色变为 `#B3B3B3`。随机播放图标由约 23×20 pt 缩至 18×14 pt，并左移约 8 pt；播放圆由实测 48 pt 放大至 52 pt，三角形也更大，整行中心下移约 6 pt。应恢复预览框嵌套尺寸、左右控件间距和图标比例，并略收紧听众数字的字距。

- [P2] 放大首页搜索图标并恢复搜索入口的高度与文字位置 — src/features/search-home/search-home-screen.tsx:146-152
  `s1-header-search.png` 中，放大镜实际轮廓仅 16×16 pt，参考约 21×21 pt，缩小约四分之一；占位文字起点由 x≈65 pt 移至约 61 pt，字重更粗，文字和图标也由黑色变为 `#121212`。白色搜索条顶部由 y=127 pt 移至 131 pt，高度由 48 pt 缩至 46 pt。应按实际图标轮廓调整尺寸和间距，并恢复搜索条高度、位置及占位文字样式。

- [P3] 统一还原首页分区标题的字号和上下留白 — src/features/search-home/search-home-screen.tsx:298-306
  首页三个分区共用的标题样式均偏小，且上方留白过多。`s1-start-browsing.png` 和 `s1-discover.png` 中，Start browsing 字形宽度由约 131 pt 缩至 122 pt，Discover something new 由约 217 pt 缩至 204 pt；前一区块底边到标题的距离普遍由约 20 pt 增至 25–26 pt，而 Discover 标题到卡片的空白又减少约 5 pt。应统一调整 `section` 和 `sectionTitle`，恢复约 20 pt 的标题尺度及参考的分区节奏。

- [P3] 收紧首页头像与 Search 标题间距并减轻头像字重 — src/features/search-home/search-home-screen.tsx:248-253
  `s1-header-search.png` 中，Search 字形起点由 x≈57 pt 移至 61 pt，标题宽度由约 71 pt 增至 74 pt，头像和标题整体下移约 2 pt。头像内的 A 也从参考的较细字形变成粗体。应将头像与标题的间距从 12 pt 收紧至约 8 pt，并校准顶部留白、标题字距及头像字重。

- [P3] 还原活动日历的底色、日期字形和行内控件间距 — src/components/ui/event-calendar-badge.tsx:22-33
  `s2-artist-event.png` 中，日历底色为 `#242126`，参考为 `#211E21`，圆角也由约 4 pt 增至 6 pt；Dec 和 12 的字形宽度分别由约 17、16 pt 增至 19、21 pt，日期明显更粗。活动名称同样偏粗，副标题宽约 255 pt，参考约 246 pt；右侧加号圆环由约 16 pt 增至 18 pt，中心左移约 3 pt。应恢复日历样式、文字层级和右侧按钮尺寸，并将活动行自身的上下内边距从 10 pt 收紧至约 8 pt。

- [P3] 校准混合结果列表的封面圆角、字重与操作图标对齐 — src/features/search-results/search-result-row.tsx:130-135
  `s2-results-list.png` 中，前三张参考封面接近直角，候选统一使用明显的 4 pt 圆角；标题偏粗，副标题字距偏宽，例如首行副标题宽度由约 79 pt 增至 83 pt。歌曲更多按钮中心由 x≈327 pt 移至 321 pt，加号中心由约 368 pt 移至 365 pt，圆环直径由约 16 pt 增至 18 pt。应区分封面的圆角处理，调整文字样式和右侧操作区的可见图标位置，保留现有 64 pt 行高。

- [P3] 校准 Popular 曲目行的排名列、文字间距与更多图标 — src/features/artist-profile/artist-track-row.tsx:116-128
  `s3-popular-tracks.png` 中，候选排名数字偏左约 2 pt，封面和曲名却分别由 x=42、103 pt 移至 46、107 pt。曲名偏粗，首行标题与播放量的可见间隔由约 13 pt 缩至 10 pt，播放量宽度由约 72 pt 增至 79 pt；第三行视频图标高度由约 11 pt 缩至 8 pt。右侧更多图标由约 18 pt 缩至 15 pt，右移约 6 pt，颜色也由约 `#878787` 提亮至 `#B3B3B3`。应居中排名、收窄排名列并调整文字和图标样式，另将 Popular 标题至首张封面的间距缩短约 4 pt。
