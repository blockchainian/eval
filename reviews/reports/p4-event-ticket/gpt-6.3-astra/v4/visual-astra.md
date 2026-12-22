## Coverage
- 对比了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并用 `compare/` 的两张总览和八张局部图核对了 16 个组件。
- 在 3024×1890 原图上量了边界、间距、圆角、文字墨迹、换行、线条、色值和阴影衰减。下文均按原图 → 候选图排列，尺寸和坐标为 CSS px，已除以 2。文字宽高指可见墨迹，色值取代表性像素。整体位移只在布局项记录。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏起点偏低，栏间距接近翻倍** (`compare/overview-screen-1.png`, `src/app/page.tsx:26`)
   - **Evidence**: 画布同为 #F3F5F7，内容中心均在 x=756。内容范围从 x=292–1220 变为 266–1246，总宽 928 → 980。左栏仍宽 330，栏间距 32 → 60，右栏宽 566 → 590。两栏顶部均从 y=68 移到 120。
   - **Impact**: 顶部多出 52 的空白，封面更靠左。叠加下方各区块的高度变化，首屏底部只露出部分 Contact the Host，看不到原图的 Report Event 和介绍里的首段链接。

2. **[Top navigation] 主导航贴近品牌，右侧控件更分散** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/navigation.tsx:6`, `src/features/navigation/navigation.tsx:28`)
   - **Evidence**: 导航中心线 y=26 → 32。星标中心 x=26 → 42，宽约 19 → 28，浅灰 #A3A5A6 变为近黑 #131517。三个入口图标起点 x≈293、381、492 → 82、175、292。Events 的票根换成日历，Calendars 的日历换成叠层。入口、时钟、搜索和铃铛从约 #A4A6A7 加深到 #5C6168，与 Create Event 同色。时钟、Create Event、搜索、通知分别左移约 58、41、30、22。铃铛多了独立铃舌，头像直径 24 → 32，右边距 16 → 24。
   - **Impact**: 导航失去与左栏的对齐，品牌和辅助控件都更抢眼，Create Event 原有的颜色强调消失。

3. **[Presented by] 社区标志放大，订阅图标换成铃铛** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:17`, `src/features/community/subscription-button.tsx:34`)
   - **Evidence**: 标志从 32 方形放大到 44，白色细节变软，与封面间距 28 → 24。小标签和社区名相对栏左缘的缩进 44 → 56。订阅圆钮直径 30 → 36，灰色人像勾选换成近黑响铃。名称箭头和网站图标也更深，地球由约 #A0A2A4 变为 #5C6168。介绍行距约 21 → 23，前两行末尾从 “Join us” 和 “make” 变为 “Join” 和 “and”。地球中心距封面底边约 157 → 169。
   - **Impact**: 标志和订阅按钮占据更多空间，说明文字换行更早，整组更高。

4. **[Hosted By] 分隔线移到标题上方，姓名缩小** (`compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:8`, `src/features/community/community.tsx:47`)
   - **Evidence**: 左栏 Hosted By 与 Going 共用的分隔线都从标题下方约 24 移到上方约 21，颜色 #E5E7E9 → #E1E3E5。Hosted By 标题与第一张头像的顶边差约 41 → 31。头像直径 24 → 26，行中心距 38 → 40。姓名缩进 32 → 36，字高约 12.5 → 10.5，首行宽 110 → 101，笔画更细。X 距右缘约 2 → 9，颜色约 #A1A3A5 → #5C6168。
   - **Impact**: 标题下方少了一道分隔，头像相对姓名显得更大，右侧 X 更突出。

5. **[Going] 头像重叠减少，整排宽了约七成** (`compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:73`)
   - **Evidence**: 六张头像直径约 24 → 32，中心间距约 14 → 26，总宽约 96 → 162。标题到头像的顶边差约 42 → 28，头像底部到摘要文字的间隔约 13 → 17。摘要宽约 223 → 230，灰色由约 #676B6E 变为 #5C6168。
   - **Impact**: 原图紧密叠放的小头像展开成一排大头像，与标题更近，与摘要更远。

