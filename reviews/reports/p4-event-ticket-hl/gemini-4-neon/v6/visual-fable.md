## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张 3024×1890 全分辨率截图，并逐张查看了 `compare/` 下的 10 张对比图。
- 用 Pillow 测量了元素与文字行的包围盒、扫描线上的表面边界与填充色、圆角内缩、笔画宽度、遮罩下的梯度锐度，数值均为 CSS px。
- Page layout 无差异：画布两边都是 #f3f5f7，左栏左缘 292.5 → 291，右栏左缘 654 → 653，卡片右缘都是 1221，两栏顶部都在 y68。
- Event cover 无差异：329×329.5 → 330×330，圆角约 11 → 12，光晕各采样点色差不超过 8 级。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航整体偏深，品牌标记偏小偏右** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event-detail/top-nav.tsx:36`)
   - **Evidence**: 菜单文字、菜单图标、时钟、搜索和通知图标的颜色从 #989a9c 变成 #686d75，Create Event 从 #585a5c 变成 #4b5057。品牌标记从 17.5×18.5、x17 变成 15×15、x24.5。三个菜单图标宽度从 16/15/15 变成 14/13/14，Events 和 Calendars 的图形也不同。Discover 文字 x516 → 510，搜索图标 x1408.5 → 1403，时钟与 Create Event 的间距 17 → 11。
   - **Impact**: 参考图里导航是浅灰的弱化层级，候选里和正文次级文字一样深，品牌标记明显更小。

2. **[Utility links] 链接颜色过深，字号偏小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/community-actions.tsx:73`)
   - **Evidence**: 两条链接颜色从 #97999b 变成 #686d75。Contact the Host 宽 111.5 → 104，Report Event 宽 83.5 → 78.5。两行间距 28.5 → 26，顶部 y847.5 → 839.5、y876 → 865.5。
   - **Impact**: 参考图里这两条是左栏最浅的文字，候选里和上面的说明文字同样显眼，位置也上移了 8 到 10.5 px。

3. **[Featured badge] 徽标变成更矮的全圆角胶囊，前缀文字过深** (`compare/s1-right-column-title.png`, `src/app/page.tsx:54`)
   - **Evidence**: 胶囊从 192.5×27、圆角约 8 变成 181×24、圆角 12 的全圆角。图标 18 → 16。Featured in 颜色 #919395 → #5c6168，宽 66.5 → 61.5。Singapore 宽 62 → 58.5。箭头 5×9.5 → 4×7。
   - **Impact**: 徽标整体小一圈，形状从圆角矩形变成药丸形，浅灰前缀与深色地名的对比变弱。

4. **[Registration card] 倒计时强调色、页脚层级和图标都不对** (`compare/s1-right-column-card.png`, `src/app/globals.css:14`, `src/features/event-detail/registration-card.tsx:293`)
   - **Evidence**: 倒计时数字从亮橙 #e06f31 变成 #b44f0d，胶囊从 132.5×27、#f1f3f4 变成 128×26、#eeedf1。页脚两行文字从 #97999b 变成 #686d75，标题笔画 2.5 → 2.0，副标题宽 221.5 → 210.5，文字左缘 x671.5 → 674.5。分隔线 y581 → 590，页脚文字顶部 y604 → 611，箭头 y617 → 622.5。确认语宽 519.5 → 489.5，顶部 y468 → 472，邮箱颜色 #5f6165 → #3b3f45。标题的弯引号变成直引号，宽 84.5 → 90.5。按钮文字 Add to Calendar 宽 106.5 → 100，Invite a Friend 宽 91 → 85.5，颜色 #57595b → #454a52。日历图标 14 → 12.5，二维码图标图形不同，卡包图标从 13×7 的浅色扁平图形变成 15×12 带 #1f2328 深色描边，邀请图标从 13×11.5 的弯箭头变成 11×7.5 的直箭头。取消报名一行 y549 → 554.5。
   - **Impact**: 倒计时从亮橙变成暗棕橙，页脚从弱化的浅灰变成普通正文的深度，三个操作图标一眼就能看出不是同一套。

5. **[Ticket details] Email 列左移 20 px，标签和数值样式不同** (`compare/s2-modal.png`, `src/features/event-detail/ticket-qr-modal.tsx:77`)
   - **Evidence**: Email 列左缘 x760.5 → 740.5，Name 列左缘 x614 → 608.5。邮箱可见宽度 133.5 → 162，右边距 32 → 23.5，截断处多露出 4 个字符。活动标题宽 230 → 219.5，顶部 y468.5 → 464。标签颜色 #0a0a0a → #3b3f45。数值 Alex Smith 宽 78 → 81，平均笔画 2.40 → 2.57。分隔线从 y501–503 的 2 px 点线 #e5e5e5 变成 y498–499.5 的细虚线 #e2e4e8。
   - **Impact**: 两列的分栏位置明显不同，邮箱截断点靠后，标签从黑色变成灰色，数值更粗。

