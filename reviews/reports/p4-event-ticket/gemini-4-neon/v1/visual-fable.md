## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张整屏图，并逐张看过 `compare/` 下全部 10 张对比图：`overview-screen-1`、`overview-screen-2`、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 和 numpy 直接在四张 3024×1890 原图上测量，脚本与输出在 `.scratch/`。下文数值均为 CSS px，即图像像素 ÷ 2；x、y 为视口坐标。
- 测量项：画布色、封面与两栏的左右边界、卡片与分隔线的边界；每行文字的顶边、高度、宽度和最深像素颜色；图标与头像的包围盒；圆角处的逐行内缩；封面光晕沿四个方向衰减到画布色的距离；标题笔画宽度；弹窗、虚线框、二维码的包围盒；遮罩下画布、封面、标题文字的颜色。
- 字号以同一段文字的宽度比来判断，`src/` 只用于定位差异对应的样式行。

## Findings

### High
None.

### Medium
1. **[Modal container] 弹窗整体下移约 121px，内边距和圆角偏小** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/registration/ticket-modal.tsx:49`)
   - **Evidence**: 参考弹窗为 x 586–926、y 142–574.5，即 340×432.5，中心 y≈358。候选为 x 586.5–925.5、y 263–682.5，即 339×419.5，中心 y≈473，正好是视口垂直中心。顶边低 121px，高度少 13px。内边距参考 28（虚线框左缘 614），候选 20（606）。圆角参考约 20，候选 16。表面参考是半透明的，压在封面上方处为 #f6efef，其余为 #f8f8f8；候选是不透明 #ffffff。
   - **Impact**: 弹窗在参考图里盖住标题区并偏上，候选里落在页面正中，盖住的是日期行和报名卡，位置一眼就不同。

2. **[Backdrop] 遮罩只压暗 18%，没有参考图的雾化褪色效果** (`compare/overview-screen-2.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 参考遮罩下画布 #f3f5f7→#ced0d1，封面红 #d9132d→#b58285，背后标题黑字 #02080d→#686c6d，页面整体褪成低对比的灰粉色。候选画布→#c7c9ca，封面→#b10f26，标题字→#101113，各通道都只乘约 0.82，等于纯黑 18% 叠加，封面仍是饱和红，文字仍是近黑。
   - **Impact**: 参考图里背景页明显退后，候选里背景页几乎和未开弹窗时一样清晰抢眼。

