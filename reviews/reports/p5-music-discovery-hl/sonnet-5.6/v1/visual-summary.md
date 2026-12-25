# 视觉评审汇总：p5-music-discovery-hl / sonnet-5.6 (v1)

- **去重校准后视觉问题数**：`0/4/11`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现（注：右上角蓝色齿轮为 Expo Go 运行时浮标，非候选代码，不计入缺陷）

![Search Home](visual-screen-1.jpg)

![Search Results](visual-screen-2.jpg)

![Artist Profile](visual-screen-3.jpg)

## High

None.

## Medium

1. **Start browsing grid** — 四张分类卡斜放封面放大约 1.4 倍并过度裁切（如 Podcasts 的 `GOOD HANG` 仅剩 `GOO / HAN`，人脸与主体被截断），且缺少封面圆角与投影，卡片圆角略大（约 3.4–4.6→5.7 pt）。 (astra, fable)
2. **Browse all** — 两张年度卡斜放 `2025` 封面同样放大裁切且顶角下移约 6 pt 变尖；卡片自行绘制位于文字下方的渐变，导致右卡第二行 `Podcasts` 保持纯白（`#E8F5C3`→`#FFFFFF`）而非随底栏渐隐变暗。 (astra, fable)
3. **Bottom tab bar** — 底部渐变遮罩过晚过弱（参考从 y≈715 pt 渐隐，候选 y=760 pt 以上无遮罩，艺人页第 5 行在 y=771 pt 透过率 11%→63%），导致结果页与艺人页末行 `Santa Baby` 透出并与 `Home`/`Search`/`Create` 图标重叠；`Home` 图标多出烟囱且门洞变实心，`Create` 加号缩小约 15%（22→18.7 pt），标签文字整体上移约 2.3 pt。 (astra, fable)
4. **Artist content tabs** — 标签字宽偏宽且间距偏松（约 26.5→28.3 pt），导致 `Clips`/`Events`/`Merch` 累计右移，末项 `Merch` 偏移约 10.7 pt（x=218.3→229 pt），整行上移约 3.3 pt。 (astra, fable)

## Low

1. **Screen 1 layout & canvas** — 全局未指定字体，使用较宽的系统字体导致三屏文字宽 3–11%，次级灰色文字偏暗（亮度 190–195→179，`#B3B3B3`），跨屏字体与次级灰度差异合并计于此处。 (fable)
2. **Search entry bar** — 放大镜图标缩小约 13%（21→18.3 pt）且笔画偏细，占位文字略宽偏粗。 (astra, fable)
3. **Discover something new** — 三张卡下半部暗角偏重（y=590–626 pt 平均亮度暗约 30–35%），圆角略大（约 8→9.1 pt），底部照片细节压暗。 (astra, fable)
4. **Sticky search header & filter chips** — 搜索输入框略窄 5 pt（307.3→302.3 pt），清除 `×` 左移约 5 pt，末项 `Profiles` 略右移 3 pt。 (astra, fable)
5. **Top artist result row** — 蓝色认证徽章偏大（10.7→13.7 pt）且内部对勾由浅亮色变为深色，`Follow` 按钮偏宽（72.3→76 pt）且边框偏暗紫灰。 (astra, fable)
6. **Upcoming event row** — 日历块 `Dec` 偏宽（16.7→19.7 pt）并上移 2 pt，副标题更宽，右侧圆形 `+` 偏大（16.7→19.3 pt）。 (astra, fable)
7. **Featuring Laufey carousel** — 区块整体下移约 3.3–3.6 pt，卡片标题偏宽导致第三项第二行提前截断（`presents Best Po…`→`presents Best…`）。 (astra, fable)
8. **Mixed results list** — 歌曲封面多了约 3.4–4.6 pt 圆角（参考近乎直角），副标题分隔点偏松，行尾 `•••` 偏大且左移约 4 pt。 (astra, fable)
9. **Full-bleed artist hero** — 左上返回箭头偏大约 35%（8.3×15.3→11.7×20.7 pt），照片下半部及面部暗角偏重（`#7A5141`→`#5E3E32`），`Laufey` 字宽略宽且末尾 `y` 字形不同。 (astra, fable)
10. **Listener count & action row** — 整行上移约 2.3 pt，`•••` 由白色变灰（亮度 255→179）且右移 3.5 pt，随机播放图标偏扁（高 20→17 pt）且箭头变为实心三角。 (astra, fable)
11. **Popular tracks list** — 列表整体上移约 3 pt，曲名偏粗、播放量数字偏宽，第 3 行视频图标缩小（12×10.7→10.7×8.3 pt），行尾 `•••` 偏亮偏大（亮度 135→179）。 (astra, fable)
