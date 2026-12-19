## Coverage
- 对照了 reference/ 和 rendered/ 下的 screen-1-event-detail.png、screen-2-ticket-modal.png，以及 compare/ 下的两张总览和八张局部图。另从第二屏原图裁出完整票面底部，核对了预切图未显示的字段。
- 在 3024×1890 原图上量了边界、间距、圆角、文字和图标的可见范围，采样了底色、字色、光晕、阴影和遮罩边缘。下文按原图 → 候选图排列，尺寸和坐标均为 CSS px，字宽指可见字形宽度。整体位移只计一次。

## Findings

### High
None.

### Medium
1. **[Page layout] 栏间距加宽，右栏收窄** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:26`)
   - **Evidence**: 两张活动详情图底色同为 #f3f5f7，内容都以 x=756 居中。总宽 928 → 892，左栏保持 330，栏间距 32 → 44，右栏宽 566 → 518。左右栏起点分别从 x=292、654 移到 310、684，顶边 y=68 → 73。
   - **Impact**: 两侧留白变大，右侧文字可用空间变少。介绍里的链接从 Person 后改到 One 后换行，下一段首行也少了 demonstration。
2. **[Top navigation] 导航变深，右侧控件更分散** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event-detail/components/top-nav.tsx:19`)
   - **Evidence**: 星标中心 x=26 → 36，可见宽约 16 → 13。三项导航图标宽约 15 → 12–13，图文间距约 9 → 7。导航、时钟和工具图标从约 #a1a3a5 变为深灰，时钟为 #5c6168，Create Event 从约 #616365 变为 #131517。Create Event 左缘 x=1308 → 1269.5，搜索和铃铛中心间距 32 → 46，铃舌与轮廓分开。头像直径 24 → 28，另有细圈。
   - **Impact**: 顶栏更抢眼，右侧操作向左展开，头像比原图突出。
3. **[Presented by] 社群标志放大，名称和简介缩小** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar.tsx:28`, `src/features/event-detail/components/subscribe-toggle.tsx:46`)
   - **Evidence**: 标志 32 → 36，与文字间距 12 → 10。小标签宽 73 → 70.5，社群名宽约 127 → 116，右箭头变深。订阅圆钮直径 30 → 32，图形改成分开的圆头和肩线，颜色约 #5e5d5e → #1c1518。简介首行宽 328 → 313，末行从 “new friends.” 变为 “friends.”。网站图标约 #9ea1a3 → #5c6168。
   - **Impact**: 标志和订阅按钮更醒目，名称占比变小，简介末行只剩一个词。
4. **[Hosted By] 主办人名字变小，头像占比变大** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar.tsx:82`)
   - **Evidence**: 标题宽 67 → 62.5，分隔线约 #e5e7e9 → #e0e1e3。线到首张头像的空隙 16 → 12。头像直径 24 → 26，外加灰圈，名字相对栏左缘缩进 32.5 → 36.5。两行姓名笔画更细，宽度分别为 110 → 100.5、75.5 → 68。X 图标中心距右缘 8 → 14，约 #a1a4a5 → #5c6168。
   - **Impact**: 姓名的强调减弱，头像和 X 图标更显眼。
5. **[Going] 六张头像重叠不足** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar.tsx:132`)
   - **Evidence**: 头像直径 24 → 26，相邻中心距约 14 → 20，整组宽 95.5 → 126。分隔线到头像的空隙 16 → 12。标题宽 57.5 → 54.5，摘要宽 223 → 213.5，摘要色约 #66696c → #5c6168。
   - **Impact**: 头像组横向多占约三分之一，下面的文字反而更短。
6. **[Featured badge] 浅灰圆角底变成白色描边胶囊** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:23`)
   - **Evidence**: 底色约 #eceef0 → #fdfdfe，圆角约 8 → 13.5，新增细边和浅阴影。地区图标 18 → 16，左内距约 5 → 10。前缀约 #9a9d9e → #5c6168，箭头也变深，地区名与前缀的间距约 4.5 → 7.5。
   - **Impact**: 徽章轮廓更明显，前缀与地区名的明暗差变小。
