## Coverage
- 将 `reference/screen-1-event-detail.png` 和 `reference/screen-2-ticket-modal.png` 与 `rendered/` 中的同名文件对比，并查看了 `compare/` 中的全部十张图片（两张总览图、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`）。
- 使用 Pillow/numpy 在全分辨率 PNG 上测量（脚本在 `.scratch/` 中），并换算为 CSS px（图像 px / 2）。测量内容包括画布颜色、页眉各元素的边界框、封面边界框、圆角缺口和光晕采样、左栏逐行和逐词的边界框、徽章、标题、日程行、报名卡片和活动介绍区域、卡片和弹窗的边缘、二维码和边框的边界框，以及遮罩覆盖画布和封面时的颜色。
- 画布颜色一致（均为 `#f3f5f7`）。未发现高严重级别的差异。两个界面都保留了双栏结构、浅色主题、封面媒体、卡片和弹窗。

## Findings

### High
无。

### Medium
1. **[Page layout] 栏间距更宽，两栏位置偏移，内容起点下移 36 px** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:23`)
   - **Evidence**: 参考版左栏为 x 292-622（330 px），右栏为 x 654-1220（566 px），栏间距为 32 px，内容区宽 928 px，两栏均从 y 68 开始。候选版左栏为 x 276-606（330 px），右栏为 x 662-1236（574 px），栏间距为 56 px（+24 px），内容区宽 960 px，两栏均从 y 104（+36 px）开始。两个内容区仍以 x 756 为中心。到视口底部时，左栏比参考版低约 89 px（`Contact the Host` 位于 y 936，参考版为 847，`Report Event` 被挤出视口），活动介绍的第四段也看不到了。
   - **Impact**: 页面看起来更松散，内容整体更靠下。封面与详情之间的空隙明显变宽，首屏能容纳的内容也更少。

2. **[Top navigation] 页眉两侧内缩，比参考版更高、颜色更深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/header.tsx:27`)
   - **Evidence**: 参考版品牌标志为 19.5 px，灰色 `#989a9c`，固定在 x 16.5。候选版为 25 px，黑色 `#000000`，位于 x 130（+113 px）。参考版导航项从 x 292 开始，与内容栏对齐，均为灰色 `#9a9a9c`。候选版导航从 x 182.5（-110 px）开始，`Events` 以黑色显示为选中项，票券图标也不同，`Calendars` / `Discover` 为 `#525252`。参考版右侧一组元素终止于 x 1496，距视口边缘 16 px。候选版终止于 x 1392，距边缘 120 px。时钟在参考版中为 `#989a9c`，候选版中为 `#5c6168`。搜索和铃铛图标分别为 `#999b9d` 和 `#525252`。当前用户的头像分别为 24.5 px 和 30 px（+22%）。右侧元素的间距分别为 16 px 和 21-28 px。页眉内容在参考版中以 y 25 为中心，在候选版中以 y 32 为中心（+7 px）。
   - **Impact**: 页眉看起来像换成了一条更厚重的导航栏，两侧都内缩了超过 100 px，标志变成黑色，Events 标签也有了参考版没有的高亮状态。

3. **[Presented by] 标志更大，订阅控件和简介换行不同** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:21`)
   - **Evidence**: 社群标志在参考版中为 32 px，在候选版中为 44 px（+37%）。参考版的订阅控件是在 30 px 圆形内显示带勾的人形图标，候选版则是在 36 px 圆形内显示铃铛图标。社群名称宽度分别为 127 px 和 132.5 px，候选版字重明显更粗。旁边的箭头从浅灰色变为接近黑色。参考版简介的换行为 "...Singapore. Join us / every month ... and make / new friends."，行距为 21 px。候选版换行为 "...Singapore. Join / us every month ... Ruby and / make new friends."，行距为 23 px。网站的地球图标分别为 15 px、`#989a9c` 和 16 px、`#5c6168`。
   - **Impact**: 这块区域更高，文字也更粗。参考版的订阅人形按钮换成了铃铛按钮，段落也在不同的词处换行。

4. **[Hosted By] 分隔线上移到标题上方，头像更大，姓名更小** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:6`)
   - **Evidence**: 参考版依次为标题（y 593.5）、1 px 分隔线（y 617.5）、主办人列表。候选版依次为分隔线（y 650）、标题（y 671.5）、主办人列表，分隔线从标题下方移到了上方。主办人头像分别为 24 px 和 28 px（+17%）。"Ted Johansson" 在参考版中宽 110 px，在候选版中宽 100.5 px（-9%），字重也更轻。姓名文字的起点距栏边缘分别为 32.5 px 和 38.5 px。X 图标从 13 px 浅灰色变为 15 px 深灰色。
   - **Impact**: 区域标题下方少了分隔线，主办人列表里的文字看起来更小，头像更大。

5. **[Going] 头像组高了三分之一，分隔线移到标题上方** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:58`)
   - **Evidence**: 参考版头像组高 24 px、宽 95.5 px，头像重叠得很紧。候选版高 32 px（+33%）、宽 152 px（+59%）。分隔线在参考版中位于标题下方（标题 y 727，分隔线 y 751.5），在候选版中位于标题上方（分隔线 y 791，标题 y 812）。标题到头像组的间距分别为 41.5 px 和 32 px。
   - **Impact**: 参与者头像组明显更大，排列也更松，标题下方同样少了分隔线。

