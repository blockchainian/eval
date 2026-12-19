## Coverage
- 对照了 `reference/` 和 `rendered/` 里的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并看了 `compare/` 的两张总览和八张局部对照图。票面底部另从原图裁出核对。
- 在 3024 × 1890 原图上量了边界、间距、圆角、文字墨迹、图标和分隔线，采样了底色、文字、光晕和遮罩边缘。尺寸和坐标均为 CSS px，按原图像素除以 2 换算。下文按原图 → 候选图列数值，字宽和字高指可见墨迹，颜色取代表像素。
- 只记录组件自身的差异。两栏起点、标题换行和左栏新增卡片造成的后续位移不重复计数。忽略时钟、倒计时数值和视口外内容。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏起点偏低，栏间距变宽** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:29`)
   - **Evidence**: 画布同为 #F3F5F7，内容仍居中。两栏顶部 y 从 68 变成 89。左栏宽度同为 330，栏间距从 32 增到 48，右栏从 x=654、宽 566 变成 x=668、宽 554。
   - **Impact**: 导航下方多出一段空白，右栏离封面更远，能排文字的宽度也更窄。

2. **[Top navigation] 左侧菜单脱离内容列，右侧控件内收** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event-detail/components/top-nav.tsx:27`)
   - **Evidence**: 星标中心 x 从 26 移到 78，Events 图标左缘从 292 移到 130.5，Calendars 和 Discover 也左移约 158。星标和 Events 从浅灰约 #989A9C 变成 #131517，其余菜单、时钟、搜索和铃铛变为 #5C6168。时钟和 Create Event 字样缩小，后者宽 84 → 72.5。搜索、铃铛、头像中心 x 分别从约 1416、1448、1484 变成 1348、1392、1436。头像直径 24 → 32。导航底部 y=56 多了一条 #E1E3E5 横线。
   - **Impact**: 菜单聚到星标旁，Events 明显突出，右上角的头像也更抢眼。

3. **[Presented by] 主办社区介绍多了一整张卡片** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event-detail/components/presented-by-card.tsx:14`, `src/features/event-detail/components/subscribe-toggle.tsx:61`)
   - **Evidence**: 原图直接在画布上排版，候选多了 330 × 189 的浅色圆角描边卡。标志和简介从贴左栏边缘变成内缩约 17，标志可见边长 32 → 38。社区名与箭头整体右移，名称字样缩小，箭头变深。微标签从暖灰约 #75666B 变为 #5C6168。订阅图标由人像加勾变成描边圆内的单勾。简介首行字宽 328 → 289，网站图标距栏左侧的中心位置 8 → 33，颜色约 #A0A2A4 → #5C6168。封面底到网站图标底的距离 164 → 约 188。
   - **Impact**: 社区介绍变成独立面板，内部更窄，下面的主持人和参加者区域被往下推。

4. **[Hosted By] 分隔线移到标题上方，名单更紧** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/hosted-by-section.tsx:12`)
   - **Evidence**: 原图横线在标题下约 11，候选在标题上约 19。标题宽 67 → 60.5，第一位主持人姓名字高 12.5 → 10.5，字重也更轻。标题底到首个头像顶的空白 28 → 14.5。头像多了细边，可见照片直径 24 → 22，两行中心距 38 → 36。X 距右边缘 2 → 8，颜色约 #A1A3A5 → #5C6168。
   - **Impact**: 横线把名单区和上方内容隔开，标题与姓名靠得更近，右侧 X 更显眼。

5. **[Going] 头像重叠减少，文字缩小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/going-section.tsx:12`)
   - **Evidence**: 分隔线从标题下约 11 移到标题上约 19。标题宽 57.5 → 52，标题底到头像顶 28 → 13.5。六个头像直径 24 → 28，中心间距约 14 → 20，整组宽 95 → 128。摘要字宽 223 → 197，文字灰色从约 #676B6E 变为 #5C6168。
   - **Impact**: 头像占的横向空间多了约三分之一，人数和摘要相对更小。

6. **[Featured badge] 灰底短圆角标签变成描边胶囊** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:23`)
   - **Evidence**: 高度约 27.5 → 32，底色 #ECEEF0 → #F8F8FA，外沿多了描边，两端变成半圆。绿色图标从 18 的圆角方块变成直径 16 的圆，左侧留白约 6 → 11。Featured in 和箭头从浅灰约 #9D9FA0 变成 #5C6168，地区名字宽 62 → 58。
   - **Impact**: 徽章边界更突出，图标和地区名在框里显得更小。

7. **[Event title] 标题缩成一行** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:40`)
   - **Evidence**: 原图在 November 后换行，Meetup 单占第二行。候选整句排在一行。相同首段的墨迹宽约 415 → 339，SG 字高 35 → 28.5，整段标题可见高度 98.5 → 36。主色约 #0F151A → #131517。
   - **Impact**: 活动名的视觉分量明显减弱，日程、报名卡和介绍整体提前出现。

8. **[Schedule & venue rows] 日程和地点排得更紧，图块变白** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:44`)
   - **Evidence**: 两个 40 × 40 图块的中心距 58 → 52，图块与文字间距 16 → 14。日期下半部和地点底色由 #F3F5F7 变成 #FFFFFF，圆角更大。月份栏高 16 → 18，日期数字变粗、变黑。定位针约 17 × 19 → 12 × 15。日期主文字宽 191 → 178.5，时间宽 173.5 → 154.5，场地名字高 12.5 → 10.5，城市名宽 64.5 → 56。外链箭头约 #ABB0B1 → #5C6168。
   - **Impact**: 白色图块更突出，时间地点文字和定位针相对变小。

