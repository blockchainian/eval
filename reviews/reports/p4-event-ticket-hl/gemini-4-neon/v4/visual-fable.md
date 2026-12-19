## Coverage
- 对比了两个界面的 `reference/` 和 `rendered/`（3024×1890 图像 px，2×），以及 `compare/` 下的全部十张图片。额外的放大对比裁图位于 `.scratch/`。
- 用 Pillow 测量，单位为 CSS px（图像 px ÷ 2）：画布颜色、封面边界、各导航项及左右栏各区块可见像素的横纵范围、卡片边缘和背景、各元素最深的文字颜色、弹窗边界、二维码和虚线框的范围，以及叠在画布、封面和页面文字上的遮罩颜色。
- 页面布局一致（画布均为 `#f3f5f7`，封面均位于 x 292–622 / y 68–398，右栏均位于 x 654–1220），因此组件 1 无问题。

## Findings

### High
无。

### Medium
1. **[Top navigation] 导航项位置偏移、颜色更深、尺寸更小，头像更大** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event-detail/components/site-header.tsx:39`)
   - **证据**：Events 图标起于 x 310.5，参考图为 292（+18.5 px，参考图的导航与内容栏边缘对齐）。Calendars 为 395 对 380，Discover 为 501.5 对 490。品牌标志为 15 px，位于 x 28.5–43.5，参考图为 19.5 px，位于 x 16.5–36（小 23%，中心偏移 +10 px）。导航文字和图标为 `#555a61`，参考图为 `#989a9c`。Create Event 为 `#131517`，参考图为 `#585a5c`。标签更小（Calendars 宽 64.5 px 对 68，时钟 103 对 112），图标为 14 px 对 16 px。右侧一组整体左移：时钟起点为 1161.5 对 1178.5（−17），Create Event 为 1281.5 对 1307.5（−26），搜索为 1389 对 1408（−19），铃铛为 1431.5 对 1440.5（−9）。头像为 30 px，带外环（x 1463–1493），参考图为 24 px（x 1472–1496）。
   - **影响**：导航比参考图显得更重、更深。左侧一组与封面错开，右侧一组间距有变化，头像明显更大。

2. **[Presented by] 标志更大且带边框，订阅控件不同，说明文字更小且换行位置不同** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/event-sidebar-meta.tsx:37`)
   - **证据**：标志为 38 px，边框明显（x 291–329），参考图为 32 px，无边框（x 292–324），增幅 +19%。标签和名称起于 x 341，参考图为 337。社区名称宽 120 px，参考图为 128（约小 6%）。订阅控件为 32 px 的圆形，用户勾选图标为 `#131517`，底色为 `#e6e7ea`，参考图为 29 px 的圆形，轮廓图标为 `#585556`，底色为 `#ececec`。说明文字更小（行距约 19.5 px 对 21–22 px），换行为 "…and make new / friends."，参考图为 "…and make / new friends."。网站链接的地球图标为 `#555a61`，参考图为 `#989a9c`，位置高 4 px（y 542.5 对 546.5）。
   - **影响**：区块显得更紧凑、更重。标志更大且有边框，订阅图标是深色实心样式，段落在不同的词处换行。

3. **[Hosted By] 主办人姓名约小 10%，字重更轻，行距更紧，X 图标更深、更小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar-meta.tsx:82`)
   - **证据**："Ted Johansson" 宽 100.5 px，参考图为 112（−10%），字重明显更轻。姓名起于 x 326.5，参考图为 324。头像为 26 px，带外环，参考图为 24 px。行距为 34 px，参考图为 38.5 px（各行位于 y 628/662 对 633.5/672）。标题宽 63 px，参考图为 67。X 图标为 12.5 px、`#555a61`，位于 x 604–616.5，参考图为 16 px、`#999b9d`，位于 x 606–622（距栏边缘 5.5 px）。
   - **影响**：主办人姓名的强调程度低于参考图，列表也更紧凑。X 链接更显眼。

4. **[Utility links] 链接使用更深的次要文字颜色** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar-meta.tsx`)
   - **证据**：Contact the Host / Report Event 为 `#555a61`，参考图为 `#97999b`–`#999b9d`。文字宽 104 / 78.5 px，参考图为 111.5 / 84.5（约小 7%）。
   - **影响**：两个链接看起来像普通的次要文字，参考图中则是颜色更淡的第三级链接。

5. **[Schedule & venue rows] 行位置高 9–11 px，图块为白底，日期数字为黑色** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:52`)
   - **证据**：日期行位于 y 228–268，参考图为 237–277（−9 px，其中 3 px 来自标题行高）。地点行位于 y 284–325，参考图为 295–336（−11 px）。行距为 56 px 对 58 px。图块填充为 `#ffffff`，参考图为接近画布色的 `#f4f1f4`。日期数字为粗体 `#131517`，参考图为 `#5d6165`。文字列起于 x 708，参考图为 710。主次文字行距为 21.5 px 对 24 px，主文字宽 187.5 px 对 191.5。外链箭头为 7 px、`#555a61`，参考图为 9 px、`#a6aaab`。
   - **影响**：两行更靠近标题。白底图块和黑色日期在画布上更显眼，参考图中的图块与画布更接近。