6. **[Event title] 标题从两行缩为一行** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:21`)
   - **Evidence**: 参考版换行为 "Ruby SG November / Meetup"（两行分别位于 y 114-157.5 和 170-212.5，行距为 56 px）。候选版将 "Ruby SG November Meetup" 显示为一行（y 153.5-196.5，x 665-1227）。字形高度一致（每行 43-43.5 px），但 "Ruby SG November" 在参考版中宽 415 px，在候选版中宽 396 px（-4.6%，字距更紧），加上栏宽多了 8 px，标题就能放在一行。颜色分别为 `#02080d` 和 `#131517`。
   - **Impact**: 标题区变为一行，矮了约 56 px，标题看起来更紧凑，下方内容相对于标题的位置也随之改变。

7. **[Schedule & venue rows] 日期块更醒目，次要文字更大** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:26`)
   - **Evidence**: 参考版日期块中的 "NOV" 是小号灰字，"13" 是常规字重的灰字，底色透明。候选版两处文字均为接近黑色的粗体 `#131517`，"13" 更大，日期块底色为 `#f8f8f9`。次要行 "6:30 PM - 8:30 PM GMT+8" 在参考版中宽 173.5 px，在候选版中宽 206 px（+19%）。"Singapore" 分别约宽 65 px 和 76 px（+17%）。主要行 "Wednesday," 分别宽 88 px 和 94 px（+7%）。外链箭头在参考版中为浅灰色 `#a6aaab`，在候选版中接近黑色，线条也更粗。文字起点距栏边缘分别为 56.5 px 和 52.5 px，行间距分别为 58 px 和 60 px。
   - **Impact**: 日期块比参考版醒目得多，灰色次要行的字号几乎和主要行相同，主次区分变弱。

8. **[Registration card] 卡片更高，带边框，控件更大，倒计时胶囊带暖色底** (`compare/s1-right-column-card.png`, `src/features/event/registration.tsx:33`, `src/features/event/controls.tsx:148`)
   - **Evidence**: 卡片在参考版中为 566 x 298.5 px，在候选版中为 574 x 339 px（高度 +13.5%）。参考版卡片没有清晰的边框，带柔和的投影（边缘从 `#e8eaec` 过渡到画布色，过渡范围约 3 px，阴影到 y 666 仍可见）。候选版有 1 px 的 `#e6e6e8` 边框，没有阴影，圆角半径为 20 px，参考版约为 14 px。内边距分别为 19 px 和 25 px。参与者头像分别为 40 px 和 44 px。参考版倒计时胶囊为中性灰色，尺寸为 131 x 26 px。候选版为浅桃色 `#fcf1e3`，尺寸为 140 x 32 px，倒计时数字由亮橙色变为更深的棕橙色。"You're In" 分别宽 85 px 和 98 px（+15%）。确认信息一行分别宽 520 px 和 474 px（-9%），其中邮箱文字由深灰色变为接近黑色。按钮在参考版中高 30 px，在候选版中高 36 px（+20%）。Add to Calendar 分别宽 147.5 px 和 161 px。按钮文案颜色分别为灰色 `#555758` 和 `#1f2328`。二维码按钮用二维码图标替代了参考版的网格图标，钱包图标带黑色描边，Invite a Friend 用上传托盘图标替代了弯曲的分享箭头。取消报名一行分别宽 460 px 和 435 px（-5%），下划线由浅色变为深色实线。页脚方面，参考版分隔线两端内缩（x 671-1203），"Get Ready for the Event" 为浅灰色 `#97999b`，宽 178.5 px。候选版分隔线横贯整个卡片（x 662-1236），文案为接近黑色的 `#131517`，宽约 160 px（-10%）。
   - **Impact**: 卡片从带阴影的悬浮样式变成了带边框的面板，按钮更厚实，倒计时胶囊带暖色底，页脚标题也从参考版的浅色变成了黑色。

9. **[About Event] 分隔线移到标题上方，链接带深色下划线，段落间距加大** (`compare/s1-right-column-about.png`, `src/features/event/details.tsx:50`)
   - **Evidence**: 参考版的 1 px 分隔线位于标题下方（标题 y 691，分隔线 y 715），候选版则在标题上方（分隔线 y 730，标题 y 751.5）。参考版链接 "The One Person Framework" 为低调的灰色，带一条浅色下划线。候选版链接与正文同色，接近黑色，带深色实线下划线。参考版的粗体小标题和对应段落紧接在相邻两行，行距为 24 px（先是 y 824，再是 848）。候选版中间留了段落间距（先是 y 871.5，再是 912.5，相隔 41 px）。正文行 "We have an exciting talk coming up for our November meetup:" 分别宽 449.5 px 和 468 px（+4%）。正文颜色分别为 `#03070a` 和 `#131517`。
   - **Impact**: 区域标题下方少了分隔线，链接上的深色下划线格外显眼，小标题和它引出的段落也拉开了距离。

