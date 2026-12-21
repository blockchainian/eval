## Coverage
- 对比了 `compare/` 下全部 10 张图：两张 overview、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 直接在 `reference/` 和 `rendered/` 的 3024×1890 原图上测量，数值都换算成 CSS px：画布色、封面外框和光晕取色、页头各元素的横向分段、左右两栏每一行文字的 y 和 x 范围、分隔线位置、卡片和徽章的边界与填充色、标题和正文的行高与行宽、弹窗外框、二维码尺寸、遮罩取色、各处文字的最深色值。
- 画布色两边一致，都是 `#F3F5F7`。封面外框两边都是 330×330。
- 脚本在 `.scratch/m.py`、`m2.py`、`m3.py`、`m4.py`。

## Findings

### High
None.

### Medium
1. **[Page layout] 内容整体下移 30px，栏间距和栏位置不对** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:39`)
   - **Evidence**: 封面顶边 y 从 68 变成 98，右栏徽章顶边从 68 变成 97。栏间距从 32px（622→654）变成 48px（610→658）。左栏 x 从 292 变成 280，右栏 x 从 654 变成 658，右栏宽从 567 变成 574。源码是 `md:pt-10` 加 `lg:gap-x-12`。
   - **Impact**: 页头下面多出一截空白，两栏之间更松，首屏能看到的内容少一截。

2. **[Top navigation] 导航项位置、配色和分隔线都不一样** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/components/site-header.tsx:24`)
   - **Evidence**: 原图品牌图标贴左边，x 17.5，候选在 x 65.5。原图 Events / Calendars / Discover 从 x 292 开始，跟内容栏左边对齐，候选紧挨品牌图标从 x 126.5 开始，差 166px。右侧一组的右边界从 1494 变成 1454。原图三个导航项都是浅灰 `#9B9A9D`，候选 Events 是高亮的 `#131517`，Calendars、Discover 和时钟是 `#5C6168`，原图时钟是 `#989A9C`。Events 和 Calendars 的图标字形不同。候选在 y 56 多了一条 `#E1E3E5` 的底边线，原图没有。头像直径从约 22–24 变成约 26–28，搜索和铃铛的间距从 32.5 变成 40。
   - **Impact**: 页头看起来是另一种布局：导航挤在左上角，有一项被高亮，下面还多一条线。

3. **[Presented by] 订阅控件形态不对，社区名被截断** (`compare/s1-left-column-top.png`, `src/features/community/components/subscribe-toggle.tsx:35`, `src/features/community/components/presented-by-card.tsx:21`)
   - **Evidence**: 原图右侧是一个直径约 30px 的圆形图标按钮，候选是约 124×32 的文字胶囊 "✓ Subscribed"。社区名原图完整显示 "RubySG Meetups"，候选截成 "RubySG Meet…"。Logo 从 32px 变成 44px。描述文字换行位置不同，原图第一行到 "Join us" 结束，候选到 "Join" 结束，行距从 21 变成 23。地球图标从 15px 变成 17px，颜色从 `#989A9C` 变成 `#5C6168`，往右缩进约 7px，和描述的间距从 15.5 变成 25。
   - **Impact**: 这一行一眼就能看出不同：名字没显示全，右边多了一个大按钮。

4. **[Hosted By] 标题变成深色粗体，分隔线从标题下移到标题上** (`compare/s1-left-column-bottom.png`, `src/features/event/components/hosted-by.tsx:12`)
   - **Evidence**: 标题颜色从 `#5D6165` 变成 `#131517`，字重从 medium 变成 semibold。原图分隔线在标题下方 11px，候选标题下方没有线，线挪到标题上方 21px。主持人姓名字号从 16px 变成 15px，"Ted Johansson" 宽度从 110.5 变成 108，行距从 38.5 变成 40。X 图标颜色从 `#999B9D` 变成 `#5C6168`，离栏右边多缩进约 9px。
   - **Impact**: 标题的层级从弱变强，线的位置也反了，分区的样子跟原图不一样。

5. **[Going] 头像更大更散，标题和分隔线同样改了样** (`compare/s1-left-column-bottom.png`, `src/features/event/components/going-list.tsx:24`)
   - **Evidence**: 头像直径从 24px 变成 28px，整组宽度从 95.5 变成 128，相邻头像间距从约 14 变成 20。标题从浅灰 medium 变成 `#131517` semibold。原图分隔线在标题下方，候选挪到标题上方。
   - **Impact**: 头像堆叠宽了三分之一，标题比原图抢眼。

6. **[Utility links] 两个链接从上下两行变成一行，并被挤到视口底边** (`compare/s1-left-column-bottom.png`, `src/features/event/components/event-utility-links.tsx:10`)
   - **Evidence**: 原图 Contact the Host 在 y 847.5，Report Event 在 y 876，上下排列，上方没有分隔线。候选在 y 921 多了一条分隔线，两个链接并排在同一行，总宽 209，文字从 y 942.5 开始，视口里只露出 2.5px。
   - **Impact**: 原图首屏能看到的两个链接，候选首屏基本看不到，只多出一条线。

7. **[Featured badge] 徽章从扁平圆角矩形变成带边框的胶囊** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:18`)
   - **Evidence**: 原图约 192×27.5，填充 `#ECEEF0`，没有边框，圆角较小。候选约 214×32，全圆角，填充 `#F8F8FA`，加 1px `#E6E6E8` 边框。图标从圆角方形变成 22px 圆形。
   - **Impact**: 徽章更大，轮廓和底色都不同。

