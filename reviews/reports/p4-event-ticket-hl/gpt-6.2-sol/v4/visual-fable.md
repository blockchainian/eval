## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全屏截图，以及 `compare/` 下全部 10 张对比图：两张 overview、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 和 numpy 在 2× 原图上测量，数值均已换算成 CSS px：画布底色、封面边界与圆角、光晕采样、导航各项的包围盒与颜色、左栏和右栏每一行文字的包围盒与墨色、标题笔画宽度、日期与地点图块、报名卡片的边界与各按钮宽度、弹窗边界与圆角、阴影衰减、QR 码与虚线框、弹窗内各行文字位置。
- 以下组件未发现超过 2 px 或可见的差异，不列入发现：Page layout（底色同为 `#f3f5f7`，左栏 292–622，右栏 654–1220，封面顶边 y=68）、Event cover（330×330，圆角约 12，光晕色差在 5 级以内）、Backdrop（遮罩叠加后同为 `#ced0d1`，均无模糊）。

## Findings

### High
None.

### Medium
1. **[Top navigation] 整条导航比参考深一档，层级被抹平** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/app/globals.css:30`, `src/features/event/site-header.tsx:9`)
   - **Evidence**: 参考里品牌标、Events / Calendars / Discover、时钟、搜索和铃铛都是浅灰，约 `#989a9c`，只有 Create Event 是深灰 `#585a5c`。候选全部是 `#60666a`，Create Event 只靠字重区分。品牌标参考 18×19，候选 20×20。Events 图标参考是 16×14 的圆角票券，候选是 15×11 的另一种票券图形。时钟起点从 x=1178.5 移到 1175.5，Create Event 从 1307.5 移到 1303.5，宽度从 84 变成 86.5。
   - **Impact**: 页头整体明显更黑更重，Create Event 不再比其他项突出。

2. **[Utility links] Contact the Host / Report Event 从弱化链接变成了深色加粗文字** (`compare/s1-left-column-bottom.png`, `src/app/globals.css:177`)
   - **Evidence**: 参考文字色约 `#97999b`，常规字重。候选是 `#60666a`，字重 550。两行位置各高约 1.5 px，参考在 y=847.5 和 876，候选在 846.5 和 874.5。
   - **Impact**: 这两条本该最不显眼的链接，看起来和 Hosted By、37 Going 这些小标题一样重。

3. **[Registration card] 操作行按钮尺寸、图标和倒计时强调色都与参考不同** (`compare/s1-right-column-card.png`, `src/app/globals.css:12`, `src/app/globals.css:117`, `src/app/globals.css:140`, `src/features/event/ticket-dialog.tsx:15`)
   - **Evidence**:
     - 两个图标按钮参考宽 30.5，候选宽 36，约大 18%。QR 按钮左边从 x=829 移到 835，钱包按钮从 867 移到 879，偏 12 px。
     - Add to Calendar 宽 149 变 154，Invite a Friend 宽 135 变 140，按钮文字更粗。
     - QR 图标参考是 13×13 的点阵方块，候选是带四角框的扫码图形。钱包图标参考是 14×7 的无描边彩条，候选是 14×12 的黑色描边卡片。Invite 图标参考是 13×11.5 的空心分享箭头，候选是 11×8 的细线箭头。
     - 倒计时时间参考是亮橙 `#e96d23`，候选是深棕橙 `#a64912` 且更粗。倒计时胶囊参考 130×25，候选 133×28。
     - 底部 Get Ready for the Event 一行参考是弱化灰 `#97999b`，候选是 `#60666a` 且更粗，文字起点右移 2 px。
     - You’re In 更粗，宽 85 变 88。确认邮件地址更粗。取消行下移约 2 px，宽 460 变 470.5，下划线更深。
   - **Impact**: 操作行的间距和图标一眼就不一样，倒计时的橙色发暗，底部提示行比参考抢眼。

### Low
1. **[Presented by] 订阅按钮形状和社区名字重有偏差** (`compare/s1-left-column-top.png`, `src/features/event/subscription-toggle.tsx:16`, `src/app/globals.css:73`)
   - **Evidence**: 订阅按钮参考是约 30×30 的正圆，底色约 `#ebe6e8`。候选是 36×30 的椭圆，底色 `#f0eff2`，几乎看不出，图标也换成了另一种人形加勾。社区名参考宽 127，候选宽 133 且更粗，基线低约 3 px。箭头参考 5×9 浅灰，候选 4×7.5 深灰。描述三行整体下移 2 px。地球图标参考是浅灰 `#989a9c`，候选是 `#60666a`，下移 2.5 px。
   - **Impact**: 并排看时社区名更重，订阅按钮偏扁且更淡。

