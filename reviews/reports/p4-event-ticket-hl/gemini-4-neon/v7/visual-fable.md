## Coverage
- 对比了 `reference/` 和 `rendered/` 的两张全屏截图，并逐张看了 `compare/` 下的 10 张对比图：两张 overview、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 在 3024×1890 原图上测量，数值都换算成 CSS px，写法统一为“参考 → 候选”。测量内容：画布色、两栏的 x 范围和起始 y、每行文字和图标的包围盒、文字取色、卡片、按钮、胶囊、分割线的边界和填充色、圆角轮廓、封面光晕的取样色和扩散范围、弹窗的位置尺寸、二维码框和虚线的边界、遮罩前后同一像素的颜色变化。
- 画布色一致，都是 #f3f5f7。两栏的 x 范围一致：左栏 292–622，右栏 654–1221。封面都是 330×330，圆角轮廓一致。弹窗宽度都是 340，x 都是 586–926，圆角轮廓一致，二维码都是 200×200。两边都没有标题栏和关闭按钮。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航整体偏深偏小，图标形状不同** (`compare/s1-header-left.png`, `src/features/event-detail/components/top-navigation.tsx:44`)
   - **Evidence**: 品牌星标 18×19 → 13×13，x 起点 17 → 29.5，颜色 #989a9c → #666c75。导航文字颜色 #a09fa2 → #5c565f，文字宽度 Events 43 → 40.5、Calendars 65.5 → 62、Discover 56.5 → 54，源码是 13px。导航图标 15–16 → 12–13，颜色 #999b9d → #6b6670，Events 和 Calendars 的图标轮廓不同：参考是圆角票券和带点阵的日历，候选是 lucide 的 Ticket 和 Calendar。整行下移约 1.5–2。右侧时钟颜色 #9fa1a3 → #666c75，宽 112 → 103.5，x 起点 1178.5 → 1172.5。Create Event 宽 84 → 79，x 起点 1307.5 → 1293。搜索和铃铛图标颜色 #999b9d → #545a61，搜索到铃铛的间距 32.5 → 40。头像 24 → 26，多了一圈描边。
   - **Impact**: 参考里导航是很淡的浅灰，候选变成深灰，品牌星标明显变小并右移，导航比参考抢眼。

2. **[Presented by] 描述换行不同，logo、名称、订阅图标都不一致** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/community-sidebar.tsx:61`)
   - **Evidence**: 描述第一行宽 328 → 313.5，行距 21 → 20，换行从 “…and make / new friends.” 变成 “…and make new / friends.”。logo 32×32 → 36×36，多了一圈描边。社区名宽 127 → 115.5，字重从 medium 变成 semibold，文字 x 起点 337 → 341，箭头 x 471 → 463.5。订阅按钮 30 → 32，图标从参考的人形加勾变成 lucide UserCheck，颜色 #585556 → #1a1417。地球图标颜色 #989a9c → #656b74。本区块比参考多占约 6，下面的 Hosted By 标题 y 593.5 → 603.5，其中 4 来自页面整体下移。
   - **Impact**: 描述最后一行只剩 “friends.”，名称更粗更小，logo 更大，订阅图标是另一个图形且更黑。

3. **[Going] 头像堆叠更大更松** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/community-sidebar.tsx:136`)
   - **Evidence**: 六个头像总宽 95 → 126，增加 33%。单个头像 24 → 26，外加 2px 画布色描边，相邻头像步距约 14 → 20。分割线到头像的间距 16.5 → 12。摘要文字宽 223 → 213.5。标题宽 57.5 → 54.5。
   - **Impact**: 头像排得更开，整排比参考长出约三分之一，每张脸露出更多。