7. **[Event title] 两行大标题缩小，行距收紧** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:40`)
   - **Evidence**: 仍在 November 后换行。首行字宽 415.5 → 378，第二行 161.5 → 148。两行字顶间距约 56 → 47.5，整块可见高度 98.5 → 86.5。字色约 #0e1419 → #131517。
   - **Impact**: 标题更紧凑，下面的日程和报名卡随之上移。
8. **[Registration card] 操作按钮偏大，确认信息和页脚层级改变** (`compare/s1-right-column-card.png`, `src/features/event-detail/components/registration-card.tsx:26`, `src/features/event-detail/components/ticket-pass-dialog.tsx:32`, `src/features/event-detail/components/reminder-dialog.tsx:94`)
   - **Evidence**: 卡面 #f8f8fa → #fbfbfc，圆角约 12 → 16，内容左内距 19 → 21。头像 40 → 42 并加灰圈。倒计时圆角约 13 → 8，橙色约 #e8743b → #b44c10。状态标题笔画较轻，确认行宽约 520 → 469，邮箱失去单独加粗。四个按钮高 30 → 36，日历和邀请按钮宽约 149 → 156、135 → 143，文字约 #5f6164 → #131517。扫码框换成二维码图形，钱包加深色外框，邀请箭头从弧形改成直角。取消行距按钮底部 17 → 19.5，链接下划线约 #e5e7eb → #bcbcbd。页脚分隔线从两侧各留 17 改为通栏，页脚高约 80 → 68，标题宽 177 → 159，标题和说明从约 #a1a3a5 加深至 #5c6168、#656a72，右箭头同样变深。
   - **Impact**: 操作区和页脚比原图突出，确认邮箱更难从整句中辨认。
9. **[About Event] 小标题和正文之间多出一段空白** (`compare/s1-right-column-about.png`, `src/features/event-detail/components/event-about.tsx:9`)
   - **Evidence**: 卡底到栏目标题字顶 29 → 37。问候语与下一段字顶间距约 44 → 38，第二段字宽 448 → 440。加粗小标题与下方正文的字顶间距 24.5 → 37.5，普通行距仍为 24。链接约 #6a7076 → #3f444b，下划线约 #e0e2e4 → #aaabad。
   - **Impact**: 开头段落更紧，小标题与说明分得更开，链接线条更醒目。
10. **[Backdrop] 背景变暗、变模糊，封面仍是鲜红色** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白区在 (30,600) 为 #ced0d1 → #b6b8b9，封面在 (350,220) 为 #b58285 → #a30e22。沿 y=220 看封面左边缘，原图在约 1 px 内完成颜色过渡，候选图约 5 px。候选使用 25% 黑色遮罩和 2 px 的模糊半径。
   - **Impact**: 原图的背景文字边缘清楚、整体偏灰，候选背景字迹发虚，红色更突出。
11. **[Modal container] 整张票明显偏下** (`compare/s2-modal.png`, `compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/event-detail/components/ticket-pass-dialog.tsx:55`)
   - **Evidence**: 水平中心同为 x=756。顶边 y=142 → 268.5，尺寸 340×432.5 → 344×409，中心 y≈358 → 473。圆角约 16 → 20。原图票面约 #f8f8f8，左上透出淡粉色，候选为纯白。距底边下方 3.5 px 处，x=850 的阴影相对远处背景绿通道降低约 43 → 25，底边阴影变浅。
   - **Impact**: 票面从页面上半部移到视口中央，露出了后方两行标题，底部遮住更多页面内容。
12. **[QR frame] 二维码放大，框内上下留白减半** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-pass-dialog.tsx:61`)
   - **Evidence**: 虚线框距票面顶部和两侧 28 → 20，框宽高 284×276 → 304×262。码图相同，边长 200 → 220，深色模块约 #131517 → #000000。码到框外缘的左右距离仍为 42，上下距离 38 → 21。原图为较粗的浅灰虚线，候选线段更细、更密。
   - **Impact**: 框更扁，码更黑、更靠近上下边框。
13. **[Ticket details] 字段间距拉开，标签变灰，邮箱截断更晚** (`compare/overview-screen-2-ticket-modal.png`, `compare/s2-modal.png`, `src/features/event-detail/components/ticket-pass-dialog.tsx:72`)
   - **Evidence**: 票面标题宽 230 → 221，标题和姓名列左内距 28 → 20。分隔线从浅灰点线变成细短划线。Name 与 Email 起点间距 146 → 160，标签约 #111313 → #5c6168。姓名字宽 77.5 → 73.5，字段值可见高度 13 → 11。邮箱省略号前从 “mobbi” 变成 “mobbin”。
   - **Impact**: 底部两列向外展开，标签和字段值更小，邮箱多显示一个字母。

### Low
1. **[Event cover] 圆角更大，粉色光晕扩散更远** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/event-cover.tsx:18`)
   - **Evidence**: 封面同为 330×330，圆角约 12 → 16。左边缘中点向外 40 px 处约 #f2f2f4 → #f1e7eb，顶边中点上方 20 px 处约 #f4eff1 → #f0dde1。
   - **Impact**: 封面周围的粉色延伸到导航区域，边角更圆。
2. **[Utility links] 两个链接更深，位置略低** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/host-actions.tsx:76`)
   - **Evidence**: 两行字顶 y=847.5、876 → 854.5、880.5，字宽 111、83.5 → 104、78.5。字色约 #9fa1a3 → #5c6168。
   - **Impact**: 链接与上方摘要之间留白更多，颜色接近摘要。
3. **[Schedule & venue rows] 图块变白，图钉缩小** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:45`)
   - **Evidence**: 两个图块保持 40×40，底色约 #f3f5f7 → #fefbfc，圆角约 8 → 10，底部多了轻微阴影。月份条变浅，日期数字约 #66686b → #181517。图钉可见范围 17×19 → 14×17，外链箭头约 #abafb1 → #5c6168。文字距图块 16 → 14，日期行字宽 191 → 187，时间行 173.5 → 171。
   - **Impact**: 两个图块更像独立按钮，数字和外链箭头更显眼。

COUNTS: H=0 M=13 L=3
