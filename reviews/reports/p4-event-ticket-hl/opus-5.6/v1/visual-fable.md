## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张整屏图，以及 `compare/` 下全部 10 张对比图：两张 overview、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 在原图上测量，数值均为 CSS px，即图像像素 ÷ 2；颜色为 RGB 采样值。
- 测量项：画布色与列边界；顶栏每个元素的包围盒与文字色；封面的位置、尺寸、圆角与四周光晕采样；左栏每一行的纵向位置、宽度、颜色；徽章、标题、日程行、报名卡片、About 各行的包围盒与颜色；弹窗的边界、圆角、底色、阴影、虚线节奏、二维码与文字位置；遮罩下画布、封面、文字的颜色。
- 无差异的组件：Page layout，画布同为 `rgb(243,245,247)`，左栏 x 292–622、右栏 x 654–1220、封面顶 y 68 均一致；Going，偏差都在 2px 内；Ticket details，标题、点状分隔线、Name / Email 的位置与截断都在 1px 内。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航项整体偏深，主次层级被抹平** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/app/globals.css:11`, `src/features/navigation/components/site-header.tsx:41`)
   - **Evidence**: Events / Calendars / Discover 的文字和图标、时钟、搜索、铃铛、品牌标，参考约 `rgb(152,154,156)`，候选约 `rgb(102,107,114)`。Create Event 两边接近，参考 `rgb(88,90,92)`，候选 `rgb(92,97,104)`，所以参考里的深浅两级在候选里几乎变成一级。Events 图标字形不同：参考是 16×14 的圆角票券，候选是 15×11 的缺口票券线框。品牌标右移 2px，x 17–34.5 对 19–37。搜索图标左移 3.5px，x 1408.5 对 1405。Discover 左移 2.5–3px，x 516–572.5 对 513.5–569.5。
   - **Impact**: 顶栏一眼看上去更重，Create Event 不再比其他项突出。

2. **[Registration card] 倒计时强调色、底部行颜色、标题字号与纵向节奏都不一致** (`compare/s1-right-column-card.png`, `src/app/globals.css:15`, `src/features/registration/components/reminder-channel-dialog.tsx:63`, `src/features/registration/components/registration-status-heading.tsx:36`)
   - **Evidence**:
     - 倒计时数字：参考是亮橙 `rgb(250,117,52)`，候选是深棕橙 `rgb(176,74,12)`；胶囊 132×25.5 对 134×26。
     - 底部 Get Ready 行：标题、摘要、箭头在参考里是弱化灰 `rgb(152,154,156)`，候选是 `rgb(102,107,114)`；文字左缘 x 671.5 对 673.5，箭头 x 1192 对 1190。
     - 标题 You're In：宽 85 对 89.5，大约大 5%。
     - 卡片高 300 对 304，y 362–662 对 363–667；内部逐行下移：标题 +2，确认文案 +4，按钮行 +4，y 502–532 对 506–536，取消行 +4，底部分隔线 +4，y 581 对 585。
     - 按钮行图标字形不同：二维码是圆角码点对扫描框；钱包是无描边彩色卡片对深色描边钱包；Invite 是描边分享箭头对细线转发箭头；日历图标也不同。按钮的 x 位置一致。
     - 取消行文字宽 460 对 450，链接下划线低约 3px。
   - **Impact**: 橙色强调明显变暗，底部行从弱化变成正文深度，卡片略高并把下方内容整体推低约 5px。

3. **[About Event] 正文字宽偏大导致可见段落换行不同** (`compare/s1-right-column-about.png`, `src/app/globals.css:37`, `src/features/event/components/event-about.tsx:45`)
   - **Evidence**: 常规字重正文宽约 1.1%：“We have an exciting talk…” 448 对 453，“Ted Johansson is going to…” 544 对 550。参考第四段首行 “Join us at the Ascenda Loyalty Singapore office for an exciting demonstration,” 宽 561，x 654.5–1215.5，刚好放进 566 的栏宽；候选在 “exciting” 后换行，行尾停在 x 1107.5，“demonstration,” 掉到下一行。加粗小标题反而更窄，355 对 348.5。链接下划线离字形 3.5px，参考约 1px。整段比参考低 5.5–6px，标题 y 691 对 696.5，分隔线 y 715 对 720，这是报名卡片变高带来的连带位移。
   - **Impact**: 视口内最后一行短了约 108px，其后文字整体错位一行。

4. **[Modal container] 弹窗下方多出一个可见的关闭按钮** (`compare/s2-modal.png`, `src/features/registration/components/ticket-qr-dialog.tsx:68`)
   - **Evidence**: 候选在弹窗正下方 10–12px 处有一个白色圆形关闭按钮，直径约 44，中心 x≈756，y 583–631，内含深色 × 图标，压在背后的 “Get Ready for the Event” 文字上；参考没有任何关闭控件。按钮外圈约 2px 的深色环是焦点环，不计入。弹窗本体一致：x 586–926，顶 y 142，底 y 574 对 572.5，圆角轮廓相同。弹窗底色在参考里略带透感，靠封面一侧是 `rgb(246,239,239)`，右侧是 `rgb(249,249,249)`；候选是均匀的 `rgb(248,248,248)`。
   - **Impact**: 弹窗多了一块参考里没有的界面元素，并遮住背后卡片的文字。

### Low
1. **[Event cover] 封面上方和左侧的光晕略强** (`compare/s1-left-column-top.png`, `compare/s1-header-left.png`, `src/features/event/components/event-cover.tsx`)
   - **Evidence**: 封面位置、330×330 尺寸、圆角轮廓、底色均一致。上方 14px 处绿通道参考 238、候选 231，上方 8px 处 233 对 226，画布为 245；左侧 8px 处 217 对 214。下方光晕两边相差不超过 5。
   - **Impact**: 候选的粉色光晕向上多漫出一点，贴近顶栏下沿时更明显。

2. **[Presented by] 订阅图标、箭头、地球图标与标签位置有细微差别** (`compare/s1-left-column-top.png`, `src/features/community/components/subscription-toggle.tsx:40`, `src/features/community/components/community-summary.tsx:29`)
   - **Evidence**: 订阅按钮图标字形不同，参考是带对勾的圆润人形，候选是 lucide 的人形加对勾，宽 13 对 15。“Presented by” 标签低 1.5px、宽 73.5 对 76.5。社区名后的箭头右移 2.5px，x 471 对 473.5，颜色更深。地球图标 `rgb(152,154,156)` 对 `rgb(101,106,113)`。简介文字每行窄约 4px，首行 328 对 324，换行一致。
   - **Impact**: 并排看时这一行的图标更重，标签略大略低。

3. **[Hosted By] X 链接图标偏深** (`compare/s1-left-column-bottom.png`, `src/features/event/components/event-hosts.tsx:7`)
   - **Evidence**: X 图标参考 `rgb(153,155,157)`，候选 `rgb(102,107,114)`；标题、分隔线、头像、姓名的位置都在 1.5px 内。
   - **Impact**: X 图标比参考更抢眼。

4. **[Utility links] 两个链接颜色偏深且略低** (`compare/s1-left-column-bottom.png`, `src/features/event/components/contact-host-dialog.tsx:20`, `src/features/event/components/report-event-dialog.tsx:20`)
   - **Evidence**: Contact the Host 与 Report Event 参考 `rgb(152,154,156)`，候选 `rgb(102,107,114)`；纵向低 2px，y 847.5 对 849.5、876 对 877.5；文字窄 2.5–3.5px，111.5 对 108、84 对 81.5。
   - **Impact**: 参考里弱化的三级链接在候选里与正文说明同样深。

5. **[Featured badge] 胶囊更宽，标签与箭头偏深** (`compare/s1-right-column-title.png`, `src/features/event/components/event-heading.tsx:17`, `src/features/event/components/event-heading.tsx:27`)
   - **Evidence**: 胶囊宽约 192 对 202，右缘 x 846 对 856。“Featured in” 参考是浅灰，候选是 `rgb(102,107,114)`。文字约大 5%，“Singapore” 宽 62 对 65。箭头右移 10.5px，x 828.5 对 839，与文字的间距 9.5 对 13，颜色更深。图标右移 1.5px。高度与纵向位置一致。
   - **Impact**: 徽章略长，前缀文字不再比地区名弱那么多。

6. **[Event title] 字形略大、降部更深** (`compare/s1-right-column-title.png`, `src/features/event/components/event-heading.tsx:34`)
   - **Evidence**: 大写高度 34 对 35；“y”“p” 的降部低 2.5px，首行墨迹 y 114–157.5 对 114.5–160，次行 169.5–212.5 对 170–215；墨迹面积多约 2.5%。行宽 415.5 对 416.5，行距 55.5，换行均一致。字色 `rgb(2,8,13)` 对 `rgb(18,20,22)`。
   - **Impact**: 标题看起来稍重、稍高，需并排才能看出。

7. **[Schedule & venue rows] 图块描边、月份标签、定位图标和外链箭头有差别** (`compare/s1-right-column-title.png`, `src/features/event/components/event-heading.tsx:43`, `src/features/event/components/event-heading.tsx:67`, `src/features/event/components/event-heading.tsx:72`)
   - **Evidence**: 两个 40×40 图块位置一致，描边参考约 `rgb(231,227,228)`，候选约 `rgb(217,211,213)`。“NOV” 17.5×6 对 20×7。定位图标 17×20 对 15×18.5。外链箭头 `rgb(166,170,171)` 对 `rgb(102,106,113)`。场地行低 2px，主文字 y 298 对 300，图块 y 295 对 296。
   - **Impact**: 图块边框和箭头更深，定位图标略小。

8. **[Backdrop] 遮罩下的封面更饱和** (`compare/overview-screen-2-ticket-modal.png`, `src/app/globals.css:8`)
   - **Evidence**: 遮罩下画布一致，`rgb(206,208,209)` 对 `rgb(205,208,210)`，两边都没有模糊。封面红色区域参考 `rgb(181,130,133)`，候选 `rgb(196,122,133)`。
   - **Impact**: 候选里弹窗背后的封面偏红，参考更灰粉。

9. **[QR frame] 虚线节奏更粗疏** (`compare/s2-modal.png`, `src/features/registration/components/ticket-qr-dialog.tsx:40`)
   - **Evidence**: 外框位置、284×276 尺寸、2px 线宽、200×200 二维码都一致。虚线参考是 4 实 2 空，候选约 5.5–6 实 4 空；颜色 `rgb(231,231,231)` 对 `rgb(229,229,229)`。
   - **Impact**: 候选的虚线段更长更稀，参考更接近细密的短划线。

COUNTS: H=0 M=4 L=9
