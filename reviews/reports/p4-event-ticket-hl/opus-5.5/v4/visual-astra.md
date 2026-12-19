## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，以及 `compare/` 的两张全屏图和八张局部图，检查了全部 16 个组件。
- 在 3024×1890 原图上量了边界、间距、文字范围、图标、虚线及阴影，并采样了颜色。下文尺寸和坐标均为 CSS px，数值按原图 → 候选图排列，文字宽度按可见字形计算。
- 两版画布均为 `#f3f5f7`，内容从 x=292 到 1220。两栏顶端均在 y=68，列宽为 330 和 566，栏间距为 32。忽略时钟和倒计时的内容变化。

## Findings

### High
None.

### Medium
1. **[Top navigation] 左侧导航内缩，右侧操作向左移** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/site-header.tsx:22`, `src/features/navigation/site-header.tsx:31`, `src/features/navigation/site-header.tsx:46`)
   - **Evidence**: 星标中心 x=26 → 34，尖角变成圆头。Events、Calendars、Discover 图标左缘分别由 292、381、491.5 移到 308.5、391、494.5，票根更扁，日历轮廓更方。导航和时钟从约 `#a3a5a6` 加深至 `#6b7078`。时钟、Create Event、搜索、铃铛、头像左缘分别左移约 26、21.5、17、9.5、6。搜索和铃铛更深，铃铛底部改成平边和分离的小弧线。
   - **Impact**: Events 和封面左边缘错开，导航项目更密，右侧控件更分散，整排更醒目。
2. **[Going] 头像重叠减少，整排宽了约两成** (`compare/s1-left-column-bottom.png`, `src/features/event/event-people.tsx:52`)
   - **Evidence**: 六张头像直径均为 24，圆心间距约 14.5 → 18，整排宽 95.5 → 114。摘要宽 223.5 → 219.5，标题和摘要从约 `#676b6e` 变为 `#5c6168`，分隔线从 `#e5e7e9` 变为 `#e1e3e5`。
   - **Impact**: 前五张头像露出更多，最后一张向右多伸出约 18.5。
3. **[Utility links] 两个辅助链接和正文一样深** (`compare/s1-left-column-bottom.png`, `src/features/event/event-people.tsx:13`)
   - **Evidence**: Contact the Host 和 Report Event 从约 `#a3a5a6` 变为与上方摘要相同的 `#5c6168`，文字宽度分别为 111.5 → 107.5、83.5 → 81.5。
   - **Impact**: 原图用浅灰弱化的两项操作在候选图中与参会摘要同样醒目。
4. **[Registration card] 底栏过深，倒计时和操作图标样式不同** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:32`, `src/features/registration/registration-card.tsx:60`, `src/features/registration/reminder-dialog.tsx:49`, `src/features/registration/ticket-dialog.tsx:24`)
   - **Evidence**: 卡面同为 `#f8f8fa`，候选图上沿有更清晰的 `#e8e9eb` 描边，底部阴影更散。头像、标题和确认文字右移约 2，标题和邮箱字重偏轻。倒计时胶囊宽约 132 → 129，数字由亮橙变成棕橙，笔画内部采样中位色约 `#e17a43` → `#a84c0c`。日历和邀请按钮各窄约 4，两个图标按钮宽约 30 → 27，间距约 8 → 11。日历轮廓更方，扫码框换成二维码点阵，钱包多了深色外框，邀请箭头变细。取消提示行尾 x=1133.5 → 1123.5，链接下划线加深。底栏分隔线宽约 531 → 524，文字和箭头各往内收约 4，颜色从约 `#a4a6a7` 加深至 `#6b7078`，底栏标题也更细。
   - **Impact**: 准备事项更抢眼，倒计时的橙色强调减弱，操作区图标和间距也有明显变化。

### Low
1. **[Event cover] 封面下方的红光分布不同** (`compare/s1-left-column-top.png`, `src/app/page.tsx:38`)
   - **Evidence**: 两版封面均为 330×330，圆角轮廓重合。底边下方 5 px 处，靠左的 x=310 从 `#f2cfd2` 变为 `#f0d9de`，中间的 x=450 从 `#f1cace` 变为 `#eec6cd`。封面内白色徽标和字样的边缘也略柔。
   - **Impact**: 候选图两角下方的红光稍淡，中段偏粉，封面图案稍欠清晰。
2. **[Presented by] 小标签偏宽，订阅和网站图标不同** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/community/community-panel.tsx:22`, `src/features/community/subscribe-toggle.tsx:43`)
   - **Evidence**: 小标签宽 73 → 76，社区名字重略轻，简介前两行均短约 5.5，文字偏蓝灰。订阅圆钮直径约 30 → 32，底色约 `#ece9ea` → `#eeedf1`，人像由侧面轮廓变成圆头正面。名称箭头和地球图标从约 `#a0a2a4` 加深至 `#6b7078`。
   - **Impact**: 说明文字更紧，图标比原图显眼。
