# 视觉评审汇总：p4-event-ticket / gemini-4-neon (v1)

- **去重校准后视觉问题数**：`0/14/2`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — 两栏起点下移 20px（顶边 y 68→88），内容总宽由 928 缩至 916，栏间距由 32 增至 40，右栏由 566 缩至 546。 (astra, fable)
2. **Top navigation** — 导航收进约 1232 宽的居中容器，品牌标与 Events 不再贴边及对齐内容左栏；Events 变为近黑实心激活态，其余控件加深至 `#5C6168`，右侧头像由 24 增至 32–34px。 (astra, fable)
3. **Presented by** — 订阅按钮由 30px 浅灰人像带勾变为 36px 近黑实心圆白勾，社群 Logo 由 32 增至 40px，简介行距增宽并改变断句，网站地球图标右缩且加深。 (astra, fable)
4. **Hosted By** — 分隔线由标题下方移至上方，标题与姓名缩小一档（14→12px、16→14px），头像由 24 增至 28px，X 图标加深并内缩。 (astra, fable)
5. **Going** — 分隔线由标题下方移至上方，六个头像直径由 24 增至 28px、整排宽由 95.5 增至 128px，标题与摘要缩小一档。 (astra, fable)
6. **Utility links** — 链接上方多出一条分隔线，文字由浅灰 14px 变为 `#5C6168` 12px，摘要间距拉大导致首屏仅露出 Contact the Host，Report Event 掉出视口。 (astra, fable)
7. **Event title** — 标题由约 48px 双行（“Ruby SG November / Meetup”）缩为 36px 单行，下方内容整体上移。 (astra, fable)
8. **Schedule & venue rows** — 两个 40×40 图块由透底描边变为纯白底，日期数字转黑加粗，定位针缩小，主副文字缩小一档（16→14px、14→12px），外链箭头加深。 (astra, fable)
9. **Registration card** — 柔和外阴影变为 1px 描边，倒计时变为白底描边且橙色变暗，按钮高由 30 增至 36px 且图标轮廓不同，邮箱、取消链接和页脚标题均由灰色提成近黑，页脚分隔线变为通栏。 (astra, fable)
10. **About Event** — 分隔线由标题下方移至上方，粗体小标题与正文间距由 24 拉大至 40px，链接由浅灰浅下划线变为近黑深下划线。 (astra, fable)
11. **Backdrop** — 遮罩由清晰淡化雾面（画布 `#CED0D1`、封面淡粉 `#B58285`）变为压暗加明显模糊（画布 `#B6B8B9`、封面深红 `#A30D22`）。 (astra, fable)
12. **Modal container** — 弹窗顶边下移约 102px（y 142→244.5）且略放大（340×433→368×457），顶部多出 “Ticket Pass” 标题栏与关闭 X，表面由微透灰白变为不透明纯白。 (astra, fable)
13. **QR frame** — 虚线框由 284×276 缩至 262×262，2px 虚线变 1px，二维码由 200 增至 220px，四周留白减半（约 38–42→20–21px）。 (astra, fable)
14. **Ticket details** — 活动名由左对齐变为居中且缩小（宽 230→203），通栏 2px 点线变为内缩 1px 虚线，Name/Email 标签变灰缩小，字段值偏小且邮箱截断位置延后。 (astra, fable)

## Low

1. **Event cover** — 圆角由约 12 增至 16px，外缘多出 1px 细边，四周与底部粉红色环境光晕几乎不可见。 (astra, fable)
2. **Featured badge** — 由无边框浅灰圆角块（`#ECEEF0`）变为白底 1px 描边全圆角胶囊，绿色图标由圆角方变为圆形，前缀与箭头加深至 `#5C6168`。 (astra, fable)
