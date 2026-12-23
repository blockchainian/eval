## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张原图（3024×1890，2×），并逐张看过 `compare/` 下全部 10 张对比图：`overview-screen-1/2`、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 在原图上量了每个组件的包围盒、行位置、文字宽度和取样颜色，另切了 8 张放大图放在 `.scratch/`。以下数值均为 CSS px，颜色为 RGB。
- 量过且一致、因此不报的组件：
  - **Page layout**：画布同为 (243,245,247)；封面 x 292–622、右栏起点 x 654、卡片右缘 x 1220、两栏起始 y 68 / 73 全部重合。
  - **Event title**：两行位置与宽度差 ≤1.5px（首行 656.5–1072 对 657–1073），换行一致。
  - **Modal container**：x 586–926、顶 y 142、底 y 575 对 574，圆角曲线逐行一致，底色 (248,248,248) 对 (250,249,250)，无多余标题栏或关闭按钮。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航整体偏深，Create Event 的强调层级丢失，图标字形不同** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/navigation.tsx:19`)
   - **Evidence**: Events / Calendars / Discover 的文字和图标、时钟、搜索、铃铛在参考图是 (152,154,156)，候选全部是 (102,107,112)。Create Event 在参考图是更深的 (88,90,92)，和其余项拉开层级；候选与其余项同为 (102,107,112)。Events 图标参考是圆角票券 15.5×13.5，候选是扁平描边票券 14.5×10.5；Calendars 图标参考是圆角带点阵的日历，候选是方角带横线的日历。时钟文字参考 x 1178.5–1290（宽 111.5），候选 1184.5–1292（宽 107.5），左缘右移 6px。Discover 图标左移 2px（491.5 → 489.5）。
   - **Impact**: 导航从浅灰的弱化条变成明显更深的一行，Create Event 不再比其他项突出，前两个图标一眼可见不是同一套。

2. **[Utility links] Contact the Host / Report Event 颜色明显偏深** (`compare/s1-left-column-bottom.png`, `src/features/event/feedback.tsx:14`)
   - **Evidence**: 两条链接参考色 (151,153,155) / (153,155,157)，候选 (104,109,114)，与画布的对比度约从 2.6:1 升到 4.7:1，已接近上方摘要文字的 (92,97,104)。文字宽度 111 → 108、83.5 → 82。位置上移 4 / 4.5px（847.5 → 843.5，876 → 871.5），这是上方区块间距的连带偏移。
   - **Impact**: 参考图里最弱的两条辅助链接在候选里读起来和正文次级文字同一档，左栏底部的层级被拉平。

3. **[Registration card] 倒计时强调色、底部就绪行和两个图标与参考不符** (`compare/s1-right-column-card.png`, `src/features/event/registration.tsx:33`, `src/features/event/registration-controls.tsx:81`, `src/features/event/ticket.tsx:10`)
   - **Evidence**:
     - 倒计时数值参考是亮橙 (255,119,54)，候选是深褐橙 (173,71,6)；胶囊 132.5×27.5 → 129.5×25.5，文字宽 113.5 → 109。
     - 就绪行（Get Ready for the Event、副文案、右箭头）参考是弱化的 (151–154,153–156,155–158)，候选是 (104,109,114)。标题 y 603.5 → 605.5，副文案 628.5 → 631，箭头 616.5 → 619，卡片底边 664 → 666。
     - 二维码按钮图标：参考是圆角方块内四格的二维码字形，候选是带四角取景框的扫描字形。钱包按钮图标：参考是无边框的彩色条纹卡包，候选是带灰色描边、条纹被淡化的卡包。
     - 卡片边缘阴影更重：顶边外侧 (236,238,240) → (229,231,233)，侧边 (232,234,236) → (223,225,227)。
     - 取消报名一行宽 459.5 → 453；分隔线两端内缩 17.5 → 19。
     - 卡片位置、宽度、底色 (248,248,250)、头像、标题、确认文案、四个按钮的外框都重合。
   - **Impact**: 卡片上唯一的强调色变暗变褐，底部本该弱化的就绪行变成深色实文，中间两个图标按钮是不同的图形，卡片略高 2px。

4. **[About Event] 正文偏宽导致换行不同** (`compare/s1-right-column-about.png`, `src/features/event/details.tsx:52`, `src/app/globals.css:21`)
   - **Evidence**: 同一行正文候选宽约 1.3–1.5%："We have an exciting talk…" 449.5 → 455.5，"Ted Johansson … The One Person" 545.5 → 553.5。第三段首行参考是 "Join us at the Ascenda Loyalty Singapore office for an exciting demonstration,"（宽 561.5，栏宽 566），候选在 "exciting" 后就换行（宽 455.5），"demonstration," 掉到下一行。加粗小标题反而略窄（354.5 → 352）。标题、分隔线、行位置、链接颜色 (97,105,112) 对 (96,107,117) 都一致。
   - **Impact**: 第三段的断行与参考不同，可见范围内该段下一行的内容随之整体错位。

### Low
1. **[Event cover] 环境光晕范围更小、更淡** (`compare/s1-left-column-top.png`, `src/app/page.tsx:35`)
   - **Evidence**: 封面尺寸 330×330、位置、圆角一致。左侧光晕距边 10 / 20 / 30px 处参考 (244,221,224) / (244,230,232) / (245,237,240)，候选 (241,225,229) / (241,234,237) / (243,241,243)。下方 20 / 40px 处参考 (243,215,220) / (243,233,236)，候选 (240,221,224) / (242,238,241)。参考的光晕四边均匀并延伸到约 45px，候选约 35px 且偏向下方。
   - **Impact**: 封面周围的粉色晕染略窄略淡，并排才看得出。

2. **[Presented by] 订阅图标字形不同，网站图标偏深** (`compare/s1-left-column-top.png`, `src/features/event/subscription.tsx:30`, `src/features/event/community.tsx:8`)
   - **Evidence**: 订阅按钮里参考是单笔曲线的人像加对勾，候选是分离头肩的人像加对勾，按钮圆底大小和位置一致。地球图标参考 (152,154,156)，候选 (102,107,113)。社区名宽 126.5 → 128。logo、微标签、箭头位置一致，描述三行各下移 1px。
   - **Impact**: 订阅图标轮廓不同，地球图标比参考深一档。

3. **[Hosted By] 区块整体上移约 2px，X 图标更深更粗且右移** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:14`, `src/features/event/community.tsx:41`)
   - **Evidence**: 标题 y 593.5 → 591.5，分隔线 617.5 → 615，首行头像 634 → 632，第二行 672.5 → 670；来源是区块间距比参考小约 2.5px，并向下连带到 Going 和 Utility links。X 图标参考 x 607.5–620、色 (153,155,157)，候选 x 611–622.5、色 (103,108,114)，笔画更粗，右缘超出栏右缘 0.5px。主持人姓名宽 109.5 → 112.5。分隔线 (229,231,233) → (225,227,229)。
   - **Impact**: 并排时能看到整块略高，X 图标明显更黑并贴到栏的最右。

