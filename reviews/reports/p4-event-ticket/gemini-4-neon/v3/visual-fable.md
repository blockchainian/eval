## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全屏图，并逐张看过 `compare/` 下全部 10 张对比图：两张 `overview-*`、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 和 numpy 在 3024×1890 原图上测量，脚本在 `.scratch/`，数值都已除以 2 换算成 CSS px：
  - 颜色分段扫描：画布色、封面、卡片、徽章、日期和地点方块、按钮、倒计时胶囊、分隔线、弹窗、QR 外框的边界和填充色。
  - 墨迹包围盒：导航、左栏、右栏、卡片、About、弹窗内每一行文字和图标的 x、y、宽、高和最深像素色。
  - 沿对角线测圆角，在封面外 4、10、20、30 px 取光晕色，测 QR 码黑色像素包围盒。
  - 遮罩：取遮罩下画布色和封面红色，并比较 Hosted By 区域的最大相邻像素梯度来判断是否模糊。
- 两边画布色一致，都是 `#f3f5f7`；左栏宽度一致，都是 330 px；内容区水平居中一致，偏差 2 px 以内。
- 没有运行候选代码，`src/` 只用来定位差异对应的样式行。

## Findings

### High
None.

### Medium
1. **[Page layout] 内容整体下移 37 px，栏间距多 16 px** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:33`)
   - **Evidence**: 封面和 Featured 徽章的顶边，参考在 y=68，候选在 y=105。栏间距参考 32 px，左栏 292–622、右栏 654–1220；候选 48 px，左栏 290–620、右栏 668.5–1221.5。右栏宽度因此从 566 px 变成 553 px，右栏左边缘右移 14 px。
   - **Impact**: 首屏所有内容都比参考低一截，右栏更窄并且离封面更远，首屏底部能看到的内容变少。

2. **[Top navigation] 导航收进居中容器，多了底边线，配色偏深** (`compare/s1-header-left.png`, `src/features/navigation/top-nav.tsx:22`)
   - **Evidence**:
     - 位置：品牌图标参考 x=17–35，候选 x=70–86。Events 起点参考 x=292，与内容左栏对齐，候选 x=130.5，左移 161 px。时钟左边缘 1178.5 对 1105，Create Event 1307.5 对 1228.5，搜索 1408.5 对 1343，铃铛 1441 对 1387。头像右边缘参考距视口右侧 16 px，候选 59 px。
     - 垂直：各项中心线参考 y≈26，候选 y≈32。
     - 多余元素：候选在 y=64 有一条横贯全宽的 1 px 底边线 `#e8e9eb`，参考没有。
     - 颜色：参考的品牌图标和三个导航项都是浅灰 `#989a9c`；候选品牌图标和 Events 是近黑 `#131517`，Calendars、Discover 是 `#5c6168`。时钟参考 `#989a9c`，候选 `#5c6168`。
     - 尺寸：头像参考 24 px，候选 34 px，其中 32 px 图像加 1 px 描边。时钟字高参考 11 px、宽 112 px，候选 9.5 px、宽 100 px。搜索与铃铛间距参考 32.5 px，候选 44 px。
     - 图标：Events 图标参考 16×14 px，候选 15×11 px；Calendars 图标参考带点阵，候选是空白日历。
   - **Impact**: 导航项不再和内容左栏对齐，两端都向中间缩；页面顶部多出一条分隔线；Events 显示成选中态的深色，头像明显更大。

3. **[Event cover] 封面四周的粉色环境光晕基本消失** (`compare/s1-left-column-top.png`, `src/features/event-detail/event-cover.tsx:18`)
   - **Evidence**: 封面下方 4、10、20、30 px 处，参考依次为 `#f1cace`、`#f2cfd4`、`#f2d9dd`、`#f3e2e6`，粉色向外延伸约 40 px；候选依次为 `#f3f1f4`、`#f2f1f4`、`#f2f2f5`、`#f3f3f5`，和画布 `#f3f5f7` 只差 2–4 级。左侧和上方同样。另外候选封面多一圈 1 px 浅色描边 `#eceded`，圆角约 16 px，参考约 14 px。封面尺寸一致，都是 330×330。
   - **Impact**: 参考里封面像在发红光，候选的封面是平贴在画布上的一块红色方块。

