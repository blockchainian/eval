# 视觉评审汇总：p4-event-ticket-hl / gpt-6.2-sol (v4)

- **去重校准后视觉问题数**：`0/3/11`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Top navigation** — 星标、三个导航项、时钟、搜索、通知由约 #a0a0a3 变为 #60666a，与 Create Event 同色，层级被抹平；星标 18×19→20×20，Events 图标 16×14→15×11 且图形不同，时钟左移 3，Create Event 左移 4、宽 84→86.5。 (astra, fable)
2. **Utility links** — Contact the Host 和 Report Event 由弱化的 #9ea0a2 变为 #60666a 且更粗，看起来和栏标题一样重；位置差 1–1.5。 (astra, fable)
3. **Registration card** — 两个图标按钮宽 30.5→36，钱包按钮左边偏 12，Add to Calendar 149→154，Invite a Friend 135→140；扫码、钱包、邀请图标换了图形；倒计时数字 #e0753b→#a64912，胶囊高 25.5→28；底栏文字 #a0a2a4→#60666a 并右移 2；You’re In 宽 85→88，邮箱更粗；取消行宽 460→470.5，下划线 #e7e6e9→#abb0b5。 (astra, fable)

## Low

1. **Presented by** — 订阅按钮由 30×30 圆形变 36×30 椭圆，底色更淡，图标不同；社群名宽 127→133、下移 2.5；箭头右移 6.5 并由浅灰变 #60666a；简介下移 2；网站图标下移 2.5 并由 #9c9fa1 变 #60666a。 (astra, fable)
2. **Hosted By** — 姓名更粗，宽 110→117、75.5→79；X 图标 13×13→10.5×10.5，右移 4，由 #9ca0a0 变 #60666a。 (astra, fable)
3. **Going** — 摘要宽 223.5→230，头像组宽 96→94，标题略粗、宽 58→59.5。 (astra, fable)
4. **Featured badge** — Featured in 由 #999c9e 变 #60666a、左移 2，箭头由 #999b9d 变 #60666a。 (astra, fable)
5. **Event title** — 标题更粗，墨量 +18%；词间隙 11→9、14.5→11.5；首行下移 1.5，第二行底边低 3.5；换行和字高不变。 (astra, fable)
6. **Schedule & venue rows** — 日期宽 191→199.5，时间宽 173.5→177.5，主副行顶边间距 24→21.5，外链箭头 10×10→7×7、右移 3、由 #abaeb0 变 #60666a。 (astra, fable)
7. **About Event** — 粗体小标题宽 355→348.5，栏标题宽 80→83，链接下划线 #e0e2e4→#abb0b5，链接文字 #696e74→#60666a。 (astra, fable)
8. **Backdrop** — 蒙层下的深色标题笔画 #707476→#7c8182，浅约 12 级；空白底同为 #ced0d1。 (astra)
9. **Modal container** — 票面由透色（封面上方 #f6efed，底沿渐变到 #f0f0f0）变为统一的 #f8f8f8；下方阴影更短，y=620 处 #c0c2c3→#cdcfd0。 (astra, fable)
10. **QR frame** — 虚线由 4 实 2 空变 6 实 4 空；二维码深浅色 #131517/#f9fafa→#000000/#ffffff，在 #f8f8f8 票面上露出白底。 (astra, fable)
11. **Ticket details** — 姓名和邮箱的值下移 2.5（y 540→542.5），活动标题墨量 +12%。 (astra, fable)