4. **[Going] 头像叠略小、描边处理不同，区块累计上移约 5px** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:52`)
   - **Evidence**: 头像叠参考 96×26（x 291.5–387.5），候选 93.5×23.5（x 292–385.5）；参考每个头像外有一圈浅色细描边，候选头像之间是画布色 (243,245,247) 的 2px 间隔。标题 y 727 → 722，分隔线 751.5 → 746.5，头像 767.5 → 763，摘要 805 → 799.5，其中约 2.5px 是 Hosted By 的连带偏移。头像到摘要的间距 11.5 → 13。
   - **Impact**: 头像叠小一圈，整块比参考高出约 5px。

5. **[Featured badge] 前缀文字和箭头偏深，图标是直角** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:11`, `src/features/event/details.tsx:12`)
   - **Evidence**: "Featured in" 参考 (145–153,147–155,149–157)，候选 (100,105,109)；箭头参考 (150,152,153)、x 829–833.5，候选 (100,105,109)、x 831–835.5。绿色图标参考有约 4px 圆角，候选四角是直角，并右移 1px。胶囊底色 (236,238,240) 对 (235,237,239)、高度和 Singapore 的字重一致。
   - **Impact**: 徽章里弱化的前缀和箭头变深，小图标的圆角没了。

6. **[Schedule & venue rows] 主文字更粗更宽并下移 2px，外链箭头下移 3.5px** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:24`, `src/features/event/details.tsx:33`)
   - **Evidence**: "Wednesday, November 13" 参考 x 710.5–901（宽 190.5）、顶 y 240，候选 x 710–904（宽 194）、顶 y 242，笔画更粗。"ARC 380" 顶 y 298 → 300。外链箭头 y 300.5–308 → 304–311.5。两个图标块 40×40，位置只差 1px；副文字位置一致。
   - **Impact**: 日期和场地名略重，和副文字的行距变紧，箭头从贴近大写字顶部落到字中部。

7. **[Backdrop] 遮罩下封面更饱和，整体略亮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 遮罩后的画布参考 (206,208,209)，候选 (209,209,211)。遮罩后的封面红参考 (181,130,133)，候选 (175,114,123)，G 通道差 16。标题黑字 (106,111,111) 对 (108,108,110)。两边页面内容都保持清晰，没有可见模糊差异。
   - **Impact**: 弹窗背后的红色封面在候选里更红一些，参考更灰粉。

8. **[QR frame] 虚线节奏更粗** (`compare/s2-modal.png`, `src/features/event/ticket.tsx:15`)
   - **Evidence**: 参考的虚线约 4px 实线、2px 间隔（周期 6），候选约 6px 实线、4px 间隔（周期 10）。边框位置（顶 y 170–172，左 x 614–616，右 x 896–898）、2px 线宽、圆角和二维码 200×200（x 656–855.5，y 208–407.5）都一致。
   - **Impact**: 二维码外框的虚线段更长更疏。

9. **[Ticket details] 邮箱少显示一个字符，点线分隔更淡** (`compare/s2-modal.png`, `src/features/event/ticket.tsx:21`, `src/features/event/ticket.tsx:28`)
   - **Evidence**: 邮箱值参考截断为 "alexsmith.mobbi…"（右缘 x 894），候选为 "alexsmith.mobb…"（右缘 x 892.5）。点线分隔参考 y 501–503、色 (222,222,222)、点距 4px，候选 y 502–504、色 (232,231,232)、点距 3px。Name / Email 的值下移 1.5px（540 → 541.5）。标题、标签位置一致。
   - **Impact**: 邮箱比参考早一个字符被截断，分隔点线更淡更密。

COUNTS: H=0 M=4 L=9
