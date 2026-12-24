## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全尺寸截图，并逐张查看了 `compare/` 下的 10 张对比图：`overview-screen-1`、`overview-screen-2`、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 在原图上测量，脚本放在 `.scratch/`，所有数值已换算为 CSS px：画布色；两栏的左右边界、栏间距与起始 y；导航各项的 x 区间、高度与最深色值；封面的外框、圆角与光晕取样；左栏每一行的 y 区间、x 区间与颜色；徽章、日期块、地点块、报名卡、倒计时胶囊、按钮的表面扫描线；标题大写字高与分行；About 正文行距与链接颜色；弹窗的外框、圆角、遮罩取样、二维码与虚线框、标题与 Name / Email 的位置和颜色。
- 16 个组件全部检查。画布色两边都是 `#f3f5f7`，封面两边都是 330×330，报名卡外框两边都是 566×300，这几项一致。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏整体下移 20px，栏间距偏宽** (`compare/overview-screen-1.png`, `src/app/page.tsx:36`)
   - **Evidence**: 参考稿封面顶边 y=68，徽章顶边 y=68；候选稿两者都在 y=88，低 20px。参考稿左栏 x 292–622、右栏 x 654–1220，栏间距 32px，内容总宽 928px；候选稿左栏 x 288–618、右栏 x 658–1224，栏间距 40px，内容总宽 936px。两栏宽度 330px 和 566px 一致，水平居中一致，画布色一致。
   - **Impact**: 导航下方多出一条空白带，整页内容比参考稿低一截，左右两栏各向外偏 4px。

2. **[Top navigation] 导航项贴在品牌标后面，整条配色偏深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/components/site-header.tsx:17`)
   - **Evidence**: 参考稿 Events 图标起点 x=292，和内容左边对齐；候选稿在 x=76.5，偏左 215px，Calendars 和 Discover 跟着左移。品牌标 x 16.5–35.5 变成 25–43。参考稿三项导航、时钟、搜索、铃铛都是 `#989a9c` 浅灰，Create Event 是 `#585a5c`；候选稿 Calendars、Discover、时钟、图标是 `#5c6168`，Events 是 `#121416` 的选中态，Create Event 是 `#131517`，品牌标也从 `#989a9c` 变成 `#5c6168`。头像 24px 变成 32px。时钟起点 1178.5 变成 1141，Create Event 起点 1307.5 变成 1274.5，搜索到铃铛的间距 17px 变成 30px。整行垂直中心 y=26 变成 y=28。
   - **Impact**: 导航从居中内容区上方挪到了左上角，Events 看起来是当前页，右侧一组更黑更大，头部的轻重关系和参考稿不同。

3. **[Presented by] 社区标偏大，订阅按钮图标不对** (`compare/s1-left-column-top.png`, `src/features/community/components/presented-by.tsx:15`, `src/features/community/components/subscribe-button.tsx:43`)
   - **Evidence**: 社区标 32×32 变成 40×40，大 25%。订阅按钮参考稿是 30px 圆形、`#edeaeb` 底、人像加对勾图标 `#585556`；候选稿是 36px 圆形、`#e9e9ea` 底、单个对勾 `#262626`。简介行距 21px 变成 23px。地球图标 `#989a9c` 变成 `#5b6067`。封面到这一行的间距 28px 变成 24px。
   - **Impact**: 这一行比参考稿更重，订阅状态的图标含义看起来不同，简介多占约 4px 高度。

4. **[Hosted By] 分隔线位置反了，头像偏大** (`compare/s1-left-column-bottom.png`, `src/features/event/components/hosted-by.tsx:6`)
   - **Evidence**: 参考稿是标题 y 593.5–607，分隔线在标题下方 y=617.5，然后是主办人行；候选稿分隔线在标题上方 y=622，标题 y 643.5–657，标题下面没有线。头像 24px 变成 32px，大 33%。行距 38.5px 变成 40px。名字起点距头像 8.5px 变成 10.5px。X 图标 `#999b9d` 变成 `#5c6168`，位置从贴右边的 x 607.5–620.5 变成 x 595–609.5，右侧多缩进约 8px。
   - **Impact**: 区块的结构读起来是线在上、标题在下，头像明显更大，X 图标更黑且不贴边。

