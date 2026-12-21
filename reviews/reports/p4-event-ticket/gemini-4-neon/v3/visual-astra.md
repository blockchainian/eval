## Coverage
- 对照了 `reference/` 和 `rendered/` 中的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并逐项核对了 `compare/` 的两张总览和八张局部图，覆盖全部 16 个组件。
- 在 3024×1890 原图上量取边界、间距、圆角、文字墨迹、图标、分隔线和阴影，采样底色与前景色，并比对二维码模块。下文按原图 → 候选图排列，尺寸和坐标均为 CSS px，原点在视口左上角。文字宽高指可见字形范围，颜色为代表性采样值。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏起点偏低，栏距过宽** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:33`)
   - **Evidence**: 两栏顶部 y=68 → 105。内容仍居中，宽 928 → 932，左栏宽均为 330，栏距 32 → 48，右栏从 x=654 移到 668，宽 566 → 554。画布均为 `#f3f5f7`。
   - **Impact**: 导航下方留白增多，封面和详情之间更空，右栏可用宽度变小。

2. **[Top navigation] 导航分组错位，深色强调过多** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/top-nav.tsx:22`)
   - **Evidence**: 整行中心 y=26 → 32，新增横线 y=64。星标中心 x=26 → 78，Events 图标左边 x=292 → 130.5，整组脱离左栏对齐。星标和 Events 从约 `#a3a5a6` 变为 `#131517`，其余入口、时钟、搜索和铃铛也变深。票根变扁，日历少了日期点，铃铛轮廓改变。时钟字宽约 112 → 100，Create Event 起点 x=1308 → 1229，搜索与铃铛中心间距 32 → 44，头像中心 x=1484 → 1436，直径 24 → 32，外圈多了描边。
   - **Impact**: 左侧入口挤向品牌，右侧控件向内收，Events 像被单独选中。

3. **[Event cover] 封面下方的红色光晕几乎消失** (`compare/s1-left-column-top.png`, `src/features/event-detail/event-cover.tsx:18`)
   - **Evidence**: 在各自图片底边正中向下 10 处取色，`#f2cfd4` → `#f2f1f4`，左边向外 10 处也由粉红转为近灰。红色图面 330×330 → 328×328，圆角约 12 → 16，候选图边缘多一圈浅色细边。
   - **Impact**: 原图延伸到主办方区域的红光在候选图中很难看见，封面边界更明显。

4. **[Presented by] 社区介绍少一行，订阅图标变了** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar-sections.tsx:30`, `src/features/event-detail/subscribe-toggle.tsx:52`)
   - **Evidence**: 红色标志 32 → 34，文字相对栏左边缩进 44 → 48。小标签宽度近似，社区名宽 127 → 115.5，右箭头随之靠左、颜色更深。订阅控件从浅灰底人像加勾变成描边圆内单勾。介绍文字从三行缩成两行，首行末词由 “us” 变为 “every”。地球图标中心距栏左边 8 → 16，颜色约 `#a0a2a4` → `#5c6168`。
   - **Impact**: 社区名和介绍的视觉分量减轻，订阅控件的图形含义也变得不一样。

5. **[Hosted By] 分隔线移到标题上方，头像比重变大** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar-sections.tsx:76`)
   - **Evidence**: 原图横线在标题顶端下约 24.5，候选图在标题顶端上约 25.5。头像直径 24 → 28，新增细圈，两行中心间距 38 → 42。姓名缩进 32 → 38，第一行姓名宽 110 → 100.5。X 图标中心距右边 8 → 16，颜色约 `#999b9d` → `#5c6168`。
   - **Impact**: 标题与名单之间的分界消失，头像和 X 比姓名更抢眼。

6. **[Going] 头像堆叠变宽，摘要变小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar-sections.tsx:127`)
   - **Evidence**: 横线从标题顶端下约 25 移到上约 25。六张头像直径 24 → 28，横向步距约 14 → 20，总宽 95 → 128。摘要字宽 223.5 → 197，摘要与头像底边的间隔 13 → 15。
   - **Impact**: 头像重叠减少，占据更大面积，下面的人名摘要反而更弱。

7. **[Utility links] 多出横线，视口内只剩一个链接** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar-sections.tsx:155`, `src/features/event-detail/utility-dialogs.tsx:51`)
   - **Evidence**: 原图摘要后直接显示 Contact the Host 和 Report Event。候选图新增通栏横线，摘要底端到首个链接的间隔 29 → 49，链接由 `#a3a5a6` 加深到 `#5c6168`。在 945 高的截图里只看得到 Contact the Host。
   - **Impact**: 联系入口单独成段，原图同时可见的举报入口没有出现在这一屏。

8. **[Featured badge] 浅灰圆角标签变成白底胶囊** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:24`)
   - **Evidence**: 高度约 27 → 32，底色 `#eceef0` → `#fffeff`，多了描边，两端变成半圆。地区图标从 18 的圆角方块变为直径 16 的圆，左侧留白 6 → 11。整段文字宽 133 → 124.5，前缀由约 `#9d9fa0` 变为 `#5c6168`，箭头也加深，字形高度约 10 → 8。
   - **Impact**: 原图贴近标题的浅色标签看起来更像独立按钮。

