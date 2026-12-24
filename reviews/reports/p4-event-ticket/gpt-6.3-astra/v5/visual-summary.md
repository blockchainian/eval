# 视觉评审汇总：p4-event-ticket / gpt-6.3-astra (v5)

- **去重校准后视觉问题数**：`0/13/3`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — 内容区从 928px 扩至 976px，栏间距从 32px 增至 58px，两栏起点整体下移 36px，首屏少显示一段正文。 (astra, fable)
2. **Top navigation** — 品牌标放大且变黑，三项导航左移贴近品牌而非对齐左栏，整体字色与图标明显加深，头像从 24px 增至 32px。 (astra, fable)
3. **Presented by** — 社区标志从 32px 放大到 40px，订阅圆钮放大并由人形图标换为对勾，简介断行变化，网站图标加深。 (astra, fable)
4. **Hosted By** — 分隔线移至标题上方而非下方，头像放大至 28px 而姓名缩小，X 图标变大变深。 (astra, fable)
5. **Going** — 分隔线移至标题上方，六个头像直径由 24px 放大至 32px 且叠放变松，整排宽度从 96px 增至 152px。 (astra, fable)
6. **Featured badge** — 浅灰圆角矩形变为带描边的白色全圆角胶囊，表面明暗反转，地区图标由圆角方形变为圆形。 (astra, fable)
7. **Event title** — 字号偏大、字重偏重，断行从 "Ruby SG November / Meetup" 变为 "Ruby SG / November Meetup"。 (astra, fable)
8. **Registration card** — 无边投影卡变为描边平卡，倒计时数字与按钮放大（高 30px→36px），确认邮箱与准备就绪底栏文字明显加重。 (astra, fable)
9. **About Event** — 分隔线移至标题上方，小标题独立成段且加粗，正文链接由灰色改为黑色实线下划线。 (astra, fable)
10. **Backdrop** — 遮罩由浅色清晰薄纱变为深色压暗加 2px 模糊，底层页面文字失焦且封面红更抢眼。 (astra, fable)
11. **Modal container** — 弹窗垂直居中下移约 115px，右上角多出关闭按钮，表面由半透灰白变为不透明纯白。 (astra, fable)
12. **QR frame** — 虚线框从 284×276 缩至 242×242，框内留白减半而框外留白变多，虚线变细。 (astra, fable)
13. **Ticket details** — 票名由左对齐变为居中且偏小，通栏点线变为内缩虚线，Name/Email 标签变灰，邮箱列变宽。 (astra, fable)

## Low

1. **Event cover** — 封面圆角从约 12–16px 增至约 24px，红色光晕由偏下方投射变为四周均匀扩散。 (astra, fable)
2. **Utility links** — Contact the Host 与 Report Event 颜色由浅灰加深至 `#5C6168`。 (astra, fable)
3. **Schedule & venue rows** — 40×40 图块描边、日期数字、定位图标与外链箭头颜色偏深，图文间距由 16px 缩至 12px。 (astra, fable)
