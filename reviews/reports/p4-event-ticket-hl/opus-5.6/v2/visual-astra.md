## Coverage
- 对比了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，用 `compare/` 的两张总览和八张局部图核对了全部 16 个组件。
- 两组原图均为 3024 × 1890，视口为 1512 × 945，DPR 为 2。下文尺寸和坐标均为 CSS px，原点在视口左上角，数值按原图 → 候选图排列。测量了色块边界、文字范围、图标轮廓、虚线间距和阴影衰减。文字颜色取笔画内部的代表色，字重比较用前景和背景亮度归一后的笔画覆盖面积。
- 两图画布均为 `#f3f5f7`，内容从 x=292 到 1220，左右栏宽 330 和 566，间距 32，两栏均从 y=68 开始。弹窗左上角均为 (586, 142)，宽 340。未计入时间、倒计时内容、抗锯齿或不足约 2 px 的位置差。

## Findings

### High
None.

### Medium
1. **[Page layout] 全页辅助文字和图标的灰色层次明显变弱** (`compare/overview-screen-1.png`, `src/app/globals.css:10`, `src/app/globals.css:11`)
   - **Evidence**: 原图的浅灰与次级正文约为 `#a3a5a6` 和 `#676b6e`，候选图为 `#686c71` 和 `#5c6064`。同一组灰色变化出现在导航星标、三项导航、时钟、搜索和通知，社区箭头和网站图标，主持人旁的 X，Contact the Host 和 Report Event，Featured in 和箭头，场地外链箭头，以及报名卡底部的两行文字和箭头。以导航为例，原图菜单与 Create Event 约为 `#a4a4a6` 和 `#656768`，候选图两者已接近同色。
   - **Impact**: 导航菜单、左下角的操作链接和报名卡底部提示明显更抢眼。原图中浅灰提示与普通说明之间的层次几乎消失。这处共用配色差异只计一次。

### Low
1. **[Top navigation] 日历图标轮廓不同，时钟略靠右** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/components/site-header.tsx:36`, `src/features/navigation/components/site-header.tsx:43`)
   - **Evidence**: Calendars 图标从圆角较大的点阵日历变为方框日历，候选图在 y=24 多了一条横贯图标的约 14 px 横线。时钟文字左缘从 x=1178.5 移到 1183，宽度从 111.5 缩至 109。
   - **Impact**: 日历图标更方，时钟与右侧操作排得稍紧。

2. **[Event cover] 封面略柔，底部光晕偏粉紫** (`compare/s1-left-column-top.png`, `src/features/event/components/event-cover.tsx:14`, `src/features/event/components/event-cover.tsx:17`)
   - **Evidence**: 两图封面均为 330 × 330，圆角轮廓重合。候选图的白色狮子和海报字边缘略软，狮子区域相邻像素绿色通道差的第 99.5 百分位从 147 降至 123。下缘外 (450, 412) 的光晕从 `#f1d3d6` 变为 `#efd5db`。
   - **Impact**: 海报细线略糊，封面下方的暖红色更淡。

3. **[Presented by] 社区介绍的笔画较细，首行稍短** (`compare/s1-left-column-top.png`, `src/features/community/components/community-card.tsx:41`)
   - **Evidence**: 介绍仍为三行，首行左缘均为 x=292.5，右缘从 621 收至 618.5。三行文字的笔画覆盖面积约从 2251 降至 2001 px²。
   - **Impact**: 介绍文字略显轻，第一行末尾多留了一点空白。

4. **[Going] 头像叠放稍紧，摘要字重偏轻** (`compare/s1-left-column-bottom.png`, `src/features/event/components/going-summary.tsx:18`, `src/features/event/components/going-summary.tsx:22`)
   - **Evidence**: 六张头像的起点同为 x=292。在 y=780.5 的水平截线上，末张头像的照片左缘从约 x=364.5 提前到 362，前一张紫色头像露出的部分更少。摘要笔画覆盖面积约从 714 降至 630 px²。
   - **Impact**: 头像之间的浅色间隔略窄，下方名单看起来更细。

5. **[Event title] 大标题的字形略有变化** (`compare/s1-right-column-title.png`, `src/features/event/components/event-header.tsx:26`)
   - **Evidence**: 两图都在 November 后换行。候选图首行笔画略轻，Ruby 的 y 尾部从 y=157 延伸到 159，第二行 M 的右缘从 x=692 到 694，后一个 e 的右缘从 720 到 722。
   - **Impact**: Ruby 的下伸笔画更长，Meetup 开头略宽，两行的整体占位基本相同。

