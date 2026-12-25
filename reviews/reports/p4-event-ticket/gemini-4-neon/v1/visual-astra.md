## Coverage
- 对比了 `reference/` 和 `rendered/` 中的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并用 `compare/` 的两张总览和八张原尺寸局部图核对了全部 16 个组件。
- 在 3024×1890 原图上测量边界、间距、文字墨迹、圆角、分隔线、色值和边缘过渡。下文按参考图 → 候选图排列，尺寸和坐标均为 CSS px，原点在视口左上角。字高指可见墨迹高度，色值取自代表性像素。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏起点下移，右栏变窄** (`compare/overview-screen-1.png`, `src/app/page.tsx:29`)
   - **Evidence**: 两栏顶部 y 从 68 变为 88。内容仍水平居中，总宽从 928 缩到 916。左栏宽 330，起点 x 从 292 变为 298。栏间距从 32 增至 40，右栏起点 x 从 654 变为 668，宽度从 566 缩到 546。
   - **Impact**: 导航下方空白增多，两栏分得更开，右侧文字可用的宽度减小。

2. **[Top navigation] 两端内收，导航项偏左且更深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/top-nav-bar.tsx:42`)
   - **Evidence**: 星标中心 x 从 26 移到 156，可见宽约 19 → 14。Events 图标从 x≈292 移到 203，与左栏不再对齐。整排中心 y 从 26 变为 28。Events 从浅灰变为近黑，其余导航项、时钟、搜索和铃铛从约 `#A3A5A6` 变为 `#5C6168`，票券图标更扁，铃铛下沿造型也不同。时钟字串宽约 112 → 100，Create Event 左缘 x 从 1308 移到 1151。搜索和铃铛中心距从 32 增至 42。头像中心 x 从 1484 移到 1356，直径从 24 增至 32，外加浅色描边。
   - **Impact**: 导航集中在页面中部，Events 的选中感和右端头像都更突出。

3. **[Presented by] 订阅按钮变黑，社群标识放大** (`compare/s1-left-column-top.png`, `src/features/event-overview/community-card.tsx:21`, `src/features/event-overview/subscribe-toggle-button.tsx:50`)
   - **Evidence**: 直径 30 的浅灰人像加勾按钮变成直径 36 的黑底白勾。社群标识从 32 增至 40，圆角约 8 → 12，多了细边。两行文字相对栏左缘从 44 移至 52，社群名可见宽约 127 → 116，小标签和箭头更深。简介笔画更细，行距从 21 增至 23，首行由 “Join us” 结束改为 “Join” 结束，末行多了 “make”。地球图标中心距栏左缘 8 → 16，距简介末行底部约 24 → 30，颜色从约 `#A0A2A4` 变为 `#5C6168`。
   - **Impact**: 订阅按钮比社群名更抢眼，简介和网站入口也更松散。

4. **[Hosted By] 分隔线移到标题上方，头像相对姓名偏大** (`compare/s1-left-column-bottom.png`, `src/features/event-overview/host-list.tsx:11`)
   - **Evidence**: 分隔线从标题下约 11 移至标题上约 23。标题可见宽约 67 → 58，字重变轻。头像直径 24 → 28，行中心距 38 → 40。姓名起点距栏左缘 32 → 38，首个姓名可见宽 110 → 101，笔画更细。X 图标中心距右缘 8 → 16，颜色约 `#A1A3A5` → `#5C6168`。
   - **Impact**: 标题与名单之间少了分隔，头像和 X 图标比原图突出。

5. **[Going] 头像堆叠变宽，人数与摘要变小** (`compare/s1-left-column-bottom.png`, `src/features/event-overview/going-summary.tsx:11`)
   - **Evidence**: 分隔线从标题下约 11 移至标题上约 23。标题宽约 58 → 51。六张头像的直径从 24 增至 28，圆心间距约 14 → 20，总宽约 96 → 128。摘要与头像间距约 13 → 15，文字宽约 224 → 197。标题和摘要从约 `#676B6E` 变为 `#5C6168`。
   - **Impact**: 头像露出的面积增大，人数和摘要的视觉分量减弱。

