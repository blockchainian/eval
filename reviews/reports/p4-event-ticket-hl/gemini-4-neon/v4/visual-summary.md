# 视觉评审汇总：p4-event-ticket-hl / gemini-4-neon (v4)

- **去重校准后视觉问题数**：`0/9/6`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Top navigation** — 导航左组右移约 18 px、右组左移 17 到 26 px，品牌星标 18 → 15，文字图标 #989a9c → #555a61，Create Event #585a5c → #131517，头像 24 → 30 并带灰圈。 (astra, fable)
2. **Presented by** — 社群标志 32 → 38 并带边框，名称右移 4 px 且变小，订阅图标换成近黑实心样式，简介字号变小使末行从 “new friends.” 变成 “friends.”，网站图标上移 4.5 px 且 #989a9c → #555a61。 (astra, fable)
3. **Hosted By** — 主持人姓名宽 110 → 100.5、字重变轻，行距 39 → 34，头像 24 → 26 带灰圈，分隔线到头像 16 → 11，X 图标 #999b9d → #555a61 并左移约 4 px。 (astra, fable)
4. **Utility links** — Contact the Host 和 Report Event 从 #97999b 变成 #555a61，字宽缩小约 7%。 (astra, fable)
5. **Schedule & venue rows** — 日期和地点行上移 9.5 到 11 px，方块内底由近画布色 #f5f7f9 变成白色，日期数字 #5c5d61 → #131517，图钉 17×20 → 13×16，外链箭头变小变深，主副行更紧。 (astra, fable)
6. **Registration card** — 底栏由内收分隔线加同色底加浅灰字 #97999b 变成通栏分隔线加 #f2f3f5 底加深字 #3f444a，按钮高 30 → 34 且底色文字变深，确认行宽 520 → 469 且邮箱失去加粗，倒计时橙色 #ff7736 → #b85012，取消行宽 460 → 437，卡片圆角变大并有清晰边线。 (astra, fable)
7. **Backdrop** — 遮罩下画布 #ced0d1 → #c2c4c6，封面 #b58285 → #ae0f25，页面文字 #666a6b → #0f1112，候选只压暗而没有冲淡页面。 (astra, fable)
8. **Modal container** — 票面上沿 y 142.5 → 约 264，下移约 122 px，高 431 → 约 418，表面由 #f6f6f6–#f9f9f9 变成纯白，圆角约 16 → 20。 (astra, fable)
9. **QR frame** — 二维码 200 → 236，虚线框距票面顶 28 → 约 19，框高约 276 → 270，码上下留白约 37 → 16.5，左右 42 → 30，虚线更细。 (astra, fable)

## Low

1. **Event cover** — 封面外的红色光晕更淡更窄，底边下 6 px 处 #f3cbcf → #f1e1e5，下 32 px 处 #f2e4e7 → #f3f4f6，并多一圈细边。 (astra, fable)
2. **Going** — 头像排宽 95.5 → 114，单步约 14.3 → 18，分隔线到头像 16 → 12.5，摘要宽 223.5 → 213.5。 (astra, fable)
3. **Featured badge** — 徽章高 27 → 25 且两端全圆，图标 19 → 16 并右移约 5 px，标签 #919395 → #555a61，底色略深。 (astra, fable)
4. **Event title** — 第二行顶 y 169.5 → 165.5，行距约 55.5 → 51.5，首行宽 416 → 414，字色 #02080d → #131517。 (astra, fable)
5. **About Event** — 链接 #64686c → #131517 且下划线变深，卡底到标题 26.5 → 32，段落间距 45.5 → 41.5，正文宽约窄 2%。 (astra, fable)
6. **Ticket details** — 标题宽 230 → 219.5，标签 #090b0a → #555a61，姓名宽 78 → 72，左缩进 27 → 约 20，两列间隔 146 → 156，分隔线由密点变短虚线，邮箱截断多一个字符。 (astra, fable)
