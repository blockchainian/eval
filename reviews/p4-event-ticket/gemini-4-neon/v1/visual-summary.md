# 视觉评审汇总：p4-event-ticket / gemini-4-neon (v1)

- **去重校准后视觉问题数**：`0/11/5`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Modal container** — 弹窗整体下移约 121px，内边距和圆角偏小。 (astra, fable)
2. **Backdrop** — 遮罩只压暗 18%，没有参考图的雾化褪色效果。 (astra, fable)
3. **Registration card** — 页脚行颜色、确认文案字号、倒计时胶囊和分隔线都与参考不符。 (astra, fable)
4. **Top navigation** — 导航项全部变深，品牌图标和文字偏小，右侧间距变宽。 (astra, fable)
5. **Event cover** — 环境光晕扩散范围约为参考的 2.8 倍，并盖到右栏内容上。 (astra, fable)
6. **Presented by** — 字号偏小导致简介换行不同，社群 logo 偏大。 (astra, fable)
7. **Hosted By** — 主办人姓名小约 12%，行距更紧，X 图标变深。 (astra, fable)
8. **Ticket details** — 标题和取值小约 10%，标签由近黑变成灰色，邮箱截断位置不同。 (astra, fable)
9. **Going** — 头像组由 95.5 px 加宽至 114 px，摘要文字偏小。 (astra, fable)
10. **About Event** — 段间距缩短，后文提前约 11.5 px，底部多露出一行正文。 (astra, fable)
11. **QR frame** — 虚线框更宽更矮，二维码从 200 px 放大到 216 px，留白从 28 px 缩至 20 px。 (astra, fable)

## Low

1. **Utility links** — 两个链接从浅灰变为深灰，文字略小。 (astra, fable)
2. **Page layout** — 两栏间距多 4px，右栏起点右移并变窄 4px。 (astra, fable)
3. **Featured badge** — 徽章是全圆胶囊而不是小圆角矩形，标签变深。 (astra, fable)
4. **Event title** — 标题更粗，行距紧 4px。 (astra, fable)
5. **Schedule & venue rows** — 图标方块有白底，日期数字和主文字更重，外链箭头变深。 (astra, fable)
