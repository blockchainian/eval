## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张屏幕图，均为 3024×1890 图像像素，并逐张看了 `compare/` 下全部 10 张对比图。
- 用 Pillow 和 numpy 在原图上测量：画布色、每个元素的包围盒、文字的大写字高和整行宽度、文字与表面的取样色、圆角、封面光晕的衰减、遮罩前后的颜色变化、弹窗和 QR 框的包围盒。
- 所有尺寸都是 CSS 像素，即图像像素除以 2。颜色写作 rgb 值。数值顺序统一为“候选 vs 参考”时会明确标出，其余分别标注。
- `src/` 只用来定位样式所在行。

## Findings

### High
None.

### Medium
1. **[Page layout] 内容区更窄、栏距更宽、两栏整体下移 20px** (`compare/overview-screen-1.png`, `src/app/page.tsx:29`)
   - **Evidence**: 画布色一致，都是 rgb(243,245,247)，内容都以 x=756 居中。参考：左栏 x 292–622，右栏 x 654–1220，内容宽 928，栏距 32，右栏宽 566，两栏顶边 y=68。候选：左栏 x 298–628，右栏 x 668–1214，内容宽 916，栏距 40，右栏宽 546，两栏顶边 y=88。也就是右栏左缘右移 14，右栏窄 20，两栏起点下移 20。对应 `max-w-[980px] lg:px-8 lg:pt-8` 和 `page.tsx:30` 的 `lg:gap-x-10`。
   - **Impact**: 整页内容下沉，首屏能看到的内容变少；右栏变窄后 About 正文提前换行，例如 “…for an exciting” 之后就折行，参考在 “demonstration,” 之后才折行。

2. **[Top navigation] 导航被收进居中容器，色调层级不对** (`compare/s1-header-left.png`, `src/features/navigation/top-nav-bar.tsx:42`)
   - **Evidence**:
     - 位置：参考导航铺满视口，品牌标 x 17–35.5，Events 图标起于 x=292 并与内容左缘对齐，头像右缘 x=1496。候选收在约 1232 宽的容器里，品牌标 x 149–163，Events 起于 x=202.5，头像右缘 x=1373。三处分别偏了 +132、−89.5、−123。
     - 尺寸：头像 34 vs 参考 24，并多一圈 1px 环；品牌标 14 vs 参考 18.5；时钟文字宽 100 vs 参考 112，即 12px 对 14px。
     - 颜色：参考的导航项、时钟、搜索、铃铛都是浅灰 rgb(152,154,156)，只有 Create Event 较深 rgb(88,90,92)。候选全部是 rgb(92,97,104)，Events 还被画成近黑 rgb(19,21,23) 的激活态，图标是加粗的实心票券；参考里 Events 与其他项同为浅灰描边图标。
     - 间距：Create Event 到搜索 29 vs 参考 17，搜索到铃铛 28 vs 参考 17.5；导航文字中线 y≈28 vs 参考 26。
   - **Impact**: 导航不再贴着视口两侧，也不再和内容左缘对齐；整条导航比参考重，Events 看起来像被选中，头像明显偏大。

3. **[Event cover] 缺少红色光晕，多了一圈描边** (`compare/s1-left-column-top.png`, `src/features/event-overview/event-cover.tsx:18`)
   - **Evidence**: 封面尺寸一致，都是 330×330。参考四周有明显的粉红光晕：封面下方 4px 处 rgb(241,202,206)，20px 处 rgb(242,217,221)，到约 50px 才淡出，左侧约 35px，上方约 25px。候选同样位置是 rgb(242,239,242) 和 rgb(243,242,244)，几乎就是画布色。候选另外多了 1px 浅色描边 rgb(229,230,232)，参考没有。圆角约 16 vs 参考约 12。
   - **Impact**: 封面看起来是平贴在页面上的一块红色，没有参考里向外发散的红色氛围光。

