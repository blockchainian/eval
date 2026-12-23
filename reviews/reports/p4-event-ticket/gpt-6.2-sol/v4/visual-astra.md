## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并查看了 `compare/` 的两张总览和八张原尺寸局部图，覆盖全部 16 个组件。
- 四张原图均为 3024 × 1890，视口 1512 × 945，DPR 为 2。下文数值按参考图 → 候选图排列，长度均为 CSS px，坐标从视口左上角起算。量了边界、间距、文字墨迹、分隔线和图标，采样了底色、文字、光晕、遮罩和阴影。文字宽高指可见字形范围，颜色为代表性取样。整体偏移只记一次。

## Findings

### High
1. **[Utility links] 两个链接并排挤在屏幕底边，文字看不清** (`compare/s1-left-column-bottom.png`, `src/features/event/event-community.tsx:58`, `src/features/event/action-dialogs.tsx:82`)
   - **Evidence**: 参考图中 Contact the Host 和 Report Event 左对齐分两行，字顶分别在 y≈847.5 和 876。候选图中两段文字从 x≈281 和 408.5 同行开始，字顶都在 y≈941.5，画面内只剩约 3.5 高的深灰色笔画，原图两行浅灰文字完整可见。
   - **Impact**: 在同一视口里，原本可以直接读到的两个链接都只露出字顶。

### Medium
1. **[Page layout] 主体起点偏低，两栏合计更宽** (`compare/overview-screen-1.png`, `src/app/page.tsx:20`)
   - **Evidence**: 两图画布均为 #F3F5F7，主体水平居中。左右外边距 292 → 280，内容宽 928 → 952。左栏保持 330，栏间距 32 → 40，右栏宽 566 → 582。封面和右栏徽章的顶边都从 y=68 移到 105。
   - **Impact**: 导航下方留白增多，两栏整体低了 37，左栏偏左，右栏向两边扩展。

2. **[Top navigation] 品牌、主导航和右侧控件重新分布** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/event-navigation.tsx:18`, `src/features/event/event-navigation.tsx:46`)
   - **Evidence**: 导航中心线 y=26 → 32，候选图在 y=64 多出通栏底线。品牌中心 x=26 → 78，约 17 的细尖星变成 22 的粗圆角星。Events、Calendars、Discover 图标左缘 x≈292/381/491.5 → 118.5/220/343.5，项目间空隙约 21 → 33。票根换成叠层，日历轮廓更方。三项原为浅灰约 #A1A1A4，候选图 Events 为 #131517，其余为 #525252。时钟和 Create Event 左缘 x≈1178.5/1308 → 1085/1225，时钟明显变深。搜索和铃铛中心 x≈1416/1448 → 1350.5/1394.5，两者也由浅灰变深灰，铃铛轮廓变长。头像直径 24 → 32，右边距 16 → 60。
   - **Impact**: 主导航脱离左栏对齐线，贴近品牌，右侧工具向内收，整条导航更醒目。

3. **[Event cover] 红色光晕几乎消失** (`compare/s1-left-column-top.png`, `src/app/page.tsx:22`, `src/app/page.tsx:31`)
   - **Evidence**: 两图外框均为 330 × 330。以各自封面为准，底边中点向下 10 处为 #F2CFD4 → #F2F0F3，向下 30 处为 #F3E2E6 → #F3F5F7。左边中点向外 10 处为 #F1DCE1 → #F2F0F3。
   - **Impact**: 参考图两侧和下方有明显的粉红色晕染，候选图封面外围接近画布原色。

4. **[Presented by] 封面下方空隙过大，标志和订阅按钮放大** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/app/page.tsx:20`, `src/features/event/event-community.tsx:11`, `src/features/event/registration-controls.tsx:41`)
   - **Evidence**: 封面底边到社区标志的距离 28 → 68，标志 32 → 40。小标签和名称相对栏左缘缩进约 45 → 51，名称宽约 127 → 115.5，右箭头由浅灰变近黑。订阅圆钮直径约 30 → 36，人物加勾换成深色铃铛加勾。简介行距约 21 → 22–23，首行末尾从 “Join us” 变成 “Join”，末行从 “new friends.” 变成 “make new friends.”。地球图标中心距栏左缘 8 → 16.5，颜色约 #9A9C9E → #5C6168。
   - **Impact**: 社区信息与封面明显分开，图标比社区名更突出，简介换行也变了。