6. **[Schedule & venue rows] 定位针中心开孔更大，日期字重偏轻** (`compare/s1-right-column-title.png`, `src/features/event/components/event-header.tsx:41`, `src/features/event/components/event-header.tsx:50`)
   - **Evidence**: 沿 x=674 的中线测量，定位针中心的浅色开孔从 y=312.5–314 扩至 311.5–315，高度从 1.5 增至 3.5 px。日期主行的笔画覆盖面积约从 827 降至 776 px²。
   - **Impact**: 定位针内圈更显眼，日期与下方时间的粗细区别稍弱。

7. **[Registration card] 倒计时橙色变暗，钱包图标和链接更醒目** (`compare/s1-right-column-card.png`, `src/features/registration/components/registration-card.tsx:19`, `src/features/registration/components/confirmed-registration.tsx:42`, `src/features/registration/components/cancel-registration-dialog.tsx:37`)
   - **Evidence**: 倒计时橙色笔画约从 `#e67941` 变为 `#b84e0f`。钱包图标由淡彩变成带 `#1f2328` 深色外框的彩色图标，添加日历图标也更方。Invite a Friend 右缘不变，左缘从 x=1066 移到 1069。取消链接起点从 x=959.5 移到 957，下划线从约 `#e7e6e9` 变为 `#c8c9cc`。卡片填色同为 `#f8f8fa`，候选图边缘有更亮的白线。You’re In 宽约 84.5 → 86.5，底部提示标题宽约 178 → 174.5。
   - **Impact**: 倒计时偏棕橙，钱包图标和取消链接在操作区更突出，卡片轮廓稍亮。

8. **[About Event] 正文稍细且行宽略短，链接下划线更深** (`compare/s1-right-column-about.png`, `src/features/event/components/event-about.tsx:9`, `src/features/event/components/event-about.tsx:38`)
   - **Evidence**: 正文换行相同。We have 开头的一行宽约 448 → 445.5，笔画覆盖面积约 1603 → 1481 px²。The One Person 起点从 x=1083.5 移到 1080，Join us 开头的一行右缘从 x=1215 收到 1211。链接文字从约 `#6c7277` 变为 `#5c6064`，下划线从约 `#e0e2e4` 变为 `#c4c7c9`。
   - **Impact**: 长行右端多了一点空白，链接下方的线条更明显。

9. **[Backdrop] 遮罩下的红色更鲜，深色文字更浅** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`, `src/app/globals.css:8`)
   - **Evidence**: 两图空白处同为 `#ced0d1`。封面内部 (340, 160) 从灰红 `#b58285` 变为粉红 `#c5808b`，弹窗上方标题 R 的竖笔从约 `#747879` 变为 `#7d8082`。两图均可辨认背景文字轮廓。
   - **Impact**: 候选图左侧的红色封面更突出，背景标题相对更淡。

10. **[Modal container] 弹窗下方的阴影更浅、收得更快** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/ticket/components/ticket-pass-dialog.tsx:29`)
   - **Evidence**: 在弹窗下方无文字的 x=630–650 范围，y=580 处的中位色从 `#a7a9a9` 变为 `#b1b3b3`。到 y=640，原图仍为 `#c2c4c6`，候选图已恢复到遮罩底色 `#ced0d1`。候选图右侧和底部还隐约透出后方的确认及取消文字。
   - **Impact**: 弹窗底边的阴影更窄，票面与底页的分隔感稍弱。

11. **[QR frame] 虚线更疏，二维码黑白反差更强** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-pass-dialog.tsx:30`, `src/features/ticket/components/ticket-pass-dialog.tsx:37`)
   - **Evidence**: 两图外框均为 284 × 276，二维码均为 200 × 200，左上角为 (656, 208)。沿 y=171 的上边框，原图约为 4 px 实线加 2 px 空隙，候选图约为 6 px 实线加 4 px 空隙。码内深浅区域中位色从 `#131517`、`#f9fafa` 变为 `#000000`、`#ffffff`。
   - **Impact**: 外框从密集短划变成长划，候选图的白色二维码底块与浅灰票面分界更明显。

12. **[Ticket details] 票面字重稍轻，分隔线由圆点变为方点** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-pass-dialog.tsx:41`, `src/features/ticket/components/ticket-pass-dialog.tsx:45`)
   - **Evidence**: 标题、姓名、邮箱的笔画覆盖面积分别约为 1283 → 1221、341 → 318、551 → 510 px²。标题和字段的笔画从近中性黑 `#151515` 偏向蓝黑 `#0b1116`。分隔点的周期均约 4 px，候选图为规则的 2 × 2 px 方点。邮箱在同一位置截断。
   - **Impact**: 票面文字看起来稍细，标题下的分隔线更方整。

COUNTS: H=0 M=1 L=12
