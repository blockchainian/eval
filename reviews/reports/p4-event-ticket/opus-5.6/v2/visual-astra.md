## Coverage
- 逐一对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并检查了 `compare/` 的两张总览和八张原尺寸局部对照图，覆盖全部 16 个组件。
- 两组原图均为 3024 × 1890，视口为 1512 × 945。下文按原图 → 候选图列数值，长度均为 CSS px，坐标从视口左上角起算。按 2× 原图量取边界、间距、圆角、文字墨迹范围、行距和换行，采样实色、阴影与边缘过渡。文字宽高指可见字形，颜色取代表性像素近似值。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏间距接近翻倍，整块内容下移** (`compare/overview-screen-1.png`, `src/app/page.tsx:38`)
   - **Evidence**: 画布同为 `#F3F5F7`，内容中心均在 x=756。内容宽 928 → 980，左边界 x=292 → 266。左栏均宽 330，栏间距 32 → 60，右栏宽 566 → 590。封面和右栏徽章的顶边均从 y=68 移到 88。
   - **Impact**: 两栏向外展开，封面和活动信息之间的空白更大，导航下方也多出一段空白。

2. **[Top navigation] 导航脱离正文左边界，整行对比度升高** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/components/site-header.tsx:18`, `src/features/navigation/components/site-header.tsx:47`)
   - **Evidence**: 星标中心 x=26 → 34。Events、Calendars、Discover 图标起点约为 x=292、381、492 → 82、176、292。整行中心 y=26 → 28。时钟、Create Event、搜索、铃铛起点约为 x=1179、1308、1409、1441 → 1129、1273、1387、1427，头像直径 24 → 32。原图星标、导航项、时钟和图标接近 `#A0A2A4`，候选图多数为 `#5C6168`，Events 和 Create Event 为 `#131517`。日历改为方角横栏样式，铃铛底部的弧线与主体分开。
   - **Impact**: 原图首个导航项与封面左侧对齐，候选图紧靠品牌一侧，右侧控件更分散，Events 明显突出。

3. **[Presented by] 社区标志和订阅控件放大，名称缩小** (`compare/s1-left-column-top.png`, `src/features/community/components/community-card.tsx:15`, `src/features/community/components/subscribe-button.tsx:49`)
   - **Evidence**: 标志边长 32 → 40，标签和名称距栏左侧 44 → 52。名称字宽约 127 → 116，右箭头也随之靠左。订阅圆钮直径 30 → 36，人物加勾变为单个勾。简介行距 21 → 23，前两行分别从 “Join us” 和 “make” 结束改为 “Join” 和 “and”。地球图标距简介末行底部约 16 → 20，颜色由约 `#A0A2A4` 加深到 `#5C6168`。
   - **Impact**: 标志和勾选按钮比社区名称更抢眼，简介末行更长，整个区块更松。

4. **[Hosted By] 分隔线移到标题上方，头像大于原图** (`compare/s1-left-column-bottom.png`, `src/components/ui/section.tsx:13`, `src/features/event/components/hosted-by-section.tsx:11`)
   - **Evidence**: Hosted By 标题顶端与横线的 y 坐标为 593.5、617.5 → 643.5、622。共用的分隔线样式也使 Going 和 About Event 的横线从标题下约 24 移到标题上约 21，此处合并记录。主持人头像直径 24 → 32，两行中心距 38 → 44。姓名距栏左侧 32 → 42，首个姓名字宽约 110 → 101，笔画更细。X 图标中心距右边缘 8 → 18，颜色约为 `#A0A2A4` → `#5C6168`。
   - **Impact**: 标题与列表之间少了横线，头像占比提高，姓名和 X 图标都更靠栏内。

5. **[Going] 头像重叠减少，整排明显变宽** (`compare/s1-left-column-bottom.png`, `src/features/event/components/going-section.tsx:8`)
   - **Evidence**: 同为六张头像，直径 24 → 32，平均水平步距约 14 → 24，整排宽度约 95 → 152。摘要字宽约 223 → 230，笔画较细，颜色约为 `#64676A` → `#5C6168`。
   - **Impact**: 原图紧凑的头像叠放变成更展开的一排，摘要的视觉分量相对减弱。