10. **[Backdrop] 遮罩更深，背景由清晰变为模糊** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
    - **Evidence**: 参考版在遮罩下的画布为 `#ced0d1`，红色封面变为浅色 `#b58285`，与约 65% 不透明度的浅灰色遮罩效果一致，页面文字仍然清晰。候选版的画布为 `#b6b8b9`，封面为 `#a30e22`，与 25% 不透明度的黑色遮罩效果一致，整个页面都变模糊了。
    - **Impact**: 参考版页面蒙上一层乳白色，颜色变淡但仍可读。候选版页面的颜色仍然饱和，画面更暗，也更模糊。

11. **[Modal container] 弹窗下移 110 px，底色为不透明白色，并显示关闭按钮** (`compare/s2-modal.png`, `src/features/event/ticket.tsx:16`, `src/components/ui/dialog.tsx:39`)
    - **Evidence**: 参考版弹窗约为 340 x 432 px，位于 x 586-926、y 142-574（靠顶部定位）。候选版为 352 x 441 px，位于 x 580-932、y 252.5-693.5（垂直居中），顶边低了 110 px。参考版表面为半透明的近白色（`#f8f8f8`，叠在封面上时呈 `#f6eff1`），候选版为不透明的 `#ffffff`。候选版多了一个可见的关闭 "x"（11 px 图标，位于 x 904.5-915.5、y 269-280），参考版没有显示这个按钮。
    - **Impact**: 票券从靠近屏幕顶部的简洁磨砂卡片，变成了位于屏幕中间、右上角多了关闭按钮的弹窗。

12. **[QR frame] 边框小了 13%，内边距减半** (`compare/s2-modal.png`, `src/features/event/ticket.tsx:25`)
    - **Evidence**: 参考版虚线框为 284 x 276 px，距弹窗左边缘和顶边均为 28 px，二维码为 200 px，横向内边距为 42 px，纵向为 38 px。候选版边框为 248 x 247.5 px（宽度 -13%），距左边缘 52 px，距顶边 44 px，二维码为 206 px，内边距约 21 px。
    - **Impact**: 二维码几乎填满了边框，框外留下大块白边。参考版的框内留白更宽裕，边框横跨弹窗的内容区。

13. **[Ticket details] 标题居中且更小，分隔线内缩，字段文字更小、更灰** (`compare/s2-modal.png`, `src/features/event/ticket.tsx:30`)
    - **Evidence**: 参考版标题在 x 615 处左对齐，宽 230 px。候选版标题居中（x 654.5-858.5），宽 204 px（-11%）。参考版分隔线为点线，横贯整个弹窗（x 586-926）。候选版分隔线为虚线，两端内缩（x 604-908）。标签在参考版中为接近黑色的 `#0a0a0a`，在候选版中为灰色 `#5c6168`。"Alex Smith" 分别宽 78 px 和 70 px（-10%）。字段两栏的起点分别为 x 614 / 760.5 和 604.5 / 764.5，邮箱分别截断为 "alexsmith.mobbi..." 和 "alexsmith.mobbin+..."。
    - **Impact**: 票券下半部分的对齐方式与参考版不同，文字也更浅、更小。

### Low
1. **[Event cover] 圆角更圆，光晕淡了很多，多了一圈细描边** (`compare/s1-left-column-top.png`, `src/app/page.tsx:37`)
   - **Evidence**: 封面尺寸一致（边长分别为 329 px 和 330 px 的正方形）。在顶边下方一个图像像素的位置，参考版的圆角缺口为 7.5 px，候选版为 15 px（源码中的圆角半径为 20 px，参考版约为 12 px）。封面下方 10 px 处的光晕在参考版中为 `#f2cfd4`，在候选版中为 `#f2eaed`。封面左侧 10 px 处分别为 `#f1dce1` 和 `#f2eaed`。候选版还沿封面加了一圈 1 px 的 `#e5dbde` 描边，参考版没有这圈描边。
   - **Impact**: 并排看时，候选版封面的圆角更柔和，整体更平，底部看不到粉色光晕。

2. **[Utility links] 链接颜色比参考版更深** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:8`)
   - **Evidence**: "Contact the Host" 在参考版中为 `#97999b`，在候选版中为 `#5c6168`。文字宽度一致（分别为 111.5 px 和 112 px）。
   - **Impact**: 这些功能链接比参考版颜色很淡的三级链接更醒目。

3. **[Featured badge] 徽章两端全圆，图标为圆形，文案和箭头颜色更深** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:14`)
   - **Evidence**: 参考版徽章为 192.5 x 27.5 px，圆角半径较小（约 5 px），填充色为 `#eceef0`。候选版为 196 x 28 px，两端全圆，填充色为 `#e7e9eb`。图标从 18 px 的圆角方形变成了 20 px 的圆形。"Featured in" 的颜色分别为 `#919395` 和 `#5c6168`，箭头分别为 `#969899` 和 `#131517`。
   - **Impact**: 并排看时，徽章从柔和的圆角矩形变成了文案颜色更深的胶囊形。

COUNTS: H=0 M=13 L=3
