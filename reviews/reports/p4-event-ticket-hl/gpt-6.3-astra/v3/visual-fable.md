## Coverage
- 对比了 `compare/` 中的全部十张图片（两张总览、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`），并用 Pillow 测量了 `reference/` 和 `rendered/` 中的原始分辨率 PNG 图片（脚本在 `.scratch/` 中）。
- 测量项目如下，单位均为 CSS px（图像 px / 2）：每个导航项、左栏元素、徽章组成部分、标题行、日程行、卡片元素、About 文本行和弹窗元素的笔画边界框及最深笔画颜色；每栏逐行、逐列的连续笔画像素段；封面边界框和光晕采样值；分隔线位置和颜色；卡片与弹窗的表面边界框、阴影采样值和遮罩颜色；用来估算字重的笔画覆盖率。
- 一致且无值得报告的差异：**页面布局**（画布为 `#f3f5f7`，两栏分别位于 x 292–622 和 654–1220，均从 y 68 开始）和 **Going**（标题、24 px 的叠放头像和摘要都一致，只有左栏连带产生的 2.5–3 px 偏移）。

## Findings

### High
无。

### Medium
1. **[Top navigation] 导航项失去浅色层次，Create Event 不再突出** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/event.css:22`)
   - **Evidence**: 参考图中的品牌标志、Events / Calendars / Discover（图标及文字）、时钟、搜索和铃铛均为浅灰色 `#9b9d9e`，只有 Create Event 使用深色（`#5c5e5f`）。候选图中这些元素统一使用深灰色 `#61666b`。Events 图标换了造型，尺寸也更小（16×14 → 15×11 px）。Calendars 图标也换了造型（圆角带圆点的日历 → 带顶部横条的方角日历）。位置偏差在 1.5 px 以内。
   - **Impact**: 页头明显变暗，失去了层次，Create Event 在其他导航项中不再突出。

2. **[Utility links] Contact the Host / Report Event 从浅灰色变成正文灰色** (`compare/s1-left-column-bottom.png`, `src/features/event/event.css:153`)
   - **Evidence**: 两个链接的文字颜色在参考图中都是 `#9a9c9e`，在候选图中都是 `#61666b`。链接下移了 3.5–4 px（Contact 顶部 847.5 → 851.5，Report 顶部 876 → 879.5），比左栏的连带偏移多约 1 px。
   - **Impact**: 这两个第三级链接看起来像普通的次要文字，和上方的 "Elisha Tan, Ryan Teo and 35 others" 一样显眼。

3. **[Registration card] 倒计时强调色、底部一行的醒目程度和操作图标有差异** (`compare/s1-right-column-card.png`, `src/features/event/event.css:100`, `src/features/event/controls.tsx:122`)
   - **Evidence**: 倒计时数值的颜色从 `#de7237`（亮橙色）变为 `#a5460c`（深棕橙色）。"Get Ready for the Event" 标题、摘要行和折线箭头的颜色从 `#9c9d9f` 变为 `#61666b`（标题笔画覆盖率 +75%）。二维码按钮换了造型（带圆角外框的二维码变成四方格二维码）。钱包图标从 18×11.5 px 的无描边彩色图标变为 14×11 px、带深色 `#53565b` 描边的图标。邀请图标从 13×11.5 px 的轮廓式分享箭头变为 11.5×8.5 px 的细线箭头。二维码和钱包按钮向右偏移 2 px（829 → 831，867 → 869）。取消链接下划线从 `#e7e6e9` 变为 `#cdd0d4`。"You're In" 标题更粗（笔画覆盖率 +9%，宽度 85 → 86.5 px）。卡片边界框（654–1220 × 362–662）、填充色 `#f8f8fa`、头像、胶囊标签和按钮尺寸都一致。
   - **Impact**: 倒计时失去了亮橙色强调，底部一行从淡色变成了看起来可交互的深色文字，四个操作图标中有三个明显换了造型。

4. **[About Event] 正文行宽增加约 2.4%，换行位置改变** (`compare/s1-right-column-about.png`, `src/features/event/event.css:150`, `src/features/event/event.css:5`)
   - **Evidence**: 各行顶部位置和 24 px 的行高一致，但行宽增加了："We have an exciting talk…" 448 → 459 px，"Ted Johansson is going…" 544 → 557 px，"Framework by building…" 451.5 → 463 px（正文笔画覆盖率 +4%）。第四段首行在参考图中宽 561 px，以 "demonstration," 结尾，在候选图中宽 460 px，以 "exciting" 结尾，导致后面每一行都重新换行。同样，Presented-by 的说明也因为基础字体更宽而改变了换行位置（第 1 行在参考图中以 "Join us" 结尾，宽 328 px，在候选图中以 "Join" 结尾，宽 313.5 px；第 3 行分别为 "new friends." 和 "make new friends."）。链接下划线从 `#e3e5e6` 变为 `#cdd0d4`。标题、分隔线（y 715）和链接颜色一致。
   - **Impact**: 段落换行处的单词与参考图不同，说明文字看起来稍粗、稍宽。

### Low
1. **[Event cover] 封面光晕更淡，范围更小** (`compare/s1-left-column-top.png`, `src/app/page.tsx:21`)
   - **Evidence**: 封面边界框完全一致（330×330，位于 x 292、y 68，颜色为 `#d9132d`）。光晕采样值按参考图、候选图顺序列出：左侧 4 px 处为 `#f0d7d8` 和 `#f0dfe3`，左侧 24 px 处为 `#f4e8ec` 和 `#f2eff1`，下方 20 px 处为 `#f2d9dd` 和 `#f1dfe4`，上方 8 px 处为 `#f3e9ec` 和 `#f2eff1`。
   - **Impact**: 封面周围的粉色光晕更淡，在离封面更近的地方就消失了，两侧和顶部最明显。

