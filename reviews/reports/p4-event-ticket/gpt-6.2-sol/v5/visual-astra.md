## Coverage
- 逐一对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，用 `compare/overview-screen-1.png`、`compare/overview-screen-2.png` 和全部 8 张原尺寸局部对照图核查了 16 个组件。
- 在 3024×1890 原图上量了边界、间距、圆角、字形范围、虚线和明暗过渡，并在对应位置取色。下文均按参考图 → 候选图排列，长度为 CSS px，原图像素除以 2。文字尺寸指可见字形，不代表 CSS 字号。颜色为代表性采样值。
- 两屏只比较可见区域。共用的栏位偏移只记一次，后续间距按组件自身边界量取。忽略时钟、倒计时等数据内容和字体抗锯齿差异。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏起点下移，栏间空白加宽** (`compare/overview-screen-1.png`, `src/app/page.tsx:27`, `src/app/page.tsx:28`)
   - **Evidence**: 画布同为 #F3F5F7，内容都居中于 x=756。内容左右边界由 x=292–1220 扩至 272–1240，宽度 928 → 968。左栏保持 330，右栏 566 → 568，栏间距 32 → 70。封面与右栏徽章的顶部均从 y=68 降到 105。
   - **Impact**: 导航下方多出一段空白，两栏相距超过原来的两倍，首屏能看到的正文减少。

2. **[Top navigation] 品牌和工具向中间收，导航明显变深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/site-header.tsx:9`, `src/features/event/header-tools.tsx:27`)
   - **Evidence**: 星标中心 x=26 → 146，细尖灰星变成粗圆黑星。Events 图标起点 x=292 → 192.5，票根换成叠层，日历轮廓也更方。三项原为近似 #A3A5A6 的灰色，候选图突出 Events 为 #131517，其余为 #5C6168。时钟和 Create Event 起点分别从 x≈1179、1308 移到 1010、1156，后者加深加粗。搜索和铃铛变深，两者中心距 32 → 44。头像直径 24 → 34，右边距 16 → 124。整行中心 y=26 → 32，另在 y=64 多出通栏细线。
   - **Impact**: 品牌紧靠导航组，右侧工具离屏幕边缘更远，顶栏的选中项和分界线格外醒目。

3. **[Event cover] 封面下方的红色光晕明显减弱** (`compare/s1-left-column-top.png`, `src/features/event/event-overview.tsx:10`, `src/features/event/event-overview.tsx:20`)
   - **Evidence**: 外框均为 330×330，圆角半径约 12 → 20，候选图沿红图边缘多了一圈浅灰描边。底边中点向下 10 处为 #F2CFD4 → #F2EBEE，左边中点向外 10 处为 #F1DCE1 → #F2EBEE。
   - **Impact**: 参考图的粉红色光晕一直延伸到社区信息上方，候选图的封面周围接近画布底色，四角更圆。

4. **[Presented by] 订阅图标换成铃铛，社区信息排得更松** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event/event-community.tsx:17`, `src/features/event/subscription-toggle.tsx:33`)
   - **Evidence**: 社区标志外框 32 → 40，标志中心距封面底边 44 → 50。小标签和名称距栏左边约 45 → 53，名称字宽约 128 → 116，右箭头加深。订阅圆钮直径 30 → 36，人形勾选图标变为响铃。简介由灰色约 #686A6C 变为 #5C6168，行距 21 → 23，前两行末词从 “us / make” 变成 “Join / and”。网站图标从浅灰变深灰，中心距栏左边 8 → 16.5，距简介末行底部约 23 → 30。
   - **Impact**: 订阅按钮传达的图形不同，标志更抢眼，社区名称反而更小，简介换行也变了。

5. **[Hosted By] 分隔线移到标题上方，头像比姓名更突出** (`compare/s1-left-column-bottom.png`, `src/features/event/event-community.tsx:40`)
   - **Evidence**: 分隔线从标题字形下方约 11 移到上方约 17，标题 #676B6E → #131517。标题底部到首个头像约 28 → 12。头像直径 24 → 28，行中心距 38 → 40。姓名距栏左边 32.5 → 38.5，字重变轻，首行宽 110 → 100.5。X 图标约 12×13 → 10×10.5，右侧留白 2 → 11，颜色约 #A1A3A5 → #5C6168。
   - **Impact**: 标题与名单直接相邻，姓名缩小，右侧 X 更靠内。

