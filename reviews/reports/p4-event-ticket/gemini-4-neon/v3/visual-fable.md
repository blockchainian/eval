## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全屏图（1512×945 CSS px，2×），并逐张看过 `compare/` 下的 10 张对比图：两张 overview、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 在原图上量了：画布色、各列左右边界与间距、导航各元素的 x 区间和文字色、封面外框与光晕取色、左栏和右栏每一行的 y 区间、标题大写字高与行数、徽章/日程行/报名卡片的外框与填充色、按钮高度、About 正文字高与行距、弹窗外框/圆角/底色、遮罩取色（反推遮罩颜色和透明度）、虚线框与二维码外框、票面文字的 x 区间和字高。所有数值为 CSS px（图像像素 ÷ 2），颜色为 RGB。
- 字号由字高和同一字符串的宽度比推算，并和 `src/` 里的类名对过。

## Findings

### High
None.

### Medium
1. **[Page layout] 栏间距偏大、右栏偏窄、整体下移** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:29`)
   - **Evidence**: 参考左栏 x 292–622、右栏 654–1220，间距 32，右栏宽 566；候选左栏 290–620、右栏 668–1222，间距 48，右栏宽 554，右栏起点右移 14。两栏内容起点参考 y=68，候选 y=89–90，下移约 22。画布色一致，都是 (243,245,247)。
   - **Impact**: 右栏所有内容比参考靠右一截，整页内容离导航更远。

2. **[Top navigation] 导航多了底边线，元素位置和颜色都不同** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event-detail/components/top-nav.tsx:27`)
   - **Evidence**: 候选在 y=56 有一条 1px 底边线 (225,227,229)，参考没有。品牌标记参考 x 17–35、浅灰 (152,154,156)；候选 x 70–86、近黑 (19,21,23)，右移 53。导航项参考从 x=292 起，与左栏左边对齐；候选从 x=130.5 起，左移 161.5。参考三项都是浅灰 (153,155,157)；候选 Events 是近黑，其余是 (92,97,104)。右侧一组参考止于 x=1495.5，候选止于 1450.5，左移 45。时钟宽 100 对 112，字更小。Create Event 参考是较深的 (88,90,92) 且宽 84，候选和时钟同为 (92,97,104) 且宽 73。头像 30 对 24。搜索到铃铛的间距 44 对 32.5。
   - **Impact**: 导航看起来是一条带分隔线的独立栏，链接挤在左上角，不再和内容列对齐，整体颜色更重。

3. **[Presented by] 多了一个带边框的卡片，内部尺寸整体不同** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/presented-by-card.tsx:14`)
   - **Evidence**: 参考是直接铺在画布上的一段内容，y 426–562，高 136；候选包在 330×189 的圆角卡片里，y 443–632，带 1px 边框 (230,227,229) 和浅色填充。logo 40 对 32。文字起点 x=360 对 336。社区名宽 115.5 对 127，约 14px 对 16px。描述行距 19.5 对 21，约 12px 对 14px，且左边内缩到 x=307。订阅控件候选是 32 的带边框圆钮加对勾图标，参考是约 30 的灰底圆钮加人像图标。地球图标离描述 26 对 15，x=315.5 对 292.5。
   - **Impact**: 左栏多出一张参考里没有的卡片，高了 53，下面的内容全部被推下去。

4. **[Hosted By] 分隔线位置反了，字号偏小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/hosted-by-section.tsx:12`)
   - **Evidence**: 参考是标题在上、分隔线在标题下方 10 处；候选分隔线在标题上方 20 处，标题下没有线。标题宽 61.5 对 67，约 12px 对 14px，且更粗。主持人姓名大写字高 10 对 12，约 14px 对 16px。头像 22 对 24，行距 36 对 38.5。X 图标候选 (92,97,104)、宽 12.5、离栏右边 7.5；参考 (153,155,157)、宽 14.5、离栏右边 1.5。
   - **Impact**: 区块结构从“标题加下划线”变成“上方分隔线加标题”，姓名明显变小。

