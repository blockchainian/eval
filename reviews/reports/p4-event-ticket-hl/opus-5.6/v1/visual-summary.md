# 视觉评审汇总：p4-event-ticket-hl / opus-5.6 (v1)

- **去重校准后视觉问题数**：`0/2/8`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Event Detail](visual-screen-1.jpg)

![Ticket QR Code Modal](visual-screen-2.jpg)

## High

None.

## Medium

1. **Top navigation** — 共用弱化变量 `--text-tertiary`（`#6b6f76`）较原图约 `#989a9c`–`#a3a5a6` 明显加深，导致顶栏导航项、时钟及连带的 `Presented by` 箭头与地球、主办人 X、`Contact the Host` / `Report Event`、`Featured in`、场地外链箭头和 `Get Ready for the Event` 弱化层级变平；品牌星标略小（约 16×16 对 19.5×19 px），`Events`、`Calendars` 与铃铛图标轮廓不同，时钟右移约 4.5 px。 (astra, fable)
2. **Registration card** — 倒计时强调色由亮橙约 `#ed753a` 变为暗棕橙 `#b44d0e`，胶囊宽约 5 px；钱包图标带 `#1f2328` 深色描边且条纹更饱和，扫码图标内部改为圆点；取消链接下划线偏低 2.5 px（y 562.5→565）且加深（`#e7e6e9`→`#d3d5d8`）。 (astra, fable)

## Low

1. **Presented by** — 订阅图标笔画更粗且轮廓不同（15×13 对 13×14 px），`Presented by` 标签略宽（73→76 px），社区名后箭头间距多 2.5 px（7→9.5 px）。 (astra, fable)
2. **Featured badge** — 文字略宽约 5%，胶囊总宽由 192 px 增至 197 px，右侧箭头右移约 5.5 px。 (astra, fable)
3. **Event title** — 字形略高略重，`y`/`p` 下伸部深 2.5–3 px，换行与位置一致。 (astra, fable)
4. **Schedule & venue rows** — `NOV` 月份标签宽 17.5→20 px，定位针窄 17→15 px，外链箭头 8→7 px。 (astra, fable)
5. **About Event** — `Rails 8` 小标题宽 355→345 px，正文跨行链接与下划线略深（`#e1e3e5`→`#d3d5d8`）。 (astra)
6. **Modal container** — 底部投影偏浅且衰减更快，左侧表面透出背景红色更少（`#f7f0f0`→`#f7f6f6`）。 (astra, fable)
7. **QR frame** — 虚线由 4 px / 2 px 变为 6 px / 4 px，二维码主色由 `#131517` 变为纯黑 `#000000`。 (astra, fable)
8. **Ticket details** — 票面文字笔画略轻，横向分隔点由圆点变为 2×2 小方块。 (astra)