3. **[Registration card] 页脚行颜色、确认文案字号、倒计时胶囊和分隔线都与参考不符** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:54`, `src/features/registration/registration-card.tsx:65`, `src/features/registration/registration-card.tsx:76`, `src/features/registration/registration-card.tsx:106`, `src/features/registration/reminder-dialog.tsx:104`)
   - **Evidence**:
     - 页脚行：参考的 “Get Ready for the Event” 为 #999b9d、宽 178，副标题 #9a9c9e，箭头 #9a9c9e；候选三者全是 #5c6168，标题宽 167.5。
     - 确认文案：参考宽 520（x 673–1193）、字高 15.5，邮箱加粗；候选宽 469（x 679.5–1148.5）、字高 14，邮箱不加粗，窄约 10%。
     - 倒计时：参考是两端全圆的胶囊，x 1069–1201，与头像顶对齐，橙色 #e06d39；候选是小圆角矩形，y 383.5–408.5，与头像垂直居中，橙色 #b54d0c。
     - 分隔线：参考左右各内缩 17（x 671–1203.5），色 #eaeaec；候选贯穿整卡（x 658–1220），色 #e5e6e8。
     - 操作行：按钮高 30 对 32；文字色 #57595b 对 #3f444a；“Add to Calendar” 文字宽 106.5 对 100.5。二维码图标参考是 13px 的圆角灰色字形，候选是线框二维码且更深；钱包图标参考是无描边的彩色小卡片，候选带深色描边、宽 17；邀请图标的轮廓也不同。
     - 取消行：宽 460 对 437；与按钮行的间距 17 对 21；链接下划线参考很浅，候选较深。
     - 卡片：高 303（y 361–664）对 305（y 355–660）；圆角约 12 对 16。标题撇号参考是弯引号，候选是直引号。
   - **Impact**: 参考里页脚行是弱化的浅灰，候选里它和正文一样深；确认文案更小且邮箱失去强调，卡片的层次读起来不一样。

4. **[Top navigation] 导航项全部变深，品牌图标和文字偏小，右侧间距变宽** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/top-nav.tsx:43`, `src/features/navigation/top-nav.tsx:27`, `src/features/navigation/top-nav.tsx:53`, `src/features/navigation/top-nav.tsx:67`)
   - **Evidence**:
     - 颜色：参考的 Events / Calendars / Discover、时钟、搜索和铃铛都是浅灰 #989a9c–#9b9a9d，只有 Create Event 是 #585a5c；候选全部是 #5c6168，链接受光晕影响为 #645b63。
     - 品牌图标：参考 17×17.5，x 17.5；候选 13×13，x 25.5，小 24% 且右移 8。
     - 链接：图标 16×14 对 13×10；“Events” 宽 43 对 40.5。三个链接整体参考到 x 572.5 结束，候选到 551.5，短 21。
     - 右侧：时钟宽 112 对 107.5；Create Event 宽 83.5 对 79。搜索 x 1408.5 对 1392，铃铛 1441 对 1434，头像 1472 对 1468。搜索到铃铛的间隙 17.5 对 29，铃铛到头像 16.5 对 21。搜索和铃铛图标 15 对 13。
     - Calendars 图标参考带点阵，候选是空白日历。
   - **Impact**: 参考导航是“浅灰项加一个深色 Create Event”的主次，候选全都一样深，导航条整体更重，主次消失。

5. **[Event cover] 环境光晕扩散范围约为参考的 2.8 倍，并盖到右栏内容上** (`compare/s1-left-column-top.png`, `compare/s1-right-column-title.png`, `src/features/event-detail/event-cover.tsx:18`, `src/features/event-detail/event-cover.tsx:22`)
   - **Evidence**: 封面本体一致，均为 x 292–622、y 68–398，圆角内缩也一致。光晕衰减到画布色的距离：参考左 39.5、右 41、上 23.5；候选左 114、右 113.5，向上 60 以内仍未消失，一直染到导航。距封面 10 / 20 / 30 处的颜色，参考为 #f3dde2 / #f3e7eb / #f3eef0，候选为 #ebd5da / #f0dde1 / #f0e0e4。参考的光晕偏下且是纯粉色，下缘外 10 处为 #f2cdd3；候选贴边处偏灰，为 #e2ccd1 和 #dcc8cc，多了一层中性灰投影。候选光晕还叠在右栏内容之上：标题首字母笔画由 #131517 变成 #2b1f21，日期方块和报名卡左上角被染成 #f7eef2；参考的卡片同位置是 #f8f8fa。
   - **Impact**: 候选封面四周是一大片粉雾，漫进导航、标题左缘和卡片左上角；参考只有贴着封面的一圈窄光晕。

6. **[Presented by] 字号偏小导致简介换行不同，社群 logo 偏大** (`compare/s1-left-column-top.png`, `src/features/event-detail/community-section.tsx:46`, `src/features/event-detail/community-section.tsx:20`, `src/features/event-detail/community-section.tsx:29`, `src/features/event-detail/community-section.tsx:55`)
   - **Evidence**:
     - 简介：参考三行顶边为 478.5 / 499.5 / 520.5，行距 21，断行是 “…and make / new friends.”；候选为 473 / 493 / 512，行距约 19.5，断行是 “…and make new / friends.”。首行宽 328 对 313.5。
     - Logo：32×32（y 426–458）对 36×36（y 421–457），大 12.5%。
     - 社群名：宽 127 对 115.5，小约 9%，且候选更粗；右侧箭头 #9f9c9d 对 #645b63。
     - 订阅按钮：直径 30 对 32；图标参考是 #585556 的圆润人形加勾，候选是 #1c1417 的线框图标。
     - 网站图标：参考 x 292.5 与栏左缘对齐，色 #989a9c；候选 x 299.5，右移 7，色 #5b6067。
   - **Impact**: 简介第二、三行的断词位置和参考不同，logo 更大而社群名更小，这一块的比例一眼可辨。