5. **[Hosted By] 分隔线移到标题上方，头像和人名比例改变** (`compare/s1-left-column-bottom.png`, `src/features/event/event-community.tsx:26`)
   - **Evidence**: 参考图横线在标题字顶下方约 24，候选图在字顶上方约 21.5。标题由灰色变为 #131517。标题字顶到首个头像顶边 41 → 25.5，头像直径 24 → 28，两行中心距 38 → 40。姓名更细，首行字宽 110 → 99.5，缩进约 32 → 36。X 图标由浅灰变深灰，中心距右缘约 8 → 15。
   - **Impact**: 标题和名单靠得更近，头像更抢眼，人名的强调减弱。

6. **[Going] 头像重叠减少，标题和横线顺序颠倒** (`compare/s1-left-column-bottom.png`, `src/features/event/event-community.tsx:46`)
   - **Evidence**: 灰色标题下方约 24.5 的横线移到深色标题上方约 21。标题字顶到头像顶边约 41.5 → 24。六个头像直径 24 → 28，中心间距约 14 → 22，整组宽 95 → 138。下方摘要仍为一行，字宽约 223.5 → 230，笔画更细。
   - **Impact**: 原来紧密叠放的头像明显散开，标题与头像之间少了一道分隔。

7. **[Featured badge] 低对比度圆角标签变成描边胶囊** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:8`)
   - **Evidence**: 外框约 192 × 28 → 196 × 32，底色约 #ECEEF0 → #F8F8FA，新增 #E5E6E8 描边，两端变成半圆。绿色图标由圆角方形变成圆形，左侧留白约 6 → 11。“Featured in” 和箭头由浅灰变为 #5C6168，Singapore 仍较粗，字宽约 62 → 58。
   - **Impact**: 徽章更高，外轮廓更突出，前缀和地区名之间的明暗差缩小。

8. **[Schedule & venue rows] 日期和场地名称缩小，图标加深** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:15`)
   - **Evidence**: 两个图块均为 40 × 40，中心距 58 → 54，图块到文字的间距 16 → 12，主次行字顶间距约 24 → 20。日期宽约 191 → 178.5，场地名 66 → 59.5，时间行反而由 173.5 增至 180.5。图块接近画布的底色变成 #F8F8FA，月份字宽 17.5 → 21.5。日号和定位针从灰色变为近黑，针宽 17 → 15。外链箭头约 #A6AAAB → #131517，和场地名间隔约 8.5 → 5.5。
   - **Impact**: 两组信息更紧凑，主次文字大小接近，图标比参考图显眼。

9. **[Registration card] 操作按钮放大，页脚过重，卡内分区比例改变** (`compare/s1-right-column-card.png`, `src/features/event/registration-card.tsx:31`, `src/features/event/registration-controls.tsx:81`, `src/features/event/action-dialogs.tsx:71`)
   - **Evidence**: 卡高约 300 → 305，底色同为 #F8F8FA，参考图下沿有柔和阴影，候选图为 #E5E6E8 实线，线外即画布色。头像 40 → 42，内缩 19 → 21。倒计时从与头像顶对齐变成低 9，约 131 × 26 → 127 × 24，橙色约 #E8763C → #A7470D。状态标题宽约 84.5 → 80.5，确认行宽 519.5 → 472.5，邮箱从灰色加粗变为近黑。按钮高 30 → 36，日历和邀请按钮宽 149/135 → 161/146，底色约 #F0EFF2 → #EAEAEB，文字约 #5F6164 → #262626。日历轮廓更方，扫码框换成二维码图案，钱包图标宽约 13.5 → 19 且有深色外框，邀请的弯箭头换成向上分享图标。取消行宽 459.5 → 405，链接下划线加深。分隔线从左右内缩约 17 变成通栏，线下区域高约 80 → 65。页脚标题宽 177 → 159，原本同为浅灰的标题、摘要和箭头变成近黑标题配深灰摘要和箭头。
   - **Impact**: 确认和取消文字占比下降，操作区和准备事项明显抢眼，页脚更紧。

