# 视觉评审汇总：p4-event-ticket / opus-5.6 (v4)

- **去重校准后视觉问题数**：`0/14/2`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — 双栏整体下移 20px（顶边 y 68→88），栏间距由 32px 增至 40px，内容总宽由 928px 增至 936px（左右栏各向外移 4px）。 (astra, fable)
2. **Top navigation** — 主导航左移约 215px（Events x 292→76.5）贴近品牌星标且不再对齐内容栏，Events 变为近黑 `#121416` 选中态，其余项与图标由 `#989A9C` 加深至 `#5C6168`，Create Event 加深至 `#131517`，头像由 24px 增至 32px。 (astra, fable)
3. **Presented by** — Logo（32→40px）与订阅圆钮（30→36px）偏大，订阅图标由人形加勾变为单勾，简介行距由 21px 增至 23px 且前两行重新折行，地球与箭头图标由浅灰加深至 `#5C6168`。 (astra, fable)
4. **Hosted By** — 分隔线由标题下方移至上方，头像由 24px 增至 32px，姓名间距拉宽，X 图标加深至 `#5C6168` 并向内缩进约 8px。 (astra, fable)
5. **Going** — 分隔线由标题下方移至上方，六个头像由 24px 增至 32px，整排堆叠宽度由 95.5px 增至 152px（+59%）。 (astra, fable)
6. **Utility links** — 链接上方多出一条通栏分隔线，文字由浅灰 `#97999B` 加深至 `#5C6168`，Report Event 被挤出 945px 首屏视口底边不可见。 (astra, fable)
7. **Featured badge** — 由无边框浅灰圆角矩形（`#ECEEF0`，192×27.5px）变为带 1px `#DCDCE0` 描边的全圆角胶囊（205×28px），地区图标由圆角方形变为圆形，前缀文字与箭头由浅灰加深至 `#5C6168`。 (fable M, astra L)
8. **Event title** — 字号偏小（约 48→44px），标题由两行（"Ruby SG November / Meetup"）压成单行，下方内容整体上提。 (astra, fable)
9. **Registration card** — 柔和投影与 12px 圆角变为 1px `#E5E6E8` 描边与 16px 圆角，头像由 40px 增至 44px，倒计时由浅灰无边（132×25.5px）变为白底描边（145×30px、橙色 `#E96D23`→`#B34F0E`），操作按钮高由 30px 增至 36px 且图文加深，确认文案由约 16px 缩至 14px 且邮箱与取消链接变黑，底栏分隔线变为通栏、高度由 80px 缩至 64px，页脚标题由浅灰 `#97999B` 变为近黑 `#131517`。 (astra, fable)
10. **About Event** — 分隔线由标题下方移至上方，小标题放大且与下段间距由 24px 拉大至 43.5px，正文行距由 24px 增至 26px 且折行改变，链接由灰字浅下划线变为近黑 `#131517` 加深下划线。 (astra, fable)
11. **Backdrop** — 遮罩由浅色半透明雾面（画布 `#CED0D1`、封面灰粉 `#B58285`、轮廓清晰）变为压暗磨砂模糊（画布 `#B6B8B9`、封面深红 `#A30D22`、背景文字发虚）。 (astra, fable)
12. **Modal container** — 弹窗垂直居中下移约 88.5px（顶边 y 142→230.5），尺寸由 340×432.5px 增至 352×485px，顶部多出 "Your Ticket" 标题栏与右上角 × 关闭按钮，表面由微透 `#F8F8F8` 变为纯白 `#FFFFFF`，底部投影变短。 (astra, fable)
13. **QR frame** — 二维码由 200×200px 放大至 240×240px（+20%），虚线框由 284×275px 增至 304–312×290px，码到框四周留白收窄，2px 浅灰虚线变为 1px 细虚线。 (astra, fable)
14. **Ticket details** — 活动名由左对齐变为居中且缩小，通栏 2px 点线变为缩进 1px 短虚线，Name/Email 标签由近黑变为 `#5C6168`，两列由等宽截断邮箱变为不等宽且完整展示邮箱。 (astra, fable)

## Low

1. **Event cover** — 圆角由约 12px 增至 16px，四周粉色环境光晕明显变淡。 (astra, fable)
2. **Schedule & venue rows** — 日期与定位图块主体由透明底变为纯白 `#FFFFFF`，日期数字由灰加深至近黑，图块与文字间距由 16px 缩至 12px，外链箭头加深。 (astra, fable)
