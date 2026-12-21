## Coverage
- 对照了 `reference/` 和 `rendered/` 中的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并核对了 `compare/` 下两张总览和八张局部对照图。票面底部另从整图原尺寸裁出核对。覆盖全部 16 个组件。
- 在 3024×1890 原图上量边界、圆角轮廓、间距、文字着色范围、换行和虚线，采样填色、文字深色区和阴影。下文均为原图 → 候选，长度已除以 2，单位为 CSS px。字宽、字高指可见字形范围，原图颜色取近似值。
- 两张详情页的画布底色均为 `#f3f5f7`，详情页两栏同从 y=68 开始。内容居中，左右栏宽 330 和 566，间隔 32。时钟和倒计时只比较样式。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航两端内移，文字和图标偏深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event-detail/components/site-header.tsx:20-83`)
   - **Evidence**: 星标中心 x=26 → 36，宽约 17 → 15。Events、Calendars、Discover 图标左缘分别右移 18、14、10，票根和日历轮廓更小、更细，日历内少了日期点。时钟和 Create Event 起点分别左移 17、26，搜索和铃铛中心左移 20、10，两者中心距 32 → 42。头像直径 24 → 28，外加灰圈。导航、时钟和图标约 `#a0a2a4` → `#555a61`，Create Event 约 `#616365` → `#131517`。
   - **Impact**: 导航与封面左边缘错开，右侧控件更分散，整条导航更抢眼。

2. **[Presented by] 社群标志放大，简介换行改变** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar-meta.tsx:25-72`, `src/features/event-detail/components/subscribe-toggle.tsx:51-56`)
   - **Evidence**: 标志 32×32 → 36×36，细节更糊，外沿多了灰圈。小标签和社群名右移 4，名称宽 127 → 119.5，箭头更深。订阅圆钮直径 30 → 32，浅灰人形勾换成近黑的半身人形勾。简介行距约 21 → 19.5，末行从 “new friends.” 缩成 “friends.”。网站图标上移 4.5，约 `#9ea1a2` → `#555a61`。
   - **Impact**: 标志和订阅按钮更突出，名称与简介显得更小、更紧。

3. **[Hosted By] 主持人姓名变小，两行挤得更近** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar-meta.tsx:77-114`)
   - **Evidence**: 标题宽 67 → 62.5，颜色约 `#64686b` → `#555a61`，分隔线略深。线下到首个头像的间距 16 → 12，两头像中心距 38 → 34，头像多了灰圈。姓名右移 2，首行字宽 110 → 100.5，第二行 75.5 → 68。X 左移 4，约 `#a0a2a4` → `#555a61`。
   - **Impact**: 两行名单更紧凑，姓名弱化，右侧 X 更显眼。

4. **[Going] 头像重叠不足，整排变宽** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar-meta.tsx:126-151`)
   - **Evidence**: 六个头像直径仍为 24，中心间距约 14.3 → 18，总宽约 95.5 → 114。分隔线到头像的空隙 16 → 12。标题宽 57.5 → 54.5，摘要宽 223 → 213.5，文字和分隔线略深。
   - **Impact**: 头像露出的部分更多，横向展开，和下方变窄的摘要比例不同。

5. **[Utility links] 两条辅助链接与正文同样醒目** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-meta-dialogs.tsx:84-90`, `src/features/event-detail/components/event-meta-dialogs.tsx:180`)
   - **Evidence**: Contact the Host 和 Report Event 从浅灰约 `#a3a5a6` 变为与人数摘要相同的 `#555a61`。两行字宽分别为 111 → 104、83.5 → 78.5。
   - **Impact**: 原图中弱化的两个操作变得和名单信息一样突出。

6. **[Schedule & venue rows] 日期和地点方块变白，图钉偏小** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:48-93`)
   - **Evidence**: 两个 40×40 方块内底从接近画布色变成 `#ffffff` 和 `#fdfdfd`。月份条高度约 16 → 14，日期数字由灰变近黑，图钉 17×19 → 13×16，线条更细。文字左移 2，日期主副行起点相距 24 → 21，地点外链箭头左移 4 且变深。标题末行到日期块的空隙约 24.5 → 19.5，两块之间 18 → 16。
   - **Impact**: 白色底块更显眼，信息排得更紧。连同标题行距变化，后面的报名卡上沿从 y=362 提前到 350。

7. **[Registration card] 底栏变成深字色块，确认信息和操作层级改变** (`compare/s1-right-column-card.png`, `src/features/event-detail/components/registration-card.tsx:71-144`, `src/features/event-detail/components/ticket-modal.tsx:34-52`, `src/features/event-detail/components/reminder-dialog.tsx:94-108`)
   - **Evidence**: 卡片圆角约 12 → 16，边线更清楚，底部阴影更淡。头像向右多缩进 2 并加灰圈，倒计时胶囊约 132×25.5 → 136×27，橙色约 `#e67941` → `#b85012`。标题下的确认行宽约 520 → 469，邮箱失去加粗。按钮高 30 → 34，底色约 `#f0eff2` → `#e7e9ec`，文字约 `#616365` → `#131517`。扫码框换成码点，钱包图标宽 13 → 17 并加黑边，邀请箭头样式也变了。取消行距按钮底部 17 → 21，字宽约 460 → 437，下划线变深。底栏分隔线从两侧内收约 17 变成通栏，底栏高约 80 → 68，底色 `#f8f8fa` → `#f2f3f5`，标题宽 177 → 159，标题和副文从约 `#a0a2a4` 变成 `#3f444a` 和 `#555a61`，右箭头也加深。
   - **Impact**: 原图中淡化的准备事项像一条独立操作栏，按钮也更重，确认邮箱反而不再突出。

