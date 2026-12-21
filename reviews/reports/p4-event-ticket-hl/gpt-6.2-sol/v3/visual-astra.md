## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并核对了 `compare/` 的两张总览和八张局部图。覆盖全部 16 个组件。
- 两屏均为 3024×1890，以下尺寸和坐标均用 CSS px，原图像素除以 2。数值按原图 → 候选排列。测了边界、字形范围、间距、描边、阴影和颜色。文字颜色取笔画内的代表色。忽略时钟和倒计时的内容差异。
- 两版画布均为 `#f3f5f7`，内容从 x=292 到 1220，两栏宽 330 和 566，间距 32，均从 y=68 开始。弹窗左上角均在 (586, 142)，宽 340。二维码按明暗二值化后逐像素一致。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航和工具图标明显变深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/app/globals.css:30`, `src/features/event/site-header.tsx:16`)
   - **Evidence**: 星标、导航项、时钟、搜索和铃铛由约 `#a3a5a6` 变为 `#646c71`，接近 Create Event 的 `#5c6469`。星标从弧形尖角变成圆头细臂，票形图标约从 15×13 变为 15×11，日历轮廓更方，铃舌与铃身分开。Discover 左缘从 x=516 移到 518，Create Event 从 1308 移到 1305。
   - **Impact**: 整排导航都很醒目，原图中较突出的 Create Event 和周围控件几乎同色。
2. **[Registration card] 邮箱的加粗消失，底部提示明显变深** (`compare/s1-right-column-card.png`, `src/features/event/registration-card.tsx:27`, `src/app/globals.css:118`, `src/app/globals.css:142`)
   - **Evidence**: 确认邮件里的地址原本加粗，候选和前文同粗。倒计时从亮橙 `#e07740` 变为棕橙 `#a94a10`。卡片上沿多了一道清晰的 `#e8e9ea` 灰边。You're In 和操作文字稍粗。扫码图标从四格变为扫描角框，钱包多了灰色外框，邀请箭头从空心弧箭头变为折线箭头，高约 11.5 → 8.5。取消链接的下划线从 x=959.5–1130.5 变为 965–1141.5，颜色从约 `#e7e6e9` 变为 `#c1c6cb`。底部分隔线宽 531 → 528，两行提示和箭头由约 `#a3a5a6` 变为 `#646c71`，提示标题宽 177 → 183。
   - **Impact**: 邮箱和倒计时的强调减弱，底部提示却和主要操作一样抢眼。

### Low
1. **[Event cover] 封面周围的红光稍窄** (`compare/s1-left-column-top.png`, `src/app/globals.css:60`)
   - **Evidence**: 封面同为 330×330。以绿色通道低于 235 界定红光，在 y=200 的左侧延伸约 24.5 → 21，在 x=458 的下侧延伸约 40.5 → 35.5。白色徽标和字样边缘也略软。
   - **Impact**: 封面周围的粉红色过渡更快淡去。
2. **[Presented by] 社区名稍粗，箭头偏右下** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/app/globals.css:171`, `src/features/event/subscribe-button.tsx:11`)
   - **Evidence**: 社区名字形宽约 127 → 133，顶部 y=443.5 → 446。右箭头左上角从 (471, 445) 移到 (478.5, 449)。订阅图标从连笔侧影变为分开的圆头和肩线。网站图标从约 `#a0a2a4` 变为 `#646c71`，右箭头也加深。
   - **Impact**: 社区名和箭头更靠近下面的介绍，两个小图标更突出。
3. **[Hosted By] 主持人姓名更宽，行距稍紧** (`compare/s1-left-column-bottom.png`, `src/app/globals.css:181`, `src/features/event/event-sidebar.tsx:32`)
   - **Evidence**: 两行姓名宽约 110 → 116、75.5 → 78.5，字形顶部间距 38 → 36。X 左缘从 x=608 移到 611，颜色由约 `#a1a3a5` 变为 `#646c71`。
   - **Impact**: 两行姓名挨得更近，右端的 X 更显眼。
4. **[Going] 叠放头像之间的浅色边变窄** (`compare/s1-left-column-bottom.png`, `src/app/globals.css:184`)
   - **Evidence**: 六个头像仍高 24。在 y=780 穿过最后两个头像的交界处，浅色间隔约 3 → 0.5。下方摘要字色从约 `#676b6e` 变为 `#5c6469`，笔画稍细。
   - **Impact**: 相邻头像的边界没有原图清楚。