### Low
1. **[Presented by] 整行下移，订阅按钮略大且图标不同** (`compare/s1-left-column-top.png`, `src/features/event-detail/event-sidebar.tsx:23`)
   - **Evidence**: 行顶部 y425 → 429，封面到该行的间距 27 → 31。订阅按钮直径 30 → 32，图标图形不同。名称后的箭头 x471 → 466.5。说明文字行距 21 → 20。网站图标颜色 #989a9c → #686d75，顶部 y547 → 549.5。
   - **Impact**: 并排看能发现这一块下移了 4 px，订阅图标和网站图标的观感不同。

2. **[Hosted By] 标题字小，主办人行距偏紧** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar.tsx:86`)
   - **Evidence**: 标题宽 67 → 62.5。分隔线 y617.5 → 620。两行主办人的间距 38 → 34，第二行顶部 y672.5 → 667。X 图标颜色 #999b9d → #686d75，宽 12 → 11。
   - **Impact**: 两个主办人挨得更近，X 图标更深。

3. **[Going] 标题和摘要字号偏小，整体上移** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar.tsx:154`)
   - **Evidence**: 标题宽 58 → 54.5，顶部 y727 → 723。分隔线 y751.5 → 749。头像组顶部 y768.5 → 762。摘要文字宽 223.5 → 205.5，顶部 y805.5 → 797.5。
   - **Impact**: 摘要一行短了约 8%，整块比参考图高 4 到 8 px。

4. **[Event title] 标题略宽略粗，行距略小** (`compare/s1-right-column-title.png`, `src/app/page.tsx:73`)
   - **Evidence**: 第一行宽 415.5 → 423，第二行宽 161.5 → 165.5。竖笔画宽 6.5 → 7.0。第一行顶部 y114 → 116，两行间距 55.5 → 53.5。换行位置一致。
   - **Impact**: 并排看标题稍重，两行贴得稍近。

5. **[Schedule & venue rows] 图标块填了白底，日期数字过深** (`compare/s1-right-column-title.png`, `src/app/page.tsx:82`)
   - **Evidence**: 两个图标块的内部从与画布同色的 #f3f0f3 变成 #fcf9fa。日历块顶部色带高 14 → 16.5。数字 13 的颜色 #5d6165 → #2d3036，NOV 宽 17.5 → 20。文字列左缘 x710.5 → 707.5。主副两行的间距 24 → 21.5。外链箭头颜色 #a6aaab → #767b82，宽 8 → 7。
   - **Impact**: 图标块比参考图更白更实，日期数字更抢眼，主副文字更紧。

6. **[About Event] 标题和正文偏小，整体下移** (`compare/s1-right-column-about.png`, `src/features/event-detail/event-about.tsx:11`)
   - **Evidence**: 标题宽 80 → 75，顶部 y691 → 696.5。分隔线 y715 → 722。首段顶部 y736 → 743。正文第二段宽 448 → 440。小标题宽 355 → 339，笔画 2.5 → 2.0。参考图底部在 y942 露出第六行文字的顶部，候选最后一行止于 y936.5。
   - **Impact**: 正文块下移 5 到 7 px，小标题没有参考图粗，视口底部少露出一行的边。

7. **[Backdrop] 遮罩色调偏蓝，封面透出来更艳** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 遮罩下的画布 #ced0d1 → #cfd3d7，卡片 #cfd1d2 → #d1d4d8，封面 #b58285 → #c57986。两边模糊程度相当，同一区域的最大梯度是 96 和 88。
   - **Impact**: 参考图的遮罩是中性灰，封面发灰；候选略带蓝调，封面更粉。

8. **[Modal container] 表面是不透明纯白，底部阴影偏淡** (`compare/s2-modal.png`, `src/features/event-detail/ticket-qr-modal.tsx:54`)
   - **Evidence**: 尺寸 340×430 → 340×433.5，水平位置相同，顶部 y142 → 141.5，圆角都约 16。填充从半透明的 #f9f9f9 变成不透明的 #ffffff，参考图盖住封面的部分透出 #f6efef。底边外 3 px 处的阴影 #949494 → #b1b4b8。两边都没有标题栏或关闭按钮。
   - **Impact**: 候选的弹窗更白更平，底边没有参考图那道较深的贴边阴影。

9. **[QR frame] 虚线框更宽，边线更细** (`compare/s2-modal.png`, `src/features/event-detail/ticket-qr-modal.tsx:56`)
   - **Evidence**: 虚线框从 284×276、距弹窗边 28 变成 296×278.5、距弹窗边 22。边线从 2 px、#e7e7e7、线段 4 间隔 2 变成约 1 px、#e2e4e8、线段 3 间隔 2。圆角约 16 → 12。二维码都是 200×200 且位置相同，深色从 #131615 变成 #000000。
   - **Impact**: 候选的框更贴近弹窗边缘，虚线更细更淡，二维码更黑。

COUNTS: H=0 M=5 L=9
