## Coverage
- 对比了 `compare/` 下全部 10 张图：`overview-screen-1.png`、`overview-screen-2.png`、`s1-header-left.png`、`s1-header-right.png`、`s1-left-column-top.png`、`s1-left-column-bottom.png`、`s1-right-column-title.png`、`s1-right-column-card.png`、`s1-right-column-about.png`、`s2-modal.png`。
- 用 Pillow 在 `reference/` 和 `rendered/` 的 3024×1890 原图上测量，数值都换算成 CSS px：各元素的内容包围盒、行和列的起止位置、文字最深像素颜色、表面和边框的采样颜色、封面光晕的逐点采样、遮罩下同一位置的颜色变化、QR 虚线框的线段周期。
- 两边一致、没有发现差异的部分：画布颜色 `rgb(243,245,247)`，左栏 x 292–622，右栏 x 654–1220，两栏都从 y 68 开始，封面 330×330 且圆角一致，QR 码 200×200 且位置一致，弹窗宽 340 且左右和顶部位置一致。
- Page layout、Going、Utility links 没有单独的发现。Utility links 只有颜色偏深和整体下移两处差异，根因分别归在 Top navigation 和 Presented by 里。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航整体偏深，品牌标和图标形状不对** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/app/globals.css:10`, `src/features/navigation/site-header.tsx:26`)
   - **Evidence**: 参考图里 Events、Calendars、Discover 的文字和图标、时钟、搜索、铃铛、品牌标都是浅灰，最深像素约 `rgb(152,154,156)`；候选全部是 `rgb(106,111,119)`，来自 `--text-muted: #6b7078`。品牌标参考是 19×19 的细长四角星，候选是 17×17 的粗胖星形。Events 图标参考 16×14，候选 15×11 且轮廓不同；日历和铃铛的图形也不同。时钟文字参考占 x 1178.5–1290.5，候选占 x 1183–1292，窄了 3px。同一个 muted 颜色还让 Featured 标签文字、地点箭头、网站地球图标、X 图标、Contact the Host、Report Event、卡片底栏都比参考深约 45 级，这些不在其他条目里重复计。
   - **Impact**: 导航和页面里所有三级灰色元素都比参考显眼，Create Event 不再比旁边的时钟和导航项突出，品牌标一眼能看出不是同一个图形。

2. **[Presented by] 整块下移 8.5px，描述换行不同，社区名更粗** (`compare/s1-left-column-top.png`, `src/features/community/community-sidebar.tsx:16`, `src/features/community/community-sidebar.tsx:26`, `src/features/community/subscribe-toggle.tsx:16`)
   - **Evidence**: 封面底边两边都在 y 398。社区 logo 参考在 y 426–458，候选在 y 434–466；“Presented by” 小标签参考从 y 425 开始，候选从 y 433.5 开始。这个偏移一直带到左栏底部，Hosted By、Going、底部链接都低了 8–10px。描述第一行参考断在 “Join us” 之后，候选断在 “Join” 之后。社区名参考宽 127px、字重中等，候选宽 130px、明显更粗；箭头参考在 x 471–476，候选在 x 476.5–481.5。订阅按钮都是 30px 圆，但里面的图标图形不同。
   - **Impact**: 封面和社区信息之间的空隙明显变大，左栏下面所有内容都跟着下移，描述三行的断句和参考不一样。