5. **[Going] 分隔线位置反了，头像堆叠明显更宽** (`compare/s1-left-column-bottom.png`, `src/features/event/components/going-summary.tsx:6`)
   - **Evidence**: 参考稿标题 y 727–741，分隔线在标题下方 y=751.5；候选稿分隔线在标题上方 y=767，标题 y 788.5–802，标题下面没有线。头像 24px 变成 32px。6 个头像的堆叠宽度 95.5px 变成 152px，宽 59%，相邻头像步距约 14px 变成 24px。
   - **Impact**: 头像一排比参考稿大而松散，区块同样变成线在上、标题在下。

6. **[Utility links] 多了一条分隔线，文字偏深，Report Event 被挤出视口** (`compare/s1-left-column-bottom.png`, `src/features/event/components/event-utility-links.tsx:6`)
   - **Evidence**: 参考稿两条链接上方没有线，颜色是 `#97999b` 浅灰，Contact the Host 在 y 847.5–858.5，Report Event 在 y 876–888.5。候选稿在 y=900 多出一条整栏宽分隔线，链接颜色是 `#5c6168`，Contact the Host 在 y 921.5–932.5，Report Event 落在 945px 视口底边之外，截图里看不到。
   - **Impact**: 参考稿里很弱的两条辅助链接变成了一个带分隔线的独立区块，而且首屏只剩一条。

7. **[Featured badge] 胶囊形状和描边不对** (`compare/s1-right-column-title.png`, `src/features/event/components/featured-badge.tsx:11`)
   - **Evidence**: 参考稿是圆角约 6–8px 的矩形块，x 653–845.5，宽 192.5px，高 27.5px，`#eceef0` 底，没有描边，图标是 19px 圆角方形。候选稿是全圆角胶囊，x 658–863，宽 205px，高 28px，`#eeedf1` 底加 1px `#dcdce0` 描边，图标是 17px 圆形。Featured in 文字 `#919395` 变成 `#5c6168`，宽 66.5px 变成 72.5px；Singapore 宽 62px 变成 67px，字号约大一级。箭头 `#969899` 变成 `#5c6168`。
   - **Impact**: 徽章从无边的浅色方角标签变成带边的药丸，更宽更显眼。

8. **[Event title] 字号偏小，两行变一行** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:15`)
   - **Evidence**: 参考稿大写字高 34.5px，约 48px 字号，分两行，第一行 Ruby SG November，第二行 Meetup，行距 55.5px。候选稿大写字高 32px，约 44px 字号，小 8%，整句排成一行，x 660.5–1223.5，几乎顶满 566px 栏宽。
   - **Impact**: 标题块矮了一行，页面最醒目的元素形状不同，下面所有内容的相对位置随之改变。

9. **[Registration card] 卡片表面、字号层级、按钮和底部行都与参考稿不同** (`compare/s1-right-column-card.png`, `src/features/registration/components/registration-card.tsx:21`, `src/features/registration/components/confirmed-registration.tsx:17`, `src/components/ui/button.tsx:13`)
   - **Evidence**:
     - 卡片表面：参考稿没有硬描边，底边有约 3px 的柔和投影，圆角约 12px；候选稿是 1px `#e5e6e8` 描边、无投影、圆角 16px。底色两边都是 `#f8f8fa`。
     - 头像：40px 变成 44px。
     - 倒计时胶囊：参考稿 132×25.5，`#f2f4f5` 灰底无描边，时间色 `#e96d23`；候选稿 145×30，`#ffffff` 白底加 1px 描边，时间色 `#b34f0e`，更暗。
     - 标题 You're In：字高 16.5px、宽 85px 变成字高 15.5px、宽 79.5px，约小一级；参考稿是弯引号，候选稿是直引号。
     - 确认文案：参考稿字高 15.5px、整行宽 520px，约 16px 字号，邮箱和前文同为 `#5d6165` 只是加粗；候选稿字高 14px、整行宽 473.5px，约 14px 字号，邮箱是 `#131517` 黑色。
     - 操作行：按钮高 30px 变成 36px，Add to Calendar 宽 148.5px 变成 160px，两个图标按钮 30px 变成 36px，Invite a Friend 宽 135px 变成 146px；底色 `#f2f2f4` 变成 `#eaeaeb`，文字 `#55565a` 变成 `#262626`。二维码图标、钱包图标、邀请图标的造型都不同，参考稿邀请是弯箭头，候选稿是托盘加上箭头。
     - 取消行：链接 `#60686f` 加浅色下划线，变成 `#131517` 加深色下划线。
     - 底部行：参考稿分隔线左右各缩进约 17px，x 671.5–1203；候选稿通栏 x 658–1224。标题参考稿字高 15.5px、宽 178px、`#97999b` 浅灰；候选稿字高 14px、宽 157.5px、`#131517` 黑色。副标题 `#989a9c` 变成 `#5c6168`，箭头 `#9a9c9e` 变成 `#5c6168`。底部行高 80px 变成 64px。
   - **Impact**: 卡片从浮起的柔和面板变成描边框；正文偏小、按钮偏大偏深；参考稿里刻意弱化的 Get Ready for the Event 一行变成了黑色强调行，卡内的主次关系明显不同。