10. **[About Event] 标题横线换位，段落节奏和链接换行改变** (`compare/s1-right-column-about.png`, `src/features/event/event-overview.tsx:43`)
   - **Evidence**: 横线从灰色标题字顶下方约 24 移到近黑标题上方约 21.5。开场两段和小标题之间的字顶间距约 44 → 35，小标题到下一行反而约 24 → 35。第二段字宽 448 → 411，小标题宽 355 → 325，字更小、笔画更粗。链接从灰字约 #6A7076 配浅下划线变成 #131517 配深下划线，“Framework” 从下一行移回上一行。
   - **Impact**: 正文前两段更密，小标题和说明分开，链接的断行和强调方式都不同。

11. **[Backdrop] 遮罩更暗，背景模糊且保留强烈红色** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:32`)
   - **Evidence**: 空白处 (30, 400) 从 #CED0D1 变为 #B6B8B9，相对原画布亮度降幅约 15% → 25%。封面纯色处 (340, 220) 从灰粉 #B58285 变成深红 #A30D22。沿 y=230 横穿各自封面左边，参考图边缘清楚，候选图在边缘左右约 4 范围内连续过渡，导航和正文也有明显模糊。
   - **Impact**: 参考图能辨认底页文字，候选图文字发虚，红色封面仍很突出。

12. **[Modal container] 弹窗下移，多出标题栏和关闭按钮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:51`, `src/features/event/ticket-dialog.tsx:17`)
   - **Evidence**: 两图水平中心均为 x=756，弹窗从 (586, 142)、340 × 432.5 变为 (580, 253.5)、352 × 439，顶部低 111.5。参考图顶部直接是二维码框，候选图有 “Ticket QR Code” 和右上角 ×。参考图表面约 #F8F8F8，靠封面一侧泛粉约 #F6EFEF，候选图为纯白。沿 x=750 在各自底边下方 60 处取样，参考图阴影 #C2C4C6 仍明显深于背景 #CED0D1，候选图 #B5B7B8 已接近背景 #B6B8B9。
   - **Impact**: 票面由偏上方的浮层变成居中的白色对话框，顶部多了一排控件，底部阴影范围更小。

13. **[QR frame] 虚线框明显缩小，码和边框之间留白不足** (`compare/s2-modal.png`, `src/features/event/ticket-dialog.tsx:21`)
   - **Evidence**: 二维码均为 200 × 200，深色模块约 #131517 → #000000。外框 284 × 276 → 234 × 234，码到框外沿的水平距离 42 → 17，垂直距离 38 → 17。灰色虚线由约 2 宽变成 1 宽，线段也更短、更深。框距弹窗两侧 28 → 59。
   - **Impact**: 原本接近票面全宽的二维码区缩成紧贴码面的正方框，留白集中到了框外。

14. **[Ticket details] 活动名改为居中，分隔线缩短，字段层级减弱** (`compare/s2-modal.png`, `src/features/event/ticket-dialog.tsx:24`)
   - **Evidence**: 活动名从左对齐改为居中，距弹窗左缘约 29 → 70.5，字宽 230 → 211.5，字重更轻。其下通栏点状线变为两端各内缩 24 的细虚线，距标题字底约 15.5 → 22.5。Name、Email 两列起点间距 146 → 160，标签由近黑变为 #5C6168。姓名字宽约 77.5 → 69.5，值的字高约 13 → 11，与标签接近。邮箱省略号前从 “mobbi” 延长至 “mobbin+”。
   - **Impact**: 标题和姓名失去共同左对齐线，信息区的标签与值更接近同一字号，邮箱显示长度也不同。

### Low
1. **[Event title] 两行标题略粗，字距和行距偏紧** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:13`)
   - **Evidence**: 两图均在 November 后换行。两行字顶间距约 55 → 52，SG 到 November 的净空约 15 → 12.5。用相同绿色通道低于 128 的阈值统计，两行深色笔画总面积约 8423 → 9685 平方 CSS px，首行总宽仅从约 415 变为 417.5。字色从略偏蓝的 #0F151A 变为 #131517。
   - **Impact**: 标题轮廓和断行接近，候选图笔画更厚，行间更紧。

COUNTS: H=1 M=14 L=1
