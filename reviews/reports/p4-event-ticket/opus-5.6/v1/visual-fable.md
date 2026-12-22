## Coverage
- 对比图片：`reference/` 与 `rendered/` 的两张整屏图，以及 `compare/` 下全部 10 张对比图。
- 测量方式：用 Pillow 在 3024×1890 原图上逐行逐列扫描元素边界并取色，全部换算为 CSS px；局部放大图存于 `.scratch/`。
- 已测量：画布色、两栏的 x 范围与起始 y、导航各项位置与颜色、封面尺寸与圆角与光晕、左栏每个元素的位置与尺寸与颜色、徽章、标题字高与字宽、日程方块、报名卡边界与内部元素、About 行距与字宽、遮罩混色、弹窗边界、二维码框、票面文字位置。
- 未计入：时钟与倒计时文案、关闭按钮上的键盘焦点环、视口以下内容、2 px 以内的差异。

## Findings

### High
None.

### Medium
1. **[Page layout] 内容区更宽、两栏位置与起始高度都偏了** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:38`)
   - **Evidence**: 画布色一致，都是 `#f3f5f7`，内容区都水平居中。内容区宽度参考 928.5 px（x 292–1220.5），候选 960 px（x 276–1236）。左栏都是 330 px，但候选左移 16.5 px。栏间距参考 32 px，候选 40 px。右栏参考 566.5 px（x 654 起），候选 590 px（x 646 起）。两栏顶部参考 y=68.5，候选 y=88，低了 19.5 px。
   - **Impact**: 整页内容比参考更宽、更靠下，右栏多出的宽度还让标题不再换行，下方所有元素的纵向位置都跟着变。

2. **[Top navigation] 导航项贴在左上角，整体颜色深了两档** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/site-header.tsx:21`)
   - **Evidence**: 参考里 Events / Calendars / Discover 从 x=292 开始，与内容左边对齐；候选从 x=70 开始，紧跟品牌图标，偏左 222 px。品牌图标参考 x=16.5、色 `#9ea0a2`，候选 x=25、色 `#5c6168`。导航文字参考全是 `#9e9ea0`；候选 Events 是 `#131517` 的选中态且图标换成实心票形，其余是 `#5c6168`。时钟 `#9d9fa0` 变 `#5c6168`，左移 37.5 px。Create Event `#5e6061` 变 `#131517`，左移 29 px。搜索左移 17 px，铃铛左移 5 px，两个图标 `#9c9e9f` 变 `#525252`，图形 16 px 变 14 px。头像 24 px 变 28 px。整行文字中线从 y=26 变 y=28。
   - **Impact**: 导航不再与内容栏对齐，而且从很淡的灰变成深色，Events 多出参考里没有的高亮态。

3. **[Presented by] 社区图标与订阅按钮偏大，按钮图标不同，描述换行不同** (`compare/s1-left-column-top.png`, `src/features/community/presented-by-section.tsx:25`, `src/features/community/subscription-toggle.tsx:53`)
   - **Evidence**: 社区图标参考 32 px，候选 36 px。订阅按钮参考是 30 px 圆形，内含带勾的人形图标，色 `#605d5e`；候选是 36 px 圆形，内含单独的对勾，色 `#262626`。描述行距参考 21 px，候选 23 px；同字号下文字宽约 3–5%，断行从 “…Join us / …and make / new friends.” 变成 “…Join / …Ruby and / make new friends.”。描述色 `#626767` 变 `#5c6168`。网站图标都是 15 px，颜色 `#9fa3a4` 变 `#525252`，与描述的间距 15.5 px 变 20 px。
   - **Impact**: 这一行右侧的控件一眼看上去是另一个按钮，描述段落也更高、断行不同。

4. **[Hosted By] 分隔线跑到标题上方，头像偏大** (`compare/s1-left-column-bottom.png`, `src/features/event/hosted-by-section.tsx:8`)
   - **Evidence**: 参考是标题在上（y 593.5–607）、分隔线在标题下方（y 618）、再接主持人行。候选分隔线在标题上方（y 622.5，标题 y 643.5–657），标题与主持人行之间没有线。头像参考 24 px，候选 28 px。行距参考 39 px，候选 36 px。头像到名字的间距 8.5 px 变 10.5 px，“Ted Johansson” 字宽 110 px 变 115 px。X 图标颜色 `#9c9e9f` 变 `#525252`。
   - **Impact**: 区块的结构读起来不同：线在标题上面而不是下面，头像和 X 图标也更显眼。

5. **[Going] 头像堆叠明显偏大，分隔线位置不同** (`compare/s1-left-column-bottom.png`, `src/features/event/going-section.tsx:20`)
   - **Evidence**: 头像参考 24 px，候选 32 px，大了 33%。六个头像的总宽参考 96 px，候选 152 px。分隔线参考在 “37 Going” 下方（标题 y 727–741，线 y 752），候选在标题上方（线 y 759.5，标题 y 780–794），标题与头像之间没有线。摘要文字宽 223.5 px 变 230 px，颜色基本一致。
   - **Impact**: 头像一排比参考宽了一半多，区块的线与标题顺序也反了。