6. **[Utility links] 多了一条分隔线，首屏少显示一个入口** (`compare/s1-left-column-bottom.png`, `src/features/event-overview/event-utility-links.tsx:10`, `src/features/event-overview/contact-host-dialog.tsx:58`)
   - **Evidence**: 参考图的摘要下直接显示 Contact the Host 和 Report Event。候选图在 y=888 增加横线，摘要底部到首个链接的间距从约 29 增至 52。Contact the Host 宽约 112 → 96，颜色约 `#A3A5A6` → `#5C6168`。945 高的可见区域内只看到这一项。
   - **Impact**: 工具区与参与者列表分得更远，首屏看不到 Report Event。

7. **[Event title] 两行大标题缩成一行** (`compare/s1-right-column-title.png`, `src/features/event-overview/event-header.tsx:35`)
   - **Evidence**: 参考图在 November 后换行，Meetup 独占第二行。候选图整行排完。“Ruby SG November” 的墨迹宽约 416 → 325，高约 44 → 34。标题整体高度约 99 → 34，仍为粗体。
   - **Impact**: 主标题不如原图醒目，下面的日程、报名卡和正文随之上移。

8. **[Schedule & venue rows] 图块变白，日期与地址文字缩小** (`compare/s1-right-column-title.png`, `src/features/event-overview/event-header.tsx:39`)
   - **Evidence**: 两个 40×40 图块由透出底色变为白底，圆角约 8 → 12，中心距 58 → 54。月份宽约 18 → 23，日期数字变小且由灰转黑。定位针约 17×19 → 12×15。文字距图块 16 → 14，日期主行宽约 191 → 175，时间行 174 → 155，地点名 66 → 60，城市名 65 → 56。主副行起点的垂直间距约 24 → 19，外链箭头从约 `#AFB1B3` 变为 `#5C6168`。
   - **Impact**: 两行信息更紧凑，白色图块和外链箭头更显眼，定位针反而更小。

9. **[Registration card] 操作按钮增高，确认信息与底栏强调方式改变** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:50`, `src/components/ui/button.tsx:13`, `src/features/registration/reminder-settings-dialog.tsx:110`)
   - **Evidence**: 卡高约 300 → 312，圆角约 12 → 16，浅阴影换成细描边。头像直径 40 → 42，增加外圈。倒计时从与头像顶对齐改为垂直居中，浅灰底变白底描边，橙色更深。标题距卡顶约 76 → 86，确认行约 106 → 119，确认行宽约 520 → 473。邮箱和取消链接从灰色变为近黑，取消链接下划线加深。按钮高 30 → 36，底色约 `#F0EFF2` → `#EAEAEB`，图文从灰色变为深色。扫码框换成二维码图案，钱包约 14×10 → 19×15，弯箭头换成三点分享图标。底栏分隔线由两侧内缩约 18 改为通栏，底栏高约 81 → 67。两行文字宽约 178 → 159、221 → 194，由统一浅灰改为近黑标题配深灰说明，箭头同步加深。
   - **Impact**: 操作区更厚重，邮箱、取消入口和准备事项比参考图醒目得多。

10. **[About Event] 分隔线换位，小标题与说明之间多出一段空白** (`compare/s1-right-column-about.png`, `compare/s1-right-column-card.png`, `src/features/event-overview/about-event-section.tsx:41`, `src/features/event-overview/about-event-section.tsx:16`)
   - **Evidence**: 分隔线从标题下约 14 移至标题上约 29。标题底部到问候语约 35 → 25。正文笔画偏细，开头两段的行首纵距约 44 → 40。粗体小标题到下一行的纵距从 24 增到 40。链接从约 `#6D7378` 变为与正文同色的 `#131517`，下划线从约 `#E0E2E4` 变为 `#A1A1A1`。“Join us” 段的首行在 “exciting” 后换行，原图还能容下 “demonstration,”。
   - **Impact**: 小标题和讲解段落分开了，链接主要靠下划线辨认。