6. **[Featured badge] 浅灰圆角块变成带边框的白色胶囊** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:12`)
   - **Evidence**: 外框约 192×28 → 198×30。灰底 #ECEEF0 变为近白 #F9F9FB，增加 #E6E7E9 描边，两端变为半圆。绿色地区图标从 18 的圆角方形变为直径 20 的圆形。前缀及箭头约 #9D9FA0 → #5C6168，地区名仍为深色。
   - **Impact**: 徽章轮廓更突出，前缀和地区名之间的明暗差减小。

7. **[Event title] November 换到第二行，标题重心改变** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:19`)
   - **Evidence**: 原图两行为 “Ruby SG November” 和 “Meetup”，候选图为 “Ruby SG” 和 “November Meetup”。两行宽度约 415、162 → 181、400，行首高度差约 56 → 51.5。相同的 “Ruby SG” 宽度约 181 → 181，深色笔画面积却从约 2768 增至 3099 平方像素，以绿色通道低于 128 计。
   - **Impact**: 上长下短变成上短下长，字重更大，两行也更紧。

8. **[Registration card] 卡片增高，按钮和底栏的强调变重** (`compare/s1-right-column-card.png`, `compare/s1-right-column-about.png`, `src/features/registration/registration-card.tsx:37`, `src/features/registration/reminder-settings.tsx:33`)
   - **Evidence**: 卡高约 301 → 329，圆角约 12 → 16。底色同为 #F8F8FA，原图底边外约 3 的浅阴影变成清晰细框。内缩约 19 → 25，头像直径 40 → 44。倒计时从与头像顶对齐变为垂直居中，高约 26 → 30，灰底 #EFF1F3 变为白底细框，橙色约 #E37941 → #C85D17。主标题宽约 85 → 98，确认行宽 520 → 474，邮箱从灰色变为近黑。按钮距卡顶约 141 → 157，高 30 → 36，日历和邀请按钮宽约 148、135 → 161、146。按钮底色 #F0EFF2 → #EAEAEB，图文约 #606264 → #262626。日历加号位置改变，扫码框换为二维码图案，钱包放大并加深外框，弯箭头换为向上分享。取消行距按钮底部 17 → 24，文字宽约 460 → 438，下划线约 #E7E6E9 → #5C6168。底栏分隔线从两侧内缩约 17 变为通栏。底栏标题宽 177 → 160，两行起点间距 25 → 21，浅灰标题、摘要和箭头改为近黑标题配深灰摘要与箭头。
   - **Impact**: 卡内留白和操作控件占用更多高度，确认文字变小，原本淡化的准备事项变成醒目的操作区。

9. **[About Event] 标题分隔线移位，小标题明显加粗** (`compare/s1-right-column-about.png`, `src/features/event/about-event.tsx:5`)
   - **Evidence**: 分隔线从标题下方约 24 移到上方约 22。标题距卡底约 29 → 49，标题至首行的顶边差约 45 → 36。第二段单行宽约 448 → 430，首行到演讲小标题的顶边差约 90 → 82。小标题宽约 355 → 350，按主标题相同阈值测得笔画面积约 1615 → 1894 平方像素。
   - **Impact**: 标题与上方卡片隔得更远，正文排得更紧，小标题相对正文更重。

10. **[Backdrop] 遮罩更暗，背景从清晰变为模糊** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白画布叠加遮罩后为 #CED0D1 → #B6B8B9，封面红色为 #B58285 → #A30D22。按画布与封面绿色通道的色差估算，原图保留约 35% 的背景反差，候选图约 75%。封面左边缘在 y=210 处由近乎直接切换变为约 8 宽的渐变，候选图有 2 的背景模糊。
   - **Impact**: 原图背景文字清楚、色彩淡，候选图文字失焦，红色封面和深色标题仍很显眼。

