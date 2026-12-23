## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全屏图，`compare/` 下全部 10 张对比图，另在 `.scratch/` 里自裁放大了导航、Presented by、徽章、日程行、卡片按钮行。
- 用 Pillow 在 3024×1890 原图上量了行列投影、包围盒、扫描线颜色，全部换算成 CSS px：画布色、两栏的起止 x 和起始 y、封面尺寸与圆角与光晕衰减、导航各项位置与颜色、左栏每行文字的 y 与宽度、徽章与日期块与卡片与按钮的边界和填充色、正文行距与同一句文字的宽度比、遮罩前后同一点的颜色、弹窗与二维码框与分隔线的边界、虚线节奏、圆角轮廓。
- 源码只用来定位样式出处。未发现的差异：画布色两边都是 `#f3f5f7`，封面 328–330 px 见方且圆角一致，弹窗圆角两边都约 16 px，二维码都是 200 px。

## Findings

### High
None.

### Medium
1. **[Page layout] 内容区更宽、栏距更大、整体下移 37 px** (`compare/overview-screen-1.png`, `src/app/page.tsx:20`)
   - **Evidence**: 参考内容区 x 292–1220，宽 928；候选 x 280–1232，宽 952。栏距参考 32，候选 40。右栏宽参考 566，候选 582。左栏起点左移 12 px，右栏右边界右移 12 px。封面顶边参考 y 68.5，候选 y 106；右栏徽章顶边参考 y 68，候选 y 105，两栏都下移约 37 px。
   - **Impact**: 整页内容比参考低一截，首屏底部少露出约 37 px 的内容，两栏比例和留白也和参考不一样。

2. **[Top navigation] 导航项位置、颜色、图标都和参考不同，还多了一条底线** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/event-navigation.tsx:18`)
   - **Evidence**: 参考的 Events / Calendars / Discover 从 x 292 起，和内容栏左缘对齐；候选紧跟品牌标从 x 118.5 起，偏左 174 px。品牌标参考在 x 16.5，19 px，浅灰 `#989a9c` 细四角星；候选在 x 67，22 px，深灰 `#515151` 粗实心星。右侧头像右缘参考 x 1496，候选 x 1452；头像参考 24 px，候选 32 px。导航文字参考全是浅灰 `#989a9c`，候选是 `#525252`，其中 Events 是近黑 `#131517` 的选中态。Events 图标参考是票券，候选是叠层。时钟参考 `#989a9c`，候选 `#5c6168`。导航项间距参考 21，候选 33.5。导航内容垂直中心参考 y 26，候选 y 32。候选在 y 64 有一条横贯全宽的 `#e1e3e5` 底线，参考没有。
   - **Impact**: 导航看起来是另一套样式：颜色重、Events 被高亮、链接不跟内容栏对齐，顶部多一条分隔线。

3. **[Event cover] 红色环境光晕几乎没有，多了一圈灰边** (`compare/s1-left-column-top.png`, `src/app/page.tsx:22`)
   - **Evidence**: 封面左缘外 2 / 10 / 20 / 30 px 处，参考是 `#f0d5d7` / `#f1dce1` / `#f4e6e8` / `#f5edf0`，候选是 `#f2eef0` / `#f2f0f3` / `#f3f3f5` / `#f3f5f7`。封面下方 2 / 20 / 40 px 处，参考是 `#efc8cc` / `#f2d9dd` / `#f4eaee`，候选是 `#f2eef0` / `#f2f3f5` / `#f3f5f7`。按绿色通道算，候选光晕强度约为参考的五分之一，范围约 20 px 对参考的 40–60 px，也没有参考那种向下更重的偏移。候选封面外缘多一圈 1 px 的 `#e0dcde` 描边，参考没有。尺寸和圆角一致。
   - **Impact**: 参考里封面四周尤其下方有明显的粉红光晕，候选看上去只是一张带细边的平图。

4. **[Presented by] 离封面远了 41 px，Logo 和订阅按钮偏大，图标不同** (`compare/s1-left-column-top.png`, `src/features/event/event-community.tsx:12`, `src/features/event/registration-controls.tsx:41`)
   - **Evidence**: 封面底到 Logo 顶的距离参考 28，候选 69。Logo 参考 32 px，候选 40 px。订阅按钮参考 30 px 圆、填充和背景几乎同色、图标是带勾的人像 `#585556`；候选 36 px 圆、填充 `#eaeaeb`、图标是带勾的铃铛 `#252525`。名称后的箭头参考浅灰 `#9f9c9d`，候选近黑 `#131517`。描述第一行参考断在 "Join us"，候选断在 "Join"，三行的断行都不同；行距参考 21，候选 22.5。地球图标参考贴左缘 x 292.5、颜色 `#989a9c`；候选右缩 8 px 到 x 288.5 相对栏左缘 280、颜色 `#5b6067`。
   - **Impact**: 封面和主办方信息之间空出一大块，Logo 与按钮比参考大一号，按钮图标含义也变了。

