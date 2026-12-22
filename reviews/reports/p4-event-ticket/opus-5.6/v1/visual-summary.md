# 视觉评审汇总：p4-event-ticket / opus-5.6 (v1)

- **去重校准后视觉问题数**：`0/13/3`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — 内容区加宽 928→960px（右栏 566→590px、栏距 32→40px），两栏起点下移 y=68→88px。 (astra, fable)
2. **Top navigation** — 导航项贴近品牌星标（Events 起点 x=292→70px）而非对齐内容左边线，文字和图标加深两档，Events 出现高亮选中态，右侧控件左移，头像 24→28px。 (astra, fable)
3. **Presented by** — 社区标志 32→36px，订阅圆钮 30→36px 且图标由人像加勾变为单勾，简介行距 21→23px 并重新换行，地球图标加深。 (astra, fable)
4. **Hosted By** — 分隔线移至标题上方，头像 24→28px，X 图标由浅灰加深到 #525252。 (astra, fable)
5. **Going** — 分隔线移至标题上方，六张头像放大 24→32px、重叠减少，整排宽 96→152px。 (astra, fable)
6. **Utility links** — 链接文字由 #9ea0a2 加深至 #525252，行距 28→36px，Report Event 几乎掉出视口底边。 (astra, fable)
7. **Event title** — 字号偏小且右栏偏宽，两行主标题压成单行，高度 98→42px。 (astra, fable)
8. **Registration card** — 无边阴影卡片变为 1px 描边白边卡片，圆角 12→16px；倒计时改为白底描边且橙色偏暗；按钮加高 30→36px 且图标不同；底部分隔线通栏且 Get Ready 行由淡灰变为深色。 (astra, fable)
9. **About Event** — 分隔线移至标题上方，小标题放大且与下文间距拉大，正文行距 24→26px、折行改变，链接与下划线加深。 (astra, fable)
10. **Backdrop** — 遮罩由清晰褪白浅灰变为暗黑 25% 叠加 2px 背景模糊。 (astra, fable)
11. **Modal container** — 弹窗垂直居中导致顶边下移 108.5px（y=142→250.5px），表面由微透灰白变为纯白，右上角多出 36px 圆形关闭按钮。 (astra, fable)
12. **QR frame** — 虚线框由 284×276px 缩为 250×250px，内边距由 42/38px 缩至 25px。 (astra, fable)
13. **Ticket details** — 标题改为居中，通栏点线变为缩进细虚线，Name/Email 标签变灰、值变小，邮箱列左移且截断位置明显后移。 (astra, fable)

## Low

1. **Event cover** — 圆角 10–12→16px，底部集中粉红光晕变为四周均匀淡光晕。 (astra, fable)
2. **Featured badge** — 圆角矩形改为全圆角描边胶囊（192×28→204×30px），图标变为圆形，前缀与箭头偏深。 (astra, fable)
3. **Schedule & venue rows** — 方块描边与外链箭头加深，日期和地点文字略宽、主次对比略弱。 (astra, fable)
