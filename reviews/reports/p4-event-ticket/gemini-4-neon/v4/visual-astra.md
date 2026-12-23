## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，查看了 `compare/overview-screen-1.png`、`compare/overview-screen-2.png`，并核对了 8 张原分辨率局部对比图。
- 两屏均为 1512 × 945，DPR 2。按原图测量边界、间距、圆角、文字和图标的可见范围，取样底色、笔画、阴影和遮罩边缘。下文均为参考图 → 候选图，长度单位为 CSS px，字宽、字高指可见笔画范围，颜色和圆角取近似值。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏起点下移，栏间距变宽** (`compare/overview-screen-1.png`, `src/app/page.tsx:30`)
   - **Evidence**: 画布同为 #F3F5F7，内容都水平居中。两栏顶部 y 从 68 变为 89。内容宽 928 → 932，左栏宽均为 330，栏间距 32 → 40，右栏宽 566 → 562。左右栏起点 x 分别为 292 → 290、654 → 660。
   - **Impact**: 导航下方多出一段留白，两栏也分得更开。

2. **[Top navigation] 导航项靠向标志，右侧控件内收** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/top-nav-bar.tsx:15`)
   - **Evidence**: 星标中心 x 从 26 移到 78，轮廓从内凹弧线变为直边。Events、Calendars、Discover 图标起点 x 从 292、381、491.5 移到 126.5、213、319.5。票形图标 16 × 14 → 13 × 10，日历和指南针宽约 15 → 12–13，日历内部格线消失。三项文字宽 43/65.5/56 → 40.5/62/53.5。星标和 Events 从约 #A0A0A2 变为 #131517，其余导航项、时钟、搜索和铃铛从浅灰变为 #5C6168。时钟、Create Event、搜索、铃铛起点 x 分别从 1178.5/1308/1408.5/1441 变为 1099/1231/1341/1385.5，Create Event 字宽 83.5 → 79。头像直径 24 → 32，右边距 16 → 60。整排中心 y 从 26 移到 28，底部新增横线。
   - **Impact**: 导航项不再对齐封面左边，Events 明显突出，右侧头像更大，控件离屏幕边缘更远。

3. **[Presented by] 平铺的社区信息变成带边框的卡片** (`compare/s1-left-column-top.png`, `src/features/event-detail/presented-by-section.tsx:18`, `src/features/event-detail/subscription-toggle-button.tsx:61`)
   - **Evidence**: 新增 330 × 187 的浅色圆角卡片，内容从齐左变为内缩约 17。红色标志 32 → 38，细节较模糊。小标签字宽 73 → 68，社区名 127 → 115.5，右侧箭头加深。订阅控件从人形加勾变为单个勾，圆底多了描边。简介首行从以 “Join us” 结尾变为在 “Singapore.” 后换行，末行从 “new friends.” 扩至 “and make new friends.”。地球图标相对栏左边的缩进约 0.5 → 23.5，距简介末行 16 → 22.5，颜色约 #9C9FA0 → #5C6168。
   - **Impact**: 社区区块更厚，文字行宽缩短，订阅图标的轮廓也不同。

4. **[Hosted By] 分隔线移到标题上方，主持人列表更紧** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/hosted-by-section.tsx:12`)
   - **Evidence**: 横线从标题顶部下方 24 移到上方 21.5。标题字宽 67 → 62.5，标题顶部到首个头像的距离 40.5 → 27.5，两头像中心间距约 38 → 36。头像均约 24，候选图多一圈灰边。姓名笔画更细，首行字宽 110 → 100.5。X 图标距栏右边 2 → 8，颜色约 #9C9FA0 → #5C6168。
   - **Impact**: 标题和名单之间少了分隔，姓名更小，右侧 X 更醒目。