9. **[Registration card] 操作按钮变大，确认信息和底栏的强调方式改变** (`compare/s1-right-column-card.png`, `compare/overview-screen-1-event-detail.png`, `src/features/event-detail/components/registration-card.tsx:49`)
   - **Evidence**: 卡高 300 → 311，圆角约 12 → 16，底边柔影换成细描边，内边距约 19 → 21。头像直径 40 → 44。倒计时从与头像顶端齐平变成居中，灰底 #EFF1F3 换成白底描边，橙色约 #E7763D → #C85D17。标题距头像底 17 → 22.5，字高 16.5 → 15。确认行宽 519.5 → 472.5，取消行宽 459.5 → 405.5，邮箱和取消链接从灰色变成 #131517，链接下划线更深。按钮高 30 → 36，圆角约 8 → 12，新增边线，标签更小更黑。扫码框换成二维码图案，钱包图标加大并带黑边，邀请箭头换成三节点分享图标。底栏分隔线由两端各缩进约 17 变成通栏，底栏高度约 80 → 67。底栏标题宽约 178 → 159，颜色从约 #A4A6A7 变为 #131517，副文和箭头也变深。
   - **Impact**: 按钮、链接和准备事项比原图更醒目，确认说明相对弱化。

10. **[About Event] 正文和链接的明暗关系反转，段距改变** (`compare/s1-right-column-about.png`, `src/features/event-detail/components/about-event-section.tsx:38`)
   - **Evidence**: 横线从标题下约 14 移到标题上约 23，标题宽 79.5 → 73。正文由近黑 #0F1317 变为灰色 #5C6168，链接由灰色约 #707479 变为近黑 #131517，下划线也更深。前两段文字起点间距约 46 → 39.5。粗体小标题宽 355 → 339，字重减轻，和下方正文之间的空白 9 → 21.5。
   - **Impact**: 链接比正文突出，小标题和紧随的说明看起来分成了两段。

11. **[Backdrop] 遮罩更暗，背景有明显模糊** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白画布从同一底色变为原图 #CED0D1、候选 #B6B8B9。封面内部同一点 x=350、y=162 为 #B58285 → #A30E22。沿 y=160 横穿封面左边缘，绿通道从亮到暗的主要过渡宽度由不足 1 增至约 5。候选使用 25% 黑色遮罩和 2 的模糊半径。
   - **Impact**: 原图仍能看清页面字形，红色被冲淡。候选背景文字发虚，封面仍是浓红色。

12. **[Modal container] 票窗下移约 108，顶部多出关闭区** (`compare/s2-modal.png`, `compare/overview-screen-2-ticket-modal.png`, `src/features/event-detail/components/ticket-pass-dialog.tsx:38`, `src/components/ui/dialog.tsx:39`)
   - **Evidence**: 左上角从 (586, 142) 变为约 (572, 250)，外框从 340 × 432.5 变为约 368 × 446，圆角约 16 → 24。顶部到虚线框的距离 28 → 60，右上角多了 ×。原图票面约 #F8F8F8，左缘透出淡红 #F6EFEF，候选为纯白。右侧中段外 5 处的阴影相对远处背景，绿通道降幅约 14 → 10，侧影更淡。
   - **Impact**: 票窗从画面中上部移到正中，整体更宽，顶部像多了一行工具栏。

13. **[QR frame] 虚线框从只围二维码变成包住整张票** (`compare/s2-modal.png`, `compare/overview-screen-2-ticket-modal.png`, `src/features/event-detail/components/ticket-pass-dialog.tsx:55`)
   - **Evidence**: 原框 284 × 276，底边在活动名上方。候选框约 328 × 366，一直延伸到姓名和邮箱下方。框距弹窗左右边缘 28 → 20，虚线更细、更深，约 #E7E7E7 → #DEDEDE。二维码仍为 200 × 200，左右留白 42 → 64，上方留白 38 → 29。码色从约 #131517 变为 #000000。
   - **Impact**: 原图二维码有独立边界，候选把二维码和所有文字圈成一组，码在框内显得更小。

14. **[Ticket details] 票名改居中，姓名和邮箱明显缩小** (`compare/s2-modal.png`, `compare/overview-screen-2-ticket-modal.png`, `src/features/event-detail/components/ticket-pass-dialog.tsx:66`)
   - **Evidence**: 票名由和姓名左对齐变为居中，字宽 230 → 203，距二维码底部约 60.5 → 30。横贯票面的约 340 宽点线变为内缩的约 286 宽短虚线。Name 和 Email 标签字高 10 → 8，近黑约 #151515 变成 #5C6168。值的字高约 13 → 9，姓名宽 77.5 → 61，邮箱列起点 x 从 760.5 变为 764.5，省略号前多显示约三个字符。
   - **Impact**: 票名与下方字段不再共用左边线，持票人信息的视觉分量下降。

### Low
1. **[Event cover] 封面周围的红色光晕很淡** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/event-cover.tsx:18`)
   - **Evidence**: 封面底边正中向下 10 处，原图为 #F2CFD4，候选为 #F2F0F2。距顶边 190、左边缘向外 12 处也从 #F4DEE3 变为 #F2F0F2。可见红色区域边长 330 → 328，边缘多了细线，圆角约 12 → 16。
   - **Impact**: 图案和排字一致，封面四周尤其底部少了明显的粉红色渐变。

2. **[Utility links] 联系链接更小更深，和摘要隔得更远** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/utility-links.tsx:86`)
   - **Evidence**: Contact the Host 字宽 111 → 96，颜色约 #A3A5A6 → #5C6168。摘要字底到链接字顶的间隔 29 → 33.5。原图能看到完整的 Report Event，候选在视口底边只露出字顶。这是前面内容下移的结果，不单独计级。
   - **Impact**: 联系链接更深、更紧凑，首屏只能读清一条工具链接。

COUNTS: H=0 M=14 L=2
