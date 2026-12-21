## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全屏图，以及 `compare/` 下全部 10 张对比图：两张 overview、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 在 3024×1890 原图上测量，全部换算成 CSS px：画布底色、两栏的 x 范围、导航各项的包围盒和颜色、封面尺寸圆角和四周光晕取样、左栏每一行的 y 位置和文字宽度、徽章胶囊轮廓、标题行高和墨迹宽高、日程图块和文字、报名卡片的边界描边阴影和内部每行、About 区每行位置和宽度、遮罩前后颜色的线性拟合和梯度比、弹窗边界圆角表面色、QR 框虚线和 QR 尺寸、票面文字和分隔线。
- 页面布局没有可报告的差异：画布都是 rgb(243,245,247)，左栏 x 292–622，右栏 x 654–1220，封面顶和徽章顶都在 y 68。
- `src/` 只用来定位行号。

## Findings

### High
None.

### Medium
None.

### Low
1. **[Top navigation] 图标更小，标签偏左，灰色更深** (`compare/s1-header-left.png`, `src/features/event-detail/top-nav.tsx:36`)
   - **Evidence**: Events 图标 16×14 → 14×10，Calendars 图标 15×15 → 13×13.5，两个图标的字形也不同：参考是圆角票券和带点阵的日历，候选是 lucide 的 Ticket 和 CalendarDays。三个标签起点各左移约 3 px：317 → 314、405 → 401.5、516 → 513。右侧 Create Event 起点 1307.5 → 1304.5，搜索图标 1408.5 → 1405.5，时钟文字宽 112 → 108。导航灰字 rgb(154,153,156) → rgb(134,134,142)，图标 rgb(152,154,156) → rgb(133,136,143)。铃铛高 15 → 16，底部多一个分离的铃舌。品牌标和头像位置尺寸一致。
   - **Impact**: 导航项看起来更紧、更深一档，图标轮廓和参考不是同一套。

2. **[Event cover] 光晕更淡，没有向下偏移** (`compare/s1-left-column-top.png`, `src/features/event-detail/event-cover.tsx:18`)
   - **Evidence**: 封面都是 330×330，位置和圆角一致。下边缘外 2 px：参考 rgb(239,200,202)，候选 rgb(241,224,228)；外 16 px：rgb(241,211,214) 对 rgb(241,231,235)；外 40 px 参考仍是 rgb(243,233,236)，候选已接近底色 rgb(243,241,244)。上边缘外 2 px：参考 rgb(241,227,230)，候选 rgb(240,224,228)。参考的光晕下浓上淡，候选四周一样淡。
   - **Impact**: 封面下方那片粉色投影明显变弱，封面的悬浮感比参考轻。

3. **[Presented by] 整行上移 3 px，订阅图标不同** (`compare/s1-left-column-top.png`, `src/features/event-detail/community-sidebar.tsx:26`)
   - **Evidence**: logo 顶 y 426 → 423，Presented by 小字 425 → 422，社区名 443.5 → 441，描述首行 478.5 → 475.5。社区名连箭头宽 139 → 135.5。描述行距 21 → 20，首行宽 328 → 325.5。候选 logo 外多一圈 1 px 浅描边。订阅按钮都是 30 px 圆，但图标字形不同，宽 13 → 15，对应 `subscribe-button.tsx:58` 的 UserCheck。地球图标位置一致。
   - **Impact**: 这一块离封面更近、文字略小，订阅按钮里的小人图标和参考不一样。