5. **[Going] 头像堆叠变宽，分隔线移到标题上方** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/going-section.tsx:12`)
   - **Evidence**: 横线从标题顶部下方 24.5 移到上方 21。标题到头像顶部 41.5 → 27。六个头像直径约 24 → 28，整排宽约 95.5 → 128，重叠减少。标题字宽 58 → 55，摘要字宽 223.5 → 213.5，笔画更细。
   - **Impact**: 头像占据更多横向空间，人数和摘要的文字相对显小。

6. **[Utility links] 链接上方多出横线，文字加深** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-utility-links.tsx:10`, `src/features/event-detail/contact-host-dialog.tsx:62`)
   - **Evidence**: 新增一条 330 宽的分隔线。摘要底部到 Contact the Host 顶部的空隙从 29 增至 48.5，链接字宽 111.5 → 104，颜色约 #9EA0A2 → #5C6168。
   - **Impact**: 链接区和参会摘要分得更开。参考图中两条链接均可见，候选图在视口内只看得到 Contact the Host。

7. **[Event title] 双行标题缩成一行** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:46`)
   - **Evidence**: 参考图的 Meetup 单独成行，候选图整句排在一行。相同的 “Ruby SG November” 宽约 415.5 → 375，高 43.5 → 40，字形更紧，笔画相对更粗。徽章底到标题首行的空隙约 18.5 → 24。整个标题的可见高度 98.5 → 40。
   - **Impact**: 标题占用的纵向空间少了近一行，日期、场地和注册卡片随之上移。

8. **[Registration card] 按钮放大，确认信息和底栏的强调关系改变** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:48`, `src/features/registration/reminder-settings-dialog.tsx:98`)
   - **Evidence**: 卡片高度约 300 → 310，圆角约 12 → 16，浅阴影变成细描边。头像直径 40 → 42，多了灰圈。倒计时从与头像顶端对齐改为垂直居中，约 132 × 26 → 144 × 30，浅灰底变白底描边，橙色约 #DD753B → #C85D17。标题距卡顶 76 → 84，笔画较细。确认行宽 519.5 → 472.5，邮箱从灰色变为近黑。按钮高 30 → 36，文字和图标从灰色变为近黑，二维码图案改变，钱包图标加大且多了深色外框，邀请箭头从右弯箭头变为向上分享图标。取消行宽约 460 → 439，取消链接及下划线加深。底栏分隔线从两侧各缩进约 18 变为通栏，底栏高约 81 → 66。标题和摘要字宽 177 → 147.5、221 → 193.5，原来均约 #9EA0A2，现分别为 #131517、#5C6168，右箭头也变深。
   - **Impact**: 参考图中较淡的操作和准备提示变得抢眼，确认文字缩小，底栏更紧凑。

9. **[About Event] 标题分隔线换位，小标题与正文脱开** (`compare/s1-right-column-about.png`, `src/features/event-detail/event-about-section.tsx:12`)
   - **Evidence**: 分隔线从标题顶部下方 24 移到上方 29.5。标题字宽 80 → 75，标题顶部到问候语顶部 45 → 34.5。正文笔画较细，介绍句宽约 448 → 440。小标题宽约 355 → 361.5，其顶部到下一行正文顶部 24.5 → 39。链接由灰蓝色约 #696E74 变成与正文相同的 #131517，下划线约 #E3E5E6 → #A1A1A1。
   - **Impact**: 标题和正文之间少了横线，小标题下方多出明显空白，链接主要靠深色下划线区分。

10. **[Backdrop] 背景压暗且明显模糊** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白画布同为 #F3F5F7，叠加遮罩后分别为 #CED0D1、#B6B8B9，RGB 通道值分别降低约 15% 和 25%。封面纯红区域约 #B58285 → #A30D22。沿 y=230 横穿封面左边缘，灰色到红色的过渡宽度约 1 → 8，背景文字也被虚化。
   - **Impact**: 参考图能清楚辨认底页文字，候选图背景更暗、红色更浓，文字轮廓变糊。