8. **[Backdrop] 遮罩下的封面和标题对比过强** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白处 (50, 50) 从 `#ced0d1` 变成 `#c2c4c6`，封面 (320, 100) 从灰粉色 `#b58285` 变成深红 `#ae0f25`，背景大标题笔画约 `#717576` → `#0f1112`。两图封面边界都清晰。
   - **Impact**: 候选压暗了空白处，却保留了鲜红封面和近黑标题，背景更容易分散注意力。

9. **[Modal container] 票面整体下移约 115 px** (`compare/overview-screen-2-ticket-modal.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/event-detail/components/ticket-modal.tsx:57-70`)
   - **Evidence**: 水平中心同为 x=756，上沿 y=142 → 263.5，尺寸 340×432.5 → 336×419，中心 y≈358 → 473。圆角约 16 → 20，左上内侧从带粉色的 `#f6eff1` 变成纯白。紧靠底边下方 x=880 的阴影约 `#a1a1a1` → `#a6a8a9`，相对各自背景，候选贴边阴影更淡。
   - **Impact**: 票面从页面偏上移到正中，露出整个活动标题，遮住了更多报名卡内容。

10. **[QR frame] 二维码放大 18%，上下留白减半** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-modal.tsx:70-78`)
   - **Evidence**: 虚线框距票面顶部和两侧 28 → 20，框宽高 284×276 → 296×270。虚线粗约 2 → 1，每段长约 4 → 3。二维码 200×200 → 236×236，深色块约 `#131516` → `#000000`。从框外沿到码边，左右 42 → 30，上下 38 → 17。
   - **Impact**: 二维码占据更多票面，贴近上下边框，外框反而更淡。

### Low
1. **[Event cover] 红色光晕更窄、更淡** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/event-cover.tsx:18-31`)
   - **Evidence**: 封面同为 330×330，圆角约 12 → 14，候选多了一圈细边。底边下 16 的中点从 `#f2d6d8` 变成 `#f2ebee`，下方 32 处从 `#f2e4e7` 变成 `#f3f4f6`。左侧 22 处 y=210 从 `#f3e7eb` 变成 `#f3f3f5`。
   - **Impact**: 原图延伸到社群信息背后的粉色光晕几乎消失。

2. **[Featured badge] 徽章更扁，圆角更大** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:22-36`)
   - **Evidence**: 背板约 192.5×27 → 195×25，小圆角变成两端全圆，底色 `#eceef0` → `#e7e9eb`。图标 18 → 16，起点右移 5。标签和箭头从约 `#9d9fa0` 变成 `#555a61`，地区名仍为深色。
   - **Impact**: 标签与地区名的明暗区分减弱，图标周围的横向空白更多。

3. **[Event title] 两行标题靠得更近** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:43`)
   - **Evidence**: 换行和总宽基本一致，第二行顶端 y=170 → 165.5，行间净空约 12.5 → 8。November 起点左移约 3.5。第二行在 RGB 均值低于 125 时的深色面积增加约 9%，字色约 `#0c1418` → `#131517`。
   - **Impact**: 标题略粗，两行更紧。

4. **[About Event] 段落更紧，链接颜色与正文相同** (`compare/s1-right-column-about.png`, `src/features/event-detail/components/event-about.tsx:19`, `src/features/event-detail/components/event-about.tsx:40-68`)
   - **Evidence**: 卡底到栏目标题的距离约 29 → 33，标题和分隔线略深。首段与次段文字顶端间隔约 44 → 40，小标题字宽约 355 → 339。链接从灰蓝 `#6a7076` 变成正文色 `#131517`，下划线约 `#e0e2e4` → `#a5a7a9`。
   - **Impact**: 同样的段落占用更少高度，链接主要靠下划线区分。

5. **[Ticket details] 票面文字变小，邮箱多显示一个字符** (`compare/overview-screen-2-ticket-modal.png`, `src/features/event-detail/components/ticket-modal.tsx:82-108`)
   - **Evidence**: 标题字宽 230 → 219.5，与二维码框底的空隙约 22.5 → 20.5。横向分隔线从约 2 粗的密点变成 1 粗的短虚线。Name 和 Email 两列起点间隔 146 → 156，标签从近黑 `#151616` 变成灰色 `#555a61`。姓名宽 77.5 → 72，姓名和邮箱字重更轻，邮箱省略号前从 “mobi” 变成 “mobin”。
   - **Impact**: 票面下半部文字更细，两列拉得更开，邮箱截断位置改变。

COUNTS: H=0 M=10 L=5