6. **[Utility links] 多出横线，视口内只见一条链接** (`compare/s1-left-column-bottom.png`, `src/app/page.tsx:70`, `src/features/event/components/contact-host-dialog.tsx:50`)
   - **Evidence**: 原图在摘要之后直接显示 Contact the Host 和 Report Event，文字顶端分别为 y=847.5、876。候选图在 y=902 增加一条宽 330 的横线，视口内仅见 y=923.5 的 Contact the Host。摘要末行到首条链接的净距约 29 → 44，链接由浅灰约 `#A0A2A4` 变成 `#5C6168`，笔画更细。
   - **Impact**: 左栏底部多了一层分隔，原图同时可见的两个操作只剩一个出现在画面中。

7. **[Event title] 标题从两行压成一行** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:27`)
   - **Evidence**: 原图在 November 后换行，Meetup 单独占一行，行距约 55。候选图整行宽约 558。“Ruby SG November” 同一段字宽约 415 → 393，标题整体可见高度约 98 → 42，粗体保留，字面更紧。颜色约为 `#0E1419` → `#131517`。
   - **Impact**: 标题占用的高度大幅减少，时间地点、报名卡和介绍一起上移。

8. **[Registration card] 操作按钮放大，确认信息和底栏层次改变** (`compare/s1-right-column-card.png`, `compare/s1-right-column-title.png`, `src/features/registration/components/registration-card.tsx:66`, `src/features/registration/components/reminder-dialog.tsx:55`)
   - **Evidence**: 卡片同为 `#F8F8FA`，高约 302 → 296，圆角约 12 → 16，原图底边下的浅阴影消失。内容左内距约 20 → 17，头像直径 40 → 44。倒计时从与头像顶边对齐改为垂直居中，浅灰底约 132 × 26 → 白底描边 149 × 30，橙色约 `#E9733A` → `#C85D17`。主标题字宽约 85 → 80，确认行约 520 → 473，邮箱从同色灰字变为近黑。按钮高 30 → 36，日历和邀请按钮宽约 149、135 → 160、146，底色约 `#F0EFF2` → `#EAEAEB`，图文更深。扫码框变成二维码图案，钱包图标宽 14 → 19 并加深色外框，邀请图标从弯箭头改为向上分享。取消链接和下划线加深。底栏分隔线从两侧内缩约 18 变为通栏，线下高度约 80 → 65。底栏标题字宽约 178 → 157，原图两行和箭头均为浅灰约 `#9EA0A2`，候选图标题为 `#131517`，次行和箭头为 `#5C6168`。
   - **Impact**: 原图突出的报名确认文字缩小，按钮、邮箱和底栏成为卡片里更显眼的部分。

9. **[About Event] 小标题放大，与讲者介绍之间多出一段空白** (`compare/s1-right-column-about.png`, `src/features/event/components/about-event.tsx:16`, `src/features/event/components/about-event.tsx:29`, `src/features/event/components/about-event.tsx:38`)
   - **Evidence**: 正文笔画更细、字面更宽，第二段首行宽约 448 → 470，多行正文行距 24 → 26。加粗的演讲标题宽约 355 → 386，其顶端至讲者介绍顶端约 24 → 44。文内链接约 `#696E74` → `#131517`，下划线约 `#E3E5E6` → `#A1A1A1`。末段首行的 “demonstration,” 移到下一行。
   - **Impact**: 原图紧接小标题的介绍变成独立段落，正文换行节奏和链接强调方式都变了。

10. **[Backdrop] 遮罩更暗，背景出现模糊** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:22`)
   - **Evidence**: 同一空白点 (100, 140) 的底色从详情页的 `#F3F5F7` 分别变为 `#CED0D1` 和 `#B6B8B9`。封面纯红区域 (365, 133) 在弹窗下为灰粉色 `#B58285` → 深红色 `#A30D22`。沿 y=180 横穿封面左缘，原图颜色在约 1 内切换，候选图过渡范围约 6。候选样式为 25% 黑色遮罩和 2 的模糊半径。
   - **Impact**: 原图背景褪色但轮廓清楚，候选图的红色仍很浓，导航、标题和正文都虚化了。