6. **[Going] 头像叠放变疏，整排变宽** (`compare/s1-left-column-bottom.png`, `src/features/event/event-community.tsx:63`)
   - **Evidence**: 标题从 #676B6E 变为 #131517，分隔线由标题下方移至上方。标题底部到头像约 28 → 14。六个头像直径 24 → 30，中心间距约 14 → 22，整排宽约 96 → 140。头像底部到摘要约 13 → 15.5，摘要宽约 224 → 230，颜色 #676B6E → #5C6168。
   - **Impact**: 头像露出的面积明显增加，参会者一栏的视觉重心集中在头像上。

7. **[Utility links] 两条链接由竖排改为横排** (`compare/s1-left-column-bottom.png`, `src/features/event/event-community.tsx:75`, `src/features/event/event-message-dialogs.tsx:33`, `src/features/event/event-message-dialogs.tsx:52`)
   - **Evidence**: 参考图的 Contact the Host 和 Report Event 左对齐，行距约 28。候选图二者同行，横向间隔约 25，首项向栏内缩进 8。首项距上一段摘要底部约 29 → 37，字宽约 112 → 96，颜色 #A3A5A6 → #525252。
   - **Impact**: 两行浅色辅助链接变成一行较小、较深的操作项。

8. **[Event title] 标题更大更粗，字距更紧** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:40`)
   - **Evidence**: 两图都在 November 后换行。首行可见范围约 415.5×43.5 → 449×49.5，大写 R 高 34 → 38。Ruby 与 SG 之间的空白约 12 → 10，S 与 G 之间约 3.5 → 1.5。第二行宽约 162 → 177。字色从偏蓝黑的 #0F151A 变成 #131517。
   - **Impact**: 标题在相近的栏宽内占得更满，两行笔画更密。

9. **[Registration card] 标题和操作按钮放大，确认信息与底栏缩小** (`compare/s1-right-column-card.png`, `src/features/event/registration-card.tsx:21`, `src/features/event/ticket-pass.tsx:19`, `src/features/event/event-message-dialogs.tsx:15`, `src/features/event/reminder-preference.tsx:36`)
   - **Evidence**: 卡片同为 #F8F8FA，高 300 → 296，圆角约 12 → 16，柔和投影变为清晰细边。头像直径 40 → 44。倒计时由贴齐头像上沿改为垂直居中，距卡顶 19 → 30，灰底 #EFF1F3 和亮橙数字换成带边的淡黄底 #FFFBEB、棕色标签和深橙数字 #A84B13。确认标题约 85×16.5 → 102×19.5，确认行宽约 520 → 473，邮箱由同色粗体变成近黑色。按钮高 30 → 36，背景 #F0EFF2 → #EAEAEB，图文加深。扫码框改成二维码图案，钱包图标约 14×11 → 22×18，邀请箭头换成三点分享图标。取消行宽 460 → 406，链接和下划线变深。底部分隔线从两端各缩进约 17 改为通栏，底栏高 80 → 57，新增圆圈勾。两行文字距卡左边约 18 → 53，字宽分别约 178 → 159、221 → 194，浅灰文字及箭头变深。
   - **Impact**: 确认标题、倒计时和操作按钮更醒目，底栏从浅色提示变成紧凑的勾选项。

10. **[About Event] 正文更小更灰，段落间距重新分配** (`compare/s1-right-column-about.png`, `src/features/event/about-event.tsx:5`, `src/features/event/about-event.tsx:17`)
   - **Evidence**: 分隔线由标题下方约 13 移至上方约 21，标题 #676B6E → #131517。正文由约 #111518 变为 #5C6168，第二段首行宽约 448 → 411。开头三段起点间距约 44 → 35，粗体小标题宽 355 → 325、笔画更重。小标题与紧跟的正文起点间距反而从 24 增到 35。跨行链接从灰色约 #6D7378 和浅下划线变为近黑色 #131517 和深下划线。
   - **Impact**: 正文退到次要位置，小标题和链接更突出，小标题与对应说明之间多出一段空白。

11. **[Backdrop] 背景更暗且有明显模糊** (`compare/overview-screen-2.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白画布从相同的 #F3F5F7 变为参考图 #CED0D1、候选图 #B6B8B9，亮度分别下降约 15% 和 25%。封面红色区域约 #B58285 → #A30D22。参考图仍能看清背景文字轮廓，封面左边缘约 1 内就转为红色，候选图过渡横跨约 8，背景字与图标一起虚化。
   - **Impact**: 参考图的底页浅灰、低饱和且清晰，候选图中深红封面和模糊的黑字仍很显眼。

