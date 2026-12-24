## Coverage
- 对照了 `reference/` 和 `rendered/` 中的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并检查了 `compare/` 下的两张总览和八张原尺寸局部图，覆盖全部 16 个组件。
- 在 3024×1890 原图上量取边界、间距、文字墨迹、换行、圆角、虚线和阴影，采样底色、文字及遮罩前后的颜色。下文均按参考图 → 候选图排列，尺寸和坐标以 1512×945 视口的 CSS px 表示，字宽、字高指可见墨迹。颜色取代表色，坐标原点在左上角。
- 整列和标题换行引起的位移只记在起因处。忽略时钟、倒计时等数据内容、视口外内容、抗锯齿及不足约 2 px 的细微偏差。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏起点偏低，栏间距过宽** (`compare/overview-screen-1.png`, `src/app/page.tsx:22`)
   - **Evidence**: 画布均为 `#f3f5f7`，内容都以 x=756 居中。左右边界从 292–1220 变为 280–1232，总宽 928 → 952。左栏均宽 330，栏间距 32 → 48，右栏宽 566 → 574。封面和徽章顶部均从 y=68 移到 96。
   - **Impact**: 主体下移 28，封面更靠左，两栏之间的空白增加了一半。
2. **[Top navigation] 导航项挤向左端，右侧控件更分散** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/top-navigation.tsx:18`)
   - **Evidence**: 导航中线 y=26 → 32，星标中心 x=26 → 40，宽约 19 → 16.5。三个入口图标的起点依次从 x≈292、381、492 改为 87、188、312，票形图标也更扁。时钟和 Create Event 左缘分别从 1179、1308 移到 1121、1261。搜索与铃铛中心距 32 → 44，头像直径 24 → 32，右边距 16 → 24。原来约 `#a3a5a6` 的导航文字中，Events 变为 `#131517`，其余两项和时钟变为 `#5c6168`，右边的操作文字和图标也明显加深。
   - **Impact**: Events 不再与封面左缘对齐，且像单独选中的入口，整排比参考图抢眼。
3. **[Event cover] 封面周围的红色光晕几乎消失** (`compare/s1-left-column-top.png`, `src/features/event/event-cover.tsx:9`)
   - **Evidence**: 同为 330 的方形外框，圆角约 12 → 16，候选图多了一圈浅色细边。相对外框左侧中段向外 12 处为 `#f4dee3` → `#f2eff1`，底边中心向下 10 处为 `#f2cfd4` → `#f2edf0`。
   - **Impact**: 参考图底边和两侧可见明显粉红晕染，候选图边缘接近灰白画布。
4. **[Presented by] 订阅图标换成文字长按钮，标志大于原图** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event/presented-by.tsx:11`, `src/features/event/subscribe-toggle.tsx:33`)
   - **Evidence**: 右侧约 30 的圆形人像勾选按钮变为 89×32 的 Subscribed 胶囊。社群标志从 32 放大到 40，细节变糊。小标签和名称距栏左缘 45 → 53，名称宽 127 → 115.5，右箭头更深。简介行距 21 → 23，前两行末尾的 us、make 各移至下一行。末行到地球图标的净空约 16 → 22，图标由约 `#a0a2a4` 变为 `#5c6168`。
   - **Impact**: 订阅状态占用更多横向空间，简介排得更松，网站入口也更显眼。
5. **[Hosted By] 分隔线移到标题上方，头像放大、姓名缩小** (`compare/s1-left-column-bottom.png`, `src/features/event/hosted-by.tsx:6`)
   - **Evidence**: 原线在标题下约 11，候选线在标题上约 25。地球图标下缘到标题的距离约 32 → 58。头像直径 24 → 28，姓名距栏左缘 32.5 → 40.5，首行姓名宽 110 → 100.5，笔画变细。两行中心距 38 → 40，X 图标由约 `#a1a3a5` 加深至 `#5c6168`。
   - **Impact**: 标题与上一段隔得更远，主持人头像和 X 图标相对姓名更醒目。
6. **[Going] 头像重叠减少，整组明显变宽** (`compare/s1-left-column-bottom.png`, `src/features/event/going-guests.tsx:8`)
   - **Evidence**: 分隔线从标题下约 11 移到标题上约 25。末位主持人头像底部到本段标题的距离约 31 → 52。六张头像直径 24 → 32，中心距约 14 → 24，整组宽 95 → 152。摘要宽约 224 → 230，颜色从约 `#676b6e` 变为 `#131517`。
   - **Impact**: 头像组从不足三分之一栏扩到接近半栏，摘要也从灰色辅助文字变成深色正文。
7. **[Event title] 主标题缩成一行** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:21`)
   - **Evidence**: 参考图在 November 后换行，Meetup 独占第二行。相同的 Ruby SG November 宽约 416 → 325，November 字高约 35 → 27。整个标题的可见高度从约 99 降至 34，标题下缘至日历块的净空约 25 → 18。
   - **Impact**: 标题的视觉分量减小，日程、报名卡和正文整体上提。
8. **[Registration card] 操作按钮加大，底栏缩短且对比度过高** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:29`, `src/features/registration/reminder-dialog.tsx:63`, `src/components/ui/button.tsx:20`)
   - **Evidence**: 卡高约 301 → 283，圆角约 12 → 16，底部阴影换成细描边。头像内缩约 19 → 17，倒计时从与头像顶边齐平变成下沉 8 后居中，橙色从约 `#e07740` 变为 `#b05010`。确认标题宽 85 → 96，确认行宽 520 → 473，邮箱从粗灰字变成近黑色。四个按钮高 30 → 36，日历和邀请按钮宽约 149、135 → 160、146，底色约 `#f0eff2` → `#eaeaeb`，文字约 `#606264` → `#262626`。扫码框换成二维码图案，钱包增加深色外框，邀请弯箭头换成向上分享图标。取消链接和下划线变为近黑色。底栏分隔线从左右各内缩 17 改为通栏，底栏高约 80 → 61，两行字宽约 178、221 → 158、194。原本约 `#a4a6a7` 的底栏改用 `#131517` 标题和 `#5c6168` 副文及箭头。
   - **Impact**: 确认信息变小，操作区更重，原本淡出的准备事项变成醒目的独立一栏。