3. **[Registration card] 倒计时强调色偏暗，操作图标不同，卡片描边更重** (`compare/s1-right-column-card.png`, `src/app/globals.css:13`, `src/features/registration/registration-card.tsx:26`, `src/features/registration/ticket-pass-dialog.tsx:26`, `src/features/registration/reminder-dialog.tsx:44`)
   - **Evidence**: 倒计时时间参考是亮橙 `rgb(233,109,35)`，候选是暗棕橙 `rgb(169,75,13)`。倒计时文字高度参考 12.5px、候选 13.5px，胶囊宽度 132.5px 对 135px，位置低 2–3px。二维码按钮、钱包按钮、Invite a Friend 的图标图形都和参考不同：钱包图标候选带深色描边，最深像素 `rgb(31,35,40)`，参考是浅色无描边；Invite 图标参考宽 13px，候选宽 11px。卡片边缘参考没有明显的线，候选有 1px 的 `rgb(229,230,232)` 边框，底部阴影最深处 `rgb(217,219,221)`，参考是 `rgb(231,230,233)`。底栏 “Get Ready for the Event” 两行参考是浅灰 `rgb(151,153,155)`，候选是 `rgb(107,112,120)`，箭头左移 4px。“You’re In” 参考宽 85px，候选宽 81.5px。确认信息一行参考宽 520px，候选宽 526.5px，邮箱更粗。取消报名那行候选比参考浅，`rgb(107,112,120)` 对 `rgb(94,96,100)`。头像低 2px。
   - **Impact**: 卡片上唯一的强调色看起来是棕色而不是橙色，底栏从弱化的提示变成了醒目的一行，卡片轮廓比参考硬，三个操作图标对不上。

4. **[About Event] 标题变大变粗，正文下移 15px 并提前换行** (`compare/s1-right-column-about.png`, `src/features/event/event-about.tsx:6`, `src/features/event/event-about.tsx:10`, `src/app/page.tsx:32`)
   - **Evidence**: “About Event” 标题参考宽 80px、字高 11px、字重中等，候选宽 92px、字高 12.5px、半粗，宽度多 15%；颜色参考 `rgb(90,94,97)`，候选 `rgb(107,112,120)`。标题顶部参考 y 691，候选 y 700。分隔线参考 y 715，候选 y 730。正文第一行参考 y 736，候选 y 751。正文同一行 “We have an exciting talk…” 参考宽 435px，候选宽 445.5px，字高相同，所以是字距更松；结果 “Join us at the Ascenda…” 这行参考断在 “demonstration,” 之后，候选断在 “exciting” 之后。
   - **Impact**: 标题层级比参考重，首屏能看到的正文少了一行左右，段落的断行和参考不同。

5. **[Backdrop] 遮罩太淡，背后页面没有被压暗** (`compare/s2-modal.png`, `compare/overview-screen-2.png`, `src/features/registration/ticket-pass-dialog.tsx:31`)
   - **Evidence**: 画布在遮罩下参考变成 `rgb(206,208,209)`，候选是 `rgb(212,213,215)`，接近。但内容的对比度差很多：封面红参考被冲淡成 `rgb(181,130,133)`，候选仍是 `rgb(189,16,40)`；大标题文字参考变成中灰 `rgb(104,108,109)`，候选仍是近黑 `rgb(17,18,20)`；卡片底栏文字参考 `rgb(165,167,169)`，候选 `rgb(93,98,104)`。源码里遮罩是 13% 的黑色。
   - **Impact**: 参考里背后的页面整体褪成灰色，弹窗是唯一焦点；候选里封面和标题依然鲜艳，和弹窗抢视线。

### Low
1. **[Event cover] 光晕分布略有不同** (`compare/s1-left-column-top.png`, `src/features/event/event-cover.tsx:5`)
   - **Evidence**: 封面下方 6px 处参考 `rgb(243,203,207)`，候选 `rgb(238,211,217)`；下方 32px 处参考 `rgb(242,228,231)`，候选 `rgb(242,235,238)`；上方 6px 处参考 `rgb(243,232,233)`，候选 `rgb(241,226,230)`。尺寸、圆角、图片本身一致。
   - **Impact**: 参考的光晕更往下沉、更红，候选的光晕上下更均匀、略淡。

