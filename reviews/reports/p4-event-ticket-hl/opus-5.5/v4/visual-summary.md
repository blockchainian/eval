# 视觉评审汇总：p4-event-ticket-hl / opus-5.5 (v4)

- **去重校准后视觉问题数**：`0/4/9`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Top navigation** — 左侧导航右移（Events 图标 292→308.5，品牌星标右移 8.5px 且造型不同），右侧整组左移 6–26.5px，图标偏小，文字从约 #a0a0a2 加深到 #6b7078。 (astra, fable)
2. **Going** — 头像堆叠宽 95.5→114px，宽了 19%，步距约 14.3→18px，右端多出 18.5px。 (astra, fable)
3. **Utility links** — Contact the Host 和 Report Event 从 #9da0a2 加深到 #5c6168，和摘要文字同色，弱化层级消失。 (astra, fable)
4. **Registration card** — 倒计时强调色 #df743a→#a84c0c；底栏文字 #9ea0a2→#6b7078 且标题更细，起点右移 4px、箭头左移 4px；卡内内容右移 2px；按钮各窄约 3–4px；二维码、钱包、邀请图标造型不同；取消行宽 460→447.5px。 (astra, fable)

## Low

1. **Presented by** — 订阅圆钮 30→32px 且人像造型不同；名称箭头和地球图标加深到 #6b7078；小标签宽约 3px；简介首行宽 328→322.5px。 (astra, fable)
2. **Hosted By** — 姓名起点 324.5→326.5px，X 图标左移 2px 并从约 #9fa1a3 加深到 #6b7078，标题和分隔线颜色略深。 (astra, fable)
3. **Featured badge** — Featured in 和箭头从约 #999b9d 加深到 #5c6168，地区名到箭头的间距 9.5→15px，胶囊宽约 192→195px。 (astra, fable)
4. **Schedule & venue rows** — 日期数字 #646668→#131517，图块描边 #e6e1e3→#d3cfd2，月份底色更浅，图钉 17×20→14×17px，外链箭头 8→7px 且更深，文字起点左移 2px。 (astra, fable)
5. **About Event** — 粗体小标题行宽 355→347px、字重略轻，栏目标题宽 80→78.5px，链接下划线加深到 #d3d5d7，分隔线 #e4e6e7→#e1e3e5。 (astra, fable)
6. **Backdrop** — 遮罩下封面颜色 #b58285→#a8767e，偏暗偏紫，画布同为 #ced0d1。 (astra, fable)
7. **Modal container** — 底部阴影更浅（#a4a4a6→#acadae），两侧阴影更深（#c7c9ca→#bdbfc0），票面左上和底部更白（#efefef→#fbfbfb），高 432→434px。 (astra, fable)
8. **QR frame** — 虚线边框粗 2→1px、线段 4→3px，230px 内段数 38→47；二维码 200×200→198×197px，码块 #131517→纯黑、空隙变纯白。 (astra, fable)
9. **Ticket details** — 分隔线从约 2px 粗的圆点变成 1px 粗的短划线。 (astra, fable)
