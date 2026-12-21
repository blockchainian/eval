## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，以及 `compare/` 中两张全图和八张局部对照图，覆盖全部 16 个组件。
- 在 3024×1890 原图上量取边界、间距、文字占宽、圆角、虚线和阴影，核对换行、图标与截断。下文尺寸和坐标均为 CSS px，原点在视口左上角，数值按原图 → 候选图排列。颜色取自对应区域，文字取笔画内部近似色。
- 活动详情页两张图的画布均为 `#f3f5f7`，内容横跨 x=292–1220，左右栏宽 330 和 566，栏间距 32，两栏均从 y=68 开始。右栏整体上移的影响只在日程处计一次。

## Findings

### High
None.

### Medium
1. **[Top navigation] 右侧操作左移，导航颜色加深** (`compare/s1-header-right.png`, `compare/s1-header-left.png`, `src/features/site-header/components/site-header.tsx:15`, `src/features/site-header/components/site-header.tsx:32`)
   - **Evidence**: 头像中心保持在 x=1484。铃铛和搜索中心分别从 1448、1416 移至 1444、1404，Create Event 左缘从 1308 移至 1291，时钟左缘从 1178.5 移至 1157。导航文字、时钟和操作图标由约 `#a4a5a6` 变为 `#676c74`。左上四角星中心右移 2，尖角变成圆头，票形图标高度从 13 降至 11，日历轮廓更方，铃舌与钟身分开。Discover 图标右移 2。
   - **Impact**: 右侧控件之间更松，原本淡灰的导航更抢眼。
2. **[Presented by] 社区介绍两处换行不同** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event-detail/components/community-section.tsx:18`, `src/features/event-detail/components/community-section.tsx:29`, `src/features/event-detail/components/subscribe-toggle.tsx:36`)
   - **Evidence**: 原图前两行分别以 “Join us” 和 “make” 结尾，候选图以 “Join” 和 “and” 结尾。末行由 77 加宽到 117。介绍和社区名称的笔画偏细，Presented by 标签从 73 加宽到 79.5。名称旁箭头右移 4.5，网站图标右移 2，两者由浅灰变为约 `#676c74`。订阅按钮里的人像由灰色侧脸变为近黑色正面轮廓，底色也略深。
   - **Impact**: 介绍末行多出一个单词，标签和订阅图标更突出。
3. **[Schedule & venue rows] 日程起点偏高，两行文字挤得更近** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-summary.tsx:25`, `src/features/event-detail/components/event-summary.tsx:40`, `src/features/event-detail/components/event-summary.tsx:51`)
   - **Evidence**: 从标题末行字底到日历顶端的留白约 24.5 → 20。叠加上方标题排版，日历顶端 y=237 → 229，地点框 y=295 → 289，两框间距 18 → 20。两组主副文字顶端间距均由 24 缩至 20.5。日期和时间行分别加宽约 3 和 3.5，副文字由约 `#676a6c` 变为 `#5c6168`。定位针宽 17 → 15，外链箭头右移 2.5，颜色由约 `#a6aaab` 加深至 `#676c74`。
   - **Impact**: 日程更贴近标题，时间和城市更贴近各自的主行，下方卡片也随之上移。
4. **[Registration card] 倒计时变暗，底部提醒过于突出** (`compare/s1-right-column-card.png`, `src/features/registration/components/registration-card.tsx:51`, `src/features/registration/components/registration-card.tsx:82`, `src/features/registration/components/reminder-dialog.tsx:40`, `src/app/globals.css:13`)
   - **Evidence**: 卡片高约 300 → 306，边线更深、底部阴影更淡。头像距卡顶约 19 → 21。倒计时胶囊宽 132 → 134，数字从亮橙约 `#e17b45` 变为棕橙 `#ad4c0e`。确认标题宽 84.5 → 89.5，弯撇号变直。确认行距标题多约 3，行宽 519.5 → 506.5，邮箱由同灰色粗体变为更细的深色 `#3a3e43`。日历和邀请按钮各加宽 3，文字加深，扫码图案更疏，钱包多了黑边，邀请图标从弯曲轮廓箭头变为折线箭头。取消行宽 459.5 → 470.5。分隔线左右各收进约 2，提醒文字右移 2，右箭头左移 2，整行由约 `#a3a5a7` 加深至 `#676c74`。
   - **Impact**: 倒计时的强调减弱，邮箱、操作按钮和底部提醒却更显眼，卡片内的主次发生变化。
5. **[About Event] 小标题明显加粗，正文偏细** (`compare/s1-right-column-about.png`, `src/features/event-detail/components/event-about.tsx:13`, `src/features/event-detail/components/event-about.tsx:28`, `src/features/event-detail/components/event-about.tsx:45`)
   - **Evidence**: 统计绿色通道低于 110 的文字像素面积，Rails 小标题增加约 18%，上方 “We have…” 一行减少约 18%。小标题宽 355 → 348，正文该行宽 448 → 440，含链接的一行宽 544 → 534.5。链接颜色偏深，下划线由约 `#e3e5e6` 变为 `#d4d4d4`。栏目标题略细，分隔线略深。
   - **Impact**: 换行保持一致，但粗黑的小标题与偏细的正文反差更大。