10. **[About Event] 分隔线位置反了，小标题放大并拆成独立段，链接样式不对** (`compare/s1-right-column-about.png`, `src/features/event/components/about-event.tsx:5`, `src/features/event/components/about-event.tsx:25`, `src/features/event/components/about-event.tsx:43`)
    - **Evidence**: 参考稿标题 y 691–702，分隔线在标题下方 y=715；候选稿分隔线在标题上方 y=649，标题 y 670.5–681.5，标题下面没有线。小标题 Build and deploy a Rails 8 app in under 30 mins 参考稿宽 355px，和正文同字号，紧接下一行正文，行距 24px；候选稿宽 389px，约大一级，和下文隔开 43.5px 成为独立段。正文行距 24px 变成 26px。链接参考稿是 `#616970` 灰色加 `#e0e2e4` 浅下划线，候选稿是 `#131517` 黑色加 `#a1a1a1` 下划线。同字号正文整体偏宽约 5%，同一句 We have an exciting talk… 宽 448.5px 变成 469.5px，分行因此不同：参考稿在 The One Person 后换行，候选稿在 The One 后换行；参考稿第三段第一行到 demonstration, 结束，候选稿在 exciting 后换行。同一原因也让左栏简介从 Join us 后换行变成 Join 后换行。
    - **Impact**: 正文区的节奏更松、小标题更抢眼、链接从弱化灰变成黑色，分行和参考稿对不上。

11. **[Backdrop] 遮罩偏暗并且多了模糊** (`compare/overview-screen-2.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:21`)
    - **Evidence**: 画布色经过遮罩后，参考稿是 `#ced0d1`，候选稿是 `#b6b8b9`，暗约 24 级。参考稿把深色文字提亮到 `#686a6c`，封面红 `#d9132d` 变成发白的 `#b58285`，是一层浅色雾面；候选稿文字保持 `#161719`，封面红变成 `#a30d22`，是黑色压暗。参考稿背后的文字边缘清晰，候选稿背后的内容整体模糊。
    - **Impact**: 参考稿是页面被洗淡，候选稿是页面被压暗加虚化，打开弹窗后的整体观感明显不同。

