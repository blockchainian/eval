# 视觉评审汇总：p4-event-ticket / gemini-4-neon (v4)

- **去重校准后视觉问题数**：`0/13/3`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — 两栏起点下移约 21px（顶边 y 68→89–90），栏间距由 32px 增至 40px，右栏微缩约 4–6px。 (astra, fable)
2. **Top navigation** — 导航项左移约 165px 贴近星标且不再对齐内容栏，多出 y=56 通栏底线 `#E0E3E5`，Events 变为近黑 `#131517` 选中态，其余项加深至 `#5C6168`，右侧头像由 24px 增至 32px。 (astra, fable)
3. **Presented by** — 平铺社区信息被包进 330×187px 带边框浅色卡片（`#F8F8FA`），Logo 由 32px 增至 38–40px，订阅图标由人像加勾变为单个对勾，简介行宽缩短并把下方各段推低约 50px。 (astra, fable)
4. **Hosted By** — 分隔线由标题下方移至上方，姓名缩小约 9% 且笔画偏细，X 图标由浅灰 `#999B9D` 加深至 `#5C6168` 且内缩。 (astra, fable)
5. **Going** — 分隔线由标题下方移至上方，六个头像直径由 24px 增至 28px，整排宽由 95.5px 增至 128px，重叠明显减少。 (astra, fable)
6. **Utility links** — 链接上方多出一条 330px 通栏分隔线，文字由浅灰 `#97999B` 加深至 `#5C6168`，视口内仅露出 Contact the Host，Report Event 被挤出首屏。 (astra, fable)
7. **Event title** — 字号偏小（42px、字形高 43.5→40px），标题由两行（"Ruby SG November / Meetup"）缩成一行，下方内容整体上移。 (astra, fable)
8. **Registration card** — 阴影卡片变为 1px `#E5E6E8` 描边卡片，倒计时由浅灰底变为白底描边（宽 128→143px、橙色 `#E96D23`→`#C85D17`），操作按钮高由 30px 增至 36px，确认文案缩小约 9%，内部分隔线变为通栏，页脚标题由浅灰 `#97999B` 变为近黑 `#131517`。 (astra, fable)
9. **About Event** — 分隔线由标题下方移至上方，小标题到下段正文间距由 24.5px 拉大至 39px，链接由灰蓝 `#696E74` 浅下划线变为近黑 `#131517` 深下划线。 (astra, fable)
10. **Backdrop** — 遮罩由浅灰半透明雾化（画布 `#CED0D1`、封面灰粉 `#B58285`）变为 25% 黑色压暗加模糊（画布 `#B6B8B9`、封面深红 `#A30D22`），背景文字发虚。 (astra, fable)
11. **Modal container** — 弹窗垂直居中下移约 130px（顶边 y 142→272.5），右上角多出 X 关闭按钮，高度缩至 401px 且表面由微透灰白 `#F8F8F8` 变为不透明纯白 `#FFFFFF`。 (astra, fable)
12. **QR frame** — 虚线框由 284×276px 缩至 244×244px，二维码由 200px 增至 210px 且外角被裁圆，码到框的内边距由 38–42px 缩至 17px，2px 虚线变为 1px。 (astra, fable)
13. **Ticket details** — 活动名由左对齐变为居中且缩小约 17%（宽 230→190px），通栏 2px 点线变为缩进 1px 虚线，Name/Email 标签由近黑变灰 `#5C6168`，姓名缩小约 16%，邮箱截断位置不同。 (astra, fable)

## Low

1. **Event cover** — 圆角由约 12px 增至 16px，外缘多出细边，周围及底部粉色环境光晕几乎不可见（强度仅约十分之一）。 (astra, fable)
2. **Featured badge** — 由无边框浅灰圆角块（`#ECEEF0`）变为带 1px 描边的浅色胶囊（`#F8F8FA`），绿色图标由圆角方变为圆形，前缀加深至 `#5C6168`。 (astra, fable)
3. **Schedule & venue rows** — 两个 40×40px 图块由接近画布色变为白底，日历数字与外链箭头加深变粗，行间留白收紧。 (astra, fable)
