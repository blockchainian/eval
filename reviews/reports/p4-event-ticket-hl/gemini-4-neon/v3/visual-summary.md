# 视觉评审汇总：p4-event-ticket-hl / gemini-4-neon (v3)

- **去重校准后视觉问题数**：`0/13/3`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — 内容区宽 928→892，栏间距 32→44，右栏宽 566→518 且起点右移 30，两栏顶边 y 68→73。 (astra, fable)
2. **Top navigation** — 图标和文字由浅灰变 #5c6168，Create Event 变 #131517，品牌标记右移约 11 且变小，右侧一组左移约 40 且间距变大，头像 24→约 28 并加圈。 (astra, fable)
3. **Presented by** — logo 32→36 并加描边，社群名宽 127→116，简介字号变小使末行由 new friends. 变成 friends.，订阅图标字形不同且按钮 30→32，地球图标变深。 (astra, fable)
4. **Going** — 头像组宽 95.5→126，头像 24→26，相邻步距 14→20，标题宽 58→54.5，摘要宽 223.5→213.5。 (astra, fable)
5. **Utility links** — 文字 #97999b→#5c6168，与上方摘要的间距 29→38.5，两行行距 28.5→26，字宽 111.5→104。 (astra, fable)
6. **Featured badge** — 平涂 #eceef0 小圆角矩形变成近白、带描边和投影的全圆角胶囊，图标约 18→16，前缀和箭头变深。 (astra, fable)
7. **Event title** — 首行宽 415→378，第二行 161.5→148，行距 56→47.5，整块高 98.5→86.5，换行位置一致。 (astra, fable)
8. **Registration card** — 按钮高 30→36 且文字变近黑，倒计时由全圆角变小圆角且橙色变暗，头像 40→约 42 并加圈，确认行宽 519.5→469 且邮箱不再加粗，页脚分隔线变通栏，页脚文字由浅灰变深灰，二维码、钱包和邀请图标字形不同。 (astra, fable)
9. **About Event** — 小标题到正文的间距 24.5→37.5，段间距 44→39，标题区上方间距 29→37，链接和下划线变深。 (astra, fable)
10. **Backdrop** — 遮罩下画布 #ced0d1→#b6b8b9，封面 #b58285→#a30e22，候选背后页面被模糊而参考清晰。 (astra, fable)
11. **Modal container** — 顶边 y 142→268.5，中心下移约 114，高度约 432→404，圆角约 16→20，表面由半透明近白变纯白。 (astra, fable)
12. **QR frame** — 二维码 200→220，框内上下留白 38→21，框宽高 284×276→304×262，框距票面边缘 28→20，虚线更细更密。 (astra, fable)
13. **Ticket details** — Name 与 Email 列间距 146→160，左内距 28→20，标签由近黑变 #5c6168，分隔线由点线变短划线，标题宽 230→221，邮箱截断多显示一个字母。 (astra, fable)

## Low

1. **Hosted By** — 标题宽 67→62.5，头像 24→26 并加圈，名字宽小约 8.6%，分隔线到头像 16→12，X 图标 #999b9d→#5c6168 且距右缘 2→8。 (astra, fable)
2. **Schedule & venue rows** — 图块底色变近白并带阴影，日期数字变黑变粗，图钉约 17×19→14×17，外链箭头变深，主文字宽 191→187。 (astra, fable)
3. **Event cover** — 圆角约 12→16，四周粉色光晕更浓更远，尺寸同为 330×330。 (astra, fable)