12. **[Modal container] 多了标题栏和关闭按钮，位置和尺寸不对** (`compare/s2-modal.png`, `src/features/registration/components/ticket-dialog.tsx:37`, `src/components/ui/dialog.tsx:40`)
    - **Evidence**: 参考稿弹窗没有任何标题栏，内容从虚线框直接开始；候选稿顶部多出 Your Ticket 标题，y 260.5–273，以及右上角的关闭 X，x 897.5–906.5。尺寸 340×432.5 变成 352×485，高 12%。位置参考稿 x 586–926、y 142–574.5，靠上；候选稿 x 580–932、y 230.5–715.5，在视口垂直居中，顶边低 88.5px。表面参考稿是略透的近白色，取样 `#f8f8f8`，压在封面上的部分透出 `#f6eff1` 的粉调；候选稿是不透明 `#ffffff`。圆角两边都约 16px。
    - **Impact**: 弹窗多了一层参考稿没有的界面元素，而且更大、更靠下，遮住页面的区域不同。

13. **[QR frame] 二维码和虚线框偏大** (`compare/s2-modal.png`, `src/features/registration/components/ticket-dialog.tsx:40`, `src/features/registration/components/ticket-dialog.tsx:48`)
    - **Evidence**: 二维码 200×200 变成 240×240，大 20%。虚线框 284×275 变成 304×290。框到二维码的留白，参考稿左右 42px、上下 37px；候选稿左右 32px、上方 24.5px。虚线参考稿约 2px 宽、`#e9e9e9`，候选稿 1px 宽、`#dddddd`。
    - **Impact**: 二维码占满了弹窗，四周留白比参考稿少，票面显得更挤。

14. **[Ticket details] 标题居中且偏小，分隔线和 Name / Email 排版不对** (`compare/s2-modal.png`, `src/features/registration/components/ticket-dialog.tsx:51`, `src/features/registration/components/ticket-dialog.tsx:53`)
    - **Evidence**: 活动标题参考稿左对齐，x 615–845，宽 230px；候选稿居中，x 655–858，宽 203px，约小一级。分隔线参考稿是 2px 点线，通栏 x 586–926 贴到弹窗两边；候选稿是 1px 短划线，x 600–912，两边各缩进 20px。Name / Email 标签参考稿是 `#0a0a0a` 黑色，Name 宽 34px；候选稿是 `#5c6168` 灰色，Name 宽 31.5px。值参考稿 Alex Smith 宽 77.5px，约 16px 字号；候选稿宽 69.5px，约 14px 字号。分栏参考稿是两等分，Email 栏起点 x=761，邮箱截断成 alexsmith.mobbi...；候选稿 Email 栏紧跟姓名，起点 x=696，邮箱完整显示到 x=911。
    - **Impact**: 票面信息区从左对齐的两等分栏变成居中标题加不等宽栏，邮箱不再截断，标签的轻重也反了。

### Low
1. **[Event cover] 圆角偏大，光晕偏淡** (`compare/s1-left-column-top.png`, `src/features/event/components/event-cover.tsx:24`, `src/features/event/components/event-cover.tsx:14`)
   - **Evidence**: 圆角约 12px 变成约 16px。封面左边外 10px 处取样，参考稿 `#f1dce1`，候选稿 `#f2e8eb`；底边外 10px 处，参考稿 `#f2cfd4`，候选稿 `#f0e0e4`，粉色光晕强度约为参考稿的一半。尺寸两边都是 330×330。
   - **Impact**: 并排看时封面的角更圆，周围的红色光晕更弱。

2. **[Schedule & venue rows] 图块底色、日期数字和箭头颜色偏差** (`compare/s1-right-column-title.png`, `src/features/event/components/schedule-row.tsx:8`, `src/features/event/components/venue-row.tsx:9`)
   - **Evidence**: 日期块和地点块都是 40×40，尺寸一致。参考稿图块主体透明，描边 `#e7e3e4`；候选稿主体是 `#ffffff` 白底，描边 `#d4d4d4`。日期数字 13 参考稿是 `#5d6165` 灰色、宽 16px，候选稿是 `#131417` 黑色、宽 18.5px。图块到文字的间距 16.5px 变成 12.5px。外链箭头 `#a6aaab` 变成 `#5c6067`。两行的行距 57.5px 变成 60px。
   - **Impact**: 并排看时两个图块更白更实，日期数字更黑，文字离图块更近。

COUNTS: H=0 M=14 L=2
