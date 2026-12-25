# 视觉评审汇总：p4-event-ticket-hl / sonnet-5.6 (v1)

- **去重校准后视觉问题数**：`0/5/9`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Top navigation** — 导航文字与图标整体偏深（`#999b9d` → `#6b7078`），**Create Event** 与次要入口明暗对比减弱；品牌星芒变为粗圆十字星，Events 票券、日历与铃铛图标造型不同。 (astra, fable)
2. **Presented by** — 整块下移 8–8.5px（带动左栏后续内容整体下移），社区简介第一行提前换行（“us” 掉到第二行），社区名更粗更宽、箭头右移 5.5px，订阅图标造型不同。 (astra, fable)
3. **Registration card** — 倒计时由亮橙 `#e96d23` 变为暗棕橙 `#a94b0d`，卡片 1px 描边与底部阴影更重、圆角约 12→16px，二维码/钱包/邀请三个操作图标造型不同，底栏文字偏深（`#a4a6a7` → `#6b7078`）。 (astra, fable)
4. **About Event** — 标题放大变粗（宽度 +15%），正文整体下移约 15px，第四段在 “exciting” 处提前换行（“demonstration,” 掉到下一行）。 (astra, fable)
5. **Backdrop** — 遮罩仅 13% 黑色未将背景页面洗淡，封面仍呈鲜红（`#bd1028` 对 `#b58285`）、大标题近黑（`#111214` 对 `#686c6d`）。 (astra, fable)

## Low

1. **Event cover** — 封面下方红色环境光偏淡、上方光晕更均匀。 (astra, fable)
2. **Hosted By** — X 图标内缩 4px，主持人姓名右移 2px 且略宽，分隔线略深。 (astra, fable)
3. **Going** — 标题与摘要笔画略细，第五枚紫色头像颜色偏暗（`#710375` → `#570d64`）。 (astra)
4. **Featured badge** — 胶囊宽约 14px、箭头右移约 11px，“Featured in” 偏深且胶囊填充偏淡（`#eceef0` → `#f0f0f4`）。 (astra, fable)
5. **Event title** — 标题笔画略粗略高（+2px），首行宽约 9px。 (astra, fable)
6. **Schedule & venue rows** — 月份 “NOV” 偏大（17.5→21.5px）且顶条底色偏浅，日期与地点主文字更粗，定位图钉偏窄（17→15px），外链箭头偏深。 (astra, fable)
7. **Modal container** — 弹窗略高 2.5px，表面为纯色 `#f8f8fa` 缺少参考图左侧微透暖色，底部阴影偏浅。 (astra, fable)
8. **QR frame** — 虚线线段更长更稀（4/2px → 6/4px），二维码区呈纯白底板。 (astra, fable)
9. **Ticket details** — 点状分隔线与 Name / Email 信息下移 2–3.5px，文字字重略轻。 (astra, fable)
