## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并用 `compare/` 的两张总览和八张原比例局部图核对了全部 16 个组件。
- 在 3024×1890 原图上测量边界、间距、文字墨迹、换行、分隔线和阴影，采样背景及前景色。下文均按原图 → 候选图排列，长度为 CSS px，已除以 2。文字宽高指可见字形范围。颜色为代表性截图像素。忽略时钟和倒计时数值。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航整体变深，图标缩小，两端位置改变** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event-detail/components/top-navigation.tsx:18`, `src/app/globals.css:10`)
   - **Evidence**: 星标中心从 (26, 26) 移到 (36, 28)，可见宽约 19 → 13。票、日历、指南针宽约 16/15/15 → 13/12/13，日历少了日期点阵。三个标签都变窄，Discover 左缘从 516 移到 505.5。Events 由约 #A5A5A7 变成 #5C565F。时钟、搜索和铃铛也从浅灰变成深灰，与 Create Event 的明暗差缩小。Create Event 和搜索分别左移约 15 和 12，铃铛和头像左移约 4，头像多了一圈灰边。
   - **Impact**: 顶栏更抢眼，品牌标记更小，左右两组控件的间距也变了。

2. **[Presented by] 标志放大，社区名缩小，介绍换行不同** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/community-sidebar.tsx:28`, `src/features/event-detail/components/subscribe-toggle-button.tsx:55`)
   - **Evidence**: 标志从 32×32 变为 36×36，外沿多了灰圈。小标签和社区名从 x≈337 移到 341，名称宽约 127 → 115.5，右箭头随之左移并变深。订阅圆钮约 30 → 32，图案从灰色侧身轮廓变成近黑色正面人像加勾。介绍首行宽 328 → 313，末行从 “new friends.” 变为 “friends.”，文字约 #676B6E → #555A62。末行到地球图标的空隙约 16 → 21.5，图标也变深。
   - **Impact**: 标志比名称更突出，介绍最后一行只剩一个词。

3. **[Hosted By] 姓名缩小，两行排得更紧** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/community-sidebar.tsx:78`)
   - **Evidence**: 标题宽约 67 → 62.5，分隔线约 #E5E7E9 → #E1E3E5。线到首个头像的间距 16 → 12，两头像中心距 38 → 36，头像多了灰圈。姓名起点右移 2，两行字宽分别约 110 → 100.5、75.5 → 68，笔画更细。X 中心从 x≈614 移至 608，颜色约 #A1A3A5 → #666C75。
   - **Impact**: 主办人名字相对头像显得偏小，右端的 X 更显眼。

4. **[Going] 头像叠放过疏** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/community-sidebar.tsx:128`)
   - **Evidence**: 六个头像直径 24 → 26，中心间距约 14 → 20，整排从 95 扩到 126。分隔线到头像的间距 16 → 12。标题和摘要宽约 57.5 → 54.5、223 → 213.5，文字和分隔线略深。
   - **Impact**: 头像组宽了约三分之一，每张脸露出的部分更多。

