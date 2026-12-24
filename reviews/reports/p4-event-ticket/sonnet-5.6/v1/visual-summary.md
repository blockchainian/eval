# 视觉评审汇总：p4-event-ticket / sonnet-5.6 (v1)

- **去重校准后视觉问题数**：`0/14/2`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — 内容区整体下移约 28px（顶边 y 68→96），总宽由 928px 增至 952px，栏间距由 32px 增至 48px，右栏由 566px 增至 574px。 (astra, fable)
2. **Top navigation** — 主导航左移约 205px 贴近品牌星标且不再对齐内容左栏，Events 变为近黑 `#131517` 选中态，其余项、时钟与图标加深至 `#5C6168`，头像由 24px 增至 32px。 (astra, fable)
3. **Event cover** — 封面周围明显的粉红环境光晕几乎消失，圆角由约 12px 增至 16px，外缘多出 1px 浅色描边。 (astra, fable)
4. **Presented by** — 订阅控件由直径 30px 圆形人像勾图标按钮变为 89×32px “Subscribed” 文字胶囊，Logo 由 32px 增至 40px，社区名称缩小且变粗，简介行距由 21px 增至 23px 且换行改变。 (astra, fable)
5. **Hosted By** — 分隔线由标题下方移至上方，头像由 24px 增至 28px，姓名缩小（宽 110→100.5px），X 图标由浅灰加深至 `#5C6168`。 (astra, fable)
6. **Going** — 分隔线由标题下方移至上方，六个头像直径由 24px 增至 32px，整组宽度由 95.5px 扩至 152px，摘要文字由灰 `#5C6064` 变为近黑 `#131517`。 (astra, fable)
7. **Utility links** — 受左栏累计增高影响，Report Event 被挤出 945px 首屏视口外仅见 Contact the Host，且链接文字由浅灰 `#97999B` 加深至 `#5C6168`。 (astra, fable)
8. **Event title** — 标题字形高度缩小约 21%（约 43.5→34.5px），由两行（"Ruby SG November / Meetup"）压成一行，下方内容整体上移。 (astra, fable)
9. **Registration card** — 卡高由 301px 缩至 282px，底部阴影变为细描边，操作按钮高由 30px 增至 35–36px 且图标轮廓不同，确认文案缩小而邮箱与取消链接变为近黑，底栏分隔线变为通栏、行高由 80px 缩至 60px，底栏标题由浅灰变为近黑 `#131517`。 (astra, fable)
10. **About Event** — 分隔线由标题下方移至上方，小标题与下段间距由 24px 拉大至 38px，行内链接由灰字浅下划线变为近黑下划线，正文行距由 24px 增至 26px 且末段换行改变。 (astra, fable)
11. **Backdrop** — 遮罩由浅色半透明雾化（画布 `#CED0D1`、封面灰粉 `#B58285`）变为深色压暗加背景模糊（画布 `#B6B8B9`、封面深红 `#A30D22`）。 (astra, fable)
12. **Modal container** — 弹窗垂直居中下移约 108–115px（顶边 y 142→250），右上角多出 “×” 关闭按钮与顶部留白，表面由微透灰白变为不透明纯白 `#FFFFFF`。 (astra, fable)
13. **QR frame** — 二维码由 200px 放大至 224px，虚线框由 284×276px 缩至 258×258px，内边距由 36–40px 缩至 16–17px，2px 虚线变为 1px 细虚线。 (astra, fable)
14. **Ticket details** — 活动名由左对齐变为居中且缩小（宽 230→212px），通栏 2px 点线变为缩进 1px 虚线，Name/Email 标签变灰、字段值缩小，邮箱截断位置后移。 (astra, fable)

## Low

1. **Featured badge** — 外形由浅灰无边小圆角矩形（`#ECEEF0`）变为近白描边全圆角胶囊（`#F8F8FA`），绿色图标由圆角方变为圆形，前缀与箭头加深至 `#5C6168`。 (astra, fable)
2. **Schedule & venue rows** — 两个 40×40 图块底色由近画布浅灰变为纯白，日期数字由灰变近黑半粗，图块到文字间距由 16px 缩至 12px，外链箭头加深至 `#5C6168`。 (astra, fable)