5. **[Going] 分隔线位置反了，头像堆叠更松** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/going-section.tsx:12`)
   - **Evidence**: 同样是参考分隔线在标题下方，候选在标题上方。标题约 12px 对 14px。头像高 28 对 26；六个头像总宽 128 对 96.5，步距约 20 对 14.5。摘要文字宽 197 对 223.5，约 12px 对 14px。
   - **Impact**: 头像一排宽了三分之一，重叠感弱，文字偏小。

6. **[Utility links] 颜色偏深、字号偏小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/utility-links.tsx:92`)
   - **Evidence**: 参考文字色 (151,153,155)，候选 (92,97,104)。Contact the Host 宽 96 对 111.5，约 12px 对 14px。
   - **Impact**: 参考里这两条是最淡的辅助链接，候选里和普通次要文字一样重，层级变了。

7. **[Featured badge] 外形和表面不同** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:23`)
   - **Evidence**: 参考是无边框的圆角矩形，灰色填充 (236,238,240)，高 27.5；候选是全圆角胶囊，浅色填充 (248,248,250) 加 1px 边框 (230,230,232)，高 32。图标参考是圆角方形，候选是圆形且更小。
   - **Impact**: 徽章从一块灰底标签变成描边胶囊，一眼能看出不是同一种样式。

8. **[Event title] 字号小一档，两行变一行** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:40`)
   - **Evidence**: 大写字高参考 34，候选 27.5，约 48px 对 38px。参考折成两行，第一行到 November，行距 54，整块高 98.5；候选一行排完，宽 481，高 36。
   - **Impact**: 标题不再是页面上最醒目的两行大字，右栏上半部分矮了约 60。

9. **[Registration card] 卡片表面、按钮和页脚行的样式都不同** (`compare/s1-right-column-card.png`, `src/features/event-detail/components/registration-card.tsx:49`)
   - **Evidence**: 参考卡片靠柔和阴影浮起，没有硬边；候选是 1px 边框 (230,230,232)，没有阴影。卡片高 311 对 296。头像 44 对 40。倒计时胶囊参考是灰底无边框，候选是白底加边框；倒计时数字色 (200,93,23) 对 (255,119,54)。确认文案宽 473 对 520，约 14px 对 16px；邮箱参考和正文同为灰色 (93,97,101)，候选是近黑 (19,21,23)。操作按钮参考高 30、无边框、灰字 (85,86,90)；候选高 36、带 1px 边框 (221,220,224)、近黑粗字，图标按钮 36 对 30.5，二维码和邀请图标的图形也不同。取消报名一行宽 405.5 对 460，链接参考是灰色 (96,104,111)，候选是近黑。分隔线参考左右各内缩 17（x 671–1204），候选通栏。页脚行标题参考是浅灰 (151,153,155)、宽 178，候选是近黑、宽 159。
   - **Impact**: 卡片从“浮起的柔和卡片加淡灰按钮”变成“描边卡片加描边深色按钮”，页脚行从淡化变成强调。

10. **[About Event] 分隔线位置反了，正文变灰变小，链接强调反了** (`compare/s1-right-column-about.png`, `src/features/event-detail/components/about-event-section.tsx:38`)
    - **Evidence**: 参考是标题在上、分隔线在标题下方 13 处；候选分隔线在标题上方 23 处，标题下没有线。标题约 12px 粗体对 14px。正文参考近黑 (3,7,10)、大写字高 11.5，约 16px；候选灰色 (92,97,104)、字高 11，约 15px。链接参考是灰色 (100,104,108) 加浅色下划线 (227,229,230)，候选是近黑加深色下划线。粗体小标题参考紧接下一行，行距 24.5；候选和下一段隔开 36。段间距 37 对 43.5。
    - **Impact**: 正文整体发灰，链接反而成了最黑的文字，和参考的轻重关系相反。