4. **[Presented by] 订阅按钮样式相反，logo 偏大，描述换行不同** (`compare/s1-left-column-top.png`, `src/features/event-overview/subscribe-toggle-button.tsx:52`)
   - **Evidence**:
     - 订阅控件：参考是 30px 浅灰圆 rgb(234,232,233)，里面是 13px 深灰描边的人像带勾图标。候选是 36px 近黑实心圆 rgb(23,23,23)，里面是白色对勾。
     - logo：40 vs 参考 32，见 `community-card.tsx:21`。
     - 描述：行距 23 vs 参考 21；同字号下字宽约多 2.7%，“community” 宽 73 vs 参考 71。换行因此不同，参考是 “…Join us / every month … and make / new friends.”，候选是 “…Join / us every month … Ruby and / make new friends.”。
     - 网站图标：参考浅灰 rgb(152,154,156)，贴左缘；候选 rgb(91,96,103)，向右缩进 8px，与描述的间距 22 vs 参考 15.5。
     - 封面到 logo 的间距 24 vs 参考 28.5。
   - **Impact**: 右侧出现一个醒目的黑色圆钮，参考里是几乎不抢眼的浅灰小钮；logo 更大，描述三行的断句全变了。

5. **[Hosted By] 分隔线位置反了，字号和头像尺寸不对** (`compare/s1-left-column-bottom.png`, `src/features/event-overview/host-list.tsx:11`)
   - **Evidence**:
     - 分隔线：参考在标题下方 10.5px，标题底 y=607，线在 y=617.5。候选的线在标题上方 23px，标题下面没有线。
     - 标题：12px vs 参考 14px，宽 58 vs 67。
     - 主办人行：头像 28 vs 参考 24；名字 14px vs 参考 16px，“Ted Johansson” 宽 100.5 vs 110；行距 40 vs 38.5；头像到名字 10.5 vs 8。
     - X 图标：参考浅灰 rgb(153,155,157)，贴右缘；候选 rgb(92,97,104)，离右缘 9.5px。
   - **Impact**: 这一节从“标题加下划线”变成“上方一条线加小标题”，标题和名字都小一档，头像反而更大，X 图标更显眼。

6. **[Going] 分隔线位置反了，头像更大更散，文字偏小** (`compare/s1-left-column-bottom.png`, `src/features/event-overview/going-summary.tsx:11`)
   - **Evidence**:
     - 分隔线：参考在标题下方，标题 y 727–741，线在 y=751.5。候选在标题上方，线在 y=761，标题 y 785–797，标题下没有线。
     - 标题：12px vs 参考 14px，宽 51.5 vs 58。
     - 头像堆叠：单个 28 vs 参考约 24；6 个头像总宽 128 vs 95.5，步距 20 vs 14。
     - 摘要：12px vs 参考 14px，宽 197 vs 223.5；头像到摘要的间距 15 vs 11。
   - **Impact**: 头像堆叠宽出三分之一，重叠感变弱；标题和摘要都比参考小一档。

7. **[Utility links] 多一条分隔线，文字更深更小** (`compare/s1-left-column-bottom.png`, `src/features/event-overview/event-utility-links.tsx:10`)
   - **Evidence**: 参考的两个链接上方没有分隔线；候选在 y=888 多出一条。文字参考是浅灰 rgb(151,153,155)、14px，“Contact the Host” 宽 111.5；候选是 rgb(92,97,104)、12px，宽 96。摘要到第一个链接的间距 51.5 vs 参考 28.5。参考视口内两个链接都可见，y 847.5 和 876；候选只看得到 Contact the Host，在 y=916，Report Event 落在 945 的视口底之外。
   - **Impact**: 参考里这两个链接是很淡的次要文字；候选把它们单独隔成一节并加深，而且首屏只剩一个链接。

8. **[Featured badge] 变成白底描边胶囊，参考是灰底圆角矩形** (`compare/s1-right-column-title.png`, `src/features/event-overview/event-header.tsx:14`)
   - **Evidence**:
     - 表面：参考填充 rgb(236,238,240)，无描边，圆角约 8。候选填充白色，带 1px 描边 rgb(236,237,237)，全圆角 14。外形尺寸接近，195×28 vs 参考 191×28。
     - 图标：参考是约 18px 的绿色圆角方块；候选是 16px 的圆形。
     - 文字：12px vs 参考 14px，“Singapore” 宽 58 vs 64。“Featured in” 参考是浅灰 rgb(145,147,149)，候选 rgb(92,97,104)；箭头参考 rgb(150,152,153)，候选 rgb(92,97,104)。
   - **Impact**: 徽标从低调的灰色标签变成一颗白色小胶囊，形状、图标轮廓和文字深浅都与参考不同。

