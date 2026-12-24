## Coverage
- 逐对比对了 `reference/` 和 `rendered/` 中的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并检查了 `compare/` 的两张全图和八张局部对照图，覆盖全部 16 个组件。
- 在 3024×1890 原图上量取边界、间距、文字占宽、行距和颜色。下文尺寸均为 CSS px，已按 2× 折算，数值按原图 → 候选图排列。文字尺寸指可见字形，不代表 CSS 字号。整体位移只记一次，弹窗内按相对位置比较。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航和工具图标偏深，两端间距不一致** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/top-nav.tsx:18`)
   - **Evidence**: 星标中心 x 从 26 移到 32，可见宽约 17 → 13。票根、日历和指南针宽约 15–16 → 12–13，日历少了日期点阵。三项文字略小，Discover 起点 x 从 516 移到 498。导航、时钟、搜索和铃铛由浅灰约 `#A3A5A6` 变成接近 Create Event 的深灰约 `#5C6168`。Create Event、搜索、铃铛、头像分别左移约 17、17、7、4，搜索和铃铛的中心距从 32 增至 42。
   - **Impact**: 原图突出 Create Event，候选图整排导航同样醒目，右侧工具也更分散。

2. **[Presented by] 标志变大，社区名和简介缩小并换行** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event-detail/community-section.tsx:14`, `src/features/event-detail/subscribe-toggle.tsx:47`)
   - **Evidence**: 封面下沿到标志的间距为 28 → 23，标志边长 32 → 36，内部白线更模糊。小标签和社区名右移 4，社区名宽 127 → 115.5，右箭头随之左移且变深。订阅圆钮直径 30 → 32，灰色侧脸勾选图标换成近黑色正面人形。简介行距约 21 → 19.5，末行从两个词缩成一个词。地球图标中心右移约 6.5，颜色约 `#A0A2A4` → `#5C6168`。
   - **Impact**: 社区名的强调减弱，简介排得更紧，订阅和网站图标更抢眼。

3. **[Hosted By] 主办人姓名偏小，列表更紧** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/hosts-and-going-section.tsx:33`)
   - **Evidence**: 标题宽约 67 → 62.5，分隔线由 `#E5E7E9` 变为 `#E0E1E3`，线下到首个头像的空隙 16 → 12。头像仍为 24，两行中心距 38 → 36。姓名距头像约 8 → 10，字重变轻，两行文字宽分别为 110 → 97、75.5 → 65.5。X 图标向内收了 6，颜色约 `#A1A3A5` → `#5C6168`。
   - **Impact**: 姓名和小标题的大小更接近，右侧 X 的存在感更强。

4. **[Going] 头像重叠减少，整排明显变宽** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/hosts-and-going-section.tsx:76`)
   - **Evidence**: 标题宽约 58 → 54.5，分隔线略深，线下留白 16 → 12。六个直径 24 的头像总宽约 95.5 → 114，相邻中心距约 14 → 18。摘要宽约 223.5 → 205.5，文字由 `#676B6E` 变为 `#5C6168`。
   - **Impact**: 每张脸露得更多，头像组占到摘要宽度的一半以上，原图约占四成。

5. **[Registration card] 确认信息、操作区和底栏的强调层次不同** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:54`, `src/features/registration/ticket-modal.tsx:33`, `src/features/registration/reminder-dialog.tsx:104`)
   - **Evidence**: 底色同为 `#F8F8FA`，候选卡片圆角约 12 → 16，描边更清楚，底部阴影更淡。倒计时从与头像顶端齐平改为下移约 7 居中，胶囊变成圆角矩形，橙色约 `#E67941` → `#B54D0C`。标题字形高约 16 → 14.5，确认行宽约 520 → 469，邮箱失去加粗。按钮高 30 → 32，文字和图标由约 `#606264` 加深至 `#3F444A`，扫码框换成二维码，钱包图标从 14×10 增至 17×14 并多了黑边，邀请图标从弧形箭头换成折箭头。取消行更短，下划线约 `#E7E6E9` → `#A1A1A1`。底栏分隔线从两端各缩进约 18 变成通栏，距卡片顶端约 219 → 233。底栏标题宽约 177 → 157.5，副文宽 221 → 201.5，两行及箭头从浅灰 `#A3A5A6` 变成深灰 `#5C6168`。
   - **Impact**: 确认邮箱和倒计时的强调减弱，操作按钮和底栏反而更醒目。

6. **[About Event] 段距缩短，首屏多露出一行正文** (`compare/s1-right-column-about.png`, `src/features/event-detail/event-about.tsx:21`, `src/features/event-detail/event-about.tsx:45`)
   - **Evidence**: 栏目标题宽约 79.5 → 75，分隔线由 `#E5E7E9` 变为 `#E0E1E3`。问候语到下一段、正文末行到下一段的行首高差均约 44 → 38。加粗小标题宽约 355 → 339，到首行正文的高差约 24 → 28。正文更细，颜色约 `#111518` → `#1F2328`，链接下划线约 `#E0E2E4` → `#A1A1A1`。
   - **Impact**: 原图底边只露出下一行的字顶，候选图已能读到整行，链接下划线也更突出。