4. **[Presented by] 描述字号偏小导致少一行，订阅按钮图标和样式不同** (`compare/s1-left-column-top.png`, `src/features/event-detail/event-sidebar-sections.tsx:59`)
   - **Evidence**:
     - 描述：参考 14 px 字、行距 21 px、排 3 行，候选 12 px 字、行距 20 px、排 2 行。
     - 订阅按钮：参考是 30 px 无边框灰圆，图标是带对勾的人像，颜色 `#585556`；候选是 32 px 圆，带 1 px 边框 `#dddce0`，图标是单独一个对勾，颜色 `#131517`。
     - 社区名：参考宽 127 px，约 16 px 字；候选宽 115.5 px，14 px 字。箭头参考 `#9f9c9d`，候选 `#5d6168`。
     - Logo：参考 32 px，候选 36 px。
     - 网站图标：参考贴左栏左边缘，x=292.5，颜色 `#989a9c`；候选右移到 x=298.5，颜色 `#5c6168`；它与描述的间距参考 15.5 px，候选 23 px。
   - **Impact**: 描述文字更小更密，换行位置变了；订阅按钮看起来是另一个图标；网站图标更深并且没有和上面的文字左对齐。

5. **[Hosted By] 分隔线从标题下方挪到了标题上方，头像偏大、名字偏小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar-sections.tsx:76`)
   - **Evidence**:
     - 分隔线：参考在标题下方 10.5 px 处，y=617.5；候选在标题上方 25 px 处，y=614，标题下方没有线。
     - 标题到第一行主持人的距离：参考 26.5 px，候选 15 px。
     - 头像：参考 24 px，候选 30 px。名字：参考宽 110 px，约 16 px 字；候选宽 100.5 px，14 px 字。行距参考 39 px，候选 42 px。
     - X 图标：参考浅灰 `#999b9d`，右边缘 x=620.5 贴栏边；候选 `#5c6168`，右边缘 x=610.5，向内缩 10 px。
   - **Impact**: 区块的结构读起来不一样：参考是标题带下划线，候选是区块之间用线隔开；头像和名字的大小比例也反了。

6. **[Going] 分隔线位置反了，头像堆叠宽出三分之一，说明文字偏小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar-sections.tsx:127`)
   - **Evidence**:
     - 分隔线：参考在标题下方，y=751.5；候选在标题上方，y=765，标题下方没有线。
     - 头像堆叠：参考 95.5×24.5 px，相邻头像步距约 14 px；候选 128×28 px，步距 20 px。
     - 标题到头像：参考 27.5 px，候选 14 px。
     - 说明文字：参考 14 px 字、宽 223.5 px；候选 12 px 字、宽 197 px。
   - **Impact**: 头像一排明显更大更宽，下面的名单文字却更小，标题下面缺一条线。

7. **[Utility links] 多一条分隔线，文字偏深，Report Event 被挤出视口** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar-sections.tsx:155`)
   - **Evidence**: 参考的两个链接上方没有线，颜色是浅灰 `#97999b`，Contact the Host 在 y=847.5，Report Event 在 y=876。候选在 y=900 多一条 1 px 分隔线 `#e1e3e5`，Contact the Host 在 y=921.5，颜色 `#5c6168`，Report Event 落在 945 px 视口底边以下，截图里看不到。字号一致，宽度 111.5 对 112.5 px。
   - **Impact**: 参考里这两个链接很淡、紧跟在名单下面；候选里只剩一个链接可见，颜色更重，上面还多一条线。

8. **[Featured badge] 胶囊变成白底描边的全圆角样式** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:24`)
   - **Evidence**:
     - 表面：参考是浅灰填充 `#eceef0`、无边框、圆角约 8 px、高 27.5 px、宽约 192 px；候选是白色填充、1 px 边框 `#ececed`、全圆角 16 px、高 32 px、宽 190 px。
     - 图标：参考是约 19 px 的圆角方形，候选是 16 px 圆形。
     - 文字：参考 Featured in 是浅灰 `#919395`，文字整体宽 134 px；候选是 `#5c6168`，宽 124.5 px，12 px 字。箭头参考 `#969899`，候选 `#5c6168`。
   - **Impact**: 参考的徽章是一块不起眼的灰色标签，候选是一颗白色药丸形按钮，更高、更亮、更抢眼。