4. **[Hosted By] 标题和分隔线下移，主持人名更粗更小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/community-sidebar.tsx:83`)
   - **Evidence**: 标题 y 593.5 → 597，分隔线 617.5 → 623，Ted 行 634.5 → 636，Onur 行 672.5 → 672，两行间距 38 → 36。名字起点 x 324.5 → 326.5。Ted Johansson 文字宽 110 → 105.5，笔画更粗，对应 108 行的 font-semibold。X 图标宽 13 → 11，右缘 620.5 → 618。头像 24 px 一致。
   - **Impact**: 标题下方留白变大，两位主持人挤得更近，名字显得更重。

5. **[Going] 摘要文字偏小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/community-sidebar.tsx:162`)
   - **Evidence**: 摘要行宽 223.5 → 213.5，右端 x 516.5 → 506.5。标题、分隔线、头像组的位置差都在 2 px 以内，头像组宽 95.5 → 94。
   - **Impact**: 头像下面那行字比参考短 10 px，略显小。

6. **[Utility links] 颜色更深，两行间距略大** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/host-action-dialogs.tsx:63`)
   - **Evidence**: 文字 rgb(151,153,155) → rgb(126,131,138)。Contact the Host 顶 y 847.5 → 848，Report Event 876 → 878，行间距 28.5 → 30。Contact the Host 宽 111.5 → 108。
   - **Impact**: 这两个次要链接比参考更显眼。

7. **[Featured badge] 变成全圆胶囊，且更宽** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:22`)
   - **Evidence**: 参考是圆角矩形，圆角约 6 px，x 653–845.5，宽 192.5，高 27.5。候选是全圆胶囊，圆角约 13 px，右缘到 852，宽约 199，高 27。Featured in 与 Singapore 的间距 4.5 → 7.5，箭头右缘 834 → 837.5。底色都是 rgb(236,238,240)。
   - **Impact**: 徽章两端从方角变成半圆，整体长出约 6 px。

8. **[Event title] 字略大，行距更紧，颜色略浅** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:36`)
   - **Evidence**: 首行墨迹高 43.5 → 45.5，宽 415 → 424.5；第二行宽 161.5 → 164.5。两行间距 56 → 52.5。首行顶 y 114 → 118.5，第二行顶 170 → 171。颜色 rgb(2,8,13) → rgb(19,21,23)。换行位置一致。
   - **Impact**: 标题大了约 5%，两行贴得更近，离徽章更远。

9. **[Schedule & venue rows] 图块下移 2–3 px，主文字更粗，图钉更小** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:40`)
   - **Evidence**: 日历图块顶 y 236 → 238，地点图块顶 294 → 297。主文字顶 240 → 241.5 和 298 → 300.5。日期主文字宽 191 → 193.5，笔画更粗。图钉 17×20 → 14×17.5。外链箭头宽 8 → 7。日期数字 rgb(92,93,97) → rgb(76,79,86)。图块都是 40 px。
   - **Impact**: 两行整体略靠下，日期和地点名更重，图钉在图块里显得小。

10. **[Registration card] 卡片矮 3 px 且带描边，倒计时胶囊、橙色和按钮图标不同** (`compare/s1-right-column-card.png`, `src/features/event-detail/registration-card.tsx:44`)
    - **Evidence**: 卡片 y 362–662 高 300 → 359–656 高 297。参考无描边，底部有约 4 px 的柔和阴影；候选有 1 px 描边 rgb(233,233,235)。头像 40 → 42，顶 y 381 → 378。倒计时胶囊从全圆变成约 8 px 圆角，顶 y 381 → 378，橙色 rgb(255,119,54) → rgb(200,93,23)。确认信息行宽 520 → 489.5，顶 467.5 → 469。Add to Calendar 文字宽 106.5 → 100.5，按钮字色 rgb(85,86,90) → rgb(70,74,80)，Invite 按钮宽 133.5 → 129。QR、钱包、邀请三个图标字形不同：参考的钱包是浅色无描边，候选是深色描边加彩条，见 `ticket-modal.tsx:30` 和 `ticket-modal.tsx:40`。取消链接下划线 rgb(231,230,233) → rgb(208,211,216)。底部行高 80 → 74，Get Ready for the Event 顶 604 → 600，字色 rgb(151,153,155) → rgb(132,137,144)，见 `reminder-dialog.tsx:92`。You’re In 的撇号从弯引号变成直引号。连带后果是 About Event 整块上移 7–8 px。
    - **Impact**: 卡片多了一圈细边，倒计时的橙色发暗，确认信息小一号，卡片下面的内容整体上提。