9. **[Event title] 字号小四分之一，两行变一行** (`compare/s1-right-column-title.png`, `src/features/event-overview/event-header.tsx:35`)
   - **Evidence**: 参考大写字高 35，约 48px，semibold，分两行 “Ruby SG November / Meetup”，行距 55。候选大写字高 27，即 `text-4xl` 的 36px，bold，单行，宽 460.5。颜色 rgb(19,21,23) vs 参考 rgb(5,11,13)。
   - **Impact**: 标题是页面最大的视觉锚点，候选小了一圈且只占一行，标题区高度从约 90 缩到约 35，下面所有内容随之上提。

10. **[Schedule & venue rows] 文字小一档，图块变成白底** (`compare/s1-right-column-title.png`, `src/features/event-overview/event-header.tsx:43`)
    - **Evidence**:
      - 文字：主文字 14px semibold vs 参考 16px medium，“Wednesday, November 13” 宽 175.5 vs 191，“ARC 380” 宽 60 vs 66；副文字 12px vs 参考 14px。
      - 图块：都是 40×40。参考是透明底加 1px 描边，日期数字是中灰 rgb(92,93,97)。候选是白底 rgb(255,255,255)，日期数字近黑 rgb(19,21,23) 且加粗。
      - 间距：两行行距 54 vs 参考 57.5；图块到文字 14 vs 16.5。
      - 外链箭头：参考浅灰 rgb(166,170,171)，候选 rgb(91,96,103)。
    - **Impact**: 两个图块在灰底上变成显眼的白色方块，日期数字过重，旁边的文字整体小一档。

11. **[Registration card] 色调层级和按钮尺寸不对** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:50`)
    - **Evidence**:
      - 卡片：高 312 vs 参考 300；填充相同，都是 rgb(248,248,250)。参考是柔和外阴影加内侧亮边；候选是 1px 实线描边 rgb(229,230,232)，没有阴影。
      - 倒计时：参考灰底 rgb(239,241,243)、无描边、14px、橙色 rgb(233,109,35)。候选白底带 1px 环、12px、橙色更暗 rgb(200,93,23)。
      - 标题：20px bold vs 参考约 22px semibold，宽 81 vs 85；候选是直撇号，参考是弯撇号；头像到标题 21 vs 16。
      - 确认信息：14px vs 参考 16px，整行宽 473.5 vs 521。邮箱在参考里与正文同为灰色 rgb(93,97,101)，只是加粗；候选是近黑 rgb(19,21,23)。
      - 操作行：按钮高 36 vs 参考 30；填充 rgb(234,234,235) vs rgb(240,239,242)；文字 rgb(37,37,37) vs rgb(85,86,90)。图标轮廓也不同：QR 图标参考是圆角方框点阵；Invite 图标候选是三节点分享，参考是转发箭头；钱包图标候选 20px 带深色描边，参考是约 16×11 的扁平彩卡。见 `src/components/ui/button.tsx:13` 和 `:23`。
      - 取消行：链接在参考里是灰色 rgb(97,99,101) 配浅色下划线 rgb(231,230,233)；候选是近黑配深色下划线。
      - 底部行：分隔线参考两侧各缩进约 17px，x 671–1203.5，候选通栏。标题参考是 16px 浅灰 rgb(151,153,155)，候选是 14px semibold 近黑 rgb(19,21,23)；副标题 12px vs 14px，rgb(92,97,104) vs rgb(154,156,158)。见 `registration-card.tsx:146`。
    - **Impact**: 参考里卡片只有 “You’re In” 是重点，其余都是灰色；候选把邮箱、取消链接和 “Get Ready for the Event” 都提成近黑，按钮更高更深，重点被分散，底部行从弱提示变成强标题。

12. **[About Event] 分隔线位置反了，链接颜色和段落节奏不同** (`compare/s1-right-column-about.png`, `src/features/event-overview/about-event-section.tsx:41`)
    - **Evidence**:
      - 分隔线：参考在标题下方，标题 y 691–702，线在 y=715.5。候选在标题上方，线在 y=642，标题 y 671.5–682.5，标题下没有线。
      - 正文：15px vs 参考 16px，首段宽 440.5 vs 448.5；颜色 rgb(19,21,23) vs rgb(5,9,12)。见 `about-event-section.tsx:51`。
      - 段落：参考的小标题后面紧跟正文，行距 24；候选在小标题和正文之间多一个段间距，间隔 40。普通段间距 40.5 vs 参考 44.5。
      - 链接：参考是灰色 rgb(100,104,108) 配浅色下划线 rgb(224,226,228)；候选是近黑 rgb(19,21,23) 配灰色下划线 rgb(161,161,161)。见 `about-event-section.tsx:16`。
    - **Impact**: 标题不再有下划线，小标题和它的正文被拆开，链接从淡灰变成带明显下划线的黑字。

13. **[Backdrop] 遮罩更暗并带强模糊，参考是冲淡且清晰** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
    - **Evidence**: 参考：画布 rgb(243,245,247) 变为 rgb(206,208,209)，页面文字 rgb(5,11,13) 变为 rgb(104,108,109)，封面变为淡粉 rgb(181,130,133)；内容被冲淡成灰，但边缘仍然锐利。候选：画布变为 rgb(182,184,185)，封面仍是深红 rgb(163,13,34)；页面内容被明显模糊，同一行正文的最大水平梯度从 672 掉到 24，参考是 696 到 297。
    - **Impact**: 参考的背景像蒙了一层半透明灰白，文字还能读；候选的背景更暗、对比更高，而且糊成一片。

14. **[Modal container] 多了标题栏和关闭按钮，偏大且位置偏低** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-modal.tsx:37`)
    - **Evidence**:
      - 多余元素：候选顶部多一行灰色 “Ticket Pass” 标题，x 592.5–665，y 275–285.5，右上角多一个关闭 X，x 899.5–908.5。参考两者都没有。
      - 尺寸与位置：参考 x 586–926、y 142–575，即 340×433，顶边在视口高度约 15% 处。候选 x 572–940、y 244.5–701.5，即 368×457，垂直居中。宽多 8%，高多 6%，顶边低 102，中心低 114。见 `src/components/ui/dialog.tsx:39` 和 `ticket-pass-modal.tsx:36`。
      - 表面：参考是半透明灰白 rgb(248,248,248)，压在封面上时透出粉色 rgb(246,239,239)；候选是不透明纯白 rgb(255,255,255)。圆角都约 16。
    - **Impact**: 弹窗比参考低了一百多像素，顶部多出一条标题栏，看起来是普通对话框而不是一张票。