9. **[Event title] 标题字号小 12.5%，两行变成一行** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:43`)
   - **Evidence**: 参考排两行，Ruby SG November 换行后是 Meetup，大写字母高 36 px，Ruby 一词宽 108 px，行距 55.5 px，约 48 px 字。候选排一行，大写字母高 31.5 px，Ruby 宽 98.5 px，42 px 字。标题块高度参考 98.5 px，候选 40 px。
   - **Impact**: 标题少了一行、明显变小，页面最大的视觉重心变弱，下面的日期和卡片整体上移。

10. **[Registration card] 卡片内文字整体小一号，胶囊和按钮样式不同，底部一行变成深色** (`compare/s1-right-column-card.png`, `src/features/event-detail/registration-card.tsx:205`)
    - **Evidence**:
      - 卡片：参考 566×300 px，无明显边框，下方有约 3 px 的柔和阴影；候选 553×310 px，1 px 边框 `#e6e6e8`，无阴影。填充色一致，都是 `#f8f8fa`。
      - 倒计时胶囊：参考灰底 `#eff1f3`、无边框、高 21 px，文字宽 113 px，数字是亮橙 `#ff7736`；候选白底加 1 px 边框 `#eceded`、高 23 px，文字宽 105.5 px、12 px 字，数字是深橙 `#c85d17`。
      - 标题 You're In：参考宽 85 px，候选 79.5 px。头像参考 40 px，候选 42 px。
      - 确认文案：参考 16 px 字、宽 520 px，邮箱与正文同为灰色 `#5d6165`；候选 14 px 字、宽 473.5 px，邮箱是近黑 `#131517`。
      - 按钮行：按钮高度参考 30 px，候选 36 px；Add to Calendar 宽 146 对 158 px，两个图标按钮宽 27 对 34 px，Invite a Friend 宽 132.5 对 144 px。按钮文字参考灰色 `#55565a`，候选近黑 `#131517`。QR 图标、钱包图标、Invite 图标的图形都不同：参考的 Invite 是弯箭头，候选是三点连线的分享图标；参考的钱包是 18×11.5 px 的浅色小卡片，候选是 19×16 px 的深色描边钱包。
      - 取消报名一行：参考 14 px 字、宽 460 px，链接是灰色 `#60686f`；候选 12 px 字、宽 405.5 px，链接是近黑 `#131517` 并加粗。
      - 底部分隔线：参考两端各内缩约 17 px，x=671.5–1203；候选贯穿卡片全宽。
      - Get Ready for the Event 一行：参考标题和副标题都是浅灰 `#97999b`，标题宽 183 px，约 16 px 字；候选标题是近黑 `#131517`、14 px 字，副标题 `#5c6168`、12 px 字。箭头参考 `#9a9c9e`，候选 `#5c6168`。这一区的高度参考 80 px，候选 67 px。
    - **Impact**: 卡片里的正文和说明都小了一号，按钮却更高更黑；参考里故意压淡的底部一行在候选里成了最醒目的一行，倒计时胶囊也从灰色标签变成白色描边胶囊。

11. **[About Event] 分隔线挪到标题上方，链接变成深色加粗** (`compare/s1-right-column-about.png`, `src/features/event-detail/about-event.tsx:10`)
    - **Evidence**:
      - 分隔线：参考在标题下方 13.5 px，y=715.5；候选在标题上方 28.5 px，y=675，标题下方没有线。
      - 链接 The One Person Framework：参考是灰色 `#64686c`、常规字重，下划线很淡 `#e0e2e4`；候选是近黑 `#131517`、中等字重，下划线 `#a1a1a1`。
      - 正文：大写字母高参考 12.5 px，候选 11.5 px，对应 16 px 和 15 px 字。
      - 间距：小标题到它下面的段落，参考是紧接的 24 px 行距，候选是 38 px，多出 14 px。段落之间参考 45 px，候选 38.5 px。
    - **Impact**: 标题下面缺了那条线；链接在参考里是退后的灰色，在候选里比正文还重；小标题和它的正文被拉开。

12. **[Backdrop] 遮罩更暗，并且把背景页面模糊了** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
    - **Evidence**: 遮罩下的画布色参考 `#ced0d1`，候选 `#b6b8b9`，暗约 24 级。封面红色在参考里被冲淡成 `#b58285`，在候选里只是压暗成 `#a30e22`，仍然饱和。Hosted By 区域的最大相邻像素梯度，参考从 233 降到 96.7，文字依然清晰；候选从 223 降到 9.0，文字完全糊掉。
    - **Impact**: 参考是一层浅色的薄雾，背景内容清晰但褪色；候选是一层深色毛玻璃，背景文字读不出来，封面仍是鲜红色。

