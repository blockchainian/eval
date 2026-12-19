## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全屏图，以及 `compare/` 下全部 10 张对比图。
- 用 Pillow 和 numpy 在 3024×1890 原图上测量，数值都换算成 CSS px：各组件的墨迹包围盒、行带位置、文字与图标颜色、卡片与按钮与药丸的表面边界、封面色块的尺寸和圆角、弹窗的边界、圆角、阴影梯度和遮罩后的取色。
- 在容差内一致、不计入发现的组件：Page layout，画布同为 `#f3f5f7`，两栏同为 x292–622 和 x654–1220；Event cover，330×330、圆角约 8、光晕取色差在 6 级以内；Event title，两行位置相同，宽度差 1.5px；About Event，各行偏移不超过 1px；Ticket details，标题、点线分隔、标签和值的偏移都不超过 1.5px，截断位置一致。

## Findings

### High
None.

### Medium
1. **[Top navigation] 次级项整体用了更深的灰，层级被拉平** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/header.tsx:23`)
   - **Evidence**: 参考图里 Events、Calendars、Discover 的图标和文字、时钟、搜索和通知图标都是 `#9fa1a3`，只有 Create Event 是 `#606264`；候选图里这些全部是 `#5c6168`，和 Create Event 同色。时钟左缘从 x1178.5 移到 x1183.0，文字宽度从 112 变成 109。Events 图标是带齿孔的票券而不是圆角票券，Calendars 图标是带格点的日历，通知铃铛多了底部铃舌。
   - **Impact**: 导航栏整体明显更重，Create Event 不再比其他项突出。

2. **[Utility links] 链接颜色过深且上移约 3px** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:81`)
   - **Evidence**: Contact the Host 和 Report Event 在参考图里是 `#9d9fa1`，候选图里是 `#5c6168`，和上方 Going 摘要同色。Contact the Host 的行带从 y847.5–860.0 变成 y844.5–855.5，Report Event 从 y876.0–888.5 变成 y872.5–886.0。
   - **Impact**: 这两条本该最弱的链接变得和正文说明一样显眼，并且更贴近上方的 Going 区块。

3. **[Registration card] 底部就绪行、倒计时药丸和操作图标的配色与样式不符** (`compare/s1-right-column-card.png`, `src/app/globals.css:54`, `src/features/event/registration.tsx:37`)
   - **Evidence**: 就绪行的标题 Get Ready for the Event、副标题和右侧箭头在参考图里是 `#9ea0a2`，候选图里是 `#5c6168`。倒计时药丸从 132.5×27 变成 127×26，左缘从 x1069 移到 x1074；药丸内文字宽度从 114 变成 110，Starting in 从 `#656769` 变成 `#5c6168`，倒计时强调色从 `#e0773d` 变成 `#aa4500`。操作行里二维码按钮的图标换成了带扫描框的样式，钱包图标从浅色彩条卡片变成 `#202328` 深色描边卡片，Invite a Friend 的图标从描边转发箭头变成细线弯箭头。取消行里链接下划线从 `#e7e6e9` 变成 `#d7d7d9`。卡片的边界、底色 `#f8f8fa`、头像、标题和四个按钮的位置都在 1px 以内。
   - **Impact**: 卡片底部那一行从弱化的提示变成了醒目的深色文字，倒计时的橙色偏暗偏褐，操作图标一眼能看出不是同一套。

### Low
1. **[Presented by] 箭头和网站图标颜色偏深，订阅图标字形不同** (`compare/s1-left-column-top.png`, `src/features/event/community.tsx:28`)
   - **Evidence**: 社区名后的箭头从 `#a19fa1` 变成 `#5c6168`，笔画更粗。网站地球图标从 `#9b9e9f` 变成 `#5c6168`，字形多了经纬线。订阅按钮的位置和大小一致，图标从 13 宽变成 15 宽，字形是带对勾的人像，和参考图的线条不同。
   - **Impact**: 这一区块里三个小图标都比参考图更抢眼。

2. **[Hosted By] X 图标偏小偏深，主持人名字略宽** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:56`)
   - **Evidence**: X 图标宽度从 14.5 变成 10.5，颜色从 `#9da0a1` 变成 `#5d6269`，右缘从 x620.5 移到 x622.0。Ted Johansson 的文字宽度从 110 变成 112.5。标题、分隔线和头像的位置一致。
   - **Impact**: X 链接看起来更小更黑，名字略微偏宽。

3. **[Going] 头像堆多了一圈白色描边** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:75`)
   - **Evidence**: 参考图里头像之间的分隔环和画布同色，第一个头像左侧没有外环，头像堆是 x291.5–388、高 26.5。候选图里每个头像都有 2px 的 `#ffffff` 环，头像堆变成 x290–388、高 28。
   - **Impact**: 头像堆在浅灰画布上多出一圈亮白边，整体略大。

4. **[Featured badge] 标签和箭头颜色偏深，药丸略窄** (`compare/s1-right-column-title.png`, `src/app/page.tsx:46`)
   - **Evidence**: Featured in 标签和右侧箭头从 `#999b9d` 变成 `#5c6168`。药丸宽度从约 190 变成约 186，右缘从 x844.5 移到 x841.5；地区文字宽度从 62 变成 60.5，箭头左移 2px。
   - **Impact**: 标签和地区名的深浅对比变弱，药丸略短。

5. **[Schedule & venue rows] 外链箭头过深，日期行略宽** (`compare/s1-right-column-title.png`, `src/app/page.tsx:71`)
   - **Evidence**: ARC 380 后的外链箭头从 `#aaaeaf` 变成 `#5c6168`，笔画更粗。日期主文字宽度从 191 变成 193.5。日历和定位方块、其余文字的位置差都在 1.5px 以内。
   - **Impact**: 场地名后的小箭头比参考图明显，日期行略长。

6. **[Backdrop] 遮罩不够白，页面内容透出更多** (`compare/overview-screen-2-ticket-modal.png`, `src/app/globals.css:186`)
   - **Evidence**: 空白画布处两边同为 `#ced0d1`，但遮罩后的封面红从 `#b58285` 变成 `#c36e79`，遮罩后的正文文字从 `#999b9d` 变成 `#838689`。
   - **Impact**: 弹窗后面的封面更红、文字更黑，背景退得不如参考图干净。

7. **[Modal container] 阴影更浅，边缘少一圈深色细线** (`compare/s2-modal.png`, `src/app/globals.css:198`)
   - **Evidence**: 弹窗同为 x586–926、y142–574，圆角一致。底边正下方的阴影在参考图里是 `#969696`，到 30px 外渐变到 `#b8babb`；候选图里是 `#a7a8a9`，8px 外就变成 `#bbbcbd`。参考图在弹窗外缘有一条约 1px 的深色细线，左上角取色 `#a07e7e`，候选图没有。
   - **Impact**: 弹窗的浮起感比参考图弱，边缘轮廓更软。

8. **[QR frame] 二维码是纯黑配纯白底块** (`compare/s2-modal.png`, `src/features/event/registration.tsx:63`)
   - **Evidence**: 虚线框和 200×200 的二维码位置一致。参考图的码点是 `#131517`，底色 `#fafafa` 和弹窗表面融在一起；候选图的码点是 `#000000`，带一块 `#ffffff` 的方形底，在 `#f8f8f8` 的表面上能看出边界。虚线颜色从 `#e9e9e9` 变成 `#e4e4e4`。
   - **Impact**: 二维码对比更硬，周围多出一块隐约可见的白色方块。

COUNTS: H=0 M=3 L=8