6. **[Event title] 标题字号偏小，从两行变成一行** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:33`)
   - **Evidence**: 参考标题分两行：“Ruby SG November” 与 “Meetup”，大写字高 34.5 px，对应约 48 px 字号，行距 55.5 px。候选是一行 “Ruby SG November Meetup”，大写字高 32 px，源码里是 44 px。“Ruby SG November” 的宽度参考 416 px，候选 393 px，窄 5.5%。标题块高度因此从约 98 px 变成约 42 px。
   - **Impact**: 页面最醒目的标题换行不同，体量也小一号，下面的日程行和报名卡整体上移。

7. **[Registration card] 卡片表面、倒计时胶囊、按钮行和底部行都与参考不同** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:29`)
   - **Evidence**: 卡片表面：参考无描边，靠柔和阴影，圆角约 12 px，尺寸 566.5×301.5；候选有 1 px 描边 `#e5e6e8`，没有阴影，圆角 16 px，尺寸 590×314。头像 40 px 变 44 px。倒计时胶囊：参考是灰底 `#eff1f3`、无描边、132×25.5，橙色 `#e96f32`；候选是白底加描边、149×30，橙色 `#b04a0b`。标题 “You’re In” 字宽 85 px 变 79.5 px。确认文案里的邮箱参考是 `#626669`，候选是 `#131517`，整行宽 520 px 变 540.5 px。按钮行：按钮高 30 px 变 36 px，宽度 149 / 30.5 / 30.5 / 135 变 160 / 36 / 36 / 146，底色 `#f0eff2` 变 `#eaeaeb`，文字 `#5e6061` 变 `#262626`；二维码图标、钱包图标（14 px 变约 19 px 且多了深色描边）、Invite a Friend 图标（弯箭头变成托盘上箭头）图形都不同。取消行的链接 `#67696b` 变 `#131517`，下划线也更深。底部行：分隔线参考左右各缩进 17 px，候选通栏；“Get Ready for the Event” 参考是 `#9ea0a2` 的淡色、字宽 178 px，候选是 `#131517`、字宽 157.5 px；副行 `#9ea0a2` 变 `#5c6168`；箭头同样变深；该行高度 82 px 变 65 px。
   - **Impact**: 卡片从“浮起的无边卡片”变成“描边卡片”，按钮更大更黑，底部那行从淡灰的次要信息变成了深色的主要信息。

8. **[About Event] 分隔线位置、小标题字号、行距与链接颜色都不同** (`compare/s1-right-column-about.png`, `src/features/event/about-section.tsx:6`, `src/features/event/about-section.tsx:26`)
   - **Evidence**: 参考的分隔线在 “About Event” 标题下方（标题 y 691–702，线 y 715.5）；候选的线在标题上方（线 y 664.5，标题 y 689.5–700.5），标题下没有线。小标题 “Build and deploy a Rails 8 app in under 30 mins” 参考与正文同字号，宽 355 px，下一行紧跟，行距 24 px；候选放大到 18 px，宽 389 px，与下一段隔开 43.5 px。正文行距 24 px 变 26 px。同一句 “We have an exciting talk…” 宽 448.5 px 变 469.5 px，宽了 4.7%，导致 “Join us at the Ascenda…” 一行在 “exciting” 后提前折行。链接参考是淡灰 `#646c72` 配浅色下划线，候选是 `#131517` 配深色下划线。
   - **Impact**: 正文的层级变了：小标题成了独立的大一号标题，链接不再是淡色，段落断行也与参考不一致。

9. **[Backdrop] 遮罩从“发白不模糊”变成“压暗加模糊”** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:22`)
   - **Evidence**: 参考里画布 `#f3f5f7` 变 `#ced0d1`，封面红 `#d9132d` 变 `#b58285`，深色文字 `#090f14` 变 `#6d7172`，相当于约 58% 的浅灰罩层，页面内容保持清晰。候选里画布变 `#b6b8b9`，封面红变 `#a30d22`，文字仍是 `#17191a`，相当于 25% 的黑色罩层，并且页面文字被模糊。
   - **Impact**: 参考的背景是褪色发白但清晰可读，候选的背景更暗、颜色仍然鲜艳、文字糊掉。

10. **[Modal container] 弹窗位置低了一百多像素，多了关闭按钮，表面是纯白** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:41`, `src/features/ticket/ticket-pass-dialog.tsx:37`)
    - **Evidence**: 参考弹窗 x 586–926、y 142–574.5，尺寸 340×432.5，中心 y=358。候选 x 580–932、y 250.5–695.5，尺寸 352×445，中心 y=473，即垂直居中，顶边低了 108.5 px。候选右上角多了一个 36 px 的圆形关闭按钮，参考没有任何关闭控件；为了给它让位，二维码框上方的留白从 28 px 变成 56 px。表面参考是略透的灰白 `#f6f6f6`–`#f9f9f9`，靠近封面处透出粉色 `#f6eff1`；候选是不透明的 `#ffffff`。内容左右内边距 28 px 变 20 px。圆角两边都约 16 px。
    - **Impact**: 弹窗出现在屏幕正中而不是偏上，并且多出一个参考里没有的关闭按钮。