7. **[Hosted By] 主办人姓名小约 12%，行距更紧，X 图标变深** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/hosts-and-going-section.tsx:52`, `src/features/event-detail/hosts-and-going-section.tsx:38`, `src/features/event-detail/hosts-and-going-section.tsx:63`)
   - **Evidence**: “Ted Johansson” 宽 110 对 97，“Onur Ozer” 宽 75.5 对 65.5，颜色 #060a0d 对 #131517。两行的间距 38.5 对 36；分隔线到首行 15.5 对 12。标题 “Hosted By” 宽 67 对 62.5，标题顶到分隔线 24 对 22.5；分隔线 #e5e7e9 对 #e0e1e3。头像到姓名的间隙 8.5 对 10.5。X 图标参考在 x 607.5–620.5、色 #999b9d；候选在 x 602–614.5、色 #5c6168，左移约 6 且明显更深。
   - **Impact**: 参考里主办人姓名是左栏最醒目的正文，候选里它缩到和次要文字接近，X 图标反而更显眼。

8. **[Utility links] 两个链接由浅灰变成深灰** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/contact-host-dialog.tsx:57`, `src/features/event-detail/report-event-dialog.tsx:57`)
   - **Evidence**: “Contact the Host” 参考 #97999b、宽 111.5，候选 #5c6168、宽 104。“Report Event” 参考 #999b9d、宽 84，候选 #5c6168、宽 78.5。两行间距 28.5 对 27。参考里这两行比上方的 “Hosted By”、“37 Going” 标题（#5c6064）更浅，候选里和标题同色。
   - **Impact**: 参考里这两个链接是最弱的一级信息，候选里它们和分区标题一样重。

9. **[Ticket details] 标题和取值小约 10%，标签由近黑变成灰色，邮箱截断位置不同** (`compare/s2-modal.png`, `src/features/registration/ticket-modal.tsx:60`, `src/features/registration/ticket-modal.tsx:74`, `src/features/registration/ticket-modal.tsx:75`, `src/features/registration/ticket-modal.tsx:68`)
   - **Evidence**:
     - 活动标题：宽 230、字高 17.5 对宽 208.5、字高 15.5，小 9–11%。
     - 标签：“Name” 参考 #090b0a、宽 35，候选 #5c6168、宽 32；“Email” 宽 32 对 28.5。
     - 取值：“Alex Smith” 宽 78 对 70.5。邮箱参考显示为 “alexsmith.mobbi…”（x 760–894.5），候选为 “alexsmith.mobbin+…”（x 764.5–903.5）。
     - 分隔线：参考是 2.5 高的点线，色 #dedede；候选是 1 高的虚线，色 #e5e5e5。两者都贯穿弹窗。
     - 间距：标题底到分隔线 15 对 18.5；分隔线到标签 16.5 对 20；取值底到弹窗底 20.5 对 24。
   - **Impact**: 参考里标签和取值同为近黑、只靠字号区分，候选里标签是灰色；整块文字更小，邮箱多露出两个字符。

### Low
1. **[Page layout] 两栏间距多 4px，右栏起点右移并变窄 4px** (`compare/overview-screen-1.png`, `src/app/page.tsx:28`)
   - **Evidence**: 画布同为 #f3f5f7，左栏同为 x 292–622，内容右缘同为 1220，两栏顶边同为 y 68。右栏参考为 x 654–1220，宽 566，栏距 32；候选为 x 658–1220，宽 562，栏距 36。报名卡左缘和 About 分隔线左端都随之从 654 变为 658。
   - **Impact**: 右栏所有内容整体右移 4px，并排对比才看得出。

