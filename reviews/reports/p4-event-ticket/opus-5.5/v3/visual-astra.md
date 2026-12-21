## Coverage
- 对比了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，查阅了 `compare/` 的两张总览和八张局部图。用原图补看了左栏底部、注册卡顶部和票面底部，覆盖全部 16 个组件。
- 在 3024×1890 原图上量了边界、间距、文字墨迹、分隔线、圆角和阴影，坐标及尺寸均折算为 CSS px。颜色取自截图实色区或笔画内部。以下数值按原图 → 候选图排列，文字尺寸指可见字形。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏起点偏低，栏间距过宽** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:39`)
   - **Evidence**: 两栏顶边 y 从 68 移到 97。内容仍以 x=756 居中，左右边界从 292–1220 变为 280–1232。左栏宽度保持 330，栏间距从 32 增到 48，右栏宽度从 566 增到 574。
   - **Impact**: 导航和正文之间多出一段空白，封面与活动信息也隔得更远。

2. **[Top navigation] 导航项靠近品牌，右侧控件向内收** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/components/site-header.tsx:24`)
   - **Evidence**: 品牌中心 x 从 26 到 74，Events、Calendars、Discover 图标左缘从 292.5、381、491.5 到 126.5、217.5、331.5。日历由单页变成叠页。时钟和 Create Event 起点从 1178.5、1308 到 1101、1243，搜索、铃铛和头像中心从约 1416、1448、1484 到 1362、1402、1442。头像直径从 24 到 28，外加描边。整排中心 y 从 26 到 28，底部多一条横线。原图浅灰导航约为 `#a0a0a3`，候选图 Events 为 `#131517`，其余图标和时钟约为 `#5c6168`。
   - **Impact**: 导航不再对齐左栏，Events 显得特别突出，右侧留白也更宽。

3. **[Presented by] 订阅按钮挤短了社群名** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/community/components/presented-by-card.tsx:15`, `src/features/community/components/subscribe-toggle.tsx:34`)
   - **Evidence**: 标志从 32 方形增到 44，细节变糊。标签和名称距栏左缘从 44 增到 56。约 30 的圆形人像勾选按钮变成 124×32 的勾选加 Subscribed 按钮，RubySG Meetups 被截为 RubySG Meet…，右箭头颜色加深。简介行距从 21 到 23，首行末尾的 us 和次行末尾的 make 都移至下一行。地球图标从 15 到 17，中心距左缘从 8 到 16，颜色从约 `#9ea0a2` 到 `#5c6168`，距简介末行从约 16 增到 25.5。
   - **Impact**: 订阅状态占据了名称的空间，简介与网站图标排得更松。

4. **[Hosted By] 分隔线移到标题上方，主办人列表更紧贴标题** (`compare/s1-left-column-bottom.png`, `src/features/event/components/hosted-by.tsx:12`)
   - **Evidence**: 原图横线距标题底部约 11，候选图横线在标题上方约 21。标题从约 `#63676b` 变为 `#131517`。标题底至首张头像从 28 缩到 20，两行头像中心距从 38 到 40。姓名笔画稍细，与头像间距约 8 到 10。X 从约 `#9d9fa0` 到 `#5c6168`，中心距右缘从 8 到 16。
   - **Impact**: 标题从列表上方的灰色栏头变成了横线下的深色小标题。

5. **[Going] 头像叠放变疏，标题与横线位置对调** (`compare/s1-left-column-bottom.png`, `src/features/event/components/going-list.tsx:12`)
   - **Evidence**: 标题由约 `#636668` 加深至 `#131517`，横线由标题下方约 11 移到上方约 20。标题下沿到头像从 28 缩到 14。六张头像直径从 24 到 28，中心间距约 14 到 20，整排宽从 95 增到 128。摘要宽约 224 到 230。
   - **Impact**: 人数和头像更抢眼，头像组占用的横向空间增加约三分之一。

6. **[Utility links] 多出横线，视口内只露出字顶** (`compare/s1-left-column-bottom.png`, `src/features/event/components/event-utility-links.tsx:10`)
   - **Evidence**: 原图两条浅灰链接分两行，首行距参会摘要底部约 29。候选图在摘要下约 26 处新增横线，约 48 处才出现同排的两组深灰字顶，颜色从约 `#9c9e9f` 到 `#5c6168`。到视口底部 y=945 为止只露出约 2.5 高的笔画。
   - **Impact**: 原图首屏能读到 Contact the Host 和 Report Event，候选图首屏读不到这两个入口。

7. **[Featured badge] 浅灰圆角标签变成描边胶囊** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:18`)
   - **Evidence**: 标签从约 192×27.5 增到 215×32。底色从 `#eceef0` 到 `#f8f8fa`，两端变成半圆并多出描边。地区图标由 18 的圆角方形变为直径 22 的圆形。Featured in 字宽从约 66.5 到 72，字色从约 `#999b9d` 到 `#5c6168`，地区名和箭头也更醒目。
   - **Impact**: 徽章更像独立按钮，原图里较淡的前缀与地区名之间的对比减弱。