5. **[Utility links] 两个链接与正文的明暗层次变弱** (`compare/s1-left-column-bottom.png`, `src/app/globals.css:188`)
   - **Evidence**: Contact the Host 和 Report Event 的笔画较细，字色由约 `#a3a5a6` 变为 `#646c71`，与上方摘要的 `#5c6469` 很接近。
   - **Impact**: 这两行看起来和出席摘要一样醒目。
6. **[Featured badge] 前缀和箭头变深** (`compare/s1-right-column-title.png`, `src/app/globals.css:64`)
   - **Evidence**: Featured in 和箭头从约 `#9d9fa0` 变为 `#5c6469`。底色由 `#eceef0` 变为 `#eaecee`，右边缘约从 x=845.5 延至 848，箭头向右移 2.5。
   - **Impact**: 前缀和 Singapore 的明暗区别缩小。
7. **[Event title] 两行标题更粗，词间空隙更紧** (`compare/s1-right-column-title.png`, `src/app/globals.css:77`)
   - **Evidence**: 换行相同。第二行 M 的左竖笔画在 y=193 处宽约 5.5 → 7.5。Ruby 和 SG 间的空白约 12 → 10，SG 和 November 间约 14.5 → 12.5。两行字形宽约 415 → 418、161.5 → 164。
   - **Impact**: 标题更厚重，第一行的词靠得更近。
8. **[Schedule & venue rows] 日期与时间的字宽略变，外链箭头更深** (`compare/s1-right-column-title.png`, `src/app/globals.css:85`, `src/features/event/event-detail.tsx:27`)
   - **Evidence**: 日期字形宽约 191 → 193.5，时间行宽 173.5 → 170.5。地点图钉下端更尖，外链箭头从约 `#afb1b3` 变为 `#646c71`。
   - **Impact**: 日期稍显紧实，场地旁的箭头更突出。
9. **[About Event] 小标题更紧，链接下划线更重** (`compare/s1-right-column-about.png`, `src/app/globals.css:141`, `src/app/globals.css:165`, `src/features/event/event-detail.tsx:50`)
   - **Evidence**: About Event 字形宽约 79.5 → 82。正文换行一致，粗体演讲标题略重，宽约 355 → 348。跨行链接的字色从约 `#6c7277` 变为 `#5c6469`，下划线从约 `#e0e2e4` 变为 `#c1c6cb`。
   - **Impact**: 演讲标题收得更紧，正文中的链接更醒目。
10. **[Backdrop] 遮罩下的深色文字稍淡** (`compare/overview-screen-2-ticket-modal.png`, `src/app/globals.css:225`)
   - **Evidence**: 遮罩下空白处为 `#ced0d1` → `#cecfd1`。弹窗右上方露出的标题笔画中位色为 `#717678` → `#7a7d80`。与各自第一屏相比，标题和底色的 RGB 平均差保留约 40% → 37%。封面红色从 `#b58285` 变为 `#b38189`。
   - **Impact**: 背景标题对比稍低，封面略偏紫。
11. **[Modal container] 票面少了透色，下方阴影较短** (`compare/s2-modal.png`, `compare/overview-screen-2-ticket-modal.png`, `src/app/globals.css:237`)
   - **Evidence**: 原图左上角受红色封面影响，(596, 158) 为 `#f6efef`，候选为均匀的 `#f8f8f8`。底边的渐变变成分界清楚的灰条。下方 (720, 640) 的阴影从 `#c3c5c7` 变为接近背景的 `#cdced0`。
   - **Impact**: 票面显得更实，底部阴影更集中。
12. **[QR frame] 虚线更稀，二维码黑白对比更强** (`compare/s2-modal.png`, `src/app/globals.css:241`, `src/features/event/ticket-dialog.tsx:21`)
   - **Evidence**: 两版外框均为 284×276，二维码均为 200×200。上边直线段每段长 4 → 6，间隔 2 → 4，边色 `#e9e9e9` → `#e4e5e6`。二维码深浅两色从约 `#131517` 和 `#fafafa` 变为 `#000000` 和 `#ffffff`。
   - **Impact**: 虚线更醒目，码区多了一块能看出边界的纯白底。
13. **[Ticket details] 姓名和邮箱稍低，分隔点更实** (`compare/s2-modal.png`, `src/app/globals.css:250`)
   - **Evidence**: 姓名和邮箱的字形顶部均从 y=540 移到 542。邮箱截断位置相同，含省略号的宽度约 133.5 → 136。标题和字段值稍粗，标题从近黑 `#151515` 变为蓝黑 `#0e171d`。分隔线仍每 4 px 重复一次，圆点变成边缘平直的方点。
   - **Impact**: 标签与值之间的空隙稍大，票面下半部的分隔线更清楚。

COUNTS: H=0 M=2 L=13