11. **[Modal container] 弹窗下移并多出标题栏和关闭按钮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:41`, `src/components/ui/dialog.tsx:48`, `src/features/ticket/components/ticket-dialog.tsx:24`)
   - **Evidence**: 两者水平中心均为 x=756，外框约 340 × 432.5 → 352 × 441，顶边 y=142 → 252.5，中心下移约 115。原图直接显示二维码框，候选图顶部增加 “Ticket QR Code” 和右上角 ×。原图表面带轻微背景色，左侧 (603, 300) 约为 `#F7F0F0`，候选图为纯白。候选图的阴影更短。在 x=640、底边下 60 处，原图仍为 `#C1C3C4`，比遮罩底色 `#CED0D1` 深。候选图该处为 `#B5B7B8`，已接近遮罩底色 `#B6B8B9`。
   - **Impact**: 原图偏上的票券变成视口居中的带标题对话框，遮住了页面的不同区域。

12. **[QR frame] 虚线框由宽矩形变成更小的正方形** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-dialog.tsx:27`)
   - **Evidence**: 二维码均为 200 × 200。外框 284 × 276 → 242 × 242，码到框外缘的水平、垂直距离从 42、38 变为各 21，框距弹窗侧边 28 → 55。原图浅灰虚线每段约 4，候选图约 3，线条更细。码与底色约为 `#131517`、`#FAFAFA` → `#000000`、`#FFFFFF`。
   - **Impact**: 二维码周围的框内留白接近减半，框外两侧空白反而变宽。

13. **[Ticket details] 活动名居中，邮箱由省略变成完整展示** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-dialog.tsx:37`, `src/features/ticket/components/ticket-dialog.tsx:40`)
   - **Evidence**: 活动名从距左边 28 的左对齐改为居中，字宽约 230 → 203。下方通栏密点线变为左右各缩进 20 的短虚线，宽 340 → 312。Name、Email 两列起点距弹窗左边分别为 28、174 → 20、115。标签由近黑约 `#111211` 变为灰色 `#5C6168`，姓名字宽约 78 → 70。原图邮箱可见宽约 134，末尾带省略号，候选图完整显示，宽约 216。
   - **Impact**: 活动名不再和姓名列对齐，票面下方从近似等宽两列变成邮箱占据大部分宽度。

### Low
1. **[Event cover] 封面圆角增大，底部红光变淡** (`compare/s1-left-column-top.png`, `src/features/event/components/event-cover.tsx:14`, `src/features/event/components/event-cover.tsx:25`)
   - **Evidence**: 外框均为 330 × 330。圆角按红色边缘估算约 12 → 16，候选图外沿多了一圈浅灰描边。底边中点下方 8 处约为 `#F2CDD0` → `#F1E5E8`，左边中点向外 8 处约为 `#F2D9DD` → `#F1E5E8`。
   - **Impact**: 原图底部明显强于侧边的粉红光晕变得更浅、更均匀。

2. **[Featured badge] 地区图标和底板更圆，前缀加深** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:12`)
   - **Evidence**: 徽章约 192 × 28 → 203 × 28，浅灰底约 `#ECEEF0` → `#EEEDF1`，两端从小圆角变为半圆。绿色圆角方标变为圆标。前缀和箭头从约 `#999C9D` 加深到 `#5C6168`，Singapore 字宽约 62 → 67，笔画较细。
   - **Impact**: 标签更长，地区名与前缀的明暗差别减小。

3. **[Schedule & venue rows] 图块描边加深，日期和时间字距较松** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:35`, `src/features/event/components/event-summary.tsx:57`)
   - **Evidence**: 两个图块均为 40 × 40，顶边间距 58 → 60。边框约 `#E4E6E7` → `#D4D4D4`。月份栏略矮，日期数字字宽约 16 → 18.5，定位针宽约 17 → 15。日期和时间字宽约 191、174 → 202、181，笔画较细。次行颜色约 `#64676A` → `#5C6168`，场地外链箭头从约 `#ABAEB0` 加深到 `#5C6168`。
   - **Impact**: 两行结构相同，候选图的边框和外链箭头更显眼，文字横向占用更多空间。

COUNTS: H=0 M=13 L=3
