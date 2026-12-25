## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，查看了 `compare/overview-screen-1.png` 和 `compare/overview-screen-2.png`。核对了 8 张原尺寸局部对比图，两侧均与对应原图裁切一致。
- 视口为 1512×945，原图为 3024×1890。以下按参考图 → 候选图列出，长度均为 CSS px。测量了边界、间距、圆角、文字着色范围、换行、色块、阴影和遮罩边缘。文字宽高指可见字形范围。两栏整体偏移只计入 Page layout。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏整体下移，栏间空白增宽** (`compare/overview-screen-1.png`, `src/app/page.tsx:23`, `src/features/navigation/header.tsx:24`)
   - **Evidence**: 画布同为 `#F3F5F7`，内容均水平居中。左右边界从 x=292–1220 扩至 268–1244，总宽 928 → 976。左栏宽仍为 330，栏间距 32 → 58，右栏宽 566 → 588。封面和徽章顶边均从 y=68 移到 104。
   - **Impact**: 导航下方空白变多，左栏更靠左，两栏分得更开，首屏能看到的正文变少。

2. **[Top navigation] 导航项紧靠品牌，深色图标更抢眼** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/header.tsx:24`, `src/features/navigation/header.tsx:45`)
   - **Evidence**: 导航中心线 y=26 → 32。星标中心 x=26 → 50，宽约 17 → 27。三项菜单起点 x=292 → 92，Events 票根变为倾斜，文字加粗，和星标一起从浅灰约 `#A3A5A6` 变为 `#131517`。其余菜单、时钟、搜索及铃铛改用深灰 `#5C6168`，日历和铃铛轮廓也变了。时钟文字稍小，时钟与 Create Event 起点分别左移约 46、45。搜索和铃铛间距从约 32 增至 40，头像直径 24 → 32，右边距 17 → 32。
   - **Impact**: 菜单失去与左栏的对齐，Events 像被单独选中，右侧控件也更重、更靠内。

3. **[Event cover] 圆角增大，红色光晕分布改变** (`compare/s1-left-column-top.png`, `src/app/page.tsx:28`, `src/app/page.tsx:37`)
   - **Evidence**: 封面均为 330×330。按红色边界估算，圆角半径约 12 → 24。距上下边中点各 8 处，参考图上方为 `#F3E9EC`、下方为 `#F2CDD0`，候选图两处均为 `#F0DEE2`。左侧向外 48 处从 `#F3F3F5` 变为 `#F2EEF1`。
   - **Impact**: 四角更圆，封面下沿的红光减弱，上方和两侧的淡粉色扩散得更远。

4. **[Presented by] 标志和订阅按钮放大，简介换行改变** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:14`, `src/features/community/subscription.tsx:13`)
   - **Evidence**: 标志从 32×32 放大至 40×40，内部白线变糊，与文字间距约 12 → 8。小标签宽度相近，社区名宽约 127 → 116，右箭头从浅灰变成近黑。订阅圆钮直径 30 → 36，人物加勾变成单个勾。简介前两行分别从 “Join us” 和 “make” 结尾改为 “Join” 和 “and”，末行由 “new friends.” 变成 “make new friends.”。网站图标从约 `#A0A2A4` 加深到 `#5C6168`。
   - **Impact**: 两侧图形比社区名更突出，订阅图标少了人物轮廓，简介末行也更长。

5. **[Hosted By] 分隔线移到标题上方，头像与姓名比例改变** (`compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:7`, `src/features/community/community.tsx:32`)
   - **Evidence**: 分隔线从标题下约 11 移到标题上约 17，标题底到首个头像的空白约 28 → 14。头像直径 24 → 28，姓名变小、变细，首行姓名宽 110 → 100.5。X 图标宽约 12 → 15，右边距 2 → 8.5，颜色从约 `#A1A3A5` 加深到 `#5C6168`。
   - **Impact**: 标题更贴近名单，头像和 X 图标更显眼，姓名的强调减弱。

6. **[Going] 头像叠放变松，整排明显加长** (`compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:50`)
   - **Evidence**: 分隔线也从标题下移至标题上。六个头像直径 24 → 32，相邻中心距约 14 → 24，整排宽约 96 → 152。摘要与头像的间隔仍约 13，文字宽约 224 → 230，灰色从约 `#676B6E` 变为 `#5C6168`。
   - **Impact**: 头像露出的面积大得多，在这一栏里占了近一半宽度。

7. **[Event title] 标题放大，November 换到第二行** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:21`)
   - **Evidence**: 参考图两行为 “Ruby SG November” / “Meetup”，候选图为 “Ruby SG” / “November Meetup”。同一段 “Ruby SG” 宽约 181 → 194，高约 43.5 → 49.5，笔画更粗、字距更紧。两行起点的垂直间距都约 55。
   - **Impact**: 标题从上长下短变成上短下长，第二行成为视觉重心。

8. **[Registration card] 倒计时和操作按钮放大，底栏对比增强** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:40`, `src/components/ui/button.tsx:20`, `src/features/registration/reminder-settings.tsx:51`)
   - **Evidence**: 卡面同为 `#F8F8FA`，圆角约 12 → 16，浅投影变成清晰细边。头像直径 40 → 44。倒计时从与头像顶对齐变为垂直居中，胶囊约 132×26 → 160×32，数字高约 10 → 14，亮橙约 `#EE7638` 变为深橙 `#C85D17`。You're In 宽 85 → 80，确认行宽约 520 → 473，邮箱由灰色变成近黑。操作行高 30 → 36，按钮底色约 `#F0EFF2` → `#EAEAEB`，图文加深。扫码框换成二维码，钱包图标增大并加深色外框，邀请箭头换成向上分享图标。取消行宽 460 → 439，链接下划线加深。底栏分隔线从两侧各留约 17 改为通栏，底栏高约 81 → 69，标题宽 177 → 159，原先统一的浅灰字和箭头改为近黑标题配深灰说明和箭头。
   - **Impact**: 倒计时、操作区和底栏更突出，确认信息与主标题反而显得较小。