2. **[Hosted By] 主持人名字偏粗，X 图标偏小偏深** (`compare/s1-left-column-bottom.png`, `src/app/globals.css:73`, `src/features/event/event-details.tsx:78`)
   - **Evidence**: Ted Johansson 参考宽 110，候选宽 117，墨量多约 15%。Onur Ozer 参考宽 75.5，候选宽 79。Hosted By 标题也略粗。X 图标参考 13×13，色 `#999b9d`。候选 10.5×10.5，色 `#60666a`，笔画更细。
   - **Impact**: 名字比参考更黑更重，X 图标小一圈。

3. **[Going] 标题和摘要文字略宽** (`compare/s1-left-column-bottom.png`, `src/app/globals.css:145`)
   - **Evidence**: 摘要行参考宽 223.5，候选宽 230.5，多 7 px。37 Going 标题更粗。头像叠放参考宽 96.5，候选宽 94。
   - **Impact**: 并排看时摘要行收尾位置偏右。

4. **[Featured badge] Featured in 文字和箭头偏深** (`compare/s1-right-column-title.png`, `src/app/globals.css:66`)
   - **Evidence**: 胶囊底色和范围一致，均为 x 650–846，底色 `#eceef0`。Featured in 参考色约 `#919395`，候选 `#60666a`，起点左移 2 px。箭头参考 `#969899`，候选 `#60666a`，右移 1.5 px。
   - **Impact**: 徽章里的弱化文字比参考深，和 Singapore 的对比变小。

5. **[Event title] 标题更粗、字距更紧** (`compare/s1-right-column-title.png`, `src/app/globals.css:77`, `src/app/globals.css:79`)
   - **Evidence**: 字号和换行一致，大写字高都是 35.5。竖笔画参考宽约 6.5，候选约 7.5，墨量多约 15%。词间距更窄，SG 与 November 的间隙从 14.5 变成 11.5。第一行整体下移约 2 px，第二行底边低 3.5 px。
   - **Impact**: 标题看起来更黑、字母更挤。

6. **[Schedule & venue rows] 主文字偏粗，副文字行距偏紧** (`compare/s1-right-column-title.png`, `src/app/globals.css:84`, `src/app/globals.css:85`)
   - **Evidence**: Wednesday, November 13 参考宽 191，候选宽 199.5。主副两行的间距参考 24，候选 21.5，副行上移约 2 px。地点外链箭头参考 8×8 浅灰 `#a6aaab`，候选 7×7 深灰 `#60666a`，右移 3 px。日期图块里的 NOV 更深。
   - **Impact**: 日期行更重，两行文字贴得更近。

7. **[About Event] 小标题字重和链接下划线偏深** (`compare/s1-right-column-about.png`, `src/app/globals.css:130`, `src/app/globals.css:153`)
   - **Evidence**: 加粗小标题行参考宽 355，候选宽 348.5，更粗更紧。About Event 标题略粗。链接下划线参考很浅，候选是 `#abb0b5`，明显更深。正文各行下移 1 px。
   - **Impact**: 并排看时链接下划线更显眼，小标题更黑。

8. **[Modal container] 弹窗表面不透明，阴影扩散更小** (`compare/s2-modal.png`, `src/app/globals.css:196`, `src/app/globals.css:197`)
   - **Evidence**: 位置、宽度和圆角一致，x 586–926，顶边 y=142。参考表面半透明，盖在封面上的左侧区域透出粉色 `#f6efef`，底部渐变到 `#f0f0f0`。候选是纯色 `#f8f8f8`。参考阴影在底边下方 43 px 处仍是 `#bfc1c2`，候选在 44 px 处已回到遮罩色 `#ced0d1`。底边参考在 y≈574.5，候选在 576。
   - **Impact**: 候选弹窗周围的柔和暗晕更窄，表面少了透出封面的淡粉色。

9. **[QR frame] QR 码对比更硬，虚线更疏** (`compare/s2-modal.png`, `src/app/globals.css:204`, `src/features/event/ticket-dialog.tsx:26`)
   - **Evidence**: 框和 QR 的位置尺寸一致，框 284×276，QR 200×200。参考 QR 深色 `#131517`、浅色 `#fcfbfc`。候选是纯黑 `#000000` 配纯白 `#ffffff`，在 `#f8f8f8` 表面上露出一块白底。虚线参考是 4 实 2 空，色 `#e7e7e7`。候选是 6 实 4 空，色 `#e4e4e4`。
   - **Impact**: QR 码区域看得出一块更白的方形，边框虚线更粗疏。

10. **[Ticket details] 姓名和邮箱的值偏低，标题偏粗** (`compare/s2-modal.png`, `src/app/globals.css:208`, `src/app/globals.css:218`)
    - **Evidence**: Name / Email 标签位置一致。值一行参考在 y=540–553，候选在 542.5–555.5，下移 2.5 px。活动标题墨量多约 10%。虚线分隔下移 1 px，截断位置一致。
    - **Impact**: 并排看时标签和值之间的间隙略大，标题略重。

COUNTS: H=0 M=3 L=10