11. **[Modal container] 弹窗位置偏低，右上角多出关闭按钮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/registration/ticket-pass.tsx:17`)
   - **Evidence**: 弹窗均水平居中，左上角从 (586, 142) 移到 (580, 250.5)，尺寸 340×432.5 → 352×445，中心下移约 115。原图微带底色的表面约 #F8F8F8，候选图为纯白，右上新增约 10×10 的黑色叉号。阴影范围缩小，在 x=628、底边下方 60 处，原图仍为 #C2C4C6，候选图 #B5B7B8 已接近其遮罩底色。
   - **Impact**: 票券从屏幕中上部移到正中，顶部多出一块带关闭控件的留白，周围阴影更短。

12. **[QR frame] 虚线框缩小，二维码反而放大** (`compare/s2-modal.png`, `src/features/registration/ticket-pass.tsx:22`)
   - **Evidence**: 框距弹窗顶及左右边缘 28 → 48，尺寸 284×276 → 256×256。虚线由较粗的浅灰 #E8E8E8 变为细灰 #DCDDDD。二维码从 200×200 放大到 214×214，色块 #131517 → #000000。码到框外缘的左右距离 42 → 21，上下距离 38 → 21。
   - **Impact**: 框外留白变多，框内留白接近减半，黑色码块更密集。

13. **[Ticket details] 票名改为居中，字段缩小，邮箱截断更晚** (`compare/s2-modal.png`, `src/features/registration/ticket-pass.tsx:32`, `src/components/ui/dialog.tsx:57`)
   - **Evidence**: 票名从与框左边对齐变为居中，宽约 230 → 203，距框底约 23 → 26。票名底部到虚线约 16 → 23。虚线从通栏 340 变为两侧各缩进 20、宽 312，浅灰短点换成较深的长划。Name 和 Email 两列相对弹窗左边的起点约 28、174 → 20、182。标签从近黑变为 #5C6168，姓名宽约 78 → 70、字高 13 → 10.5，字重减轻。邮箱在省略号前多显示 “n+1”。
   - **Impact**: 票名和字段失去共同左边线，姓名和邮箱更小，邮箱可见部分更长。

### Low
1. **[Event cover] 圆角更大，红色光晕分布不同** (`compare/s1-left-column-top.png`, `src/app/page.tsx:31`, `src/app/page.tsx:41`)
   - **Evidence**: 封面均为 330×330，圆角约 12 → 20。底边中点向下 10 处由 #F2CFD4 变为 #F0DDE1，左边中点向外 40 处由 #F2F2F4 变为 #F2EAED。
   - **Impact**: 四角更圆，下方红光变淡，侧面粉色扩散更远。

2. **[Utility links] 联系入口颜色加深** (`compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:90`, `src/features/community/feedback-dialog.tsx:48`)
   - **Evidence**: Contact the Host 可见部分从约 #A3A5A6 变为 #5C6168，与上方摘要同色。文字顶边距摘要底边约 29 → 31。
   - **Impact**: 联系入口与摘要的视觉层级差减小。

3. **[Schedule & venue rows] 图块底色更亮，日期和外链箭头更深** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:7`, `src/features/event/event-overview.tsx:23`)
   - **Evidence**: 两个图块仍为 40×40，底色约 #F3F5F7 → #F9F9FB，文字与图块间隔 16 → 12，两行图块顶边差 58 → 60。月份宽约 17.5 → 21.5，日号从灰色 #686A6C 变为近黑 #131517。日期主行宽约 191 → 204，时间行约 174 → 181。定位针轮廓略细，外链箭头从 #AFB1B3 变为近黑 #131517。
   - **Impact**: 文字更靠近图块，日号和箭头比原图醒目。

COUNTS: H=0 M=13 L=3