11. **[Backdrop] 背景更暗、更模糊，封面仍呈浓红色** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 遮罩下空白处 (30, 310) 从 `#CED0D1` 变为 `#B6B8B9`，封面 (350, 160) 从灰粉色 `#B58285` 变为深红色 `#A30D22`。在 y=198，封面左缘由背景过渡到红色的范围从约 1 扩至约 8。导航、标题和封面字样也明显失焦。
   - **Impact**: 参考图中清晰但淡化的页面变成模糊的深色背景，红色封面更突出。

12. **[Modal container] 弹窗下移，多了标题栏和关闭按钮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/registration/ticket-pass-modal.tsx:36`)
   - **Evidence**: 外框从 (586, 142) 的 340×432.5 变为 (572, 244.5) 的 368×457，顶部低了 102.5。原图顶部直接显示二维码框，候选图增加 Ticket Pass 和右上角 ×。表面从略透背景的近白色变为纯白，(600, 300) 从 `#F6EFEF` 变为 `#FFFFFF`。距左缘 48、下缘外 65 处，参考图仍有阴影，色值为 `#C2C4C6`，候选图已恢复为遮罩底色 `#B6B8B9`。
   - **Impact**: 票面从视口偏上移到正中，外框更大，顶部多占一行，底部投影更短。

13. **[QR frame] 二维码放大，虚线框和留白缩小** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-modal.tsx:57`)
   - **Evidence**: 虚线框从 284×276 变为 262×262，距弹窗左右边缘从 28 增至 53。圆角约 16 → 12，虚线更细、更深，单段长度 4 → 3。码图从 200×200 增至 220×220，深色块由 `#131517` 变为纯黑。码图到框外缘的水平距离从 42 缩至 21，垂直距离从 38 缩至 21。
   - **Impact**: 二维码占据框内更大比例，四周空白明显减少。

14. **[Ticket details] 标题改为居中，分隔线内缩，字段变小** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-modal.tsx:68`)
   - **Evidence**: 标题从与二维码框左缘对齐改为居中，可见宽约 230 → 203。通栏点线改为左右各缩进 20 的较深虚线。姓名列左边距从 28 缩至 20，两列起点间距从 146 增至 172。Name 和 Email 从近黑变为 `#5C6168`。字段值笔画较细，字高约 13 → 11。邮箱截断位置从 “mobbi…” 延后到 “mobbin+1…”。
   - **Impact**: 标题与字段失去共同左边线，票面下方更分散，邮箱露出的字符更多。

### Low
1. **[Event cover] 封面周围的粉红色光晕明显变淡** (`compare/s1-left-column-top.png`, `src/features/event-overview/event-cover.tsx:18`)
   - **Evidence**: 同为 330×330 的方形区域，圆角约 12 → 16，候选图多了细边。封面底边中点下方 10 处，背景从 `#F2CFD4` 变为 `#F2F0F3`。左缘中点外 12 处从 `#F4DEE3` 变为 `#F2F0F3`。
   - **Impact**: 封面内容和比例接近，边缘更圆，四周尤其下方的粉色变得很淡。

2. **[Featured badge] 灰底圆角标签变成白底描边胶囊** (`compare/s1-right-column-title.png`, `src/features/event-overview/event-header.tsx:14`)
   - **Evidence**: 底色约 `#ECEEF0` → `#FFFFFF`，圆角约 8 → 14。绿色地区图标由 18 的圆角方形改为直径 16 的圆形，左侧留白约 6 → 11。Featured in 和箭头从约 `#9D9FA0` 变为 `#5C6168`，Singapore 字宽约 62 → 58。
   - **Impact**: 标签两端更圆，轮廓更清楚，地区名与前缀之间的明暗差减弱。

COUNTS: H=0 M=14 L=2
