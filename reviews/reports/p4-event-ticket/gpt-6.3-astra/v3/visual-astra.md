## Coverage
- 对比了 `reference/` 和 `rendered/` 中的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，核对了 `compare/` 的两张总览、七张详情页局部图和一张弹窗局部图。另从第二屏原图裁出完整票面底部，核对字段和省略位置。
- 两屏均为 1512 × 945 视口，原图 3024 × 1890。以下按参考图 → 候选图列出，长度和坐标均为 CSS px。量取了边界、间距、文字可见范围、换行、圆角轮廓及虚线，采样了背景、文字、控件、光晕和蒙层。圆角和文字颜色为近似值。
- 已扣除上游布局造成的连带位移，未计时钟、倒计时数值和视口外内容。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏整体下移，栏间距加宽** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:23`)
   - **Evidence**: 两栏起点均从 y=68 移到 104。内容居中，宽度从 928 增到 960。左栏宽 330，起点 x=292 → 276。栏间距 32 → 56，右栏起点 x=654 → 662，宽 566 → 574。
   - **Impact**: 导航下方多出 36 的留白，封面与活动信息离得更远，首屏能看到的内容减少。

2. **[Top navigation] 两端向内收，导航项更深更大** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/header.tsx:27`, `src/components/ui/button.tsx:16`)
   - **Evidence**: 导航中心线 y≈26 → 32。星标中心 x≈26 → 142，宽约 18 → 25。Events、Calendars、Discover 左缘 x≈292、381、492 → 183、277、394。时钟和 Create Event 左缘 x≈1179、1308 → 1031、1171，搜索和铃铛中心 x≈1416、1448 → 1293、1333。头像直径 24 → 30，右侧留白 16 → 120。星标和 Events 从浅灰变黑，其余导航图文从约 #A1A2A4 加深至 #525252 或 #5C6168。日历改为方角点阵，铃铛轮廓也更重。
   - **Impact**: 品牌紧挨左侧菜单，Events 呈现强选中态，右侧工具组整体远离屏幕边缘。

3. **[Presented by] 社区标志放大，订阅图标换成铃铛** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:18`, `src/features/event/controls.tsx:46`)
   - **Evidence**: 标志从 32 × 32 增到 44 × 44，细节更模糊。标签和名称距栏左缘约 45 → 57，名称更宽，浅灰箭头变成近黑色。右侧圆形控件直径约 30 → 36，人物勾选图案换成响铃。简介行距约 21 → 23，前两行分别提前在 Join 和 and 后换行。网站图标距末行约 16 → 22.5，颜色从约 #A0A2A4 加深到 #5C6168。
   - **Impact**: 社区信息占用更多高度，右侧按钮看起来像通知开关。

4. **[Hosted By] 分隔线移到标题上方，头像大于原图** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:6`, `src/features/event/community.tsx:34`)
   - **Evidence**: 分隔线从标题下方约 11 移到标题上方约 21。头像直径 24 → 28，姓名起点距栏左缘约 32 → 38，同一首行姓名宽约 110 → 101。两行头像间的空隙 14 → 10。X 图标距右缘约 2 → 8.5，浅灰变为 #5C6168。
   - **Impact**: 标题和名单之间少了横线，头像更突出，姓名显得更小。

5. **[Going] 头像重叠减少，整排明显拉长** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:53`)
   - **Evidence**: 该组分隔线也从标题下方移到上方。标题底到头像顶约 28 → 18。六个头像直径 24 → 32，中心间距约 14 → 24，整排宽 95 → 152。头像下方到摘要的空隙约 13 → 16.5，摘要宽约 223 → 230。
   - **Impact**: 头像从紧凑的小叠图变成一排大图，整排宽了约六成，摘要与头像更疏离。

6. **[Event title] 两行标题挤成一行** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:21`)
   - **Evidence**: 原图在 November 后换行，Meetup 独占第二行。候选图字距更紧、笔画更粗，前面三个词的可见宽度约 415 → 396，整个标题的可见高度约 98.5 → 43。
   - **Impact**: 标题几乎铺满右栏宽度，日程紧跟在单行标题下方。

