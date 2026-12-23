# 视觉评审汇总：p4-event-ticket-hl / gemini-4-neon (v7)

- **去重校准后视觉问题数**：`0/10/6`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Top navigation** — 品牌星标由 18×19 px 缩至 13×13 px 并右移（x=17→29.5），导航文字与图标由浅灰 `#989a9c`–`#a5a5a7` 加深至 `#5c565f`–`#6b6670`，与 Create Event 层级差缩小；右侧时钟、Create Event 与搜索左移 6–15 px，头像由 24 px 增至 26 px 且多出灰边。 (astra, fable)
2. **Event cover** — 封面四周红色光晕过大且偏灰粉，向左扩至 x=212、向上漫入导航栏直至视口顶部（导航区同点底色 `#f4eff1`→`#f0dce1`，底部阴影 `#f1cace`→`#dfc3c8`）。 (astra, fable)
3. **Presented by** — 社区标志由 32×32 px 放大至 36×36 px 且带灰边，社区名由 127 px 缩窄至 115.5 px 并加粗；订阅圆钮由 30 px 增至 32 px 且图标改为深色 `#1a1417` 的 UserCheck；简介首行缩窄（328→313.5 px），末行由 "new friends." 变为 "friends."。 (astra, fable)
4. **Going** — 六个头像直径由 24 px 增至 26 px 并加 2 px 描边，中心步距由 14 px 增至 20 px，整排宽度由 95 px 扩至 126 px（增宽约 33%）。 (astra, fable)
5. **Event title** — 标题字号由约 48 px 降至 44 px 并收紧字距，原图两行（"November" 后折行）被挤成单行，导致下方日期块、报名卡与 About Event 整体上移约 53–63 px。 (astra, fable)
6. **Registration card** — 倒计时强调色由亮橙 `#e67941`/`#e96d23` 变为暗橙 `#b85214`，确认文案字号由约 16 px 降至 14 px 且邮箱失去加粗；按钮文字由 `#5d5f61` 加深至 `#131517`，二维码、钱包与邀请图标样式不符；底部分隔线由缩进 18 px 变为通栏，底部行高由 81–82 px 压至 70 px 且文字由浅灰 `#9ea0a2` 加深至 `#555a62`。 (astra, fable)
7. **Backdrop** — 遮罩仅叠加约 15% 黑色压暗，缺少原图冲淡背景对比度的中灰蒙层效果；遮罩下红色封面为鲜红 `#b90f27`（原图灰粉 `#b58285`），黑色标题保持 `#101214`（原图 `#656768`–`#717578`）。 (astra, fable)
8. **Modal container** — 弹窗整体下移 135 px（顶边 y=142→277，居中于视口而非中上部），高度由 432.5 px 缩至 391.5 px；表面为不透明纯白 `#ffffff`（缺少原图 `#f8f8f8` 半透明淡粉透色），底部阴影偏浅。 (astra, fable)
9. **QR frame** — 虚线框由 284×276 px 变为更宽更矮的 308×250 px，距弹窗边距由 28 px 缩至 16 px（二维码上下留白 36–38→24–25 px，左右 42→53–54 px），虚线线宽由 2 px 减至 1 px。 (astra, fable)
10. **Ticket details** — 分隔线由通栏 2 px 点线改为两端缩进 16 px 的 1 px 虚线；Name/Email 标签由近黑 `#090b0a`/`#151515` 变为灰色 `#555a62` 且字号偏小，字段值由约 16 px 常规改为 14 px 加粗，标签与值的视觉层级反转。 (astra, fable)

## Low

1. **Page layout** — 画布色 `#f3f5f7` 与两栏宽度一致，主内容起点整体下移 4 px（y=68→72）。 (astra, fable)
2. **Hosted By** — 主持人姓名由约 16 px 缩至 14 px（Ted Johansson 宽 110→100.5 px），两行步距由 38 px 缩至 36 px，X 图标左移约 6 px 且颜色由 `#999b9d` 加深至 `#666c75`。 (astra, fable)
3. **Utility links** — Contact the Host 与 Report Event 颜色由浅灰 `#9ea0a2`–`#a3a5a6` 加深至 `#666c75`，行距由 28.5 px 缩至 25 px。 (astra, fable)
4. **Featured badge** — 徽章由高 27–27.5 px 的小圆角矩形变为高 24 px 的全圆角胶囊，"Featured in" 前缀与箭头由 `#969899`–`#9d9fa0` 加深至 `#555961`–`#666c75`。 (astra, fable)
5. **Schedule & venue rows** — 日期数字 "13" 由灰色 `#646568` 变为近黑加粗 `#1a1517`，两行主文字加重，图块内底偏白带粉（`#fbf6f8`），定位针略小且外链箭头变深。 (astra, fable)
6. **About Event** — 小标题到下方段落的步距由 24.5 px 增至 39 px（多出约 15 px 空隙），链接颜色与下划线较原图更深。 (astra, fable)