11. **[QR frame] 虚线框小了一圈，内边距明显变少** (`compare/s2-modal.png`, `src/features/ticket/ticket-pass-dialog.tsx:40`)
    - **Evidence**: 二维码本身都是 200×200。虚线框参考 284.5×276，候选 250×250，宽度少 12%。框内留白参考左右 42 px、上下 38 px，候选四边都是 25 px。框到弹窗左右边的距离参考 28 px，候选 51 px。框到标题的间距 22 px 变 26.5 px。
    - **Impact**: 参考里的框几乎撑满弹窗宽度，候选里的框像是缩在中间的一个小方块。

12. **[Ticket details] 标题居中、分隔线缩进、标签变灰、邮箱列位置与截断都不同** (`compare/s2-modal.png`, `src/features/ticket/ticket-pass-dialog.tsx:52`, `src/features/ticket/ticket-pass-dialog.tsx:55`)
    - **Evidence**: 活动标题参考左对齐，起点 x=615，与虚线框左边齐；候选居中，x 642.5–870.5。分隔线参考是通栏的点线，从弹窗左边到右边（x 590–921.5），离标题 14.5 px；候选是缩进 20 px 的虚线（x 600–912），离标题 24 px。Name / Email 标签参考是深色 `#0e0e0e`、字高 10.5 px，候选是灰色 `#5c6168`、字高 9.5 px。值的字号参考约 16 px（“Alex Smith” 宽 78 px），候选 14 px（宽 70.5 px）。Email 列起点参考在弹窗左边起 175 px 处，两列等宽；候选在 124 px 处，紧跟姓名列。邮箱截断参考是 “alexsmith.mobbi…”（宽 134.5 px），候选是 “alexsmith.mobbin+1@gmail.c…”（宽 207 px）。
    - **Impact**: 票面信息区的对齐方式、两列比例和文字深浅都和参考不一样。

### Low
1. **[Event cover] 圆角偏大，光晕分布不同** (`compare/s1-left-column-top.png`, `src/features/event/event-cover.tsx:12`, `src/features/event/event-cover.tsx:24`)
   - **Evidence**: 尺寸一致，都是 330×330。圆角参考约 10 px，候选 16 px。光晕参考集中在封面下方：下边缘外 6 px 处是 `#f0c9cd`，30 px 处是 `#f3e2e6`，上方很淡（6 px 处 `#f3e8e9`）。候选的光晕四周均匀且更淡：下方 6 px 处只有 `#f2ebee`，上方 6 px 处 `#f1e3e7`，一直漫到导航区。
   - **Impact**: 封面的角更圆，下方那一片明显的红色投影在候选里几乎看不到。

2. **[Utility links] 链接颜色偏深，行距偏大** (`compare/s1-left-column-bottom.png`, `src/features/event-support/contact-host-dialog.tsx:21`)
   - **Evidence**: 文字色参考 `#9ea0a2`，候选 `#525252`。两行的间距参考 28.5 px，候选 36 px。与上方摘要文字的间距 28.5 px 变 34.5 px。字宽一致，“Contact the Host” 都约 112 px。候选的 “Report Event” 落在 y=936.5，被视口底边截掉大半，参考在 y=876。
   - **Impact**: 两个辅助链接比参考显眼，第二个链接几乎掉出首屏。

3. **[Featured badge] 胶囊形状与描边不同** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:15`)
   - **Evidence**: 参考是无描边的圆角矩形，底色 `#eceef0`，192×27.5，圆角约 8 px，图标是 18 px 圆角方形。候选是全圆角胶囊，带 1 px 描边 `#dcdce0`，底色 `#eeedf1`，204×30，图标是 18 px 圆形。“Featured in” 文字色 `#97999b` 变 `#5c6168`。
   - **Impact**: 徽章看起来是带边线的药丸形，而不是参考里那种平的浅灰小块。

4. **[Schedule & venue rows] 方块描边偏深，文字略宽，箭头偏深** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:43`)
   - **Evidence**: 日历方块和定位方块两边都是 40×40。描边参考 `#e7e6e9`，候选 `#d4d4d4`。两行间距参考 58 px，候选 60 px。“Wednesday, November 13” 字宽 191 px 变 201.5 px。外链箭头颜色 `#abadae` 变 `#5c6067`，离文字也更近（8 px 变 6.5 px）。
   - **Impact**: 两个方块的边框更明显，箭头不再是淡灰色，需要并排对比才看得出。

COUNTS: H=0 M=12 L=4