7. **[Backdrop] 遮罩保留了过多背景对比度** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 弹窗外空白处为 `#CED0D1` → `#C7C9CA`，封面红色为 `#B58285` → `#B20F26`，背景标题约 `#717676` → `#101113`。比较两屏中画布与封面纯色区的 RGB 通道差绝对值之和，开窗后原图保留约 39%，候选图保留约 82%。
   - **Impact**: 原图背景像蒙了一层浅灰，候选图仍有饱和的红色封面和近黑的标题，和票面争夺注意力。

8. **[Modal container] 弹窗顶边低了 121，背景标题完全露出** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/registration/ticket-modal.tsx:49`)
   - **Evidence**: 两图弹窗均从 x=586 开始，宽 340。顶边 y 为 142 → 263，高 432.5 → 420。表面从略透底的浅灰变成纯白，左侧同一空白点 x=606、y=308 为 `#F7F0F0` → `#FFFFFF`。原图紧贴底边的阴影更深，沿 x=882 在各自底边下方 1 处取色为 `#A1A1A1` → `#AFB1B5`。
   - **Impact**: 原图弹窗位于视口中上部，遮住部分标题。候选弹窗居中，顶边落到日期行。

9. **[QR frame] 二维码放大，虚线框更宽扁** (`compare/s2-modal.png`, `src/features/registration/ticket-modal.tsx:50`)
   - **Evidence**: 虚线框距弹窗顶部和两侧均为 28 → 20，外框 284×276 → 300×266，圆角约 16 → 12，虚线更细。二维码边长 200 → 216，码边到外框上下沿的距离 38 → 25，左右仍为 42。码块由约 `#131517` 变成纯黑。
   - **Impact**: 二维码上下更贴近边框，原图接近方形的留白比例被改变。

10. **[Ticket details] 票面文字缩小，邮箱截断更晚** (`compare/s2-modal.png`, `src/features/registration/ticket-modal.tsx:60`)
   - **Evidence**: 标题和姓名左边距约 28 → 20，标题宽 230 → 208，字重更轻。分隔线从密集圆点变为短横虚线。Name 和 Email 从近黑 `#161616` 变成灰色 `#5C6168`，两列起点间距 146 → 158。姓名宽 77.5 → 69.5，两列值的字形高约 13 → 10.5。邮箱在省略号前多显示了两个字符。
   - **Impact**: 标题和持票人信息更小、更分散，标签明显淡于字段值。

### Low
1. **[Page layout] 栏间距多了 4，右栏相应变窄** (`compare/overview-screen-1.png`, `src/app/page.tsx:28`)
   - **Evidence**: 两图画布均为 `#F3F5F7`，内容横跨 x=292–1220，左栏宽 330，两栏从 y=68 开始。按右栏分隔线测得起点 x 为 654 → 658，栏间距 32 → 36，右栏宽 566 → 562。
   - **Impact**: 右栏左缘整体略向右收，右缘不变。

2. **[Event cover] 红色光晕扩散更远，底边阴影偏灰** (`compare/s1-left-column-top.png`, `compare/overview-screen-1.png`, `src/features/event-detail/event-cover.tsx:18`)
   - **Evidence**: 封面均为 330×330。沿 y=235 向左量到绿色通道恢复至 239，光晕从封面边缘向外延伸约 32 → 87.5。封面上方 x=450、y=53 为 `#F3EEF2` → `#EFDBE0`，下方 x=450、y=405 为 `#F3CBCF` → `#E2CCD1`。封面内的白色狮头细线也略显柔化。
   - **Impact**: 顶部导航后方和栏间出现更大一片淡粉色，封面下方的红光减弱。

3. **[Utility links] 两条链接颜色偏深，文字略小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/contact-host-dialog.tsx:57`, `src/features/event-detail/report-event-dialog.tsx:57`)
   - **Evidence**: Contact the Host 和 Report Event 从约 `#A3A5A6` 变为 `#5C6168`，文字宽分别为 111 → 104、83.5 → 78.5。
   - **Impact**: 两条辅助链接与上方摘要接近同色，原图里更淡。

4. **[Featured badge] 徽章两端更圆，前缀和箭头偏深** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:14`)
   - **Evidence**: 徽章从小圆角矩形变成两端半圆的胶囊，宽约 192 → 197，底色约 `#ECEEF0` → `#E9ECEF`。图标距左缘约 6 → 10，前缀与地区名间距约 4.5 → 7.5。前缀和箭头由约 `#9D9FA0` 加深至接近 `#5C6168`。
   - **Impact**: 地区名与前缀的明暗区分变弱，两侧留白更大。

5. **[Event title] 两行标题排得更紧** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:30`)
   - **Evidence**: 换行位置相同，首行宽约 415 → 414。两行首字母顶端间距约 55 → 51，候选字形略粗，主色约 `#0F151A` → `#131517`。
   - **Impact**: 第二行更靠近第一行，下方内容也随之略微上移。

6. **[Schedule & venue rows] 日期数字和定位图标偏小，文字更靠近方块** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:35`)
   - **Evidence**: 方块均为 40×40，方块与文字间距约 16 → 14。月份字样稍宽，日期数字宽 16 → 14，颜色从灰色约 `#686A6C` 变成近黑。定位图标约 17×19 → 13×16。主副行间距约 24 → 22，日期文字宽约 191 → 187，副文和外链箭头更深，箭头约 `#AFB1B3` → `#5C6168`。
   - **Impact**: 方块内的图形占比减小，日期数字和外链箭头更显眼。

COUNTS: H=0 M=10 L=6
