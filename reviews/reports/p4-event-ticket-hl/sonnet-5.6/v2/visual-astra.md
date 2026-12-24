## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并检查了 `compare/` 下两张总览和八张原尺寸局部图，覆盖全部 16 个组件。
- 在 3024 × 1890 原图上测量边界、间距、文字占宽、虚线和阴影，坐标与尺寸均除以 2，单位为 CSS px。下文按参考图 → 候选图排列，文字尺寸指可见字形外框，颜色取实色区代表值。
- 两图画布均为 `#F3F5F7`。主体从 x=292 到 1220，左右栏宽 330 和 566，间距 32，两栏均从 y=68 开始。左栏整体下移只计在 Presented by。时钟和倒计时的内容不计。

## Findings

### High
None.

### Medium
1. **[Backdrop] 遮罩下的封面和标题仍很醒目** (`compare/overview-screen-2.png`, `src/features/registration/ticket-pass-dialog.tsx:31`)
   - **Evidence**: 弹窗外的空白处 (50, 299) 为 `#CED0D1` → `#D4D5D7`，封面 (350, 205) 为 `#B58285` → `#BD1028`，标题笔画 (715, 118) 为 `#717676` → `#111214`。按封面与空白处的绿色通道差值算，开窗后保留的对比度约为 35% → 87%。
   - **Impact**: 参考图的红色退成灰粉色，候选图仍能清楚看到深红封面和近黑标题，背景抢了票面的注意力。
2. **[Presented by] 封面下方多出一段空白，简介换行改变** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/community/community-sidebar.tsx:16`, `src/features/community/subscribe-toggle.tsx:35`)
   - **Evidence**: 封面底边均在 y=398，32 × 32 标志顶边从 y=426 移到 434，间隔 28 → 36。小字从 y=425 移到 433，简介从 478.5 移到 487.5，第一行末尾的 “us” 挪到第二行。社群名宽 127 → 130，箭头右移 5.5。订阅图标由侧身人像变成正面人像，网站图标由 `#A0A2A4` 变为 `#6B7078`。
   - **Impact**: 社群信息和后续左栏内容一起下移约 8–10，简介第二行更满。
3. **[About Event] 标题放大，正文整体下移** (`compare/s1-right-column-about.png`, `src/app/page.tsx:32`, `src/features/event/event-about.tsx:6`)
   - **Evidence**: 标题外框 80 × 10.5 → 92 × 12，顶边 y=691 → 700.5，分隔线 y=715 → 730。正文和粗体小标题下移约 15，字重稍轻。“We have…” 一行宽 448 → 459.5，链接 “The One Person” 起点 x=1083.5 → 1094。视口底部可见的 “Join us…” 一行从以 “demonstration,” 结尾变为以 “exciting” 结尾。
   - **Impact**: 标题比左栏同级标题更突出，首屏能看到的正文变少。
4. **[Registration card] 倒计时、操作图标和底栏的视觉层级变了** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:26`, `src/features/registration/ticket-pass-dialog.tsx:26`, `src/features/registration/reminder-dialog.tsx:44`)
   - **Evidence**: 卡片圆角约 12 → 16，边框更明显，底部阴影在 (1100, 662) 约为 `#E7E6E9` → `#D9DBDD`。倒计时胶囊宽约 131 → 135，数字从亮橙约 `#E47940` 变成深棕橙 `#A94B0D`，字重减轻。“You’re In” 宽 84.5 → 81.5，确认行宽 519.5 → 526.5。操作行的日历轮廓变方，扫码框变成小二维码，钱包多了深色描边，邀请箭头从 13 × 11.5 的空心弯箭头变成 11 × 7.5 的单线箭头。底栏两行从浅灰约 `#A4A6A7` 变为 `#6B7078`，右箭头左移 4。
   - **Impact**: 倒计时失去亮橙强调，底栏接近确认正文的深浅，操作按钮的图形也更抢眼。
5. **[Top navigation] 导航整体偏深，品牌星形和图标轮廓不同** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/site-header.tsx:23`, `src/app/globals.css:10`)
   - **Evidence**: 星标、三个导航项、时钟、搜索和通知由约 `#A3A5A6` 变为 `#6B7078`，Create Event 为 `#656768` → `#5C6168`。品牌由四角尖星变为圆头十字星，Events 票形高度 14 → 11，日历多出横隔线，铃铛改成平底并露出独立铃舌。
   - **Impact**: 顶栏与正文的对比更强，Create Event 和旁边次要入口的明暗区别变小。
6. **[Featured badge] 徽章变宽，地区名和箭头向右移** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:12`)
   - **Evidence**: 徽章宽约 192.5 → 206，底色 `#ECEEF0` → `#F0F0F4`。“Featured in” 宽 66.5 → 70.5，颜色 `#9D9FA0` → `#6B7078`。Singapore 字重稍轻，起点 x=757 → 762.5，箭头 x=829 → 840.5。
   - **Impact**: 徽章向右多占约 14，地区名与前缀的强调差距缩小。