13. **[Modal container] 弹窗多了关闭按钮，位置低 115 px，尺寸大 8%** (`compare/s2-modal.png`, `src/features/event-detail/ticket-pass-modal.tsx:32`)
    - **Evidence**:
      - 多余元素：候选右上角有一个关闭叉号，图标在 x=895–905、y=275.5–285.5，它占了一整行，使 QR 外框顶边距弹窗顶边 68 px；参考没有任何关闭按钮，这个距离是 28 px。
      - 位置：参考弹窗 y=142–574.5，中心 y≈358；候选 y=240.5–705.5，中心 y≈473，在视口正中。水平中心一致，都是 x=756。
      - 尺寸：参考 340×432.5 px，候选 368×465 px。
      - 表面：参考填充 `#f8f8f8`，压在封面上的部分透出粉色 `#f6efef`，是半透明的；候选是不透明纯白。圆角参考约 20 px，候选约 16–17 px。
    - **Impact**: 弹窗落在屏幕正中而不是偏上，顶部多一行带叉号的空白，整体更大更白。

14. **[QR frame] QR 码大 10%，外框更宽更矮、边线更细** (`compare/s2-modal.png`, `src/features/event-detail/ticket-pass-modal.tsx:41`)
    - **Evidence**: QR 码参考 200×200 px，候选 220×220 px。外框参考约 284×275.5 px，候选 320×262 px。QR 到外框的上下留白参考 38 px，候选 21 px；左右留白参考 42 px，候选 50 px。虚线边参考 2 px 粗、4 px 实 2 px 空、颜色 `#e7e7e7`；候选 1 px 粗、3 px 实 2 px 空、颜色 `#dedede`。
    - **Impact**: 候选的 QR 码几乎顶到外框上下边，外框是扁的；参考的外框接近正方形，四周留白均匀。

15. **[Ticket details] 活动标题居中且偏小，分隔线内缩，标签变灰，邮箱截断位置不同** (`compare/s2-modal.png`, `src/features/event-detail/ticket-pass-modal.tsx:51`)
    - **Evidence**:
      - 标题：参考左对齐，x=615–845，宽 230 px，约 18 px 字；候选居中，x=655–858，宽 203 px，16 px 字。左边缘相差 40 px。
      - 分隔线：参考 2 px 粗的点线，2 px 实 2 px 空，贯穿弹窗全宽 586–926；候选 1 px 细虚线，两端各内缩 24 px，x=596–916。
      - 标签 Name 和 Email：参考近黑 `#090b0a`，Name 宽 34 px；候选灰色 `#5c6168`，宽 32 px，12 px 字。
      - 值：Alex Smith 参考宽 78 px，约 16 px 字；候选宽 70.5 px，14 px 字。邮箱参考显示到 alexsmith.mobbi 后截断，宽 134 px；候选显示到 alexsmith.mobbin+1 后截断，宽 145 px。
      - 底部留白：参考 21.5 px，候选 28.5 px。
    - **Impact**: 参考是左对齐的票面，分隔线像撕票线一样通到两边；候选的标题居中、整体字更小，分隔线只是一条内缩的细线。

### Low
1. **[Schedule & venue rows] 方块是白底，日期数字加粗变黑，箭头偏深** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:52`)
   - **Evidence**: 两个方块尺寸一致，都是 40 px。方块主体参考透明，只有 1 px 边框 `#e6e8ea`；候选是白色填充加边框 `#ececec`。日期数字 13 参考是灰色 `#5d6165` 常规字重，候选是近黑 `#131517` 半粗体且字更小。外链箭头参考 `#a6aaab`，候选 `#5c6168`。主文字 Wednesday, November 13 参考宽 191 px，候选 187.5 px；主副两行文字块高度参考 35 px，候选 32 px。方块到文字的间距参考 16.5 px，候选 14 px；两行的行距参考 58 px，候选 56 px。
   - **Impact**: 并排看时，候选的两个方块更亮，13 更黑更重，文字略紧。

COUNTS: H=0 M=15 L=1
