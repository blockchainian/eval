## Coverage
- 比对了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，逐项核对了 `compare/` 的两张总览和八张局部图。弹窗底部另看了原尺寸裁图。
- 在 3024×1890 原图上量了边界、间距、圆角、图标、字形和行距，采样了底色、文字、光晕、阴影和遮罩边缘。下文均按原图 → 候选图排列，长度为 CSS px，字宽和字高按可见笔画量。整列位移只计一次，忽略时钟和倒计时内容。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏间距变大，主体整体下移** (`compare/overview-screen-1-event-detail.png`, `src/features/event/event.css:3`)
   - **Evidence**: 画布同为 #F3F5F7，主体仍居中，宽度从 928 增至 970。左栏宽 330，起点 x 从 292 移到 271。右栏宽 566 → 582，起点 x 从 654 移到 659。栏间距 32 → 58，两栏顶部 y 均从 68 移到 107。
   - **Impact**: 封面和详情离得更远，首屏能看到的正文更少。
2. **[Top navigation] 导航向左聚拢，图标和文字加深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/navigation.css:1`, `src/features/event/event-header.tsx:15`)
   - **Evidence**: 星标中心 x 从 26 移到 86.5，宽约 17 → 22，尖角变钝。三项入口起点 x 从 292、381、492 移到 125、222、343。Events 的票根变成日历，Calendars 的点阵变成横条。时钟和 Create Event 分别左移约 98 和 94。搜索与通知中心距 32 → 48，图标宽约 15 → 17，铃铛轮廓也变了。头像直径 24 → 32，右边距 16 → 66。整排中心 y 从 26 移到 32，底部多了通栏线。原图浅灰约 #A3A5A6，候选图为 #5C6168，星标、Events 和 Create Event 用了 #131517。
   - **Impact**: Events 失去了与左栏的对齐，导航的视觉分量明显增加。
3. **[Presented by] 社区标志放大，订阅图标换成铃铛** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event/event-sidebar.tsx:34`, `src/features/event/mutation-preferences.tsx:40`)
   - **Evidence**: 标志边长 32 → 44，标签和名称距栏左缘 44 → 54，名称略粗，右箭头更深且离名称更远。订阅圆钮直径 30 → 36，人物勾选图标变成响铃。简介前两行末尾由 “Join us” 和 “make” 变为 “Join” 和 “and”。网站图标向内缩约 8，颜色从 #A0A2A4 加深至 #5C6168。
   - **Impact**: 社区标志和订阅按钮更抢眼，简介的换行位置也变了。
4. **[Hosted By] 分隔线移到标题上方，头像比姓名更突出** (`compare/s1-left-column-bottom.png`, `src/features/event/event.css:77`, `src/features/event/event-sidebar.tsx:52`)
   - **Evidence**: 分隔线原在标题下约 11，现位于上方约 18。标题从 #676B6E 变为 #131517，字更粗，宽 67 → 74。头像直径 24 → 32，两行中心距 38 → 42。姓名起点距栏左缘 32 → 41，字重减轻，首个姓名宽 110 → 100。X 从 #A1A3A5 变为 #5C6168，右边距约 2 → 10。
   - **Impact**: 标题和头像更显眼，两位主办人的名字反而弱了。
5. **[Going] 头像重叠变少，整组明显拉宽** (`compare/s1-left-column-bottom.png`, `src/features/event/event.css:87`, `src/features/event/event-sidebar.tsx:63`)
   - **Evidence**: 分隔线从人数下方移到上方，标题由 #676B6E 变为 #131517，字更粗，宽 58 → 65。六张头像的可见直径约 24 → 30，中心距约 14 → 26，整组宽 95 → 160，左端内缩 4。摘要宽约 224 → 230，颜色从 #676B6E 变为 #5C6168。
   - **Impact**: 头像从紧凑的一叠变成接近半栏宽的一排。
6. **[Utility links] 上下两行变成并排的下划线链接** (`compare/s1-left-column-bottom.png`, `src/features/event/event.css:90`)
   - **Evidence**: Contact the Host 和 Report Event 原来左对齐、上下相隔约 28，现同行排列，水平间距 14。文字从约 #A3A5A6 变为 #5C6168，字重变轻，均多了下划线。
   - **Impact**: 左栏末尾从两行弱提示变成一排醒目的操作。
7. **[Event title] 标题变粗变大，November 换到第二行** (`compare/s1-right-column-title.png`, `src/features/event/event.css:117`)
   - **Evidence**: 原图第一行是 “Ruby SG November”，候选图第一行只剩 “Ruby SG”。两行可见宽度由 416、162 变为 201、444。首字母 R 高约 34 → 39.5，竖笔宽约 6.5 → 8.5，字距更紧。两行起点间距约 55 → 57，标题距徽标底部约 19 → 22。
   - **Impact**: 标题从上长下短变成上短下长，第二行占据了更多横向空间。
8. **[Registration card] 操作区加重，倒计时和页脚的强调方式变了** (`compare/s1-right-column-card.png`, `compare/s1-right-column-about.png`, `src/features/event/event.css:157`, `src/features/event/registration-card.tsx:28`, `src/components/ui/button.tsx:20`)
   - **Evidence**: 同为 #F8F8FA 底，卡高约 300 → 296，圆角约 12 → 16，底部浅阴影变成细描边。头像直径 40 → 44。倒计时从与头像顶端对齐变成垂直居中，底色约 #EFF1F3 → #FFF0DF，灰字和亮橙数字变成 #70441F 和 #98430C。You’re In 下方留白约 13 → 16，确认行宽 520 → 477，邮箱由灰色变为近黑。四个按钮高 30 → 36，底色 #F0EFF2 → #EAEAEA，文字和图标从约 #606264 变为 #262626。扫码框换成二维码，钱包图标从约 14×11 放大到 19×16 并加深轮廓，邀请箭头换成三点分享图标。取消行宽 460 → 437，下划线加深。页脚分隔线从两端内缩 17 变为通栏，页脚高约 80 → 66，标题宽 177 → 160，原本约 #A4A6A7 的标题、摘要和箭头改用近黑和深灰。
   - **Impact**: 倒计时、邮箱、按钮和准备提示都更突出，页脚更紧凑。
