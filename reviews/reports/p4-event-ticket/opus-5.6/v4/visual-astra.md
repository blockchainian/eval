## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，结合 `compare/` 的两张总览和对应局部，检查了全部 16 个组件。
- 在 3024×1890 原图上量边界、间距、文字占宽、行距和阴影，取样填色、描边及遮罩前后的颜色。下文均按「参考图 → 候选图」排列，长度已除以 2，单位为 CSS px。文字尺寸指可见字形，颜色为代表性像素。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏整体下移，栏间距变宽** (`compare/overview-screen-1.png`, `src/app/page.tsx:36`, `src/features/navigation/components/site-header.tsx:16`)
   - **Evidence**: 两栏起点 y=68 → 88。左栏和右栏宽度仍为 330 和 566，间距 32 → 40，左右栏起点分别为 x=292 → 288、654 → 658。居中的内容总宽 928 → 936，画布均为 #F3F5F7。
   - **Impact**: 导航下方空白多了 20，两栏各向外移了 4。

2. **[Top navigation] 主导航移到品牌旁，整栏对比度升高** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/components/site-header.tsx:16`, `src/features/navigation/components/site-header.tsx:46`)
   - **Evidence**: 星标中心从 (26, 26) 移到 (34, 28)。Events、Calendars、Discover 图标起点从 x=292、381、491.5 移到 76.5、164、273.5。时钟、Create Event、搜索和通知分别左移约 38、34、22、10。头像直径 24 → 32。原本约 #A3A5A6 的图文变为 #5C6168，Events 单独加深至 #131517，Create Event 也从约 #656768 变为 #131517。票券图标变扁，日历更方，铃铛底部变平。
   - **Impact**: 主导航失去与左栏的对齐，Events 像选中项，右侧头像和操作也更突出。

3. **[Presented by] 社群标志和订阅按钮放大，简介换行改变** (`compare/s1-left-column-top.png`, `src/features/community/components/presented-by.tsx:9`, `src/features/community/components/subscribe-button.tsx:43`)
   - **Evidence**: 封面下间隔 28 → 24，标志边长 32 → 40，内部白线变模糊。小标签和名称相对栏左边的缩进约 44 → 52，名称略细。订阅圆钮直径 30 → 36，人像加勾改成单勾。简介行距 21 → 约 23，前两行末尾从「Join us」「make」变成「Join」「and」。末行到地球图标的空白约 16 → 19，地球和名称右箭头从浅灰约 #A0A2A4 加深至约 #5C6168。
   - **Impact**: 标志和订阅按钮占比增大，简介末行多了一个词，整组更高。

4. **[Hosted By] 分隔线移到标题上方，头像放大** (`compare/s1-left-column-bottom.png`, `src/features/event/components/hosted-by.tsx:6`, `src/features/event/components/hosted-by.tsx:28`)
   - **Evidence**: 参考图标题从 y=593.5 开始，线在 y=617.5。候选图先在 y=622 画线，标题从 y=643.5 开始。标题到首个头像的起点间距 41 → 27.5。头像直径 24 → 32，两行中心距 38 → 40，姓名缩进 32 → 42。标题和姓名略细，X 图标中心距右边 8 → 16，颜色约 #A1A3A5 → #5C6168。
   - **Impact**: 标题直接挨着名单，头像更抢眼，姓名和 X 都往栏内收。

5. **[Going] 头像叠放变松，分隔线位置改变** (`compare/s1-left-column-bottom.png`, `src/features/event/components/going-summary.tsx:6`)
   - **Evidence**: 线从标题下方移到上方，标题到头像的起点间距 41.5 → 27.5。六个头像直径 24 → 32，相邻中心距约 14 → 24，整排宽度 95 → 152。标题略细，摘要文字宽 223 → 230。
   - **Impact**: 头像从紧密重叠变为大半张脸可见，横向多占了 57。

6. **[Utility links] 多了一条分隔线，首屏只露出一个链接** (`compare/s1-left-column-bottom.png`, `src/features/event/components/event-utility-links.tsx:6`)
   - **Evidence**: 参考图从人数摘要下缘到 Contact the Host 约 29，中间没有线。候选图间隔约 48，在 y=900 多了一条宽 330 的线。链接颜色约 #A3A5A6 → #5C6168。参考图还可见 Report Event，候选图在视口内只见 Contact the Host。
   - **Impact**: 操作区与人数摘要明显分开，首屏少见一个入口。

7. **[Event title] 两行大标题压成一行** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:15`)
   - **Evidence**: 参考图在 November 后换行，Meetup 独占第二行。候选图整行宽 562，几乎占满 566 的栏宽。大写 R 高 34 → 32，前三个词合计宽约 415 → 396，笔画略粗、字距更紧。标题可见总高约 98.5 → 42，颜色约 #0F151A → #131517。
   - **Impact**: 标题下方少了一行，日期、报名卡和介绍整体提前出现。

