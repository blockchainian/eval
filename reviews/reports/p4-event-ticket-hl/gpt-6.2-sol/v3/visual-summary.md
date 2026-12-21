# 视觉评审汇总：p4-event-ticket-hl / gpt-6.2-sol (v3)

- **去重校准后视觉问题数**：`0/2/10`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Top navigation** — 弱化色变量 --text-tertiary 让品牌标、导航项、时钟、搜索、铃铛由 (152,154,156) 变为 (100,108,113)，Create Event 与它们的差距从 64 级缩到 8 级，同一变量还带深了网站图标、X 图标、两个工具链接、场地箭头和卡片页脚；品牌标 19.5×19 变 17×17，票形和日历图标字形不同，Discover 右移 2 px，时钟和 Create Event 左移 3 px。 (astra, fable)
2. **Registration card** — 倒计时强调色由 (221,119,64) 变为 (169,74,16)，邮箱丢了半粗，卡片上沿多一条 #e8e9ea 实线，扫码、钱包、邀请图标字形不同，撇号由弯变直，取消行右端 1134→1144.5 且下划线 #e7e6e9→#c1c6cb，胶囊底色 (242,244,245)→(237,239,240)，页脚文字右移 2 px。 (astra, fable)

## Low

1. **Presented by** — 社区名宽 127→133 且下移 2.5 px，箭头左缘 471→478.5、下移 4 px，订阅图标字形不同并下移约 2 px。 (astra, fable)
2. **Hosted By** — 两行姓名宽 110→116.5、75.5→78.5，第二行上移 2.5 px，X 图标右移 3.5 px、尺寸 13→11.5，Hosted By 标题略粗。 (astra, fable)
3. **Going** — 叠放头像之间的浅色描边由 2.5 到 3 px 变为 1 px。 (astra)
4. **Featured badge** — Featured in 由 (145,147,149) 变为 (92,100,105)，箭头同样变深并右移 2.5 px，底色 (236,238,240)→(234,236,238)，胶囊右缘外扩约 2.5 px。 (astra, fable)
5. **Event title** — 标题更粗，墨量多 12% 到 16%，两行宽 415.5→418.5、161.5→164.5，词间距收紧 1.5 到 2.5 px，换行不变。 (astra, fable)
6. **Schedule & venue rows** — 日期更粗，宽 191→193.5，时间行宽 173.5→171，场地第二行下移约 2 px，外链箭头 8→7 px。 (astra)
7. **About Event** — 粗体演讲标题宽 355→348，About Event 标题宽 80→82，链接下划线 #e0e2e4→#c1c6cb 且上移 1.5 px，链接字色 (106,111,118)→(92,100,105)。 (astra, fable)
8. **Modal container** — 面板由透出封面的 (246,239,239) 变为不透明的 (248,248,248)，下方阴影更浅更短，25 到 65 px 处比原图亮 10 到 14 级，底边低约 1.5 px。 (astra, fable)
9. **QR frame** — 虚线由 4 px 实 2 px 空变为 6 px 实 4 px 空，二维码由 (19,21,23) 配 (249,250,250) 变为纯黑配纯白。 (astra, fable)
10. **Ticket details** — 标题和取值略粗，墨量多 5% 到 7%，取值行下移 1.5 px，分隔线下移 1 px 且圆点变方点，邮箱含省略号宽 134→136.5。 (astra, fable)