5. **[Hosted By] 标题和分隔线上下颠倒，头像偏大，名字偏小偏细** (`compare/s1-left-column-bottom.png`, `src/features/event/event-community.tsx:26`)
   - **Evidence**: 参考是灰色中等字重标题 `#5d6165` 在上，分隔线在标题下方 11 px；候选是分隔线在上，近黑半粗标题 `#131517` 在线下方 20 px，标题和列表之间没有线。头像参考 24 px，候选 28 px。"Ted Johansson" 宽度参考 110，候选 99.5，小约 10%，字重也从中等变成常规。X 图标参考浅灰 `#999b9d`、距栏右缘 1.5 px；候选 `#5c6168`、距栏右缘 8.5 px。行距参考 38.5，候选 40。
   - **Impact**: 小节的层次反了：参考是弱标题加强名字，候选是强标题加弱名字，分隔线位置也不对。

6. **[Going] 标题和分隔线颠倒，头像堆宽了 44%** (`compare/s1-left-column-bottom.png`, `src/features/event/event-community.tsx:46`)
   - **Evidence**: 参考是灰色标题 `#5c6064` 在上、线在下；候选是线在上、近黑半粗标题在下。头像参考 24 px、六个共宽 95.5、相邻间距约 14；候选 28 px、共宽 138、相邻间距约 22。标题到头像的距离参考 28 且中间隔着线，候选 10。
   - **Impact**: 头像堆明显更长、重叠更少，标题比参考抢眼。

7. **[Utility links] 两个链接从上下两行变成同一行，并且掉到视口底边** (`compare/s1-left-column-bottom.png`, `src/features/event/event-community.tsx:58`)
   - **Evidence**: 参考里 "Contact the Host" 在 y 847.5、"Report Event" 在 y 876，上下排列，左缘都在 x 292.5，颜色 `#97999b`。候选两者并排在同一行，x 281 和 x 408.5，顶边在 y 941.5，视口内只露出 3.5 px，颜色 `#5c6168`。
   - **Impact**: 参考首屏能完整看到的两个链接，在候选里基本看不到，排布方式也不同。

8. **[Featured badge] 胶囊外形、底色、图标形状都不同** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:8`)
   - **Evidence**: 参考是无边框的圆角矩形，高 27.5，填充 `#edeff1` 比画布略深；候选是全圆角胶囊，高 32，高了 16%，填充 `#f8f8fa` 比画布浅，带 1 px `#e5e6e8` 描边。图标参考是 19 px 圆角方形，候选是圆形。"Featured in" 参考 `#919395`，候选 `#5c6168`。箭头参考 `#969899`，候选 `#5c6168`。
   - **Impact**: 徽章从一块低调的浅灰底变成带边框的白色药丸，文字也更深。

9. **[Registration card] 分隔线通栏、页脚行变强调、按钮偏大、文字偏小、倒计时颜色不对** (`compare/s1-right-column-card.png`, `src/features/event/registration-card.tsx:31`, `src/features/event/registration-controls.tsx:81`)
   - **Evidence**: 卡片参考无描边、底部有柔和阴影；候选是 1 px `#e5e6e8` 描边、无阴影。内部分隔线参考两侧各缩进 17 px，x 671.5–1203.5；候选通栏 x 650–1232。"Get Ready for the Event" 参考是浅灰 `#97999b`，候选是近黑半粗 `#131517`；副标题参考 `#989a9c`，候选 `#5c6168`。按钮高参考 30，候选 36，高了 20%；填充参考 `#f1f1f3`，候选 `#eaeaeb`；文字参考 `#55565a`，候选 `#262626`。二维码按钮和邀请按钮的图标造型不同，邀请图标参考是弯箭头，候选是托盘上箭头。确认文案宽度参考 520，候选 473，小 9%；邮箱参考和正文同为灰色 `#5d6165`，候选是近黑 `#131517`。取消报名一行宽度参考 460，候选 405.5，小 12%，链接下划线参考很淡，候选是实线。倒计时时间参考亮橙 `#ff7736`，候选棕色 `#a7470d`；倒计时胶囊宽参考 126.5，候选 113.5；胶囊参考和头像顶对齐、距卡片顶 19.5，候选垂直居中、距卡片顶 30。"You're In" 参考用弯引号、宽 86，候选直引号、宽 81。
   - **Impact**: 卡片整体对比度更高：按钮更大更深，页脚行从弱化提示变成醒目标题，正文反而更小，倒计时的橙色强调变成暗棕色。

10. **[About Event] 标题和分隔线颠倒，正文小一号导致断行不同，链接样式不同** (`compare/s1-right-column-about.png`, `src/features/event/event-overview.tsx:43`)
    - **Evidence**: 参考是灰色标题 `#5a5e61` 在 y 691、线在其下 y 715.5；候选是线在 y 714.5、近黑半粗标题在其下 y 735.5。同一句 "We have an exciting talk…" 宽度参考 448，候选 411，小 8%。段间距参考 44，候选 35；行距参考 24，候选 23。小标题参考紧贴下一段，间距 24；候选和下一段隔开 35，字重也更粗，竖画约 2.75 px 对 2 px。断行不同：参考在 "The One Person" 后换行，候选整段 "The One Person Framework" 在一行；下一段参考断在 "demonstration,"，候选断在 "and get"。链接参考是灰色 `#6d7174` 加很淡的下划线 `#e0e2e4`，候选是近黑 `#131517` 加实线下划线。
    - **Impact**: 正文更小更密，同样高度里多出近一行内容，链接和小标题比参考醒目得多。