7. **[Schedule & venue rows] 次级文字放大，日历对比度增强** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:5`, `src/features/event/details.tsx:24`)
   - **Evidence**: 两个 40 × 40 图块到文字的间距 16 → 12，图块间距 18 → 20。日期文字宽约 191 → 204，时间宽约 174 → 206，城市名宽约 65 → 75。日历月份和日号由灰变近黑，日号字形高约 11.5 → 14。图块底色变白，描边加深，定位针轮廓更尖，外链箭头从约 #A6AAAB 加深到 #5C6168。
   - **Impact**: 时间和城市名接近主行的字号，日期数字与外链箭头也更抢眼。

8. **[Registration card] 卡片增高，按钮和页脚更醒目** (`compare/s1-right-column-card.png`, `compare/overview-screen-1-event-detail.png`, `src/features/event/registration.tsx:33`, `src/features/event/controls.tsx:148`, `src/features/event/ticket.tsx:12`)
   - **Evidence**: 场地块到卡片约 27 → 36。卡高 300 → 339，圆角约 12 → 20，底部软阴影变成清晰描边。内容内缩 19 → 25，头像直径 40 → 44。倒计时从顶部对齐变为垂直居中，约 132 × 26 → 140 × 32，底色 #EFF1F3 → #FCF1E3，数字从亮橙转为深棕橙。标题宽约 85 → 98，确认行宽约 520 → 474，邮箱变为近黑。按钮高 30 → 36，日历和邀请按钮宽约 149、135 → 161、147，底色和图文都更深。扫码框换成二维码，钱包图标变大并加黑边，弯箭头换成向上分享图标。取消行距按钮约 17 → 25，文字宽约 460 → 435，下划线加深。页脚分隔线从两侧内缩约 17 变成通栏，标题宽约 178 → 160，浅灰标题变为 #131517，副文和箭头也变深。
   - **Impact**: 操作区更高、更醒目，页脚从淡化提示变成醒目的独立入口。

9. **[About Event] 横线位置与正文分段改变** (`compare/s1-right-column-about.png`, `src/features/event/details.tsx:50`)
   - **Evidence**: 卡底到标题约 29 → 54，横线从标题下方约 14 移到上方约 21。标题到首行约 35 → 25。正文偏细，第二段首行宽约 448 → 468，前几段起行间距约 44 → 42。粗体小标题宽约 355 → 369，与下一行正文的起行间距约 24 → 41。链接由灰字浅线变成与正文同色的近黑字和深色下划线。
   - **Impact**: 小标题与讲者介绍之间多出一段空白，链接的深色下划线更显眼。

10. **[Backdrop] 蒙层更暗，背景明显变模糊** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 两张详情页空白处都是 #F3F5F7，弹窗打开后同一点分别为 #CED0D1 和 #B6B8B9。封面红色区域在蒙层下分别为 #B58285 和 #A30E22。取 y=170 的封面左缘，明暗过渡从约 1 扩到约 8，候选图使用 25% 黑色蒙层和 2 的模糊半径。
   - **Impact**: 原图底页泛灰、文字边缘清晰，候选图的红色仍很浓，背景文字和图案失焦。

11. **[Modal container] 弹窗下移并多出关闭按钮** (`compare/overview-screen-2-ticket-modal.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/event/ticket.tsx:16`)
   - **Evidence**: 两者水平中心均为 x=756。顶边 y=142 → 252.5，尺寸 340 × 432.5 → 352 × 441，圆角约 16 → 24。原图表面略透出底页色彩，顶部中央约 #F6F6F6，候选图为纯白 #FFFFFF。下方阴影更短，距底边 70 处相对各自空白背景的绿色通道差约 11 → 1。候选图右上角多出一个黑色 ×。
   - **Impact**: 票面从屏幕偏上移到正中，白色面板和关闭按钮更显眼。

12. **[QR frame] 虚线框缩成正方形，码图留白减少** (`compare/s2-modal.png`, `src/features/event/ticket.tsx:25`)
   - **Evidence**: 框距弹窗上缘 28 → 44，左右边距 28 → 52。外框 284 × 276 → 248 × 248，虚线厚 2 → 1，单段约 4 → 3，颜色约 #E8E8E8 → #DEDEDE。码图 200 × 200 → 206 × 206，深灰黑变为纯黑。从框外缘到码图的横向留白 42 → 21，纵向留白 38 → 21。
   - **Impact**: 二维码占框比例明显增大，外框与票面两侧的距离也更大。

13. **[Ticket details] 标题改为居中，字段缩小且截断位置不同** (`compare/s2-modal.png`, `compare/overview-screen-2-ticket-modal.png`, `src/features/event/ticket.tsx:29`)
   - **Evidence**: 标题从跟随二维码框左缘改为居中，距弹窗左缘约 29 → 74.5，文字宽约 230 → 204。标题下的通栏点状线变为左右各缩进 24 的虚线，线厚 2 → 1。Name 和 Email 列起点距左缘约 29、175 → 25、185。标签从近黑变成 #5C6168，姓名值宽约 78 → 70，字形高约 13 → 11。邮箱在省略号前多露出两个字符，字段底部留白约 22 → 29。
   - **Impact**: 标题与两列信息失去共同左边线，姓名和邮箱在票面上显得更小。

### Low
1. **[Event cover] 圆角更大，底部红色光晕变淡** (`compare/s1-left-column-top.png`, `src/app/page.tsx:27`, `src/app/page.tsx:37`)
   - **Evidence**: 封面均为 330 × 330，圆角约 12 → 20。底边正中向下 10 处从 #F2CFD4 变为 #F2EAED，左边中点向外 10 处从 #F1DCE1 变为 #F2EAED。白色图案和字边略软。
   - **Impact**: 封面四角更圆，原图下沿明显的粉红光晕只剩淡淡一圈。

2. **[Utility links] 联系链接颜色偏深** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:14`, `src/features/event/community.tsx:63`)
   - **Evidence**: Contact the Host 可见部分从约 #9FA2A4 变为 #5C6168，与摘要的灰度接近。原图两条链接均可见，候选图在视口底边只露出第一条的上部，未把前面各项造成的位移另计。
   - **Impact**: 联系链接与上方摘要之间的视觉层次减弱。

3. **[Featured badge] 徽章和地区图标更圆，辅助文字偏深** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:14`)
   - **Evidence**: 徽章宽约 192 → 197，圆角约 8 → 14，底色 #ECEEF0 → #E7E9EB。地区图标由 18 的圆角方块变成直径 20 的圆形。Featured in 从约 #999C9D 加深至 #5C6168，箭头从浅灰变成近黑，地区名宽约 62 → 64。
   - **Impact**: 徽章呈胶囊形，地区名与前缀的明暗差减小。

COUNTS: H=0 M=13 L=3