12. **[Modal container] 弹窗下移并增加标题栏和关闭按钮** (`compare/overview-screen-2.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/event/ticket-pass.tsx:24`)
   - **Evidence**: 弹窗均水平居中，尺寸 340×432.5 → 352×467，顶边 y=142 → 239.5，中心 y≈358 → 473，圆角均约 16。参考图直接展示票面，候选图顶部多出 Ticket QR Code 和右侧 ×。参考图表面约 #F8F8F8，左上透出淡粉 #F6EFEF，候选图通体 #FFFFFF。底部阴影相对周围更浅，在距右边内侧 48、底边下方 12 处，参考图为 #B0AFB2，附近背景 #CFD1D2，候选图为 #A1A2A3，附近背景 #B6B8B9。
   - **Impact**: 票面从屏幕中上部移到正中，上方多了一整行界面控件，白色面板边界更明显。

13. **[QR frame] 仅围住二维码的虚线框扩大到整张票** (`compare/s2-modal.png`, `src/features/event/ticket-pass.tsx:35`)
   - **Evidence**: 虚线框从 284×276 变成 312×379，左右外边距 28 → 20，圆角约 16 → 12。边线从浅灰约 #E8E8E8 的粗虚线变成较深的 #DDDEDE 细虚线。二维码本身由 200×200 增至 216×216，深灰黑 #131517 → 纯黑 #000000。码到外框左右边各 42 → 48，上边 38 → 29。参考图在码下 38 处收框，候选图的两侧虚线一直延伸到持票人信息下方。
   - **Impact**: 参考图的二维码是独立区域，候选图把活动名称和持票人信息也包在同一圈虚线里。

14. **[Ticket details] 活动名改为居中，分隔线收窄，姓名和邮箱变小** (`compare/s2-modal.png`, `src/features/event/ticket-pass.tsx:49`, `src/features/event/ticket-pass.tsx:52`)
   - **Evidence**: 活动名由与左列对齐改为居中，字形范围约 230×17 → 186×13.5，距二维码底部约 60.5 → 28.5。分隔线由贯穿弹窗的 340 宽浅色点线改为 312 宽、较深的短虚线。Name 和 Email 从近黑 #161616 变为灰色 #5C6168，两列起点距弹窗左边约 28、174 → 37、183。姓名宽约 78 → 70，值的字形高度约 13 → 11，字重减轻。邮箱仍为单行省略，候选图在省略号前多显示一个字母。值下方到弹窗底边的留白约 21.5 → 41.5。
   - **Impact**: 活动名不再与姓名共用左边线，信息层级减弱，票底空白增多。

### Low
1. **[Featured badge] 浅灰圆角块变成描边胶囊** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:33`)
   - **Evidence**: 高度均约 28。参考图为 #ECEEF0 浅灰实底、略圆的四角和圆角方形地区图标，候选图为 #F8F8FA 底、#E5E6E8 描边、半圆两端和圆形图标。图标距左边约 6 → 11。前缀与箭头由约 #9D9FA0 加深到 #5C6168，地区名字宽约 62 → 58，仍比前缀粗。
   - **Impact**: 徽章轮廓更明确，前缀和地区名的明暗差变小。

2. **[Schedule & venue rows] 文字更贴近图块，日期和跳转箭头加深** (`compare/s1-right-column-title.png`, `compare/s1-right-column-card.png`, `src/features/event/event-overview.tsx:45`, `src/features/event/event-overview.tsx:62`)
   - **Evidence**: 两个图块仍为 40×40，图块与文字间隔 16 → 12，行起点间距 58 → 56。日期主行宽约 191 → 204，时间行宽约 174 → 181。图块底色从接近画布变为近白 #F8F8FA，月份和日数从约 #686A6C 变成 #131417。定位针约 17×20 → 14×18，时间、城市和定位针偏冷灰 #5C6168，跳转箭头由浅灰约 #AFB1B3 变为 #131517。
   - **Impact**: 两行略紧，日期块和场地箭头的对比度更高。

COUNTS: H=0 M=14 L=2
