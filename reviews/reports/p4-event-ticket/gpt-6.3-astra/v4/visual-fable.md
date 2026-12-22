## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全屏图 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并逐张看过 `compare/` 下全部 10 张对比图：`overview-screen-1`、`overview-screen-2`、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 在原始 3024×1890 像素图上测量，结果全部换算成 CSS px。测量项：画布底色；两栏的左右边界、栏间距和起始 y；导航每个元素的 x 范围、垂直中心和颜色；封面的包围盒、圆角和四周光晕取色；左栏每一行内容的 y 区间和宽度；分割线的 y 位置和横向范围；徽章、日期块、按钮、倒计时胶囊、报名卡片的包围盒、填充色、边框和圆角；标题每个单词的宽度、大写字高和行距；各段文字最深像素的颜色；弹窗遮罩取色并反推叠加色和透明度；弹窗、二维码虚线框、二维码、标题、分割线、Name / Email 标签和值的包围盒与颜色。
- 临时脚本和裁图都在 `.scratch/`。`src/` 只用来定位差异对应的代码行。

## Findings

### High
None.

### Medium
1. **[Page layout] 内容区更宽、栏间距翻倍、整体下移 52px** (`compare/overview-screen-1.png`, `src/app/page.tsx:26`)
   - **Evidence**: 参考内容区 x 292–1220，宽 928；候选 x 266–1246，宽 980。左栏都是 330 宽，但参考从 x=292 开始，候选从 x=266 开始，左移 26px。栏间距参考 32px，候选 60px。右栏参考 654–1220 宽 566，候选 656–1246 宽 590。两栏起始 y 参考都是 68，候选封面 120、徽章 120，下移 52px。画布底色一致，都是 rgb(243,245,247)。连带结果：参考视口内能看到的 Report Event 和 About 正文第 3–5 段，在候选里被挤到 945px 视口以下。
   - **Impact**: 一眼能看出页面上方多了一条空白，两栏之间的空隙明显变大，首屏能看到的内容变少。