5. **[Featured badge] 徽章变扁，两端改成半圆** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:22`)
   - **Evidence**: 底色区域高约 27.5 → 24，原图的小圆角变为全圆端。图标 18 → 16，起点从 x=659 移至 664。Featured in 约 #9D9FA0 → #555A62，Singapore 字宽约 62 → 58，箭头左移约 4 且变深。
   - **Impact**: 徽章轮廓和内部比例都变了，前缀与地区名的明暗层次减弱。

6. **[Event title] 两行标题挤成一行** (`compare/s1-right-column-title.png`, `compare/overview-screen-1.png`, `src/features/event-detail/components/event-header.tsx:41`)
   - **Evidence**: 同样的 566 宽右栏中，“Ruby SG November” 宽约 415 → 396，首字母高约 35 → 32.5。原图的 Meetup 独占第二行，候选图以 44 字号和负字距把整句排到一行，末端到 x≈1219。标题总墨迹高度从约 98.5 降至 42。
   - **Impact**: 标题少了一行，日期块顶部从 y=237 提至 178，报名卡顶部从 362 提至 299。下方内容整体上移，首屏露出更多正文。

7. **[Registration card] 确认信息失去强调，操作区和底栏层次改变** (`compare/s1-right-column-card.png`, `compare/s1-right-column-title.png`, `src/features/event-detail/components/registration-card.tsx:32`, `src/features/event-detail/components/reminder-channel-dialog.tsx:86`)
   - **Evidence**: 卡片底色同为 #F8F8FA，候选图圆角约 12 → 16，边线更清楚、底部阴影更淡。头像 40 → 44 并加灰圈。倒计时从胶囊改成圆角矩形，橙色约 #E67941 → #B85214。You're In 宽约 84.5 → 89.5，确认行宽约 520 → 469，邮箱不再加粗。按钮高 30 → 32，图文约 #606264 → #131517，扫码框变成二维码图案，钱包加深边，分享箭头变细。取消行宽约 460 → 437，下划线约 #E5E5E7 → #A1A1A1。分隔线从两端各留约 18 变为通栏，底栏高约 81 → 70，标题宽 177 → 159，颜色约 #A3A5A6 → #555A62，副文和箭头也加深。
   - **Impact**: 邮箱和倒计时的强调减弱，按钮和准备事项比原图醒目，底栏更挤。

8. **[About Event] 小标题和对应段落之间多出一截空白** (`compare/s1-right-column-about.png`, `compare/s1-right-column-card.png`, `src/features/event-detail/components/event-about.tsx:37`)
   - **Evidence**: 卡底到标题的距离约 29 → 36.5，标题宽约 80 → 75，分隔线略深。问候语与下一段起点相距约 46 → 41.5。正文略小，粗体小标题宽约 355 → 339，笔画变细。小标题到 Ted Johansson 所在行的起点距离从约 24.5 增至 39，正文自身行距仍为 24。链接下划线约 #E0E2E4 → #A1A1A1。
   - **Impact**: 小标题和说明段落分得过开，正文链接更突出。

9. **[Backdrop] 遮罩保留了过多背景对比度** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白处 (50, 50) 颜色接近，分别为 #CED0D1 和 #CFD0D2。但封面 (319, 160) 从灰粉 #B58285 变为深红 #B90F27，标题 November 内的主要笔画从约 #717578 变为 #101214。候选图的黑色遮罩压暗了底图，原图还明显淡化了红色和深色文字。
   - **Impact**: 弹窗打开后，红色封面和黑色标题仍然很突出，削弱了票券的视觉主次。

10. **[Modal container] 弹窗低了 135，高度少了约 41** (`compare/overview-screen-2.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/event-detail/components/ticket-qr-dialog.tsx:44`)
   - **Evidence**: 两图均在 x=586–926，原图纵向约 142–574.5，候选图约 277–669。中心下移约 115。原图表面以 #F8F8F8 为主，左上透出淡粉色，候选图为纯白 #FFFFFF。底边下约 6 处，x=725 的阴影约 #A5A7A9 → #B6B7B9。
   - **Impact**: 整张票从画面中上部移到正中，票面更短、更白，底部阴影更浅。

11. **[QR frame] 虚线框更宽更矮，留白比例改变** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-qr-dialog.tsx:45`)
   - **Evidence**: 二维码均约 200×200，深色块约 #131517 → #000000。框从 284×276 变成 308×250，与票面上边和两侧的距离从 28 缩至 16。按框外沿量，码左右留白 42 → 54，上下留白 38 → 25。虚线从约 2 粗、每段 4 长变为约 1 粗、每段 3 长，转角更小。
   - **Impact**: 原图接近正方形的框变成长方形，上下收紧，两侧空得更多。

12. **[Ticket details] 票面信息缩小，分隔线和两列缩进改变** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-qr-dialog.tsx:56`)
   - **Evidence**: 标题和 Name 列距左边约 28 → 20，Email 列起点从 x≈761 移到 765。标题宽约 230 → 219.5，与二维码框底边的间隙约 22.5 → 20.5。通栏点线变成两端各缩进 16 的细虚线。标签从近黑 #151515 变成灰色 #555A62。姓名宽约 77.5 → 71，邮箱省略号前多显示一个 “n”。
   - **Impact**: 文字与二维码框不再共用左边线，两列间距更大，标签与票面信息的比例也变了。

### Low
1. **[Page layout] 两列起点都低了 4** (`compare/overview-screen-1.png`, `src/app/page.tsx:26`)
   - **Evidence**: 两图画布均为 #F3F5F7，内容居中，左右列宽 330 和 566，栏间距 32。封面与徽章的共同顶边从 y=68 移至 72。
   - **Impact**: 主内容上方多出一小段空白。

2. **[Event cover] 红色光晕向上和两侧扩散得更远** (`compare/s1-left-column-top.png`, `compare/s1-header-left.png`, `src/features/event-detail/components/event-cover.tsx:18`)
   - **Evidence**: 封面同为 330×330。上方 (450, 45) 约 #F4F1F4 → #F0DEE3，左侧 (265, 220) 约 #F3ECEF → #F0DEE3。底边下 4 处、x=450 的颜色约 #F1CACE → #DFC3C8。
   - **Impact**: 红晕延伸到导航和右栏，封面下沿的阴影更灰。

3. **[Utility links] 两条链接加深，行距变紧** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/community-sidebar.tsx:154`, `src/features/event-detail/components/host-contact-dialog.tsx:61`, `src/features/event-detail/components/report-event-dialog.tsx:61`)
   - **Evidence**: 文字约 #A3A5A6 → #666C75。Contact the Host 和 Report Event 的字宽约 111 → 104、83.5 → 78.5，两行起点间距约 28.5 → 25。
   - **Impact**: 两个次要链接更靠近，颜色也更接近上方的参会摘要。

4. **[Schedule & venue rows] 图块底色、定位针和行内间距略有偏差** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:48`)
   - **Evidence**: 两个图块仍是 40×40，原图内底与画布同色，候选图偏白带粉，日期块内 (688, 265) 与对应的 (688, 205) 分别为 #F3F5F7 和 #FBF6F8。月份条高约 16 → 14，日期数字从灰色变为近黑。定位针约 17×20 → 14×17，外链箭头变深。文字左移 2，日期与时间的起点间距约 24 → 20，两个图块的起点间距 58 → 56，主副文字均略窄。
   - **Impact**: 两行信息排得更紧，日期数字更醒目，定位针显得偏小。

COUNTS: H=0 M=12 L=4