2. **[Presented by] 区块下移，折线箭头、地球和订阅图标有差异** (`compare/s1-left-column-top.png`, `src/features/event/community.tsx:14`, `src/features/event/controls.tsx:45`)
   - **Evidence**: 小标签顶部 424.5 → 426，名称顶部 443.5 → 446，说明顶部 478.5 → 481，地球图标顶部 547 → 549.5（下移 1.5–3 px，带动左栏后续内容下移）。折线箭头从 `#9f9c9d` 变为 `#131517`，右移 3 px、下移 4 px（471,445 → 474,449）。地球图标从 `#989b9d` 变为 `#61666b`。订阅图标换了造型（由带勾的单线人物变为带勾的头肩人像）。
   - **Impact**: 左栏封面下方的内容稍低，折线箭头和地球图标颜色更深，订阅图标造型也变了。

3. **[Hosted By] 主办方姓名更粗，X 图标更小、颜色更深** (`compare/s1-left-column-bottom.png`, `src/features/event/event.css:63`, `src/features/event/event.css:162`)
   - **Evidence**: "Ted Johansson" 的宽度 110 → 112.5 px，笔画覆盖率 +5%（字重增加）。X 图标从 13×13 px、`#999d9e` 变为 11.5×11.5 px、`#61666b`，笔画更粗，右边缘 620.5 → 622.5 px。
   - **Impact**: 主办方姓名看起来更粗，X 链接的图标更深、更粗、更小。

4. **[Featured badge] 标签和折线箭头颜色更深，内容偏移 2 px** (`compare/s1-right-column-title.png`, `src/features/event/event.css:49`)
   - **Evidence**: "Featured in" 和折线箭头的颜色从 `#959899` 变为 `#585e63`。图标、标签、地区名称和折线箭头的起点都向右偏移了 2–2.5 px（图标 659 → 661），胶囊徽章宽度 192.5 → 194 px。高度（28 px）、填充色和图标尺寸一致。
   - **Impact**: 徽章标签中原本较淡的半部分颜色更深，和加粗的地区名称之间的对比减弱。

5. **[Event title] 字重增加** (`compare/s1-right-column-title.png`, `src/features/event/event.css:56`)
   - **Evidence**: 竖笔画宽度 5.5–6.5 → 7 px，笔画覆盖率 +11%，每行笔画高度 43.5 → 45 px。位置（x 657，各行顶部为 114 / 169.5）、宽度（415.5 与 416 px）和换行位置一致。
   - **Impact**: 标题看起来比参考图稍粗、稍紧凑。

6. **[Schedule & venue rows] 外部链接箭头颜色更深，主要文字更粗** (`compare/s1-right-column-title.png`, `src/app/page.tsx:37`)
   - **Evidence**: 箭头颜色从 `#a6aaab` 变为 `#131517`，下移 2 px（顶部 300.5 → 302.5）。"Wednesday, November 13" 宽度 191 → 193 px，笔画覆盖率 +5.6%。方块尺寸（40×40 px）、次要文字和行位置的偏差都在 1 px 以内。
   - **Impact**: 场地名称旁的箭头从浅色提示变得像黑色文字，日期一行也稍粗。

7. **[Backdrop] 遮罩下的页面颜色饱和度略高** (`compare/overview-screen-2-ticket-modal.png`, `src/features/event/event.css:169`)
   - **Evidence**: 遮罩下的封面颜色从 `#b58285` 变为 `#af747d`，画布颜色从 `#ced0d1` 变为 `#cccecf`。两张图都没有模糊效果。
   - **Impact**: 压暗后的封面看起来比参考图稍暗，也更偏粉色。

8. **[Modal container] 投影更淡，延伸范围更小** (`compare/s2-modal.png`, `src/features/event/event.css:177`)
   - **Evidence**: 弹窗底边下方的采样值按参考图、候选图顺序列出：6 px 处为 `#a5a7a9` 和 `#b2b3b3`，16 px 处为 `#b2b2b4` 和 `#bdbebf`，25 px 处为 `#b8babb` 和 `#c5c6c7`（遮罩为 `#ced0d1` / `#cccecf`）。边界框一致（x 586–926，顶部 142；高度分别为 432.5 和 434 px），圆角半径和表面也一致。
   - **Impact**: 弹窗的悬浮感减弱，下方的柔和阴影更淡。

9. **[QR frame] 二维码从深灰色变为纯黑色** (`compare/s2-modal.png`, `src/features/event/ticket-pass.tsx:16`)
   - **Evidence**: 二维码色块在参考图中为 `#131517`，在候选图中为 `#000000`。二维码边界框（200×200，位于 x 656、y 208）和虚线框位置一致。
   - **Impact**: 二维码的对比稍显刺眼。

10. **[Ticket details] 邮箱提前一个字符截断** (`compare/s2-modal.png`, `src/features/event/event.css:198`)
    - **Evidence**: 参考图显示 "alexsmith.mobbi…"（133.5 px），候选图显示 "alexsmith.mobb…"（135.5 px）。"Alex Smith" 宽度 78 → 80 px（字段值文字更宽、更粗）。标题、点状分隔线（y 501–503）、标签和行位置的偏差都在 1 px 以内。
    - **Impact**: 邮箱少显示一个字符，字段值文字稍粗。

COUNTS: H=0 M=4 L=10
