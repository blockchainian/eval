## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全屏截图，以及 `compare/` 下全部 10 张对比图：`overview-screen-1/2`、`s1-header-left/right`、`s1-left-column-top/bottom`、`s1-right-column-title/card/about`、`s2-modal`。
- 用 Pillow 在原图上量了：画布色、两栏左右边界与栏间距、导航各项的 x 范围与颜色、封面边界/圆角/光晕色、各文字行的 y 位置/宽度/最深色、所有 1px 分隔线的 y 位置、徽标/日期地点方块/报名卡/倒计时胶囊/按钮的边界与填充色、头像尺寸；弹窗页量了遮罩色、弹窗边界与填充、QR 与虚线框边界、分隔线范围、各文字行位置与宽度。数值均为 CSS px。
- `src/` 只用来定位样式所在行。脚本与输出在 `.scratch/`。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏起点整体下移，栏间距变宽** (`compare/overview-screen-1.png`, `src/app/page.tsx:30`)
   - **Evidence**: 封面顶边 y 68.5 → 90，徽标顶边 y 68 → 89.5，两栏都低了约 21.5px。栏间距 32 → 40，右栏左边界 x 653.5 → 660.5，右栏宽 567.5 → 561。左栏 292–622 → 290–620。画布色一致，都是 #f3f5f7。
   - **Impact**: 整页内容离导航更远，右栏略窄并右移。

2. **[Top navigation] 导航不再贴边、不再对齐内容栏，多了底边线，颜色整体变深** (`compare/s1-header-left.png`, `src/features/navigation/top-nav-bar.tsx:15`)
   - **Evidence**:
     - 品牌图标 x 16.5 → 69.5，颜色 #989a9c → #131517。
     - Events 起点 x 292 → 126.5，参考图与左栏左边界对齐，候选左移约 165px。
     - 右侧一组右端 x 1496 → 1453，右边距 16 → 59；组内间距 17 → 21–31。
     - 候选在 y 56 多了一条通栏 1px 线 #e0e3e5，参考图没有。
     - Events 文字 #9b9a9d → #131517，候选做成了选中态；Calendars/Discover/时钟 #989a9c → #5c6168；Create Event #585a5c → #5c6168，参考图里它比其他项深，候选里和其他项同色。
     - 链接文字 14px → 13px，宽度 43/65.5/56.5 → 40.5/62/53.5；链接图标 16 → 13，Events 与 Calendars 的图标轮廓也不同。
     - 头像 24 → 32 加描边环，外径 34，大了约 33%。
   - **Impact**: 导航从通栏贴边的浅灰样式，变成了居中容器里带底线的深色样式。

3. **[Presented by] 多套了一层带边框的卡片** (`compare/s1-left-column-top.png`, `src/features/event-detail/presented-by-section.tsx:18`)
   - **Evidence**:
     - 参考图无容器，内容直接在画布上，占 y 425–562，高 137。候选是 x 290.5–619.5、y 443–630 的卡片，填充 #f8f8fa 加 1px 边框，高 187，多了约 36%。
     - Logo 32 → 约 40；内容整体右缩 16px。
     - 社区名加箭头宽 139 → 127.5，简介 14px → 13px，三行宽度 328/309/77 → 265/280/138，断行位置变了。
     - 订阅按钮 30 → 32，从贴右边界变成内缩 17px，加了边框，图标从人形加勾变成单个深色对勾。
     - 地球图标 x 292.5 → 313.5，颜色 #989a9c → #5b6067。
   - **Impact**: 这一段从平铺的文字块变成了一张明显的卡片，并把下面各段往下推了约 50px。