8. **[Registration card] 按钮放大，确认信息和底栏的主次改变** (`compare/s1-right-column-card.png`, `src/features/registration/components/registration-card.tsx:21`, `src/features/registration/components/confirmed-registration.tsx:17`, `src/features/registration/components/reminder-settings.tsx:52`, `src/components/ui/button.tsx:13`)
   - **Evidence**: 卡面同为 #F8F8FA。圆角约 12 → 16，浅阴影换成清晰描边，主区内距约 19 → 17，头像直径 40 → 44。倒计时从约 132×26 的浅灰底变为 145×30 的白底描边，亮橙约 #E96D23 变为深橙 #B34F0E。You're In 字形宽 84.5 → 79.5，确认行宽约 520 → 473，邮箱从灰色约 #6A6B6F 变为近黑 #131517。四个按钮高 30 → 36，日历和邀请按钮宽约 149 → 160、135 → 146，底色 #F0EFF2 → #EAEAEB，图文约 #606264 → #262626。日历轮廓更方，扫码框换成二维码，钱包多了深色外框，分享弯箭头换成向上箭头。按钮下缘到取消行约 17 → 22，取消链接及下划线变深。底栏分隔线两端缩进约 17 → 0，底栏高约 80 → 65。原来标题、摘要和箭头均为浅灰约 #A4A6A7，现在标题近黑、其余深灰，标题宽 177.5 → 157.5。
   - **Impact**: 操作行和底栏比参考图醒目，确认文案更小，底栏也更紧凑。

9. **[About Event] 小标题与正文拉开，正文和链接重新换行** (`compare/s1-right-column-about.png`, `src/features/event/components/about-event.tsx:5`, `src/features/event/components/about-event.tsx:25`, `src/features/event/components/about-event.tsx:43`)
   - **Evidence**: 线从标题下方移到上方，标题到问候语的文字起点间距约 47 → 34。正文略细，同一句介绍宽约 448 → 470，连续行距 24 → 26。加粗小标题宽 355 → 389，高约 15.5 → 18，到下一行正文的起点间距约 24.5 → 43.5。链接从灰色约 #64686C 变为正文色 #131517，下划线约 #E3E5E6 → #A1A1A1。第一行从「The One Person」断到下一行改为在「The One」后断行，下一段的「demonstration」也移到第二行。
   - **Impact**: 小标题像独立段落，链接文字与正文同色，长句每行容纳的词更少。

10. **[Backdrop] 背景更暗、更模糊，封面仍是浓红色** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:21`)
   - **Evidence**: 两图原画布均为 #F3F5F7，加遮罩后分别为 #CED0D1 和 #B6B8B9。封面内同一点 (330, 130) 从原先近似的红色分别变为灰粉 #B58285 和深红 #A30D22。在 y=209，参考图封面左边缘仍清楚，候选图在边缘两侧约 5 的范围内逐渐过渡。候选样式为 25% 黑色遮罩和 2 的背景模糊。
   - **Impact**: 参考图背景整体褪色但轮廓清楚，候选图文字发虚，红色封面仍很显眼。

11. **[Modal container] 弹窗居中到更低的位置，多出标题栏和关闭按钮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:40`, `src/components/ui/dialog.tsx:59`, `src/features/registration/components/ticket-dialog.tsx:36`)
   - **Evidence**: 两者水平中心均为 x=756。外框从 (586, 142)、340×432.5 变为 (580, 230.5)、352×485，垂直中心约 358 → 473。参考图顶部直接留白，候选图多了 Your Ticket 和右上角 ×。左右内距 28 → 20。参考图表面偏灰且左侧透粉，(610, 310) 为 #F5F1F0，候选图为纯白。参考图下方阴影延伸更远，在 x=800、底边下 65 处仍为 #C2C4C6，候选图已接近遮罩底色 #B5B7B8。
   - **Impact**: 票面从偏上方的小卡变成更高的居中对话框，顶部多出一整排控件。