6. **[Registration card] 底部栏、按钮和文字样式不同** (`compare/s1-right-column-card.png`, `src/features/event-detail/components/registration-card.tsx:144`)
   - **证据**：底部栏的顶边框通栏，底色为 `#f2f3f5`，标题为 `#3f444a`（宽 159 px）。参考图使用内缩分隔线（x 670–1204.5）、与卡片相同的底色（`#f8f8fa`）、浅色标题 `#97999b`（宽 178 px，当前版本缩小 −11%），副行文字和折角箭头为 `#989a9c`。操作行按钮高 32 px 对 28.5 px（+12%），底色为 `#e7e9ec` 对 `#f0eff2`，标签为 `#131517` 对 `#55565a`。二维码、钱包和邀请图标的图形不同。确认消息宽 469.5 px 对 521（−10%），邮箱缺少参考图中的深色粗体强调。倒计时强调色为 `#b85012` 对 `#ff7736`，胶囊底色为 `#eceef1` 对 `#f1f2f4`，宽 136 px 对 132 px。取消说明宽 437 px 对 460（−5%）。卡片有清晰的 1 px `#e7e7e9` 边框，圆角也更大，参考图边缘呈柔和阴影。内容内边距为 21 px 对 18 px。标题中为直撇号，参考图为弯撇号。
   - **影响**：卡片底部看起来像一条独立的灰底深字栏，按钮更厚重、颜色更深。确认消息的强调减弱，倒计时少了参考图中的亮橙色。

7. **[Backdrop] 遮罩为 20% 黑色，参考图为浅色遮罩** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **证据**：遮罩叠在画布上后为 `#c2c4c6`，参考图为 `#ced0d1`。页面内容仍保持原有对比度：遮罩下的文字仍接近黑色（`#100000`），参考图淡化为 `#67696b`。封面仍是饱和的 `#ae0f25`，参考图淡化为粉色 `#b58285`。
   - **影响**：弹窗后的页面仍然深且鲜艳，弹窗比参考图更不显眼。

8. **[Modal container] 弹窗低 122 px，圆角更大，背景为纯白** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/event-detail/components/ticket-modal.tsx:57`)
   - **证据**：当前弹窗位于 x 588–924、y 264–682.5（336×418.5，纵向中心为 473），参考图位于 x 588–926、y 142–572（338×430，中心为 357）。顶边低 122 px，高度少 11.5 px。圆角半径为 20 px 对约 16 px。背景为 `#ffffff` 对 `#f6f6f6`–`#f9f9f9`。内边距为 20 px 对约 26 px。
   - **影响**：弹窗位于屏幕中部，盖住报名卡片。参考图中的弹窗靠近顶部，盖住标题和封面。

9. **[QR frame] 二维码大 18%，留白更少** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-modal.tsx:71`)
   - **证据**：二维码为 236 px 对 200 px。虚线框为 296×270 px 对 284×280 px。框与二维码之间的横向和纵向留白约为 30 px 和 17 px，参考图为 42 px 和 40 px。
   - **影响**：二维码几乎填满虚线框，参考图中的四周留白则较宽。

### Low
1. **[Event cover] 周围光晕更弱** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/event-cover.tsx`)
   - **证据**：封面下边缘下方 6 px 处的光晕为 `#f1e1e5`，参考图为 `#f3cbcf`。封面左侧 6 px 处为 `#f2e9ec`，参考图为 `#f1d8da`。封面大小和位置一致（330×330，位于 292, 68）。
   - **影响**：封面周围的红色光晕比参考图更淡。

2. **[Going] 头像组更宽，摘要文字更小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar-meta.tsx`)
   - **证据**：头像组宽 114 px 对 96.5 px（相邻头像的偏移量约为 18 px 对 14 px）。摘要行宽 213.5 px 对 225（−5%）。头像到摘要的间距为 38 px 对 36.5 px。
   - **影响**：参加者头像重叠更少，摘要略小。

3. **[Featured badge] 徽标为胶囊形，参考图为圆角矩形，标签颜色更深** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx`)
   - **证据**：徽标高 25 px，两端全圆，参考图高 27.5 px，圆角半径约 8 px。宽度为 195 px 对 192。图标为 16 px，内缩 10 px，参考图为 18 px，内缩 6 px。"Featured in" 为 `#555a61` 对 `#919395`，底色为 `#e7e9eb` 对 `#eceef2`。
   - **影响**：徽标形状略有差异，标签颜色更深、更醒目。

4. **[Event title] 行高更小，字距更紧** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:43`)
   - **证据**：第 1 行位置一致（y 114–158）。第 2 行位于 y 165.5，参考图为 168（行距约 51 px 对 54 px）。第 1 行宽 414 px 对 418。颜色为 `#131517` 对 `#02080d`。
   - **影响**：标题两行的间距约小 3 px。

5. **[About Event] 链接颜色较深，正文略小，段距略紧** (`compare/s1-right-column-about.png`, `src/features/event-detail/components/event-about.tsx:19`)
   - **证据**：链接为 `#131517`，带深色下划线，参考图为 `#64686c`，带浅色下划线。正文行宽约小 2%（第二段为 440.5 px 对 449.5）。段距为 40–43 px 对 44 px，粗体小标题与后续文字的间距为 26 px 对 24 px。
   - **影响**：链接看起来像加了下划线的正文，参考图中则呈灰色。正文略显紧凑。

6. **[Ticket details] 文字更小，标签为灰色，分隔线为短划线** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-modal.tsx:82`)
   - **证据**：活动标题宽 220.5 px 对 230.5（−4%）。标签为 `#555a61` 对 `#090b0a`。值约小 7%（"Alex Smith" 宽 72.5 px 对 78 px）。左内边距为 20 px 对 28 px。分隔线使用短划线，参考图使用点线。邮箱截断为 "alexsmith.mobbin..."，参考图为 "alexsmith.mobbi..."。标题到分隔线及分隔线到标签的间距均小 2–3 px。
   - **影响**：详情区块略小、颜色略淡，标签用灰色，参考图用深色。

COUNTS: H=0 M=9 L=6
