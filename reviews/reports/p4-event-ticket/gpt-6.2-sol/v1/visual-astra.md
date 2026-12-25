## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并核对了 `compare/` 的两张总览和八张原尺寸局部图。覆盖全部 16 个组件。
- 视口为 1512 × 945，DPR 为 2。以下均按参考图 → 候选图列出，长度和坐标用 CSS px。测量了边界、间距、文字占宽与换行、圆角、虚线周期、填色和阴影。文字宽度按可见字形计算，颜色取自截图。
- 两图的页面底色均为 `#f3f5f7`。内容居中，左右列分别宽 330 和 566，间距 32，均从 y=68 开始。忽略时钟和倒计时的内容变化。

## Findings

### High
None.

### Medium
1. **[Top navigation] 品牌图形换成钻石，导航和时钟明显变深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/site-header.tsx:21`, `src/features/event/site-header.tsx:38`)
   - **Evidence**: 左上角的实心四角星变成分面的空心钻石。三个导航项、时钟、搜索和铃铛从约 `#a4a6a7` 变为 `#5c6168`，与 Create Event 同色。导航字形偏细，票根更方，日历多了横线，铃舌与铃身分离。时钟和 Create Event 的左端分别左移约 3 和 4。
   - **Impact**: 页首的品牌符号不同，原来突出的 Create Event 混在一排同样深的文字和图标里。

2. **[Registration card] 确认邮箱失去强调，准备事项太突出** (`compare/s1-right-column-card.png`, `src/features/event/registration-card.tsx:28`, `src/features/event/reminder-dialog.tsx:61`, `src/features/event/registration-controls.tsx:30`, `src/features/event/ticket-controls.tsx:33`, `src/features/event/message-dialogs.tsx:33`)
   - **Evidence**: You're In 略粗，占宽 84.5 → 89。确认行上移约 3，邮箱与前文变成同一字重，整行宽 519.5 → 503。倒计时胶囊宽约 131 → 126，文字偏小，数字从亮橙约 `#e37a42` 变为棕橙 `#a34b12`。按钮行上移 2，日历和邀请按钮分别加宽 2.5 和 4，扫码、钱包按钮随之右移 2.5。日历轮廓更方，扫码框四角分开，钱包多了深色边框，邀请图标从空心弯箭头变成折线箭头。取消说明宽 459.5 → 470.5，下划线从约 `#e7e6e9` 变为 `#929ba2`。卡片上沿描边从 `#edeff1` 加深至 `#e5e6e8`，分隔线和卡底上移约 3。底部两行及箭头从约 `#a4a6a7` 变为 `#5c6168`，文字向内缩 2。
   - **Impact**: 邮箱更难一眼找到，倒计时的橙色变暗，底部提醒和取消链接反而更抢眼。

3. **[Utility links] 两个辅助入口与正文同色，行距收紧** (`compare/s1-left-column-bottom.png`, `src/features/event/event-sidebar.tsx:78`, `src/features/event/message-dialogs.tsx:17`)
   - **Evidence**: Contact the Host 和 Report Event 从约 `#a3a5a6` 变为 `#5c6168`，字形偏细。两行顶端间距约 28.5 → 24。第一行比参考图高 4，第二行高约 8.5。
   - **Impact**: 两个入口看起来与上方参会摘要同等突出，左栏末尾也更紧凑。

### Low
1. **[Event cover] 封面下方的红色光晕略偏冷** (`compare/s1-left-column-top.png`, `src/app/page.tsx:29`)
   - **Evidence**: 两张封面均为 330 × 330，红底均为 `#d9132d`。下沿外侧坐标 (320, 399) 为 `#efc9c6` → `#eecad0`，(556, 401) 为 `#f0c4c7` → `#edc7cd`。
   - **Impact**: 封面下沿两侧的暖红色稍淡，呈偏紫的粉色。

2. **[Presented by] 社群名和箭头拉开，简介和网站图标偏高** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event/event-sidebar.tsx:22`, `src/features/event/subscription-toggle.tsx:31`)
   - **Evidence**: 标志和订阅圆钮上移约 2，订阅图标由侧脸轮廓变为圆头正面人像。社群名稍粗，占宽约 127 → 132，右箭头右移 7.5。简介字形较细，三行整体上移 3，地球图标上移 3.5。箭头和地球从约 `#a0a2a4` 变为 `#5c6168`。
   - **Impact**: 社群名横向更长，简介贴近名称，两个小图标更醒目。

3. **[Hosted By] 主持人姓名略细，X 标志缩小并靠右** (`compare/s1-left-column-bottom.png`, `src/features/event/event-sidebar.tsx:44`, `src/features/event/event-sidebar.tsx:51`)
   - **Evidence**: 两行姓名笔画较细，第一行宽 110 → 115。X 的可见范围约 12 × 13 → 10.5 × 10.5，左端 x=608 → 611.5，颜色约 `#a1a3a5` → `#5c6168`，线条更细。
   - **Impact**: 姓名强调稍弱，第二行末端的 X 更小、更深。