4. **[Event title] 标题字号偏小，两行变一行** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:43`)
   - **Evidence**: 大写字高 35.5 → 33，对应约 48px → 44px。“Ruby” 宽 107 → 103。参考在 “November” 后换行，共两行，行距 56；候选整句排成一行，右端到 1219。少一行让右栏下面的内容整体上移约 53–58：日期行 y 240 → 182.5，报名卡顶 362 → 299，About Event 标题 691 → 638.5。
   - **Impact**: 标题从两行大字变成一行，右栏的纵向节奏和首屏内容量都和参考不同。

5. **[Registration card] 文字层级、强调色、操作行图标和底部行都不一致** (`compare/s1-right-column-card.png`, `src/features/event-detail/components/registration-card.tsx:57`)
   - **Evidence**: 卡片位置尺寸基本一致，567×302 → 566×303，圆角约 13 → 约 20，边框 #edeff1 → #e5e6e8。头像 40 → 46，多了描边。倒计时胶囊 122×25 → 125×23，文字总宽 112.5 → 106.5，强调色 #e96d23 → #b85214。标题宽 84.5 → 89.5，撇号从弯引号变成直引号。确认文案宽 519.5 → 469，大写字高 12 → 10.5，对应 16px → 14px，参考里邮箱加粗，候选没有。按钮高 30 → 31，图标按钮宽 28 → 31，按钮文字颜色 #5d5f61 → #131517。二维码图标换成 lucide QrCode，钱包图标 13×7 → 17×14 并带深色外框，邀请图标 13×11.5 的分享箭头 → 11×7.5 的细转发箭头。取消报名那行宽 459.5 → 437，链接下划线更深。底部分割线从两侧各缩进 18 变成通栏，x 672–1202.5 → 654–1220。底部行高 82 → 70，标题颜色 #9ea0a2 → #555a62，副标题 #9fa1a3 → #666c75，副标题宽 221 → 210.5。
   - **Impact**: 确认文案明显变小且邮箱不再突出，按钮文字从灰变黑，倒计时从亮橙变成暗橙，底部 “Get Ready for the Event” 从很淡的弱化状态变成正常深灰。

6. **[Backdrop] 遮罩只是压暗，没有参考那种把页面整体冲淡的效果** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白画布处两边接近，#f3f5f7 → 参考 #ced0d1、候选 #cfd0d2。有内容的地方差别很大：封面红色在参考里 #d9132d → #b58285，在候选里 #d9122e → #b90f27。标题黑字在参考里 #030b0f → #656768，在候选里 #131517 → #101114。按画布和黑字两点推算，参考相当于盖了一层约 56% 的中灰，候选源码是 15% 的黑。两边都没有模糊。
   - **Impact**: 参考里弹窗后面的页面发白发灰、对比度很低，候选的页面仍然鲜红、黑字清晰，弹窗没有被突出出来。

7. **[Modal container] 弹窗位置偏低、偏矮，表面是纯白不透明** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`)
   - **Evidence**: 顶边 y 142 → 277，底边 574.5 → 668.5，高 432.5 → 391.5，矮了 9.5%。参考的垂直中心在 358，候选在 472.5，正好是视口正中。表面颜色参考是半透明的 #f8f8f8，压在红色封面上的部分透出 #f6efef；候选是不透明的 #ffffff。底部阴影参考更重，紧贴底边处 #a2a2a2 → #b0b2b4，背景约 #ced0d1。
   - **Impact**: 弹窗整体比参考低 135，挡住的是报名卡而不是标题区，而且看起来更矮、更白、更平。

8. **[QR frame] 虚线框更宽更矮更贴边，线更细** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-qr-dialog.tsx:45`)
   - **Evidence**: 框尺寸 284×276 → 308×250。框到弹窗边缘的距离 28 → 16，左边 x 614 → 602，框顶到弹窗顶 28 → 16。虚线粗细 2 → 1，颜色 #e7e7e7 → #e5e5e5。二维码到框的上下留白 36 → 24，左右留白 42 → 53。参考的框内比弹窗底色略亮，候选是白底上的白。
   - **Impact**: 参考里是一个接近正方形、线条清楚的票根框，候选变成更扁、几乎贴到弹窗边的细虚线框。

9. **[Ticket details] 标签和值的层级反了，分割线没有通栏** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-qr-dialog.tsx:67`)
   - **Evidence**: 标题宽 230 → 219.5，x 起点 615 → 607。分割线在参考里是 2px 点线、通栏 x 588–923.5，候选是 1px 虚线、两侧缩进 x 602–909.5。Name 和 Email 标签颜色 #090b0a → #555a62，候选更小并且是 medium。值的字高 13 → 10.5，“Alex Smith” 宽 77.5 → 71，对应 16px → 14px，字重从 regular 变成 semibold。Email 列 x 761 → 765，截断从 “alexsmith.mobbi…” 变成 “alexsmith.mobbin…”。
   - **Impact**: 参考是黑色标签配更大的常规字重值，候选是灰色小标签配加粗小字，票根的分割线也没有切到弹窗两边。