4. **[Hosted By] 分隔线从标题下方挪到了标题上方** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/hosted-by-section.tsx:12`)
   - **Evidence**: 参考图顺序是标题 y 593.5、分隔线 y 617.5、主持人行 y 634 和 672.5。候选是分隔线 y 650、标题 y 671.5、主持人行 y 699 和 735，标题和列表之间没有线。名字宽 110 → 100.5，约小 9%；行距 38.5 → 36；标题 14px → 13px；X 图标 #999b9d → #5c6168，距右边界 2 → 8。
   - **Impact**: 标题不再压在线上，名字更小，X 图标更显眼。

5. **[Going] 分隔线位置不对，头像偏大** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/going-section.tsx:25`)
   - **Evidence**: 参考图是标题 y 727、分隔线 y 751.5、头像 y 768–793。候选是分隔线 y 781、标题 y 802、头像 y 829–857，标题下没有线。头像 24 → 28，大约 17%；整排宽 95.5 → 128，多约 34%；说明文字宽 223.5 → 213.5。
   - **Impact**: 头像排更大更松，标题与头像之间少了那条线。

6. **[Utility links] 链接颜色明显变深，上方多一条分隔线** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/contact-host-dialog.tsx:62`)
   - **Evidence**: 文字 #97999b → #5c6168；Contact the Host 宽 111.5 → 104。候选在 y 905 多了一条 1px 线，参考图这里没有线。参考图两条链接在 y 847.5 和 876 都可见，候选只在 y 931.5 露出 Contact the Host。
   - **Impact**: 本该最弱的两条辅助链接变得和正文说明一样重，首屏还只看得到一条。

7. **[Event title] 字号偏小，两行变一行** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:46`)
   - **Evidence**: 参考图两行，y 114–157.5 和 169.5–212.5，行高 55.5，第一行宽 415.5。候选一行，y 141–181，宽 532.5；字形高 43.5 → 40，源码是 42px 加 -0.03em 字距。
   - **Impact**: 标题从两行大字变成一行，下面的日期、地点和报名卡都跟着上移了一行。