2. **[Going] 头像重叠偏少，摘要文字偏小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/hosts-and-going-section.tsx:81`, `src/features/event-detail/hosts-and-going-section.tsx:94`)
   - **Evidence**: 6 个 24px 头像的总宽 95.5（x 292–387.5，步距约 14.3）对 114（x 292–406，步距 18）。摘要文字宽 223.5 对 205.5，小约 8%。标题 “37 Going” 宽 58 对 54.5。分隔线到头像 16 对 12；头像底到摘要 13 对 11.5。
   - **Impact**: 头像组更松更长，下面一行字略小。

3. **[Featured badge] 徽章是全圆胶囊而不是小圆角矩形，标签变深** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:14`)
   - **Evidence**: 参考底板为 x 653–845.5、y 68–95.5，圆角约 6–8，填充 #ecf0f1；候选高 27，右缘 855，两端全圆，填充 #e9ecef。图标距底板左缘 5.5 对 10。“Featured in” 参考 #919395，候选 #5d5f67；箭头 #969899 对 #5c6168。“in” 与 “Singapore” 的间隙 4.5 对 7.5。
   - **Impact**: 徽章轮廓更圆，灰色标签更重，细看可辨。

4. **[Event title] 标题更粗，行距紧 4px** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:30`)
   - **Evidence**: 断行相同，首行宽 416 对 414。“Ru” 的竖笔宽参考为 6 / 7.5 / 5.5，候选为 6.5 / 8.5 / 6.5。两行顶边参考为 114 / 169.5，行距 55.5；候选为 116 / 167.5，行距 51.5。颜色 #02080d 对 #131417。行距变紧使下方日期行、地点行和报名卡整体上移 5–6px。
   - **Impact**: 标题略显更黑更挤，下面的内容跟着上提几个像素。

5. **[Schedule & venue rows] 图标方块有白底，日期数字和主文字更重，外链箭头变深** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:38`, `src/features/event-detail/event-header.tsx:43`, `src/features/event-detail/event-header.tsx:49`, `src/features/event-detail/event-header.tsx:75`)
   - **Evidence**: 方块同为 40×40，两行间距同为 58。参考方块无填充，内部等于画布 #f3f5f7；候选内部比周围亮，为 #fbeff1 对周围的 #f0dfe3。月份条高 16 对 14。“13” 参考 #5c5d61，候选 #1d1418 且更粗。主文字 #05090c 对 #131417，候选更粗；主副文字行距 24 对 22。方块到文字的间隙 16.5 对 14。外链箭头 #a6aaab、宽 8 对 #5b6068、宽 7。
   - **Impact**: 日期方块更白、数字更黑，箭头更显眼，属于细节差异。

6. **[About Event] 段间距偏小，小标题与正文间距偏大，正文偏浅，链接下划线偏深** (`compare/s1-right-column-about.png`, `src/features/event-detail/event-about.tsx:66`, `src/features/event-detail/event-about.tsx:56`, `src/features/event-detail/event-about.tsx:45`, `src/features/event-detail/event-about.tsx:21`)
   - **Evidence**: 段落顶到顶 45.5（736→781.5）对 39.5（734→773.5）；小标题到下一行 24 对 28；段内行距同为 24。因此视口底部候选比参考多露出一行。标题 “About Event” 宽 80 对 75.5。正文色 #05090c 对 #1f2328。链接文字 #64686c 对 #5c6168，下划线参考很浅，候选明显更深。分隔线 #e4e6e7 对 #e0e1e3。
   - **Impact**: 正文节奏略紧、颜色略浅，链接下划线更抢眼。

7. **[QR frame] 虚线框更宽更矮，二维码大 8%，虚线更细** (`compare/s2-modal.png`, `src/features/registration/ticket-modal.tsx:50`, `src/features/registration/ticket-modal.tsx:56`)
   - **Evidence**: 虚线框 284×276（x 614–898、y 170–446）对 300×266（x 606–906、y 283–549）。二维码 200×200 对 216×216。框内留白参考为横向 42、纵向 38，候选为横向 42、纵向 25。虚线参考粗 2，每段长 4、间隔 2，色 #e8e8e8；候选粗 1，色 #e5e5e5。框圆角约 14 对 12。
   - **Impact**: 二维码在框里显得更满，上下留白更少，边框更细。

COUNTS: H=0 M=9 L=7