2. **[Top navigation] 导航项位置、品牌标记、图标和颜色都不对** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/navigation.tsx:7`)
   - **Evidence**: 参考的 Events / Calendars / Discover 从 x=292 开始，和内容左栏对齐，到 x=572 结束；候选紧贴品牌标记，从 x=81 到 x=375，左移 211px。品牌标记参考 17×17、浅灰 rgb(152,154,156)、x=17.5；候选 27×27、近黑 rgb(19,21,23)、x=28.5。Events 图标参考是票券形，候选是日历；Calendars 图标参考是日历，候选是叠层。导航文字和图标参考是浅灰 rgb(152–155)，候选是深灰 rgb(92,97,104)。时钟参考浅灰 rgb(152,154,156)，候选深灰 rgb(92,97,104)。Create Event 参考是中等字重、rgb(88,90,92)，比时钟深一档；候选是常规字重、rgb(92,97,104)，和时钟同色，层级差消失。整行垂直中心参考 y=26，候选 y=32.5。头像参考 24px，候选 32px。右侧元素间距参考 16.5–17.5px，候选 21.5–30px，所以时钟起点从 x=1178.5 移到 1120.5，搜索图标从 1408.5 移到 1378.5。
   - **Impact**: 参考的导航是一条很淡、和内容对齐的细条；候选的导航贴左、颜色重、图标换了，一眼就不一样。

3. **[Presented by] Logo 放大 37%，订阅按钮图标换了，描述换行不同** (`compare/s1-left-column-top.png`, `src/features/community/community.tsx:18`, `src/features/community/subscription-button.tsx:13`)
   - **Evidence**: Logo 参考 32×32、圆角约 8px，候选 44×44、圆角约 12px，整行高度从 33.5px 变成 44px。订阅按钮参考是直径 30px 的圆，里面是灰色 rgb(88,85,86) 的人形加对勾图标；候选是直径 36px 的圆，里面是近黑 rgb(38,38,38) 的响铃图标。社区名后的箭头参考是浅灰 rgb(159,156,157)，候选是近黑 rgb(19,21,23)。描述文字参考在 "Join us" / "and make" 后换行，行距 21px；候选在 "Join" / "Ruby and" 后换行，行距 23px。地球图标参考 15px、浅灰 rgb(152,154,156)，候选 16px、深灰 rgb(91,96,103)。
   - **Impact**: Logo 和按钮明显变大，按钮图标从“已订阅的人”变成“铃铛”，描述三行的断句也变了。

4. **[Hosted By] 分割线从标题下方移到标题上方，主持人名字变小** (`compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:47`)
   - **Evidence**: 参考的分割线在 Hosted By 标题下方 11px 处，标题上方没有线；候选的分割线在标题上方 20.5px 处，标题下方没有线。头像参考 24px，候选 26px。名字 "Ted Johansson" 参考宽 110px、大写字高 12.5px，约 16px 字号；候选宽 100.5px、字高 11px，约 14px 字号，颜色从 rgb(6,10,13) 变成 rgb(19,21,23)。头像到名字的间距参考 8.5px，候选 10.5px。两行间距参考 38.5px，候选 40px。X 图标参考宽 12px、浅灰 rgb(153,155,157)、右边缘离栏边 2px；候选宽 13.5px、深灰 rgb(92,97,104)、离栏边 8.5px。
   - **Impact**: 区块的结构读起来不同：参考是“标题、线、内容”，候选是“线、标题、内容”；名字也小了一号。

5. **[Going] 分割线位置不对，头像堆叠放大** (`compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:73`)
   - **Evidence**: 参考的分割线在 "37 Going" 标题下方 11px，候选在标题上方 20.5px，标题下方没有线。头像参考直径 24px，相邻头像错开约 14px，6 个头像总宽 95.5px；候选直径 32px，错开约 26px，总宽 162px，宽度多出 70%。
   - **Impact**: 头像一排明显更大更松散，分割线位置和参考相反。

6. **[Featured badge] 灰底圆角矩形变成了白底描边的全圆角胶囊** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:12`)
   - **Evidence**: 参考是无边框的灰底块，填充 rgb(237,239,241)，192×28，圆角约 8px；候选是全圆角胶囊，填充 rgb(249,249,251) 加 1px 描边 rgb(230,231,233)，198×30。图标参考是 18px 的圆角方形，候选是 20px 的圆形。"Featured in" 参考浅灰 rgb(145,147,149)，候选深灰 rgb(92,97,104)；箭头参考 rgb(150,152,153)，候选 rgb(92,97,104)。
   - **Impact**: 徽章的形状和明暗关系都反了：参考比画布暗、方角；候选比画布亮、带描边、全圆。