11. **[Backdrop] 遮罩颜色不同，多了模糊** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
    - **Evidence**: 参考画布从 (243,245,247) 变成 (206,208,209)，封面红从 (217,19,46) 变成 (181,130,133)，反推是约 65% 的浅灰遮罩，页面文字仍然清晰。候选画布变成 (182,184,185)，封面红变成 (163,14,34)，是 25% 的黑色遮罩，并且页面内容被模糊。
    - **Impact**: 参考是把页面冲淡成灰白，候选是把页面压暗并虚化，封面仍是饱和的深红。

12. **[Modal container] 更大、位置更低、多了关闭按钮** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-pass-dialog.tsx:38`)
    - **Evidence**: 参考弹窗 x 586–926、y 142–574，340×432；候选 x 572–940、y 250.5–696，368×445.5。顶边下移 108.5，候选垂直居中，参考偏上。圆角约 24 对约 16。底色 (255,255,255) 对 (249,249,249)。候选右上角多一个 X 关闭图标，x 897–907、y 283.5–293，并为它留了一行高度；参考没有任何关闭按钮。
    - **Impact**: 弹窗落在屏幕中间而不是上半部分，顶部多了一行带 X 的空白。

13. **[QR frame] 虚线框包住了整张票** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-pass-dialog.tsx:55`)
    - **Evidence**: 参考虚线框只包二维码，284×275.5，离弹窗边 28，线宽 2，颜色 (234,229,229)，标题和姓名邮箱在框外。候选虚线框 328×366.5，离弹窗边 20，线宽约 1，颜色 (222,222,222)，把二维码、标题、分隔线、姓名邮箱全包在里面。二维码都是 200×200；二维码到框顶 29.5 对 37.5。
    - **Impact**: 参考是“二维码框加下方票面信息”两段，候选是一个大虚线框，结构不同。

14. **[Ticket details] 标题居中且变小，分隔线和标签样式不同** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-pass-dialog.tsx:66`)
    - **Evidence**: 标题参考左对齐在 x=615，宽 230，约 18px；候选居中在 x 655–857.5，宽 202.5，约 16px。分隔线参考是点状、约 2 粗、从弹窗左边到右边通栏（x 586–926）；候选是 1.5 的虚线，内缩在 x 613–899。标签参考近黑 (10,10,10)，Name 宽 33.5；候选灰色 (92,97,104)，宽 30。值的大写字高 9 对 12，Alex Smith 宽 60.5 对 77.5，约 12px 对 16px。邮箱截断位置因此不同。
    - **Impact**: 票面信息从左对齐的大字变成居中小标题加小字，姓名和邮箱明显偏小。

### Low
1. **[Event cover] 光晕太淡，多了细边** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/event-cover.tsx:18`)
   - **Evidence**: 参考封面 330×330，左侧 2px 处背景被染成 (242,212,215)，下方 2px 处 (239,200,202)，红色光晕向外延伸约 30。候选同位置是 (242,238,241)，光晕几乎看不出；封面 328×328，外加 1px 边框 (230,230,232)。圆角相近。
   - **Impact**: 封面周围少了那圈粉红光晕，边缘更硬。

2. **[Schedule & venue rows] 字号略小，图标块更白** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:48`)
   - **Evidence**: 图标块都是 40×40。填充参考接近画布 (245,244,249)，候选是白色 (255,254,254)。日期块里的 13 参考是灰色常规字重，候选是近黑粗体。主文字高 13.5 对 15、宽 179 对 191，约 14px 粗体对 16px；副文字约 12px 对 14px。图标块到文字间距 14 对 16。两行行距 52 对 58。外链箭头 (92,97,104) 对 (166,170,171)。
   - **Impact**: 两行更紧凑，图标块更跳，并排看才明显。

COUNTS: H=0 M=14 L=2