### Low
1. **[Event cover] 封面下方红色光晕偏淡** (`compare/s1-left-column-top.png`, `src/features/event/event-cover.tsx:5`)
   - **Evidence**: 两图封面都是 330 × 330，圆角轮廓重合。底边下方 16 处 (457, 414) 为 `#F2D6D8` → `#F0DDE1`，下方 36 处为 `#F3E7EB` → `#F1EDF0`。上边外侧 (457, 60) 则为 `#F3E9EC` → `#F0E4E8`。
   - **Impact**: 封面上沿的红光略深，向下延伸到社群区的粉色更淡。
2. **[Hosted By] 姓名离头像稍远，X 图标更靠内** (`compare/s1-left-column-bottom.png`, `src/features/community/host-list.tsx:11`, `src/features/community/host-list.tsx:35`)
   - **Evidence**: 两行头像均从 x=292 开始，直径 24，姓名起点 x=324.5 → 326.5。X 图标起点 x=608 → 604，颜色 `#A1A3A5` → `#6B7078`。标题略细，分隔线 `#E5E7E9` → `#E1E3E5`。
   - **Impact**: 姓名向右靠，行末的 X 更显眼。
3. **[Going] 标题和摘要偏细，紫色头像偏暗** (`compare/s1-left-column-bottom.png`, `src/features/community/community-sidebar.tsx:55`)
   - **Evidence**: 标题和摘要的实色笔画由约 `#676B6E` 变为 `#5C6168`，笔画较细。六枚头像中第五枚的紫色主色约为 `#710375` → `#570D64`。
   - **Impact**: 摘要读起来更轻，头像叠放处的紫色更深。
4. **[Utility links] 两条辅助链接偏深** (`compare/s1-left-column-bottom.png`, `src/features/community/community-sidebar.tsx:10`)
   - **Evidence**: Contact the Host 和 Report Event 分别由 `#A3A5A6`、`#A1A3A5` 变为 `#6B7078`。第一行宽 111.5 → 109.5。
   - **Impact**: 两条链接与上方参与者摘要的明暗差距变小。
5. **[Event title] 两行标题略粗、略宽** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:21`)
   - **Evidence**: 两行均从 x=657 起笔，第一行宽 415.5 → 425，Meetup 宽 161.5 → 166.5。字形高度分别为 43.5 → 45.5 和 43 → 45，主色 `#0F151A` → `#131517`。
   - **Impact**: 换行相同，字面更饱满，首行向右多伸约 9.5。
6. **[Schedule & venue rows] 月份变大，定位图钉变窄** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:27`, `src/features/event/event-header.tsx:39`)
   - **Evidence**: 40 × 40 日历内的 NOV 宽 17.5 → 21.5，顶条底色约 `#E6E8EA` → `#EEEDF1`。日期行宽 191 → 196，图钉宽 17 → 15，外链箭头由 `#AFB1B3` 变为 `#6B7078`。时间和城市由约 `#676B6E` 变为 `#5C6168`。
   - **Impact**: 月份和外链箭头更醒目，图钉在方框里显得更小。
7. **[Modal container] 票面更均匀，底部阴影变浅** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-dialog.tsx:32`)
   - **Evidence**: 左上角均在 (586, 142)，宽 340，高 432.5 → 435。左侧 (597, 250) 的淡粉 `#F6EFEF` 与下部 (875, 510) 的 `#F8F8F8` 均变成 `#F8F8FA`。在 x=737、各自底边下方 14.5 处，阴影为 `#B1B3B4` → `#BFBFC0`，下方 75.5 处为 `#C4C6C8` → `#D8D8DA`。
   - **Impact**: 左侧少了封面的淡红映色，票面下方的阴影收得更快。
8. **[QR frame] 虚线变稀，码区多出纯白方底** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-dialog.tsx:35`)
   - **Evidence**: 上边框每段实线约 4 → 6，间隔 2 → 4。两图二维码均从 (656, 208) 开始，尺寸 200 × 200，距外框左边 42、上边 38。码块和底色由近黑 `#131517`、近白 `#FAFAFA` 变为纯黑、纯白，四周留白为 `#F8F8FA`。
   - **Impact**: 虚线节奏更疏，二维码方形底板与四周留白的分界更明显。
9. **[Ticket details] 分隔线和持票人信息略低** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-dialog.tsx:44`, `src/features/registration/ticket-pass-dialog.tsx:48`)
   - **Evidence**: 点状分隔线中心 y=502 → 504，Name 和 Email 顶边分别从 y=520、519.5 移到 523.5、523。两项值的顶边 y=540 → 543。标题和信息字重略轻，邮箱可见部分宽 133.5 → 136，省略位置相同。
   - **Impact**: 票面下半部文字略靠下，姓名和邮箱的强调稍弱。

COUNTS: H=0 M=6 L=9