4. **[Going] 头像间白边变窄，摘要文字变长** (`compare/s1-left-column-bottom.png`, `src/features/event/event-sidebar.tsx:67`)
   - **Evidence**: 头像顶端 y=768.5 → 766，重叠处的浅色分隔从约 2–2.5 缩至约 1。摘要上移 2，笔画稍细，占宽 223 → 230，颜色约 `#676b6e` → `#5c6168`。
   - **Impact**: 六张头像挨得更紧，摘要末端向右伸出约 7。

5. **[Featured badge] 前缀和箭头加深，徽章略宽** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:14`)
   - **Evidence**: 徽章宽约 193 → 197，底色 `#eceef0` → `#eaedef`。Featured in 和箭头从约 `#9d9fa0` 变为 `#5c6168`，Singapore 的字重稍轻，箭头向右约 5.5。
   - **Impact**: 地区名和前缀的明暗差距缩小，右侧留白增多。

6. **[Event title] 标题笔画更厚，首行略低** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:20`)
   - **Evidence**: 两行断点相同，首行可见字形从 y=114 移至 116，高度约 43.5 → 45。两行的粗笔画更厚，尤其是 Ruby 和 Meetup，首行下缘从 y=157.5 延至 161。
   - **Impact**: 标题看起来更重，两行之间的空隙稍窄。

7. **[Schedule & venue rows] 日期排得更宽，地点行略低** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:24`)
   - **Evidence**: 日期占宽 191 → 199.5，时间占宽 173.5 → 177。地点图块与日历图块的顶边间距 58 → 60，地点名和城市下移约 2–2.5。外链箭头从约 `#afb1b3` 变为 `#5c6168`。
   - **Impact**: 日期行末端更靠右，地点行与时间行略疏，外链箭头更显眼。

8. **[About Event] 正文和小标题偏细，链接下划线偏深** (`compare/s1-right-column-about.png`, `src/features/event/event-details.tsx:57`, `src/features/event/event-details.tsx:68`, `src/features/event/event-details.tsx:78`)
   - **Evidence**: 正文第二段占宽 448 → 444，粗体小标题占宽 355 → 341.5，换行位置相同。链接文字从约 `#6d7378` 变为 `#5c6168`，Framework 下划线从 `#e1e3e5` 变为 `#9da6ad`。
   - **Impact**: 小标题与正文的粗细差距减弱，跨行链接的下划线更突出。

9. **[Backdrop] 遮罩下的标题略浅，空白处偏中性灰** (`compare/overview-screen-2.png`, `src/features/event/ticket-controls.tsx:38`)
   - **Evidence**: 远离弹窗的空白处 (10, 800) 为 `#ced0d1` → `#d0d0d1`，封面红色 (300, 180) 为 `#b58285` → `#b58288`。原本同为 `#0f151a` 的大标题在遮罩下约为 `#717676` → `#7c7e7f`。
   - **Impact**: 透过遮罩看到的深色文字与背景之间的反差略小。

10. **[Modal container] 下方阴影收得更快，左上角少了淡粉色** (`compare/s2-modal.png`, `compare/overview-screen-2.png`, `src/features/event/ticket-controls.tsx:39`)
   - **Evidence**: 两者左上角均为 (586, 142)，宽 340，高约 432.5 → 430。左上方 (602, 180) 为 `#f7f0f2` → `#f8f8f8`。下方 (751, 596) 为 `#b5b7b9` → `#c5c5c6`，到 (906, 628) 仍为 `#c6c6c8` → `#d1d1d2`，候选图此处已与周围卡面同色。
   - **Impact**: 弹窗表面更均匀，底部的阴影范围明显缩短。

11. **[QR frame] 外框虚线更疏，二维码黑白反差更强** (`compare/s2-modal.png`, `src/features/event/ticket-controls.tsx:54`)
   - **Evidence**: 外框均为 284 × 276，居中的二维码均为 200 × 200，二值化图案完全相同。上边每段实线和空隙从约 4 和 2 增至 6 和 4，圆角半径约 16 → 18。码块从约 `#131517` 变为 `#000000`，空白从近白 `#f9f9fb` 变为 `#ffffff`，外侧仍为 `#f8f8f8`。
   - **Impact**: 边框的短划更长、更稀，码图周围能看出白色方块的边界。

12. **[Ticket details] 标题略高，邮箱提前两个字母截断** (`compare/s2-modal.png`, `src/features/event/ticket-controls.tsx:66`, `src/features/event/ticket-controls.tsx:72`)
   - **Evidence**: 标题上沿 y=468.5 → 466.5，笔画稍粗。横向分隔线由圆点变为方点。姓名和邮箱值字形稍宽，姓名宽 77.5 → 81，邮箱从 `alexsmith.mobbi…` 缩为 `alexsmith.mob…`，可见宽度 133.5 → 127.5。
   - **Impact**: 标题更靠近二维码，邮箱列右端空白更多，省略号前少显示了两个字母。

COUNTS: H=0 M=3 L=12