11. **[Modal container] 弹窗垂直居中，右上角多了关闭按钮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/ticket-pass/ticket-pass-dialog.tsx:44`)
   - **Evidence**: 水平中心均在 x=756，顶部 y 从 142 移到 272.5，尺寸约 340 × 432.5 → 344 × 401.5，圆角约 16 → 22。参考图表面接近 #F8F8F8，左上透出浅粉色 #F6EFEF，候选图为纯白，边缘有细描边。底边下方 50、x=630 处的阴影与各自背景相比，红通道分别低 13 和 2，候选图的阴影范围较短。右上角新增约 10 × 9.5 的叉号。
   - **Impact**: 票券从屏幕上半部移到正中，整体更矮、更白，右上角多出明显控件。

12. **[QR frame] 虚线框缩小，二维码周围留白大幅收窄** (`compare/s2-modal.png`, `src/features/ticket-pass/ticket-pass-dialog.tsx:65`)
   - **Evidence**: 外框约 284 × 276 → 244 × 244，距弹窗左右边缘 28 → 50。虚线较细且颜色更深，约 #E7E7E7 → #DDDDDE。二维码约 200 × 200 → 210 × 210，至框外缘的水平留白 42 → 17，垂直留白 38 → 17。参考图码角方正，候选图外角被裁圆。
   - **Impact**: 外框由略宽的矩形变为正方形，二维码几乎填满框内空间。

13. **[Ticket details] 活动名改为居中，票面文字缩小** (`compare/s2-modal.png`, `src/features/ticket-pass/ticket-pass-dialog.tsx:78`)
   - **Evidence**: 活动名原与 Name 左对齐，现居中，字形范围约 230 × 17 → 190 × 14。通栏点线改为两端各缩进 20 的短虚线。Name 和 Email 两列相对弹窗左边的起点约 28/174 → 20/180。标签从近黑变为 #5C6168，Name 宽 34 → 29.5。值的字重减轻，姓名约 77.5 × 13 → 65 × 10.5，邮箱在省略号前从显示到 “mobbi” 变为显示到 “mobbin+1”。
   - **Impact**: 活动名不再与左列形成一条直线，持票人信息更小，邮箱截断位置也不同。

### Low
1. **[Event cover] 红色光晕变淡，圆角略大** (`compare/s1-left-column-top.png`, `src/features/event-detail/event-cover.tsx:19`)
   - **Evidence**: 外框均为 330 见方，圆角约 12 → 16。候选图多了细边，红色图面约 330 → 328。距底边下方 10、距左边 155 处约 #F2CFD4 → #F2F1F3，距左边外侧 10、距顶部 160 处约 #F1DCE1 → #F3EFF2。
   - **Impact**: 封面边缘更圆，底边和两侧的粉红色光晕几乎消失。

2. **[Featured badge] 浅灰圆角标签变成描边胶囊** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:24`)
   - **Evidence**: 高度均约 28，宽约 193 → 202。底色约 #ECEEF0 → #F8F8FA，新增细描边，两端变为半圆。绿色图标从 18 的圆角方块变为直径 16 的圆形。Featured in 和右箭头从约 #999C9D 加深到 #5C6168，Singapore 仍为深色。
   - **Impact**: 徽章更像一个独立按钮，地区名与前缀的明暗差缩小。

3. **[Schedule & venue rows] 图块变白，两行信息排得更密** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:51`)
   - **Evidence**: 两个 40 见方的图块从接近画布色变为白底，日历数字约 #646768 → #131517。定位图标约 17 × 19 → 14 × 17，外链箭头约 #ABAEB0 → #5C6168。图块间的空隙 18 → 13，文字距图块右边约 16.5 → 14.5。两组主副行顶部间距均从约 24 缩至 20，时间字宽 173.5 → 167.5，地点副行字宽 64.5 → 61.5。
   - **Impact**: 图块在浅灰画布上更突出，日期和地址的行间留白减少。

COUNTS: H=0 M=13 L=3