12. **[QR frame] 二维码放大两成，四周留白收窄** (`compare/s2-modal.png`, `src/features/registration/components/ticket-dialog.tsx:40`)
   - **Evidence**: 虚线框 284×276 → 312×290，二维码 200×200 → 240×240。从框外缘到码的左右距离 42 → 36，上下距离 38 → 25。浅灰粗虚线变成更细、更深的短虚线，顶部每段约 4 → 3。码与底色从近黑 #131615 配 #FAFAFA 变为纯黑配纯白。
   - **Impact**: 二维码更贴近上下边，黑白反差更强，外框显得更轻。

13. **[Ticket details] 活动名改为居中，两列不再等宽** (`compare/s2-modal.png`, `src/features/registration/components/ticket-dialog.tsx:51`, `src/features/registration/components/ticket-dialog.tsx:53`)
   - **Evidence**: 活动名从与二维码框左缘对齐改为居中，字形宽 230 → 203。横贯票面的点状分隔线变成左右各收进 20 的短虚线。Name 和 Email 标签从近黑约 #161616 变为灰色 #5C6168，两列起点间距 146 → 95。姓名字形从约 78×13 缩到 70×10.5。邮箱原来在约 134 宽处显示省略号，候选图占约 216，显示完整地址。
   - **Impact**: 活动名与下方信息失去左对齐，邮箱占据大半行，姓名和标签显得更小。

### Low
1. **[Event cover] 圆角更大，红色光晕更淡** (`compare/s1-left-column-top.png`, `src/features/event/components/event-cover.tsx:14`, `src/features/event/components/event-cover.tsx:24`)
   - **Evidence**: 封面均为 330×330，圆角约 12 → 16。底边中点正下方 12 处为 #F1D1D5 → #F1E2E6，从左边起 310、底边下方 12 处为 #F1D7DC → #F2F3F5。
   - **Impact**: 参考图的粉色光晕沿底边延伸到两角，候选图主要集中在中部。

2. **[Featured badge] 徽章变成有描边的胶囊** (`compare/s1-right-column-title.png`, `src/features/event/components/featured-badge.tsx:11`)
   - **Evidence**: 高度均为 28，宽度约 191 → 205。浅灰圆角矩形变成两端全圆、带 #DCDCE0 描边的胶囊，地区图标从圆角方形变成圆形。Featured in 和箭头从约 #9D9FA0 加深到 #5C6168，Singapore 字形宽 62 → 67。
   - **Impact**: 边界更明显，说明文字和地区名称的明暗差缩小。

3. **[Schedule & venue rows] 图块变白，文字靠近图标** (`compare/s1-right-column-title.png`, `src/features/event/components/schedule-row.tsx:5`, `src/features/event/components/venue-row.tsx:6`)
   - **Evidence**: 两个 40×40 图块的底色约 #F3F5F7 → #FFFFFF，边线约 #E5E7E9 → #D4D4D4。月份字形宽 17.5 → 21，日期数字从灰色约 #686A6C 变成近黑 #131517。定位针宽 17 → 15，外链箭头从浅灰约 #AFB1B3 变成 #5C6168。图块与文字间隔 16 → 12，两块中心距 58 → 60。主文字略细，日期行宽约 191 → 202，时间行宽约 174 → 181。
   - **Impact**: 图块轮廓、日期数字和箭头更突出，两组文字与图块更紧凑。

COUNTS: H=0 M=13 L=3