11. **[Backdrop] 遮罩更暗、不褪色，还加了模糊** (`compare/overview-screen-2.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:32`)
    - **Evidence**: 画布色经遮罩后参考是 `#ced0d1`，候选是 `#b6b8b9`，暗了约 24 级。封面红色参考被冲淡成灰粉 `#b58285`，候选仍是深红 `#a30d22`。参考的深色文字变成 `#676b6c`，说明参考是一层浅灰半透明罩，候选是 25% 的黑。封面边缘的过渡参考不超过 1 px，候选约 7 px，候选对页面做了模糊，参考没有。
    - **Impact**: 参考里背后的页面是清晰但褪色发白的，候选里是偏暗、颜色仍然鲜艳、文字发糊的。

12. **[Modal container] 弹窗低了 112 px，多了标题栏和关闭按钮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:51`, `src/features/event/ticket-dialog.tsx:18`)
    - **Evidence**: 参考弹窗 x 586–926、y 142–574.5，340×432.5，垂直中心 y 358；候选 x 580–932、y 253.5–692.5，352×439，垂直中心 y 473，在视口正中。顶边低了 112 px，宽了 12 px。候选顶部多一行 "Ticket QR Code" 标题，x 604.5–718、y 278–296.5，右上角多一个 X 关闭图标，x 896.5–907.5；参考都没有。表面参考是半透明近白，压在封面上的部分透出粉色 `#f6efef`，其余 `#f8f8f8`；候选是不透明纯白 `#ffffff`。圆角两边一致。
    - **Impact**: 弹窗位置明显偏下，并且带着参考里没有的标题和关闭按钮。

13. **[QR frame] 虚线框小了 15–18%，内边距只有参考的四成** (`compare/s2-modal.png`, `src/features/event/ticket-dialog.tsx:21`)
    - **Evidence**: 参考虚线框 x 614–898、y 170–446，284×276，撑满弹窗内容宽度；候选 x 639–873、y 317.5–551.5，234×234，居中且不撑满。二维码到框的内边距参考左右 42、上下 38，候选四边 16。虚线参考粗 2 px、`#e9e9e9`、4 实 2 空；候选粗 1 px、`#dddede`。二维码本身都是 200 px。
    - **Impact**: 二维码紧贴着一圈细虚线，少了参考里那种宽松的票面留白。

14. **[Ticket details] 活动名居中而不是左对齐，文字偏小，标签变灰，分隔线不通栏** (`compare/s2-modal.png`, `src/features/event/ticket-dialog.tsx:24`)
    - **Evidence**: 活动名参考左对齐于 x 614.5，宽 231.5；候选居中于 x 650.5–862，宽 211.5，小 9%。分隔线参考横贯弹窗全宽 x 586–927，粗 2 px 点状；候选缩进到 x 604–908，粗 1 px 虚线。"Name" / "Email" 标签参考是近黑 `#0a0a0a`，候选是灰色 `#5c6168`。"Alex Smith" 宽度参考 78，候选 70.5，小 10%。Email 列起点相对 Name 列参考偏移 146，候选 160.5。邮箱截断位置参考是 "alexsmith.mobbi…"，候选是 "alexsmith.mobbin+…"。活动名到分隔线的距离参考 15，候选 22.5；分隔线到标签参考 15，候选 20.5。
    - **Impact**: 票面下半部分的对齐方式和层次都变了：标题居中、标签弱化、字更小，分隔线不再像票据撕线那样贯穿整张票。

### Low
1. **[Event title] 标题更粗，行距紧 3 px** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:13`)
   - **Evidence**: 小写字母竖画宽度参考约 5.75 px，候选约 7.5 px，候选是 700 字重。两行基线间距参考 55.5，候选 52.5。字形高度参考 43.5，候选 45.5。颜色参考 `#02080d`，候选 `#131517`。断行相同，首行宽度 415.5 对 417.5。
   - **Impact**: 并排看标题更黑更挤，单看不明显。

2. **[Schedule & venue rows] 主文字小一号更粗，图标和日期数字从灰变黑** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:15`)
   - **Evidence**: "Wednesday, November 13" 宽度参考 191，候选 178.5，小 6.5%，字重从中等变半粗。日期块里的 "13" 参考是灰色常规 `#5c5d61`，候选是近黑半粗 `#131517`。定位图标参考 `#5f6163`，候选 `#131517`。外链箭头参考是浅灰 `#a6aaab` 的小图标、距文字 8.5 px，候选是紧贴文字的近黑 "↗" 字符。图块到文字的间距参考 16.5，候选 12.5。两行的间距参考 58，候选 54。图块都是 40 px。
   - **Impact**: 结构一致，但图块内容和箭头比参考重，文字略小。

COUNTS: H=0 M=14 L=2