8. **[Event title] 标题缩成一行** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:32`)
   - **Evidence**: 首字母 R 高约 34 到 29，Ruby SG November 宽约 416 到 360。原图 Meetup 独占第二行，两行字形总高约 98.5，候选图整行高约 38。标题与徽章间距从约 18.5 到 22.5。
   - **Impact**: 主标题的视觉分量减弱，日程及后续内容整体提前出现。

9. **[Registration card] 操作区放大，页脚和链接对比过强** (`compare/s1-right-column-card.png`, `compare/overview-screen-1-event-detail.png`, `src/features/registration/components/registration-card.tsx:34`, `src/features/registration/components/reminder-dialog.tsx:45`)
   - **Evidence**: 原图卡片有浅投影，候选图改用清晰描边，圆角约 12 到 16，内容左距从 19 到 17。头像直径从约 40 到 44 并加圈。倒计时从顶对齐改为垂直居中，约 132×25.5 到 148×28，底色由 `#f1f3f4` 到 `#f3e8e3`，亮橙数字变为棕橙色 `#a04a12`。确认标题宽从 84.5 到 97，确认行反而从约 520 缩至 473，邮箱和取消链接从灰色变为近黑色。按钮高从 30 到 36，日历和邀请按钮宽分别从 149、135 到 160、146，底色从 `#f0eff2` 到 `#eaeaea`，图文加深。扫描框变为二维码图标，钱包多了黑边，弯箭头变为上传图标。页脚横线从两端各内缩 17 变为通栏，页脚高度从约 80 降到 65，标题宽从 178 到 159，浅灰标题、摘要和箭头变为近黑标题与深灰辅文和箭头。
   - **Impact**: 操作按钮、邮箱、取消链接和准备事项都更突出，确认正文和页脚显得更小。

10. **[About Event] 分隔线换位，正文段距和链接强调改变** (`compare/s1-right-column-about.png`, `compare/s1-right-column-card.png`, `src/features/event/components/about-event.tsx:12`)
   - **Evidence**: 横线从标题下方约 14 移至上方约 21，标题色从约 `#64676b` 到 `#131517`。标题底部到问候语从约 35 缩到 21，前两段起点间距从约 44 到 36。粗体小标题宽从 355 缩至 339，与下一行起点间距从约 24 增到 36。正文第二段宽约 448 到 440。链接从灰色 `#696e74` 变成正文色 `#131517`，下划线从约 `#e3e5e6` 加深至 `#878c94`。
   - **Impact**: 开头排得更紧，讲题和说明间多了一段空白，链接主要靠下划线区分。

11. **[Backdrop] 遮罩更暗，背景明显模糊** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:25`)
   - **Evidence**: 两张详情页空白处均为 `#f3f5f7`。弹窗打开后，坐标 100、300 处从原图的 `#ced0d1` 变为候选图的 `#b6b8b9`。封面内 350、175 处从 `#b58285` 变为 `#a30e22`。在 y=200，封面左缘从约 1 px 的清晰边界变成约 8 px 宽的渐变，背景文字也失焦。
   - **Impact**: 原图保留了清晰、褪色的页面，候选图的红色更浓，背景内容更难辨认。

12. **[Modal container] 票面下移、增高并多出标题栏** (`compare/s2-modal.png`, `compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:44`, `src/features/ticket/components/ticket-pass-dialog.tsx:40`)
   - **Evidence**: 弹窗从 340×432.5 变成 352×501，顶部 y 从 142 到 222.5，中心 y 从约 358 到 473。原图直接显示二维码框，候选图上方多了 TICKET PASS 和右侧关闭叉号。原图表面约 `#f8f8f8`，左上透出淡红色，候选图整块为 `#ffffff`。候选图底部阴影更浅，底边下方 40 处与各自空白背景的绿色通道差从约 18 降到 6。
   - **Impact**: 票面从屏幕偏上方移到正中央，多了一整排窗口控件。

13. **[QR frame] 二维码过大，框内留白缩窄** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-pass-dialog.tsx:48`)
   - **Evidence**: 虚线框从 284×276 增至 320×320，距弹窗两侧从 28 缩至 16。二维码边长从 200 到 286，框外缘到码图的左右距离从 42 到 17，上下从 38 到 17。圆角约 16 到 12，虚线由约 2 粗的浅灰变为 1 粗的较深灰。码图从约 `#131517` 变为纯黑，底色变为纯白。
   - **Impact**: 二维码边长增加 43%，几乎占满虚线框。

14. **[Ticket details] 票名改为居中，姓名和邮箱缩小** (`compare/overview-screen-2-ticket-modal.png`, `src/features/ticket/components/ticket-pass-dialog.tsx:59`)
   - **Evidence**: 票名由对齐二维码框左缘变为居中，字宽从约 230 到 203，笔画变细。原图横贯票面的浅色点线变为两侧各缩进 16 的短虚线。Name 和 Email 起点间距从 146 到 168，标签从近黑色 `#101110` 变为灰色 `#5c6168`。姓名字形宽从约 77.5 到 69.5，高从 13 到 10.5。邮箱省略号前多显示了 3 个字符。
   - **Impact**: 票名不再与姓名左对齐，持票人信息显得更小、更分散。

### Low
1. **[Event cover] 封面周围的红光减弱** (`compare/s1-left-column-top.png`, `src/features/event/components/event-cover.tsx:16`)
   - **Evidence**: 在封面下边中央往下 10 处，背景从 `#f2cfd4` 变为 `#f2ecef`，左边缘往外 10、距顶部 100 处从 `#f1dce1` 变为 `#f2eef1`。红色图面从 330×330 到 328×328，外沿多一道细边，圆角约 12 到 16。
   - **Impact**: 封面下方和两侧的粉红色晕染更淡，边角更圆。

2. **[Schedule & venue rows] 图块与文字靠得更近，日期和箭头加深** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:36`)
   - **Evidence**: 两个 40 方形图块到文字的间距从 16 到 12，行中心距从 58 到 56。日期和时间字宽分别从约 191、174 到 204、181。图块底色略亮，日期数字从约 `#65676a` 到 `#151517`，定位针宽从 17 到 15，外链箭头从约 `#abaeb0` 到 `#5c6168`。
   - **Impact**: 两行略紧，日期数字与地点旁的箭头更显眼。

COUNTS: H=0 M=14 L=2