9. **[About Event] 标题分隔线换边，小标题与正文分开** (`compare/s1-right-column-about.png`, `src/features/event/event-details.tsx:53`, `src/features/event/event-details.tsx:61`)
   - **Evidence**: 分隔线从标题下约 13 移至上方约 17。卡底到标题的空白约 29 → 46。正文笔画更细、字面更宽，第二段首行宽约 448 → 470。小标题明显加粗，宽 355 → 372，起笔到下一行正文的距离约 24 → 42。可见的 “The One Person” 链接从灰字约 `#707479` 配浅下划线改为 `#131517` 配深下划线。
   - **Impact**: 小标题更像独立段落，链接与正文同色。参考图首屏已露出 “Join us” 段，候选图只到讲者介绍首行。

10. **[Backdrop] 遮罩更暗，背景变模糊且保留鲜红色** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白画布叠加遮罩后从参考图的 `#CED0D1` 变成候选图的 `#B6B8B9`，封面红色区域从 `#B58285` 变成 `#A30D22`。参考图仍可辨认背景小字和清晰边缘，候选图封面左缘颜色过渡横跨约 8，符合其 25% 黑色遮罩和 2 px 模糊。
   - **Impact**: 弹窗周围的页面文字失焦，红色封面比参考图更醒目。

11. **[Modal container] 弹窗下移约 115，右上角多了关闭按钮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/registration/ticket-pass.tsx:27`)
   - **Evidence**: 水平中心均为 x=756，宽 340 → 352，高均约 432。顶边 y=142 → 257.5，中心 y≈358 → 473。参考图表面约 `#F8F8F8`，左上透出淡粉色 `#F7F0F0`，候选图为纯白，右上多出约 10×10 的 ×。下方阴影更短，距底边 80、x=632 处，参考图仍为 `#C6C6C6`，候选图已恢复遮罩底色 `#B6B8B9`。
   - **Impact**: 票面从视口偏上移到正中，白色面板与新增的关闭图标更显眼。

12. **[QR frame] 虚线框缩小，码周留白减少** (`compare/s2-modal.png`, `src/features/registration/ticket-pass.tsx:39`)
   - **Evidence**: 二维码均为 200×200，码点排列一致，深色块约 `#131517` → `#000000`。外框 284×276 → 242×242，码到框外缘的水平距离 42 → 21，垂直距离 38 → 21。虚线从约 `#E7E7E7` 变为 `#DDDEDE`，笔画更细。框顶距弹窗顶边 28 → 44。
   - **Impact**: 二维码更贴近虚线，框外两侧的空白反而变宽。

13. **[Ticket details] 票名改为居中，邮箱列变宽** (`compare/s2-modal.png`, `src/features/registration/ticket-pass.tsx:49`)
   - **Evidence**: 票名从与 Name 左对齐变为居中，字宽 230 → 203。下方贯穿票面的浅色点线改成两端各缩进 24 的深色短虚线。Name / Email 从近黑约 `#161616` 变为灰色 `#5C6168`，两列起点间距约 146 → 132。值的字形变小、变细，姓名宽约 78 → 70。邮箱原在 “mobbi” 后截断，候选图多显示到 “+1@g” 才省略。姓名底部留白约 22 → 29。
   - **Impact**: 票名与字段失去共同左边线，标签更淡，更多横向空间分给了邮箱。

### Low
1. **[Utility links] 两条辅助链接颜色更深** (`compare/s1-left-column-bottom.png`, `src/features/messages/dialogs.tsx:15`)
   - **Evidence**: Contact the Host 和 Report Event 从约 `#A3A5A6` 变为 `#5C6168`，笔画稍细，两行起点仍相隔约 28。
   - **Impact**: 链接与上方摘要的色差减小，原有的弱化效果减弱。

2. **[Featured badge] 浅灰底改为白底描边，图标变圆** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:13`)
   - **Evidence**: 徽章约 192×28 → 187×30，浅灰底约 `#ECEEF0` 变为近白 `#FAFBFC`，多了一圈 `#E8E9EA` 描边，端部更圆。绿色图标从 18 的圆角方形变成直径 20 的圆形。Featured in 从约 `#9D9FA0` 变为 `#5C6168`，右箭头变成近黑，Singapore 的字重优势减弱。
   - **Impact**: 徽章边缘更清楚，地区名与前缀的主次不如参考图分明。

3. **[Schedule & venue rows] 图块描边加深，文字更靠近图块** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:7`, `src/features/event/event-details.tsx:25`)
   - **Evidence**: 两块均为 40×40，描边约 `#E8E7EA` → `#CECFD1`。月份条底色略深，日期数字和定位针由灰色约 `#686A6C` 变为近黑，外链箭头由约 `#AFB1B3` 变为 `#5C6168`。图块与文字间距约 16 → 12，行中心距 58 → 60。日期主行稍粗，宽约 191 → 205，时间行宽约 174 → 180。
   - **Impact**: 日期与定位图标更显眼，图文排列稍紧。

COUNTS: H=0 M=13 L=3