3. **[Hosted By] 人名和头像间距稍大，X 更深** (`compare/s1-left-column-bottom.png`, `src/features/event/event-people.tsx:23`, `src/features/event/event-people.tsx:40`, `src/features/event/section-heading.tsx:12`)
   - **Evidence**: 两行人名左缘 x=324.5 → 326.5，字重略轻。X 左缘 x=608 → 605.5，颜色约 `#a1a3a5` → `#6b7078`。标题宽 67 → 65，颜色约 `#676b6e` → `#5c6168`，分隔线为 `#e5e7e9` → `#e1e3e5`。
   - **Impact**: 人名离头像稍远，第二行末端的 X 更突出。
4. **[Featured badge] 前缀和箭头过深，地区名后留白偏多** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:17`)
   - **Evidence**: 前缀和箭头从约 `#9d9fa0` 变为 `#5c6168`。Singapore 左缘 x=757 → 754，右缘到箭头约 10 → 15。胶囊同为 `#eceef0`，宽约 192.5 → 195。
   - **Impact**: 地区名和前缀的明暗差减小，箭头显得离文字更远。
5. **[Event title] 标题颜色和字距略有差异** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:33`, `src/app/globals.css:9`)
   - **Evidence**: 标题主色约 `#0f151a` → `#131517`。第一行末尾 r 的右缘 x≈1072 → 1074.5，第二行 M 的右缘 x≈692 → 694。两版都在 Meetup 前换行。
   - **Impact**: 候选标题少了些蓝调，个别字母略向右伸展。
6. **[Schedule & venue rows] 图块边框偏重，定位针偏小** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:38`, `src/features/event/event-header.tsx:60`)
   - **Evidence**: 两个 40×40 图块的描边从约 `#e5e7e9` 加深至 `#d3d5d7`。月份底色约 `#e7e6e9` → `#eeedf1`，日期数字约 `#686a6c` → `#131517`。定位针可见范围约 17×20 → 14×17，外链箭头约 `#afb1b3` → `#6b7078`。文字距图块约 16 → 14，时间行宽 173.5 → 170.5，主文字略细，次文字偏蓝灰。
   - **Impact**: 日期数字和边框更醒目，定位针周围空白增多。
7. **[About Event] 正文稍细，小标题收窄，链接加深** (`compare/s1-right-column-about.png`, `src/features/event/event-about.tsx:12`, `src/features/event/event-about.tsx:61`, `src/features/event/section-heading.tsx:12`)
   - **Evidence**: 栏目标题宽 80 → 77.5，分隔线 `#e5e7e9` → `#e1e3e5`。正文中 We have 开头的一行宽 448 → 451，Rails 小标题宽 355 → 347。链接文字约 `#6c7277` → `#5c6168`，下划线约 `#e3e5e6` → `#d3d5d7`。
   - **Impact**: 换行一致，小标题的强调略弱，正文链接更显眼。
8. **[Backdrop] 遮罩下的封面偏暗偏紫** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 两版遮罩下的空白背景均为 `#ced0d1`。在 x=350、y=250，打开弹窗前封面为 `#d9132d` → `#d9132e`，打开后为 `#b58285` → `#a8767e`。左上和左下的红色区域也有相同变化。
   - **Impact**: 原图的浅灰红色在候选图中变成较深的灰玫红色。
9. **[Modal container] 票面较白，阴影向两侧扩散** (`compare/s2-modal.png`, `src/features/registration/ticket-dialog.tsx:30`)
   - **Evidence**: 两版均从 x=586、y=142 开始，宽 340。左上内侧 x=600、y=154 从 `#f6efef` 变为 `#f9f6f7`，底部 x=744、y=573 从 `#efefef` 变为 `#fbfbfb`。右边缘外 24 px 处的 y=238 从 `#cdcdcf` 变为 `#c4c6c7`，底边下方 x=744、y=579 从 `#a5a7a9` 变为 `#adaeaf`。
   - **Impact**: 左上的红色透光和底边暗部变淡，侧面阴影更明显。
10. **[QR frame] 虚线更密，二维码略小且对比更强** (`compare/s2-modal.png`, `src/features/registration/ticket-dialog.tsx:32`)
   - **Evidence**: 顶边 x=640 至 870 之间的虚线段数为 38 → 47，线条也更细。二维码可见范围 200×200 → 198×197。原图码块约 `#131517`，空隙约 `#f9f9f9`，候选图为纯黑和纯白，白底与框内的 `#fbfbfc` 分开。
   - **Impact**: 边框更轻，码块更黑，能看到二维码自身的白色方底。
11. **[Ticket details] 分隔线由圆点变短划，信息行略低** (`compare/s2-modal.png`, `src/features/registration/ticket-dialog.tsx:41`, `src/features/registration/ticket-dialog.tsx:49`)
   - **Evidence**: 分隔线在 x=588 至 924 间由约 85 个圆点变为 68 段短划。标签上缘 y≈519.5 → 521.5，两项值上缘 y=540 → 542。票名和两项值略细，邮箱仍截在相同位置。
   - **Impact**: 票面横线更规整，姓名和邮箱离横线稍远。

COUNTS: H=0 M=4 L=11