### Low
1. **[Event cover] 红色光晕向上和两侧扩散得更远** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/event-cover.tsx:15`)
   - **Evidence**: 封面同为 330×330，圆角一致。在 x=340–540 逐行取均值，绿色通道降至 235 以下的位置从 y=58 提前至 52。左侧沿 y=115–362 逐列取均值，同一阈值的边界从 x=266 移至 264。封面上方 (460,60) 的颜色为 `#f3e9ec` → `#f1e5e8`。
   - **Impact**: 封面上沿和侧边的粉红光晕稍宽。
2. **[Hosted By] 分隔线更靠近首位主持人** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-hosts.tsx:14`, `src/features/event-detail/components/section-heading.tsx:5`)
   - **Evidence**: 标题下移约 4，分隔线 y=617.5 → 621，颜色 `#e5e7e9` → `#e1e3e5`。线下到头像的间距 16 → 12。姓名右移约 2，标题和姓名略细。X 图标中心左移 4，宽 12 → 15，由浅灰变为 `#676c74`。
   - **Impact**: 首行上方更紧，右侧 X 更显眼。
3. **[Going] 人数摘要更宽、更细** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-going.tsx:22`, `src/features/event-detail/components/section-heading.tsx:5`)
   - **Evidence**: 头像下方文字宽 223 → 230，颜色约 `#676a6c` → `#5c6168`，笔画偏细。标题也略细，分隔线由 `#e5e7e9` 加深至 `#e1e3e5`。
   - **Impact**: 摘要向右多伸出 7，整段文字看起来更轻。
4. **[Utility links] 两个链接灰色偏深** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-links.tsx:5`)
   - **Evidence**: Contact the Host 和 Report Event 的笔画由约 `#a1a4a5` 变为 `#676c74`。
   - **Impact**: 两个辅助入口的明暗更接近上方人数摘要。
5. **[Featured badge] 徽章偏宽，图标偏大** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-summary.tsx:12`)
   - **Evidence**: 徽章宽约 191.5 → 200，绿色图标 18×18 → 20×20。地区名右移 3，箭头右移 6.5。Featured in 和箭头的浅灰色约 `#9ea0a2` 变为 `#676c74`。
   - **Impact**: 徽章略长，地区名与前缀的明暗对比减弱。
6. **[Event title] 两行标题略宽，行距偏紧** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-summary.tsx:21`)
   - **Evidence**: 首行文字宽 415 → 424.5，第二行 161.5 → 164.5。两行字底间距约 55 → 53，首行顶端 y=114 → 110.5。字色由偏蓝黑的约 `#0f151a` 变为 `#131517`。
   - **Impact**: 标题仍分两行，视觉上更靠近徽章，首行向右伸得更远。
7. **[Backdrop] 遮罩下封面更粉，黑字更浅** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白背景 (0,0) 接近一致，但封面 (360,200) 从 `#b58285` 变为 `#c5838d`，弹窗右上方露出的标题笔画约 `#717678` → `#818485`。
   - **Impact**: 红色封面透出的色彩更鲜，后方标题与背景的对比略弱。
8. **[Modal container] 票面更白，底边阴影更浅** (`compare/s2-modal.png`, `compare/overview-screen-2-ticket-modal.png`, `src/features/registration/components/ticket-dialog.tsx:30`)
   - **Evidence**: 左上角同在 (586,142)，宽均为 340，高约 432.5 → 435，圆角半径约 16 → 18。左边缘内侧 (610,311) 由 `#f5f1f0` 变为 `#fcfafa`，底边内侧 (902,570) 由 `#f3f3f3` 变为 `#fcfdfd`。下方 (780,580) 阴影从 `#a5a7a9` 变为 `#b4b6b6`，到 (780,689) 候选图已恢复背景色，原图仍为 `#c8cacb`。
   - **Impact**: 票面透出的封面暖色减少，底边缺少原图的暗部和向下延伸的阴影。
9. **[QR frame] 虚线更疏，二维码露出白色方底** (`compare/s2-modal.png`, `src/features/registration/components/ticket-dialog.tsx:32`)
   - **Evidence**: 边框的线段与间隔由 4 和 2 变为 6 和 4，圆角半径约 16 → 12。二维码均为 200×200，左右各留 42。原图深色模块约 `#131517`，浅色区域与周围约 `#f9f9f9` 的票面相融。候选图为纯黑白，外圈底色为 `#f7f7f7`。
   - **Impact**: 虚线框更方，框内能看出独立的白色正方形。
10. **[Ticket details] 票面文字偏细，两列更近** (`compare/s2-modal.png`, `src/features/registration/components/ticket-dialog.tsx:41`, `src/features/registration/components/ticket-dialog.tsx:47`)
   - **Evidence**: 活动标题宽 230 → 234.5，标题和字段值笔画略细。分隔线仍在 y=502，点由圆形变为小方块。Email 列左移 2，姓名和邮箱值顶端 y=540 → 543。邮箱可见部分宽 133.5 → 136，省略位置相同。
   - **Impact**: 票面下半部的文字离分隔线稍远，两列之间的空白略窄。

COUNTS: H=0 M=5 L=10