8. **[Event title] 标题字号变小，两行变一行** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:32`)
   - **Evidence**: 原图分两行，"Ruby SG November" 和 "Meetup"，单行字形高 43.5，整块高 98.5。候选一行排完，字形高 38，宽 511.5，源码是 `md:text-[40px]`。
   - **Impact**: 标题块矮了约 60px，页面最显眼的元素分量变轻。

9. **[Registration card] 卡片边框、倒计时配色、文字强调和底部行都不一样** (`compare/s1-right-column-card.png`, `src/features/registration/components/registration-card.tsx:34`)
   - **Evidence**: 原图卡片没有边框，只有柔和阴影，候选是 1px `#E6E6E8` 边框。头像从 40px 变成 44px。倒计时胶囊原图是中性灰底，候选是桃色 `#F3E8E3`，时间文字从 `#E96D23` 变成 `#A04A12`。确认文案从 16px 变成 14px，行宽从 519.5 变成 473，邮箱在候选里是深色强调。按钮高度从约 30 变成约 34，底色更深，图标按钮从约 30 变成 36，二维码、卡包和邀请三个图标字形不同。取消链接从灰色细下划线变成 `#131517` 加深色下划线。底部行的分隔线原图左右留白，候选通栏。"Get Ready for the Event" 从 16px 浅灰 `#97999B` 变成 14px `#131517` 粗体，这一行高度从 81 变成 65。
   - **Impact**: 卡片整体更重：多了描边，倒计时变色，底部那行从弱化状态变成正常强调。

10. **[About Event] 标题和链接变深色，分隔线位置反了，正文字号偏小** (`compare/s1-right-column-about.png`, `src/features/event/components/about-event.tsx:12`)
    - **Evidence**: 标题从 `#5A5E61` 变成 `#131517` semibold。原图分隔线在标题下方 13px，候选标题下方没有线，线在标题上方 21px。正文从 16px 变成 15px，同一行宽度从 448 变成 440，行距从 24 变成 25。小标题原图紧接下一段，间距 24.5，候选单独成块，间距 36。段落间距从 44 变成 36–41。链接颜色从浅灰 `#64686C` 变成 `#131517`，下划线更深。标题到正文的距离从 45 变成 31.5。
    - **Impact**: 这一区的标题和链接比原图抢眼，段落节奏也不同。

11. **[Backdrop] 遮罩更暗，而且多了模糊** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:25`)
    - **Evidence**: 画布上的遮罩色原图是 `#CED0D1`，约 15% 黑，候选是 `#B6B8B9`，约 25% 黑。原图背后的页面文字是清晰的，候选整页被模糊，源码是 `bg-black/25 backdrop-blur-[2px]`。
    - **Impact**: 弹窗后面的页面原图还能看清，候选发暗发糊。

12. **[Modal container] 弹窗更大、位置更低，多了标题栏和关闭按钮** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-pass-dialog.tsx:42`, `src/components/ui/dialog.tsx:44`)
    - **Evidence**: 原图 340×432.5，左上角在 (586, 142)，垂直中心 y 358。候选 352×499，左上角在 (580, 223.5)，垂直中心 y 473，顶边低了 81.5px。候选顶部多了一行 "TICKET PASS" 小标题和一个可见的 X 关闭按钮，原图没有。底色从 `#F8F8F8` 变成 `#FFFFFF`，内边距从约 28 变成 16。
    - **Impact**: 弹窗多出一条标题栏，位置从偏上变成居中，整体高了 67px。

13. **[QR frame] 二维码大了四成，边距明显变小** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-pass-dialog.tsx:48`)
    - **Evidence**: 二维码从 200×200 变成 286×286。虚线框宽度从约 283 变成约 319。二维码到虚线框的留白从约 42px 变成 16px。
    - **Impact**: 原图二维码周围留白很多，候选几乎把框撑满。

14. **[Ticket details] 活动名居中且变小，标签和数值都小一号** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-pass-dialog.tsx:59`)
    - **Evidence**: 活动名原图左对齐在 x 615，字形高 17，宽 230。候选居中在 x 655–858，字形高 15.5，宽 203，源码是 `text-center text-base`。虚线分隔原图左右贯穿整个弹窗，候选左右各缩进 16px。Name / Email 标签从深色、字形高 10.5 变成灰色、字形高 9.5。数值字形高从 13 变成 11，约 16px 变成 14px。邮箱截断位置从 "alexsmith.mobbi…" 变成 "alexsmith.mobbin+1…"。
    - **Impact**: 弹窗下半部分的对齐方式和字号层级都跟原图不同。

### Low
1. **[Event cover] 圆角偏大，多一圈描边，光晕弱很多** (`compare/s1-left-column-top.png`, `src/features/event/components/event-cover.tsx:16`)
   - **Evidence**: 圆角原图约 11px，候选 16px，源码是 `rounded-2xl`。候选多了 1px 浅色描边。封面下方 12px 处原图是明显的粉色 `#F2CFD4`，候选是 `#F2ECEF`。封面左侧 12px 处原图 `#F4DEE3`，候选 `#F2ECEF`。
   - **Impact**: 并排看才能发现：原图封面周围有一圈粉色光晕，候选几乎没有。

2. **[Schedule & venue rows] 字重、日期数字和箭头颜色略有出入** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:42`)
   - **Evidence**: 日历块里的 "13" 原图是灰色常规字重，候选是 `#131517` 粗体。主文字原图 medium，候选 semibold，"Wednesday, November 13" 宽度从 191.5 变成 204.5。ARC 380 旁的箭头原图浅灰，候选深色。两行间距从 58 变成 56，图标块到文字的间距从 16 变成 12。
   - **Impact**: 结构一致，只是文字和图标比原图略重。

COUNTS: H=0 M=14 L=2