15. **[QR frame] 框更小，留白减半，QR 更大** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-modal.tsx:57`)
    - **Evidence**: 参考：框 284×276，x 614–898、y 170–446，2px 虚线 rgb(231,231,231)，QR 200×200，内边距左右 40、上下 36。候选：框 262×262，1px 虚线 rgb(222,222,222)，QR 220×220，内边距 20。框到弹窗左右边的距离 53 vs 参考 28。
    - **Impact**: QR 几乎撑满虚线框，参考里它周围有一圈宽松留白；虚线也更细。

16. **[Ticket details] 标题居中且偏小，标签变灰，分隔线不通栏** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-modal.tsx:68`)
    - **Evidence**:
      - 标题：参考左对齐于 x=615，与 QR 框左缘对齐，约 18px，宽 230。候选居中，x 655–858，16px，宽 203。
      - 分隔线：参考是 2px 点线，贯穿整个弹窗 x 586–926。候选是 1px 虚线，两侧各缩进 20，x 592–920。见 `ticket-pass-modal.tsx:73`。
      - 标签：参考近黑 rgb(9,11,10)，约 13px。候选灰色 rgb(92,97,104)，12px。见 `ticket-pass-modal.tsx:77`。
      - 值：14px vs 参考 16px，“Alex Smith” 宽 69.5 vs 77.5。邮箱截断位置不同，参考是 “alexsmith.mobbi...”，候选是 “alexsmith.mobbin+1...”。
      - 列起点：参考 x 615 和 761；候选 x 592.5 和 764.5。
    - **Impact**: 参考里标题和两列信息沿同一条左边线排下来，中间一条通栏点线像票根的撕线；候选标题居中、文字小一档、标签变成灰色小字，撕线效果没有了。

### Low
None.

COUNTS: H=0 M=16 L=0
