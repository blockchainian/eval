# 视觉评审汇总：p4-event-ticket-hl / gemini-4-neon (v8)

- **去重校准后视觉问题数**：`0/9/7`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Top navigation** — 导航项、时钟、搜索与铃铛全部由浅灰 `#989a9c`–`#9b9a9d` 加深至 `#5c6168`，与 Create Event 的主次层级消失；品牌星标由 17×17.5 px 缩至 13×13 px（小约 24%）并右移 6–8 px，右侧工具间距变宽且日历图标缺少点阵。 (astra, fable)
2. **Event cover** — 封面环境光晕向外扩散约 87.5–114 px（原图 32–40 px，约 2.8 倍），向上漫入导航栏、向右覆盖标题首字母、日期方块与报名卡左上角，贴边阴影偏灰。 (astra, fable)
3. **Presented by** — 社区标志由 32×32 px 放大至 36×36 px（+12.5%），社区名缩窄约 9%（127→115.5 px）；订阅按钮由 30 px 增至 32 px 且图标改为近黑线框人形；简介行距收紧导致末行断词由 "new friends." 变为 "friends."，网站地球图标右移约 7 px 并加深。 (astra, fable)
4. **Hosted By** — 主办人姓名缩小约 12%（Ted Johansson 110→97 px，Onur Ozer 75.5→65.5 px），两行间距略紧，右侧 X 图标左移约 6 px 且由 `#999b9d` 加深至 `#5c6168`。 (astra, fable)
5. **Registration card** — 页脚行标题、副文与箭头由浅灰 `#999b9d` 加深至 `#5c6168`；确认文案缩窄约 10%（520→469 px）且邮箱失去加粗；倒计时由全圆亮橙胶囊（`#e06d39`，顶对齐）变为小圆角暗橙矩形（`#b54d0c`，居中对齐）；分隔线由内缩 17–18 px 改为通栏；按钮图标轮廓与底色层级不符。 (astra, fable)
6. **Backdrop** — 遮罩仅叠加 18% 黑色压暗，缺少原图淡化背景对比度的雾化浅灰蒙层；遮罩下红色封面仍为饱和深红 `#b10f26`（原图灰粉 `#b58285`），背景标题保持近黑 `#101113`（原图 `#686c6d`）。 (astra, fable)
7. **Modal container** — 弹窗顶边下移 121 px（y=142→263，居中于视口而非中上部），高度由 432.5 px 缩至 419.5 px，内边距由 28 px 缩至 20 px，圆角 20→16 px，表面为不透明纯白 `#ffffff`（缺少原图半透明淡粉透色）。 (astra, fable)
8. **QR frame** — 虚线框由 284×276 px 变为更宽扁的 300×266 px，二维码由 200 px 增至 216 px（+8%），码边到外框上下留白由 38 px 缩至 25 px（-34%），虚线线宽由 2 px 减至 1 px。 (astra, fable)
9. **Ticket details** — 活动标题与字段值缩小约 10%（标题 230→208.5 px，Alex Smith 78→70.5 px），Name/Email 标签由近黑 `#090b0a` 变为灰色 `#5c6168`，分隔线由点线改为 1 px 虚线，邮箱截断位置延后两个字符。 (astra, fable)

## Low

1. **Page layout** — 画布色 `#f3f5f7` 与两栏顶边 y=68 一致，两栏间距由 32 px 增至 36 px，右栏相应右移并变窄 4 px（566→562 px）。 (astra, fable)
2. **Going** — 六个 24 px 头像重叠步距由 14.3 px 增至 18 px，总宽由 95.5 px 增至 114 px，摘要文字宽 223.5→205.5 px。 (astra, fable)
3. **Utility links** — Contact the Host 与 Report Event 由浅灰 `#97999b` 加深至 `#5c6168`，文字宽度略窄约 6–7 px。 (astra, fable)
4. **Featured badge** — 徽章由小圆角矩形变为两端全圆胶囊，"Featured in" 与箭头由 `#919395` 加深至 `#5c6168`。 (astra, fable)
5. **Event title** — 保持与原图一致的两行断行，笔画略粗、行距收紧 4 px（55.5→51.5 px），下方内容随之上提约 5–6 px。 (astra, fable)
6. **Schedule & venue rows** — 图标方块底色偏白，日期数字 "13" 由灰色 `#5c5d61` 变为近黑加粗，定位针略小，外链箭头变深。 (astra, fable)
7. **About Event** — 段落间距缩短约 6 px（45.5→39.5 px），小标题到正文间距增加约 4 px，链接下划线偏深，首屏底部多露出约一行正文。 (astra, fable)
