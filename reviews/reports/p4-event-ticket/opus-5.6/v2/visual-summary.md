# 视觉评审汇总：p4-event-ticket / opus-5.6 (v2)

- **去重校准后视觉问题数**：`0/13/3`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — 内容区整体下移 20px（顶边 y 68→88），总宽由 928px 增至 980px，栏间距由 32px 近翻倍至 60px，右栏增宽 24px。 (astra, fable)
2. **Top navigation** — 主导航左移约 210px 贴近品牌星标且不再对齐内容栏，Events 变为近黑 `#121416` 选中态，其余项与图标加深至 `#5C6168`，头像由 24px 增至 32px。 (astra, fable)
3. **Presented by** — Logo（32→40px）与订阅圆钮（30→36px）偏大，社区名称缩小（宽 127→116px），订阅图标由人像加勾变为单个对勾，简介行距由 21px 增至 23px 且折行改变。 (astra, fable)
4. **Hosted By** — 分隔线由标题下方移至上方，头像由 24px 增至 32px，姓名缩小且偏细（宽 110→101px），X 图标由浅灰 `#999B9D` 加深至 `#5C6168` 且内缩。 (astra, fable)
5. **Going** — 分隔线由标题下方移至上方，六个头像直径由 24px 增至 32px，整排宽由 95.5px 增至 152px，叠放明显摊开。 (astra, fable)
6. **Utility links** — 链接上方多出一条通栏分隔线（y=902，`#E1E3E5`），文字由浅灰 `#97999B` 加深至 `#5C6168`，Report Event 被挤出视口仅见 Contact the Host。 (astra, fable)
7. **Event title** — 字号偏小（约 48→44px）且右栏变宽，标题由两行（"Ruby SG November / Meetup"）压成一行，下方内容整体上移。 (astra, fable)
8. **Registration card** — 阴影卡片变为 1px `#E5E6E8` 描边卡片，倒计时由浅灰无边（高 26px）变为白底描边（高 30px、橙色 `#DD743A`→`#C85D17`），操作按钮高由 30px 增至 36px，确认文案缩小且邮箱与取消链接变黑，内部分隔线变为通栏，页脚标题由浅灰 `#97999B` 变为近黑 `#131517`。 (astra, fable)
9. **About Event** — 分隔线由标题下方移至上方，小标题放大至 18px（宽 355→386px）且与下段间距由 24px 拉大至 44px，链接由灰字 `#696E73` 浅下划线变为近黑 `#131517` 下划线，正文行距由 24px 增至 26px。 (astra, fable)
10. **Backdrop** — 遮罩由浅色半透明雾化（画布 `#CED0D1`、封面灰粉 `#B58285`）变为 25% 黑色压暗加 2px 模糊（画布 `#B6B8B9`、封面深红 `#A30D22`），背景文字虚化。 (astra, fable)
11. **Modal container** — 弹窗垂直居中下移约 110px（顶边 y 142→252.5），顶部多出 "Ticket QR Code" 标题栏与右上角 X 关闭按钮，表面由微透灰白变为不透明纯白 `#FFFFFF`。 (astra, fable)
12. **QR frame** — 虚线框由 284×276px 缩至 242×242px（宽 −15%），码到框的内边距由 38–42px 缩至 21px，2px 浅灰虚线变为 1px 细虚线。 (astra, fable)
13. **Ticket details** — 活动名由左对齐变为居中且缩小（宽 230→203px），通栏 2px 点线变为缩进 1px 虚线，Name/Email 标签由近黑变为 `#5C6168`，邮箱由省略截断变为完整展示并挤占 Name 列宽。 (astra, fable)

## Low

1. **Event cover** — 圆角由约 12px 增至 16px，外缘多出 1px 浅灰描边，底部偏重的粉色光晕变为更淡且四边均匀的微弱光晕。 (astra, fable)
2. **Featured badge** — 外形由小圆角矩形变为全圆角胶囊（宽 192→203px），绿色图标由圆角方变为圆形，前缀与箭头加深至 `#5C6168`。 (astra, fable)
3. **Schedule & venue rows** — 图块描边由 `#E4E6E7` 加深至 `#D4D4D4`，外链箭头加深至 `#5C6168`，日期与时间行字宽略增。 (astra, fable)