7. **[Event title] 标题换行位置不同，行距更紧，字更粗** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:19`)
   - **Evidence**: 参考两行是 "Ruby SG November" / "Meetup"，候选是 "Ruby SG" / "November Meetup"。字号一致，大写字高参考 34px、候选 35px。行距参考 55px，候选 51px。候选字更粗，"November" 参考宽 220px，候选 224px。颜色参考 rgb(2,8,13)，候选 rgb(19,21,23)。
   - **Impact**: 页面上最大的文字断句不同，一眼可见。

8. **[Registration card] 卡片表面、尺寸、按钮、倒计时胶囊和底部行都和参考不同** (`compare/s1-right-column-card.png`, `compare/s1-right-column-about.png`, `src/features/registration/registration-card.tsx:37`, `src/components/ui/button.tsx:13`, `src/features/registration/reminder-settings.tsx:33`)
   - **Evidence**: 表面：参考无边框，带约 4px 的柔和阴影，圆角约 12px；候选是 1px 描边 rgb(229,230,232)，没有阴影，圆角约 16px；填充色一致，都是 rgb(248,248,250)。高度参考 300px，候选 329px。内边距参考 19px，候选 25px。头像参考 40px，候选 44px。倒计时胶囊参考是灰底 rgb(239,241,243)、无边框、高 25.5px，数值橙色 rgb(233,109,35)；候选是白底加描边、高 30px，数值偏棕 rgb(200,93,23)。标题参考字高 16px、宽 84.5px、弯撇号；候选字高 17.5px、宽 97.5px、更粗、直撇号。确认信息参考约 16px 字号，整行宽 519.5px，邮箱和前文同色 rgb(93,97,101)、中等字重；候选约 14px，整行宽 473.5px，邮箱是近黑 rgb(19,21,23)。操作按钮参考高 30px、填充 rgb(240,239,242)、文字 rgb(85,86,90)；候选高 36px、填充 rgb(234,234,235)、文字 rgb(38,38,38)。二维码按钮图标参考 13px，候选 16px 且图形不同；钱包图标参考 14×10 的扁平卡片，候选 21×17 带黑色描边；Invite a Friend 图标参考是弯箭头，候选是托盘加向上箭头。取消报名一行参考约 14px、宽 459.5px，链接是浅色细下划线；候选约 13px、宽 437.5px，链接是同色实线下划线加中等字重。底部行：分割线参考左右各缩进约 17px，候选通栏；标题参考是浅灰 rgb(151,153,155)、宽 178px，候选是近黑 rgb(19,21,23)、宽 160px；副文字参考 rgb(152,154,156)，候选 rgb(92,97,104)；箭头参考 rgb(154,156,158)，候选 rgb(92,97,104)；行高参考 81px，候选 74px。
   - **Impact**: 参考是一张带阴影的浮起卡片，底部行是淡出的次要信息；候选是一张描边平面卡片，按钮更大更黑，底部行变成了醒目的黑字。

9. **[About Event] 分割线在标题上方而不是下方，正文变小，小标题过粗** (`compare/s1-right-column-about.png`, `src/features/event/about-event.tsx:5`)
   - **Evidence**: 参考的分割线在 About Event 标题下方 13.5px，标题上方没有线；候选的分割线在标题上方 21.5px，标题下方没有线。正文 "We have an exciting talk…" 参考宽 448px，候选宽 429.5px，约小 4%。段落间距参考 46px，候选 42.5px。小标题 "Build and deploy a Rails 8 app in under 30 mins" 候选明显更粗。正文颜色参考 rgb(2,9,11)，候选 rgb(19,21,23)。
   - **Impact**: 区块结构和参考相反，小标题比参考重很多。

10. **[Backdrop] 遮罩从浅色雾化变成了深色加模糊** (`compare/overview-screen-2.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:20`)
    - **Evidence**: 参考的画布在遮罩下是 rgb(206,208,209)，红色封面被洗成 rgb(181,130,133)，页面标题最深处只有 rgb(102,104,106)，反推叠加层约为 rgb(187,189,190)、不透明度约 65%，背后内容边缘清晰、没有模糊。候选的画布是 rgb(182,184,185)，封面仍是饱和的 rgb(163,13,34)，标题仍近黑 rgb(16,18,19)，对应黑色 25% 叠加，并且背后内容被模糊。
    - **Impact**: 参考里背景页被整体淡化；候选里背景页更暗、封面依旧鲜红、文字发虚，一眼就能看出区别。

11. **[Modal container] 弹窗位置低了 110px，多了一个关闭按钮** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/registration/ticket-pass.tsx:18`)
    - **Evidence**: 参考弹窗 x 586–926、y 142–574.5，尺寸 340×432，水平居中，顶边在 y=142；候选 x 580–932、y 252–694，尺寸 352×442，水平和垂直都居中，顶边低了 110px。候选右上角多了一个 11px 的关闭 X，在 x 900.5–911.5、y 271.5–282，参考没有；为了放它，顶部内边距从 28px 变成 46.5px。表面参考是半透明的灰白 rgb(248,248,248)，盖在封面上的部分透出粉色 rgb(246,239,239)；候选是不透明纯白 rgb(255,255,255)。圆角两边都约 16px。
    - **Impact**: 弹窗出现在屏幕正中而不是偏上，右上角多出一个参考里没有的按钮。