2. **[Hosted By] X 图标内缩 4px，名字右移 2px** (`compare/s1-left-column-bottom.png`, `src/features/community/host-list.tsx:5`, `src/features/community/host-list.tsx:11`)
   - **Evidence**: X 图标参考在 x 607.5–620.5，候选在 x 603.5–616.5。主持人名字参考从 x 324.5 开始，候选从 x 326.5 开始；“Ted Johansson” 参考宽 110px，候选宽 113px。地球图标到标题的间距参考 31.5px，候选 33px。分隔线参考 `rgb(229,231,233)`，候选 `rgb(225,227,229)`。
   - **Impact**: X 图标没有贴到栏的右边，头像和名字的间距略大。

3. **[Featured badge] 胶囊宽了 14px，文字偏大** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:12`)
   - **Evidence**: 胶囊右边缘参考在 x 843.5，候选在 x 857.5，宽度约 190px 对 204px。“Featured in” 参考宽 66.5px，候选宽 70.5px；“Singapore” 参考宽 62px，候选宽 65.5px。箭头到文字的间距参考 9.5px，候选 12.5px。胶囊填充参考 `rgb(236,238,240)`，候选 `rgb(240,240,244)`，更接近画布。图标参考 19px，候选 18px。
   - **Impact**: 徽章比参考略长，底色更淡，箭头离文字更远。

4. **[Event title] 标题略大略粗** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:21`)
   - **Evidence**: 第一行参考占 x 656.5–1072.5，宽 416px；候选占 x 657–1082，宽 425px。第一行字形高度参考 43.5px，候选 45.5px。笔画候选更粗。行距 55.5px 和断行一致。
   - **Impact**: 标题比参考重一点、宽约 2%。

5. **[Schedule & venue rows] 主文字更粗，NOV 标签偏大** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:28`, `src/features/event/event-header.tsx:32`, `src/features/event/event-header.tsx:47`)
   - **Evidence**: “Wednesday, November 13” 参考宽 191px，候选宽 196px，字重更粗；“ARC 380” 同样更粗。“NOV” 参考宽 17.5px，候选宽 21.5px；月份条底色参考 `rgb(229,229,231)`，候选 `rgb(238,234,238)`。方块边框参考 `rgb(231,227,228)`，候选 `rgb(224,221,224)`。定位图标参考 17×20，候选 15×19。两行文字都低 1px。
   - **Impact**: 日期和地点比参考更抢眼，日历小方块的月份条对比变弱而字变大。

6. **[Modal container] 弹窗高 2.5px，表面不透光** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-dialog.tsx:32`)
   - **Evidence**: 弹窗底边参考在 y 574.5，候选在 y 577，高度 432.5px 对 434.5px。参考弹窗盖在封面上的那部分带一点粉色，`rgb(246,239,239)`，右侧是 `rgb(248,248,248)`，说明表面略微透光；候选整块是 `rgb(248,248,250)`。弹窗正下方的阴影参考 `rgb(154,154,154)`，候选 `rgb(183,184,185)`。
   - **Impact**: 候选弹窗略高，表面是纯色，贴边的阴影比参考浅。

7. **[QR frame] 虚线线段更长更稀** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-dialog.tsx:35`)
   - **Evidence**: 两边线宽都是 2px。参考的线段是 4px 实、2px 空，候选是 6px 实、4px 空。颜色参考 `rgb(233,233,233)`，候选 `rgb(230,230,231)`。框的高度参考 275px，候选 276px。
   - **Impact**: 候选的虚线框看起来更粗疏、更显眼。

8. **[Ticket details] 分隔线以下整体低 2–3.5px** (`compare/s2-modal.png`, `src/features/registration/ticket-pass-dialog.tsx:48`)
   - **Evidence**: 标题参考在 y 468.5–485.5，候选在 y 470–486.5。虚线分隔线参考在 y 501–502.5、颜色更淡，候选在 y 503–505。Name 和 Email 标签参考从 y 520 开始，候选从 y 523.5 开始。姓名和邮箱的值参考从 y 540.5 开始，候选从 y 543 开始。两列的 x 位置和邮箱截断一致。
   - **Impact**: 弹窗下半部分的间距比参考略松，分隔线略重。

COUNTS: H=0 M=5 L=8