### Low
1. **[Page layout] 两栏起点整体低 4** (`compare/overview-screen-1.png`, `src/app/page.tsx:26`)
   - **Evidence**: 封面顶 y 68 → 72，右栏 Featured 胶囊顶 y 68 → 72。画布色、内容宽度、居中、栏宽和栏间距都一致。
   - **Impact**: 导航和内容之间的空隙比参考多 4，要并排才看得出。

2. **[Event cover] 光晕更大更灰，漫到导航里** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/event-cover.tsx:18`)
   - **Evidence**: 尺寸和圆角一致。参考的光晕集中在封面下方并且偏粉红：下方 6 处 #f3cbcf，左侧 12 处 #f4dee3，上方 12 处 #f3ecef，向左约到 x 252，向上约到 y 24。候选四周都有一圈偏灰的粉：下方 6 处 #e0c5cb，左侧 12 处 #e9d0d5，上方 12 处 #edd4d9，向左到 x 212，向上一直到视口顶。导航区同一点的底色 #f4eff1 → #f0dce1。候选还多了一层投影。
   - **Impact**: 封面周围像罩了一圈灰粉色雾，导航中间和右栏左缘都被染色，参考只在封面下方有一小片粉色。

3. **[Hosted By] 主持人名字偏小，行距和 X 图标有偏差** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/community-sidebar.tsx:100`)
   - **Evidence**: “Ted Johansson” 宽 110 → 100.5，字高 12.5 → 11，对应 16px → 14px。头像到名字的间距 8.5 → 11。两行的步距 38 → 36。分割线到第一行 16 → 12。X 图标 x 608–620 → 601.5–614.5，左移约 6，颜色 #999b9d → #666c75。标题宽 67 → 62.5。
   - **Impact**: 名字比参考小一号，X 图标更深并且没有贴到右边缘。

4. **[Utility links] 链接颜色偏深** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/host-contact-dialog.tsx:61`)
   - **Evidence**: 颜色 #9ea0a2 → #666c75。“Contact the Host” 宽 111 → 104，“Report Event” 宽 83.5 → 78.5。两行步距 28.5 → 25。
   - **Impact**: 参考里这两个链接比小标题更淡，候选和小标题差不多深，弱化层级没了。

5. **[Featured badge] 胶囊更矮更圆，前缀文字偏深** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:22`)
   - **Evidence**: 胶囊高 27 → 24，圆角约 8 → 全圆。图标 18 → 16，图标到胶囊左边 4 → 10。“Featured in” 颜色 #999c9d → #555961。“in” 和 “Singapore” 之间的空隙约 3.5 → 7.5。箭头颜色 #969899 → #666c75。
   - **Impact**: 参考是图标贴左的圆角矩形标签，前缀很淡；候选是标准胶囊，前缀是深灰。

6. **[Schedule & venue rows] 日期数字和主文字更重，图标和底色略有不同** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:57`)
   - **Evidence**: 日期块里的 “13” 颜色 #646568 → #1a1517，字重更粗。月份条高 15 → 12。两个图标块的底色在参考里和画布一样，候选是偏白的 #fbf7f9。主文字 “Wednesday, November 13” 宽 191 → 187，字重从 medium 变成 semibold，文字 x 起点 710.5 → 708.5。定位图标 17×19 → 14×17。外链箭头 8 → 7，颜色 #a6aaab → #656c74。两行步距 58 → 56.5。
   - **Impact**: 日期块的数字从灰色变成黑色加粗，两行主文字更粗，外链箭头更深。

7. **[About Event] 段落间距和链接颜色有偏差** (`compare/s1-right-column-about.png`, `src/features/event-detail/components/event-about.tsx:45`)
   - **Evidence**: 段落步距 44 → 约 40.5。小标题 “Build and deploy…” 到下一段的步距 24.5 → 39，参考是紧贴，候选多了约 15 的空隙。链接颜色 #6a6f75 → #555a62，下划线更深更明显。标题 “About Event” 宽 79.5 → 75。正文行高、换行位置一致。
   - **Impact**: 小标题和它下面的段落被拉开，链接比参考更显眼。

COUNTS: H=0 M=9 L=7