9. **[Event title] 主标题从两行缩成一行** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:43`)
   - **Evidence**: 原图在 November 后换行，Meetup 独占第二行，两行顶部相隔约 55。候选图全部排在一行，首字母 R 高 34 → 30.5，November 宽约 220 → 203，标题整体可见高度约 98 → 40。
   - **Impact**: 标题的主导感减弱，日程和注册卡随之上移。

10. **[Registration card] 操作按钮放大，底部提醒过重** (`compare/s1-right-column-card.png`, `src/features/event-detail/registration-card.tsx:205`, `src/features/event-detail/registration-card.tsx:340`)
   - **Evidence**: 卡高 300 → 312，底色均为 `#f8f8fa`，原图底边约 4 的柔影变成细描边。头像 40 → 42，倒计时从与头像顶端齐平改为竖直居中，胶囊从浅灰变成描边白底，橙色约 `#ee7638` → `#c85d17`。标题宽约 85 → 80，确认行宽约 520 → 473，取消行宽约 460 → 406，邮箱和取消链接改成近黑。按钮高 30 → 36，日历按钮宽 149 → 160，邀请按钮宽 135 → 146，图文由灰变黑。扫码框换成二维码图形，钱包图标加大并加深轮廓，邀请箭头换成三点分享图标。页脚横线从两端各缩进 17 变成通栏，页脚高约 81 → 68。提醒标题宽 177 → 159，颜色约 `#a3a5a6` → `#131517`，副文和箭头也明显加深。
   - **Impact**: 确认文字缩小，按钮和底部提醒却更突出，原图主次关系改变。

11. **[About Event] 标题分隔线移位，讲题和正文分开** (`compare/s1-right-column-about.png`, `src/features/event-detail/about-event.tsx:10`)
   - **Evidence**: 分隔线从标题顶端下 24 移到上约 30。标题到问候语的顶端间距约 47 → 37，问候语到下一段 44 → 38。加粗讲题宽 355 → 343，讲题到讲者介绍的顶端间距约 24 → 38。正文链接由约 `#6c7277` 变成与正文同色的 `#131517`，下划线也更深。
   - **Impact**: 开头更紧，讲题和对应介绍之间却多出一段空白，链接不再靠灰色文字区分。

12. **[Backdrop] 遮罩更暗，背景多了模糊** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白处 (100, 300) 从 `#ced0d1` 变为 `#b6b8b9`，封面红底 (325, 130) 从 `#b58285` 变为 `#a30e22`。在 y=254 横穿封面左边缘，绿色通道完成主要明暗过渡的宽度由不足 1 增至约 5。
   - **Impact**: 原图背景泛浅灰，仍能辨清文字边缘。候选图红色更浓，背景文字和图形失焦。

13. **[Modal container] 弹窗下移，顶部多出关闭按钮** (`compare/overview-screen-2-ticket-modal.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/event-detail/ticket-pass-modal.tsx:29`)
   - **Evidence**: 水平中心均为 x=756，弹窗从 340×432.5 变为 368×465，顶边 y=142 → 240.5。右上新增 ×，顶部到虚线框的距离 28 → 68。原图表面约 `#f8f8f8`，左上透出淡粉，候选图为纯白。底边下 60、x=635 处，原图阴影的绿色通道仍比远处背景低 12，候选图只低 1。
   - **Impact**: 票券从屏幕中上方移到正中，顶部空白更大，底部阴影范围更短。

14. **[QR frame] 二维码增大，上下留白减半** (`compare/s2-modal.png`, `src/features/event-detail/ticket-pass-modal.tsx:41`)
   - **Evidence**: 虚线框 284×276 → 320×262，圆角约 16 → 12，虚线由约 `#e7e7e7` 变为 `#dedede`，笔画更细、线段更短。二维码图案相同，边长 200 → 220，深色模块约 `#131517` → `#000000`。从框内缘到码，左右留白 40 → 49，上下留白 36 → 20。
   - **Impact**: 原图接近方形的框变成横向长框，码更黑、更靠近上下边缘。

15. **[Ticket details] 活动名改为居中，票面信息缩小** (`compare/overview-screen-2-ticket-modal.png`, `compare/s2-modal.png`, `src/features/event-detail/ticket-pass-modal.tsx:51`)
   - **Evidence**: 活动名由与二维码框左边齐平改为居中，字宽 230 → 203。通栏点状分隔线变成两端各缩进 24 的短虚线。Name 和 Email 两列起点间距 146 → 168，标签从约 `#151515` 变为 `#5c6168`，姓名宽约 78 → 70。邮箱在省略号前多显示 “n+1”，值的底边到弹窗底边约 22 → 29。
   - **Impact**: 标题与字段失去共同左边线，信息更小、更分散，邮箱截断位置也不同。

### Low
1. **[Schedule & venue rows] 图块变白，定位针缩小** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:48`)
   - **Evidence**: 两块均为 40×40，底色由近画布灰 `#f2f2f4` 变为近白 `#fffefe`，圆角约 8 → 12。月份栏高 16 → 20，NOV 字宽约 18 → 22，日期数字更黑。定位针约 17×19.5 → 12×15，外链箭头由浅灰变深灰。图块到文字的间距 16 → 14，两行图块顶端间距 58 → 56，主副文字顶端间距约 24 → 21。日期行宽 191 → 187，时间行宽约 174 → 181。
   - **Impact**: 两行信息仍按原顺序对齐，图块更突出，定位针更细小，文字排得稍紧。

COUNTS: H=0 M=15 L=1