9. **[About Event] 标题层级和段落间距改变** (`compare/s1-right-column-about.png`, `src/features/event/event.css:199`)
   - **Evidence**: 分隔线从标题下方移到上方。标题由 #676B6E 变为 #131517，字高约 10.5 → 13，宽 80 → 101。正文笔画变细，介绍句宽 448 → 440，讲题反而更粗。问候、介绍、讲题三行间距由约 44 缩至 34，讲题到下文的间距由 24 增至 34。链接从约 #6C7277 变为 #131517，下划线也更深。
   - **Impact**: 大标题和讲题更抢眼，讲题与对应说明之间多了一段空隙。
10. **[Backdrop] 遮罩更暗，背景明显模糊** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白处在两张未遮罩的页面中均为 #F3F5F7，弹窗出现后分别变为 #CED0D1 和 #B6B8B9。封面红底同一位置从 #B58285 变为 #A30E22。原图遮罩压低了背景对比度，候选图用了 25% 黑色和 2 px 模糊。在 y=185 处，封面左缘的绿通道过渡从不足 1 扩至约 5。
   - **Impact**: 背后文字失焦，红色封面却比原图更鲜艳。
11. **[Modal container] 弹窗下移约 100 px，多了标题栏、关闭键和内框** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/event/ticket-dialog.tsx:22`)
   - **Evidence**: 水平中心均在 x=756，外框约 340×432 → 352×463，顶边 y 从 142 移到 241.5。原图直接展示票面，候选图增加 Ticket QR Code、右上角 × 和宽 312 的实线圆角内框。原图面板约 #F8F8F8，靠封面处透出 #F6EFEF，候选图为纯白。原图贴边阴影更重，右缘外 1 处比远处底色暗约 20 个灰阶，候选图约 14。
   - **Impact**: 票面从页面上半部移到正中，外观从单层票券变成带标题的双层弹窗。
12. **[QR frame] 虚线框缩小，二维码周围留白减半** (`compare/s2-modal.png`, `src/features/event/event.css:215`)
   - **Evidence**: 外框 284×276 → 242×242，虚线宽 2 → 1，颜色约 #E7E7E7 → #DEDEDE，线段约 4 → 3。二维码边长 200 → 208，深色模块从约 #131517 变为纯黑。扣除边线后，左右留白 40 → 16，上下留白 36 → 16。
   - **Impact**: 二维码更贴近边线，虚线框与票面两侧之间反而空出更多位置。
13. **[Ticket details] 活动名居中缩小，分隔线和个人信息收紧** (`compare/overview-screen-2-ticket-modal.png`, `compare/s2-modal.png`, `src/features/event/event.css:217`)
   - **Evidence**: 活动名从与二维码框左对齐变成居中，字宽 230 → 200，字高 17 → 14，距框底约 23 → 17。横贯 340 的浅点线变成宽 278 的短虚线。Name 和 Email 标签从约 #161616 变为 #5C6168，值的字高约 13 → 10，姓名宽约 78 → 66。邮箱截断点向后移了两个字符。信息底部距弹窗底边约 22 → 42。
   - **Impact**: 标题和个人信息都更小，票面底部留白更多。

### Low
1. **[Event cover] 封面圆角更大，底部红色光晕变淡** (`compare/s1-left-column-top.png`, `src/features/event/event.css:19`)
   - **Evidence**: 外框均为 330 见方，圆角半径约 12 → 20，候选图多了一圈浅边。距外框底边 10、距左端 50 处从 #F1CCCF 变为 #F3F4F6，底边中点下方 10 处从 #F2CFD4 变为 #F2E8EC。
   - **Impact**: 原图沿底边铺开的粉红色光晕在候选图中只在中部较明显。
2. **[Featured badge] 灰底圆角块变成浅色描边胶囊** (`compare/s1-right-column-title.png`, `src/features/event/event.css:101`)
   - **Evidence**: 徽标宽约 192 → 188，高度仍约 28。底色 #ECEEF0 → #F8F8FA，两端变为半圆并增加细边。绿色图标由圆角变直角。Featured in 和箭头从 #9D9FA0 加深到 #5C6168，地区名称宽约 62 → 59。
   - **Impact**: 外轮廓更清楚，提示语和地区名之间的明暗差距缩小。
3. **[Schedule & venue rows] 文字靠近图块，日期数字和箭头加深** (`compare/s1-right-column-title.png`, `compare/s1-right-column-card.png`, `src/features/event/event.css:126`)
   - **Evidence**: 两个图块仍为 40 见方，与文字间距由 16 缩至 12。图块底色约 #F3F5F7 → #F8F8FA，月份条 #E6E8EA → #EEEDF1。月份字宽 17.5 → 21.5，日数字由 #686A6C 变为 #131517。日期和场地名略粗，时间行宽约 174 → 181。定位图标和次行文字改为 #5C6168，外链箭头也从约 #AFB1B3 加深至该色。
   - **Impact**: 两行略显紧凑，日历数字和外链箭头更突出。

COUNTS: H=0 M=13 L=3
