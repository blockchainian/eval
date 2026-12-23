# 视觉评审汇总：p4-event-ticket / gpt-6.2-sol (v4)

- **去重校准后视觉问题数**：`0/14/2`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Page layout** — 内容区整体下移约 37px（顶边 y 68→105），总宽由 928px 增至 952px，栏间距由 32px 增至 40px。 (astra, fable)
2. **Top navigation** — 主导航左移 174px 贴近品牌星标且不再对齐内容栏，多出 y=64 通栏底线，Events 变为近黑 `#131517` 选中态，右侧头像由 24px 增至 32px。 (astra, fable)
3. **Event cover** — 封面周围及底部的粉红环境光晕几乎消失（底边下 10px 处 `#F2CFD4` → `#F2F0F3`，强度仅约五分之一），外缘多出 1px 灰边 `#E0DCDE`。 (astra, fable)
4. **Presented by** — 封面下方空隙由 28px 增至 68px，Logo（32→40px）与订阅圆钮（30→36px）偏大，订阅图标由人像加勾变为深色铃铛加勾，简介折行改变。 (astra, fable)
5. **Hosted By** — 分隔线由标题下方移至上方，标题由灰变近黑 `#131517`，头像由 24px 增至 28px，姓名偏细缩小约 10%，X 图标由浅灰变深灰 `#5C6168`。 (astra, fable)
6. **Going** — 分隔线由标题下方移至上方，六个头像直径由 24px 增至 28px，整排宽由 95px 增至 138px，叠放明显散开。 (astra, fable)
7. **Utility links** — Contact the Host 与 Report Event 由上下两行浅灰 `#97999B` 改为并排同行深灰 `#5C6168`，且因左栏下移掉至 y=941.5 视口底边，仅露出约 3.5px。 (astra, fable)
8. **Featured badge** — 由无边框浅灰圆角块（高 28px、`#ECEEF0`）变为带 `#E5E6E8` 描边的白底胶囊（高 32px、`#F8F8FA`），绿色图标由圆角方变为圆形，前缀加深至 `#5C6168`。 (astra, fable)
9. **Registration card** — 阴影卡片变为 `#E5E6E8` 描边卡片，操作按钮高由 30px 增至 36px，倒计时橙色由 `#E8763C` 变暗棕 `#A7470D`，确认文案缩小约 9%，内部分隔线变为通栏，页脚标题由浅灰 `#97999B` 变为近黑 `#131517`。 (astra, fable)
10. **About Event** — 分隔线由标题下方移至上方，正文缩小约 8% 且段距由 44px 缩至 35px，小标题加粗并与下段间距由 24px 增至 35px，链接由浅灰下划线变为近黑 `#131517` 实线下划线。 (astra, fable)
11. **Backdrop** — 遮罩由浅色半透明雾化（画布 `#CED0D1`、封面灰粉 `#B58285`）变为深色加模糊（画布 `#B6B8B9`、封面深红 `#A30D22`），背景文字发虚。 (astra, fable)
12. **Modal container** — 弹窗垂直位置偏低约 112px（顶边 y 142→253.5），顶部多出 "Ticket QR Code" 标题栏和右上角关闭按钮，表面由微透灰白 `#F8F8F8` 变为不透明纯白 `#FFFFFF`。 (astra, fable)
13. **QR frame** — 虚线框由 284×276px 缩至 234×234px，码到框的内边距由 38–42px 缩至 16–17px，2px 浅灰虚线变为 1px 细虚线。 (astra, fable)
14. **Ticket details** — 活动名由左对齐变为居中且缩小约 9%，通栏 2px 点状线变为缩进 1px 虚线，Name/Email 标签由近黑变为 `#5C6168`，姓名缩小约 10%，邮箱截断位置不同。 (astra, fable)

## Low

1. **Event title** — 断行与参考一致，但笔画偏粗（700 字重），两行基线间距紧约 3px（55→52px）。 (astra, fable)
2. **Schedule & venue rows** — 主文字略小约 6.5% 且偏粗，日历数字与定位针由灰变为近黑 `#131517`，外链箭头加深且间距收紧。 (astra, fable)
