# 视觉评审汇总：p4-event-ticket-hl / gemini-4-neon (v6)

- **去重校准后视觉问题数**：`0/5/10`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Top navigation** — 导航文字和图标从 #a0a0a3 加深到 #686d75，品牌标记 17×17→14×14 且右移 7.5，菜单图标变小且图形不同，Discover 左移 6，搜索左移 5.5。 (astra, fable)
2. **Utility links** — 两条链接从 #9ea0a2 加深到 #686d75，和摘要文字同深，宽 111.5→104、84→78.5，行距 28.5→26。 (astra, fable)
3. **Featured badge** — 徽章高约 27→24、宽约 193→181，圆角矩形变成胶囊，图标 18→16，前缀文字明显变深，地区名和箭头变小并左移。 (astra, fable)
4. **Registration card** — 倒计时亮橙变棕橙，确认行宽 519.5→489.5 且邮箱变深，分隔线 y581→590，页脚两行从 #9fa1a3 加深到 #686d75 并下移 7，取消行下移 5.5，日历、二维码、卡包、邀请图标图形不同，卡片圆角约 12→16。 (astra, fable)
5. **Ticket details** — Email 列左移 20（x760.5→740.5），邮箱可见宽 133.5→162、截断点后移，标题左缘 615→609、宽 230→219.5、上移 4.5，标签从近黑变成 #3b3f45，分隔线从 2 px 点线变细虚线并上移 3。 (astra, fable)

## Low

1. **Event cover** — 封面下方的光晕衰减更快（下 30 处 #f3e2e6→#f2e9ed），上方略浓（y45 处 #f2f2f4→#f2eef0），封面尺寸一致。 (astra)
2. **Presented by** — 整行下移 4（y425→429），订阅按钮直径 30→32 且图标不同，简介行距 21→20，网站图标下移 2.5 并从 #a0a2a4 加深到 #686d75。 (astra, fable)
3. **Hosted By** — 标题宽 67→62.5，分隔线 y617.5→620，两行主持人间距 39→34，头像多灰边，X 图标变小变深。 (astra, fable)
4. **Going** — 标题宽 58→54.5，横线到头像 16→12，摘要宽 223.5→205.5 且略深。 (astra, fable)
5. **Event title** — 首行宽 415→423、次行 161.5→165，笔画略粗，首行下移 2，行距 55.5→53.5，换行一致。 (astra, fable)
6. **Schedule & venue rows** — 图块内部从 #f5f4f7 变成 #fcfbfc，月份条变高，日期数字加深到 #2d3036，定位针 17×19→13×16，文字列左移 2.5，主副行间距 24→21.5，外链箭头变深。 (astra, fable)
7. **About Event** — 标题宽 80→75，卡片到标题间距 29→33，分隔线 y715→722，正文略小，小标题宽 355→339 且字重变轻，链接和下划线变深。 (astra, fable)
8. **Backdrop** — 遮罩下画布 #ced0d1→#cfd3d7 略偏蓝，封面 #b58285→#c57986 更粉。 (astra, fable)
9. **Modal container** — 表面从半透明 #f8f8f8 变成不透明 #ffffff，底边阴影 #949494→#d2d3d5 变淡，高 430→433.5。 (astra, fable)
10. **QR frame** — 虚线框 284×276→296×279，距弹窗边 28→22，边线约 2→1 px，圆角约 16→12，码色 #131517→#000000。 (astra, fable)