12. **[QR frame] 虚线框缩小 10%，内边距减半** (`compare/s2-modal.png`, `src/features/registration/ticket-pass.tsx:22`)
    - **Evidence**: 虚线框参考 284×276，候选 256×256。二维码参考 200×200，候选 214×214。框到二维码的留白参考左右 42px、上下 38px，候选四边 21px。框到弹窗两侧的距离参考 28px，候选 48px。虚线颜色参考 rgb(231,231,231)，候选 rgb(220,221,221)。
    - **Impact**: 二维码几乎顶满虚线框，框本身又比参考窄，比例关系和参考不同。

13. **[Ticket details] 标题居中而不是靠左，分割线和标签样式不同** (`compare/s2-modal.png`, `src/features/registration/ticket-pass.tsx:32`, `src/components/ui/dialog.tsx:57`)
    - **Evidence**: 标题参考靠左，x 615–845，宽 230px，字高 17px；候选居中，x 655–858，宽 203px，字高 15.5px，约小 12%。分割线参考是 2px 的点线，通到弹窗两边；候选是 1px 的虚线，两侧各缩进 20px。Name / Email 标签参考是近黑 rgb(9,11,10)、"Name" 宽 34px；候选是灰色 rgb(92,97,104)、宽 31.5px。值 "Alex Smith" 参考宽 77.5px、字高 13px，候选宽 69.5px、字高 10.5px，约小 10%。邮箱截断参考显示 "alexsmith.mobbi…"，候选显示 "alexsmith.mobbin+1…"。文字左边距参考 28.5px，候选 20.5px。
    - **Impact**: 标题对齐方式变了，标签从黑色变成灰色，整块文字小了一号。

### Low
1. **[Event cover] 圆角偏大，光晕形状不同** (`compare/s1-left-column-top.png`, `src/app/page.tsx:31`)
   - **Evidence**: 尺寸一致，都是 330×330，填充色一致。圆角参考约 12px，候选约 20px。光晕参考是向下偏移的阴影：下方 8px 处 rgb(242,205,208)，上方 12px 处只有 rgb(243,236,239)，上方 24px 处已回到底色；候选是四周均匀的光圈：下方 8px 处 rgb(240,220,225)，上方 12px 处 rgb(241,222,226)，上方 24px 处仍有 rgb(241,227,231)，左侧 40px 处 rgb(242,234,237) 而参考已是底色。
   - **Impact**: 并排看能发现封面角更圆，红晕向上和两侧铺得更开、下方更淡。

2. **[Utility links] 链接颜色偏深** (`compare/s1-left-column-bottom.png`, `src/features/community/feedback-dialog.tsx:48`)
   - **Evidence**: Contact the Host 参考是浅灰 rgb(151,153,155)，候选是深灰 rgb(92,97,104)，和上方摘要文字同色。文字宽度一致，参考 111.5px，候选 112px。
   - **Impact**: 参考里这两个链接比正文更淡，候选里和正文一样重。

3. **[Schedule & venue rows] 日期数字、主文字和外链箭头偏重** (`compare/s1-right-column-title.png`, `src/features/event/event-overview.tsx:26`)
   - **Evidence**: 日期块都是 40×40。日期数字 "13" 参考是灰色 rgb(93,97,101)，候选是近黑 rgb(19,21,23) 且更粗。日期块填充参考和画布同色，候选偏白 rgb(249,249,251)。主文字 "Wednesday, November 13" 参考宽 191px，候选宽 204px，更粗。外链箭头参考是浅灰 rgb(166,170,171)，候选是近黑 rgb(18,20,22)。日期块到文字的间距参考 16.5px，候选 12.5px。两行间距参考 58px，候选 60px。时间范围一行参考宽 173.5px，候选宽 180.5px。
   - **Impact**: 并排看能发现日期数字、主文字和箭头都比参考黑，文字离图标更近。

COUNTS: H=0 M=13 L=3