8. **[Registration card] 卡片、胶囊、按钮和底部行的样式与层级都变了** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:48`)
   - **Evidence**:
     - 卡片：参考图无边框、带柔和投影，底边下方有 3–4px 渐变。候选是 1px 边框 #e5e6e8、无投影。
     - 倒计时胶囊：填充 #eff1f3 无边框 → 白底加边框，宽 128 → 143；橙色 #e96d23 → #c85d17。
     - 确认文案：整句宽 519.5 → 472.5，约小 9%；邮箱颜色 #5d6165 → #131517。
     - 操作行：按钮高 30 → 36，图标按钮约 27×30 → 约 36×36；按钮文字 #55565a → #131517；QR、钱包、Invite 三个图标的轮廓都不同，钱包图标更大并带深色描边。
     - 取消行：宽 459.5 → 439；链接 #63676f → #131517。
     - 底部行：标题 #97999b → #131517，宽 178 → 147.5；副标题 #989a9c → #5c6168，宽 221 → 193.5；区域高 82 → 64.5；上方的线从两侧内缩约 17px 变成通栏。
   - **Impact**: 参考图里整张卡是灰色调、底部行是弱化的，候选里按钮文字、邮箱、取消链接和底部标题全成了近黑色，重点被改写。

9. **[About Event] 标题下的分隔线没了，链接和小标题处理不同** (`compare/s1-right-column-about.png`, `src/features/event-detail/event-about-section.tsx:12`)
   - **Evidence**: 参考图是标题 y 691、分隔线 y 715、首段 y 736。候选是分隔线 y 652、标题 y 681.5、首段 y 716，标题下没有线。加粗小标题到下一行的间距 24.5 → 39，参考图里它紧贴下一段，候选里成了独立一段。链接色 #64686c → #131517，与正文同色。标题宽 80 → 75。正文行宽差在 2% 以内。
   - **Impact**: 标题不再压线，链接不再是弱化的灰色，小标题和正文被拉开。

10. **[Backdrop] 遮罩从浅灰雾化变成了压暗加模糊** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
    - **Evidence**: 画布 #f3f5f7 在遮罩下：参考图 #ced0d1，候选 #b6b8b9，暗了约 24 级。封面红 #d9132d 在遮罩下：参考图 #b58285，明显褪色发灰；候选 #a30d22，仍是饱和的深红。参考图背后的文字是清晰的，候选整页被模糊。
    - **Impact**: 参考图是页面被冲淡，候选是页面被压暗并糊掉，封面依旧很抢眼。

11. **[Modal container] 弹窗位置低了 130px，多了关闭按钮** (`compare/s2-modal.png`, `src/features/ticket-pass/ticket-pass-dialog.tsx:46`)
    - **Evidence**: 参考图弹窗 x 586.5–926、y 142–574，尺寸 339.5×432，靠上放置。候选 x 584–928、y 272.5–673.5，尺寸 344×401，垂直居中，顶边低 130.5px，高度少约 7%。候选右上角多一个 X 关闭图标，位置 x 895.5–904.5、y 303.5–313，参考图没有。填充：参考图 #f8f8f8 且半透明，压在封面上的部分是 #f6efef；候选是不透明 #ffffff。
    - **Impact**: 弹窗盖住的是页面中部而不是上部，并多出一个参考图里没有的关闭按钮。

12. **[QR frame] 虚线框小了一圈，留白少了一半多** (`compare/s2-modal.png`, `src/features/ticket-pass/ticket-pass-dialog.tsx:65`)
    - **Evidence**: 虚线框 284×276 → 244×243.5，宽度少约 14%。QR 200 → 210。QR 到框的留白约 38–42 → 17。框到弹窗左右边的距离 27.5 → 50。虚线 2px → 1px。
    - **Impact**: 参考图里 QR 四周很宽松，框几乎撑满弹窗；候选里 QR 紧贴框，框两侧空出一大截。

13. **[Ticket details] 标题居中且偏小，分隔线和字号层级不同** (`compare/s2-modal.png`, `src/features/ticket-pass/ticket-pass-dialog.tsx:78`)
    - **Evidence**:
      - 标题：参考图左对齐，起点 x 615，宽 230，字形高 17。候选居中，x 661.5–851.5，宽 190，高 14.5，约小 17%。
      - 分隔线：参考图是 2px 点线，x 587–925.5，贯穿弹窗。候选是 1px 虚线，x 604–908，两侧内缩 20。
      - 标签：#090b0a → #5c6168，Name 宽 34 → 29.5。
      - 值：Alex Smith 宽 78 → 65.5，约小 16%。
      - 截断：参考图显示 alexsmith.mobbi…，候选显示 alexsmith.mobbin+1…。
      - 文字左边距 28.5 → 20；Email 列起点 x 760.5 → 764.5。
    - **Impact**: 票面文字整体小一号，标题从左对齐变居中，标签从深色变灰色。

### Low
1. **[Event cover] 圆角偏大，环境光晕几乎看不见** (`compare/s1-left-column-top.png`, `src/features/event-detail/event-cover.tsx:19`)
   - **Evidence**: 尺寸 329×329.5 → 328×328，可忽略。圆角约 12 → 约 16。光晕：封面左侧外 8px 处参考图 #f2d9db、候选 #f2eef1；下方外 8px 处参考图 #f2cdd0、候选 #f2f1f3；下方 16px 处 #f2d6d8 对 #f3f2f4。候选的光晕强度约是参考图的十分之一。
   - **Impact**: 参考图封面周围和下方有一圈明显的粉色光，候选基本是平的。

2. **[Featured badge] 从无边框灰底圆角块变成了带边框的浅色胶囊** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:24`)
   - **Evidence**: 填充 #eceef0 无边框 → #f8f8fa 加 1px 边框，相对画布从更深变成更浅。形状从小圆角变成全圆角。图标从 18px 圆角方块变成 16px 圆形。Featured in 文字 #919395 → #5c6168。宽 192.5 → 201。
   - **Impact**: 徽标的轮廓和明暗关系与参考图相反，前缀文字更深。

3. **[Schedule & venue rows] 方块变成白底，日期数字变深变粗** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:56`)
   - **Evidence**: 方块底色 #f2f2f4 → #fffefe，参考图接近画布色，候选是白色。日期数字 #5c5d61 → #131417 且更粗。月份条 #e5e5e7 → #efeeef。两个方块的间距 59 → 53.5。时间行宽 173.5 → 167.5。
   - **Impact**: 两个方块在灰底上更跳，数字 13 比参考图更重。

COUNTS: H=0 M=13 L=3