11. **[About Event] 标题偏小，小标题下多 4 px，正文略小** (`compare/s1-right-column-about.png`, `src/features/event-detail/about-event.tsx:13`)
    - **Evidence**: About Event 标题宽 80 → 75.5，墨迹高 11 → 10。小标题到下一行的间距 24 → 28，对应 27 行的 mt-1。正文首句行宽 448 → 440，小标题行宽 355 → 339。正文色 rgb(4,8,11) → rgb(19,21,23)。段间距和链接样式接近。整块上移已记在 Registration card 下。
    - **Impact**: 加粗小标题和它下面那段之间多出一条缝，正文每行略短。

12. **[Backdrop] 遮罩下的封面偏粉** (`compare/overview-screen-2-ticket-modal.png`, `src/features/event-detail/ticket-modal.tsx:51`)
    - **Evidence**: 画布底色遮罩后是 rgb(206,208,209) 对 rgb(206,208,211)，两边都没有模糊。封面红色遮罩后是 rgb(181,130,133) 对 rgb(197,122,134)，候选红通道高 16、绿通道低 8。
    - **Impact**: 弹窗背后的封面在候选里更鲜、更粉，参考更灰。

13. **[Modal container] 略小，表面是不透的纯白** (`compare/s2-modal.png`, `src/features/event-detail/ticket-modal.tsx:52`)
    - **Evidence**: 尺寸 340×432.5 → 336×422.5，顶 y 142 → 143，都水平居中在 x 756。参考表面是半透的灰白，rgb(246,246,246) 到 rgb(248,248,248)，左上角透出封面的粉色 rgb(246,239,239)；候选是 rgb(255,255,255)。圆角和阴影接近，两边都没有标题栏或关闭按钮。
    - **Impact**: 弹窗比参考更白更亮，少了磨砂透底的质感，底边高出约 9 px。

14. **[QR frame] 框更大，虚线更细更深，离弹窗边更近** (`compare/s2-modal.png`, `src/features/event-detail/ticket-modal.tsx:54`)
    - **Evidence**: 框 284×276 → 296×282，距弹窗左右和顶边 28 → 20。虚线从 2 px 粗、4 px 实 2 px 空、rgb(231,231,231)，变成 1 px 粗、约 3.5 px 实 1.5 px 空、rgb(216,217,221)。参考框内比弹窗表面略亮，rgb(250,247,248)；候选框内外同色。QR 都是 200×200，颜色 rgb(19,21,23) → rgb(0,0,0)，QR 距框顶 36 → 40。
    - **Impact**: 虚线框撑得更满、线更细，QR 码黑得更硬。

15. **[Ticket details] 分隔线更细，值更粗更小，邮箱截断位置不同** (`compare/s2-modal.png`, `src/features/event-detail/ticket-modal.tsx:74`)
    - **Evidence**: 框底到标题的间距 22.5 → 18.5。点状分隔线从约 3 px 高、2 px 点 2 px 空、rgb(222,222,222)，变成 1 px 高、1 px 点 1 px 空、rgb(212,213,217)。标签色 rgb(10,10,10) → rgb(44,48,53)。值的墨迹高 13 → 12，Alex Smith 宽 77.5 → 76，笔画更粗。邮箱从 alexsmith.mobbi… 变成 alexsmith.mobbin…，右端 x 894 → 898。底部留白 20.5 → 18。标题字号一致，宽 230 对 230.5。
    - **Impact**: 分隔线几乎看不出点状，姓名和邮箱更重，邮箱多露出一个字母。

COUNTS: H=0 M=0 L=15