9. **[About Event] 标题分隔线位置颠倒，段落和链接样式改变** (`compare/s1-right-column-about.png`, `compare/s1-right-column-card.png`, `src/features/event/about-event.tsx:7`)
   - **Evidence**: 分隔线从标题下约 14 移到上方约 25。标题到问候语的起笔间距约 47 → 34，问候语到下一段约 44 → 38。正文笔画较细，同一句介绍宽 448 → 470，加粗小标题宽 355 → 364，小标题到下一行间距 24 → 38，连续正文行距 24 → 26。链接和下划线由约 `#6d7378`、`#e3e5e6` 变为 `#131517`。末段首行在 exciting 后换行，参考图还容得下 demonstration。
   - **Impact**: 小标题和解释文字被拉开，链接下划线更重，段落换行也不同。
10. **[Backdrop] 遮罩更暗，背景模糊且封面仍呈深红色** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
    - **Evidence**: 同一空白点 (30, 250) 从初始的 `#f3f5f7` 分别变为 `#ced0d1` 和 `#b6b8b9`。封面 (500, 200) 从接近相同的红色分别变为灰粉色 `#b58285` 和深红色 `#a30d22`。在 y=160 横扫封面左边缘，绿色通道完成约 10%–90% 过渡的宽度从不足 1 增至约 5。
    - **Impact**: 参考图仍能看清底页的字形和边缘，候选图的文字明显模糊，红色封面却更抢眼。
11. **[Modal container] 弹窗下移约 115，顶部多了关闭按钮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/registration/ticket-dialog.tsx:36`)
    - **Evidence**: 水平中心均为 x=756，顶部 y=142 → 249.5，尺寸 340×432.5 → 352×447，中心 y≈358 → 473。右上新增 × 和一行留白，窗顶到虚线框从 28 增至 60。原表面约 `#f8f8f8`，左缘透出淡粉色，候选图为纯白 `#ffffff`。在 y=292、右缘外 5 处，阴影相对各自空白背景的红通道降幅约 13 → 6。
    - **Impact**: 票面从视口中上部落到正中，上方多出一排控制区，侧边阴影变浅。
12. **[QR frame] 二维码放大，虚线框和留白缩小** (`compare/s2-modal.png`, `src/features/registration/ticket-dialog.tsx:46`)
    - **Evidence**: 虚线框 284×276 → 258×258，距弹窗两侧 28 → 47。码图 200×200 → 224×224，框外缘到码图的水平、垂直距离分别由 42、38 变为 17、17。虚线由约 `#e7e7e7` 变为 `#dcdddd`，线段更细短，码色从约 `#131517` 变为纯黑。
    - **Impact**: 码图几乎填满方框，参考图宽松的内边距变成较宽的框外留白。
13. **[Ticket details] 活动名改为居中，信息栏缩字并改变截断位置** (`compare/s2-modal.png`, `src/features/registration/ticket-dialog.tsx:56`)
    - **Evidence**: 活动名从与框左缘对齐改为居中，相对窗左缘约 29 → 70.5，字宽 230 → 212。通栏浅色点线换成左右各缩进 20、宽 312 的短划线。Name 和 Email 两列相对窗左缘约 28、174 → 20、184。标签从约 `#151515` 变为 `#525252`，姓名宽 77.5 → 69.5，值的字高 13 → 11。邮箱在省略号前多显示了 n+1。
    - **Impact**: 活动名不再与姓名左对齐，个人信息更小，邮箱截断更晚。

### Low
1. **[Utility links] 联系入口颜色加深，段前留白稍大** (`compare/s1-left-column-bottom.png`, `src/features/event-feedback/contact-host-dialog.tsx:18`)
   - **Evidence**: Contact the Host 从约 `#a3a5a6` 变为 `#5c6168`，与来宾摘要之间的净空约 29 → 34.5。
   - **Impact**: 联系入口更突出，与摘要隔得稍远。
2. **[Featured badge] 圆角底块变为带边框的胶囊** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:13`)
   - **Evidence**: 外框同高 28，浅灰底 `#eceef0` 改为近白底 `#f8f8fa` 加 `#e5e6e8` 描边，两端变成半圆。18×18 的圆角方图标变成圆形。前缀与箭头由浅灰加深，前缀约 `#9d9fa0` → `#5c6168`，Singapore 字宽 62 → 58。
   - **Impact**: 徽章轮廓更清楚，地区名与前缀的明暗反差减弱。
3. **[Schedule & venue rows] 图块改为白底，文字更靠近图块** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:26`)
   - **Evidence**: 两个 40×40 的图块从接近画布的浅灰底变为白底，日期数字由灰变黑，月份宽约 17.5 → 21，定位针宽 17 → 15。图块到文字约 16 → 12，两块顶部间距 58 → 60。日期笔画略细，日期和时间行宽分别约 191、174 → 202、181，外链箭头从约 `#afb1b3` 加深至 `#5c6168`。
   - **Impact**: 图块和箭头更显眼，两行文字与图标排得更紧。

COUNTS: H=0 M=13 L=3
