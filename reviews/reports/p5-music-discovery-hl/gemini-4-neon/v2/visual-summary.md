# 视觉评审汇总：p5-music-discovery-hl / gemini-4-neon (v2)

- **去重校准后视觉问题数**：`0/5/11`
- **原始报告**：[visual-astra.md](visual-astra.md) · [visual-fable.md](visual-fable.md)
- **对比图**：左为原图，右为实现

![Search Home](visual-screen-1.jpg)

![Search Results](visual-screen-2.jpg)

![Artist Profile](visual-screen-3.jpg)

## High

None.

## Medium

1. **Browse all** — 两张年度卡片为纯色平涂（`#8F7204`/`#61800A`），缺少向下变暗渐变（参考 y=760pt 已降至 `#362D10`/`#293111`），卡片矮约 8%（107→98.7pt）且底边提前露出硬边，`2025` 图案放大裁切并由贴右竖长图变为居中 72pt 方图。 (astra, fable)
2. **Bottom tab bar** — 三屏共用底栏的渐隐遮罩起得太晚（艺人页第五行标题透出最亮处 `#444444`→`#FFFFFF`，首页 y=760pt 仍为 `#8F7204`）；图标中心低约 9pt（y=775.5→785.5pt）、文字低 5.5–6pt；Home 变为带烟囱房屋、Your Library 变为一排书、Search 选中态缺少实心圆心。 (astra, fable)
3. **Sticky search header & filter chips** — 顶部 `#211E21` 面板增高 10pt（底边 y=155→165pt）带动结果区整体下移；搜索框变窄变厚（307.3×32→297.7×36pt，圆角 8→6pt），`Cancel` 放大 15–18%（宽 38→43.3–45pt），筛选胶囊下移 6pt。 (astra, fable)
4. **Full-bleed artist hero** — 返回箭头低 16–18pt（中心 y=68→85pt）且偏大偏粗（8.3×15.3→10–11×18pt）；头图下半部压暗 21–34%（面部 `#B68463`→`#634A39`），约从 y=304pt 起完全融进 `#111111` 而失去清晰底边。 (astra, fable)
5. **Listener count & action row** — 预览框到 `Follow` 间距由 24pt 缩至 12pt，导致 `Follow` 与 `•••` 左移 12–14pt（`Follow` 描边 `#7D7D7D`→`#6A6570`）；随机播放图标缩小 20–28%（23×20→18.3×14.3pt）且改为实心箭头；预览缩略图偏小（32×40→30×38pt）。 (astra, fable)

## Low

1. **Screen 1 layout & canvas** — 全局使用系统默认字体而非参考字体，区块间纵向留白存在 4–6pt 漂移（搜索条顶边 127→123pt，Discover 标题到卡片 20.7→15.3pt，卡片到 Browse all 20.7→26.3pt）。 (fable)
2. **Top bar & avatar** — 相机图标缩小 17–22%（24.3×20→20×15.7pt）且右移约 5.7pt、机身多出白点，`Search` 标题右移偏宽（71.6→78pt），头像字母 `A` 偏粗。 (astra, fable)
3. **Search entry bar** — 放大镜缩小 22%（21.7×21.7→17×17pt），占位文字偏粗偏宽（218→222.6pt），图文前景色 `#000000`→`#141115`。 (astra, fable)
4. **Start browsing grid** — 卡片略矮（66→64pt），标签内边距偏大（左内距 9–10→13pt），斜放封面尺寸偏小（56pt 方图、距顶边 6.7pt）且内部图案放大约 1.4 倍并被右缘裁切、缺少投影。 (astra, fable)
5. **Discover something new** — 卡片略大（110.3×191.3→112.3×194.7pt）、间距偏窄（15.3–16→12pt），底部遮罩偏暗（第一张 `#4D3C32`→`#181310`），标签偏宽（`Music for you` 77.3→84.4pt）且更贴底边。 (astra, fable)
6. **Top artist result row** — `Laufey` 偏粗（46.6→49.3pt），认证徽章偏大（9.7→12.7pt）且浅蓝勾变深，`Follow` 略宽（72.7→76pt）且描边偏暗（`#7F7D80`→`#6A6570`）。 (astra, fable)
7. **Upcoming event row** — 日期块圆角偏大（4→6pt），数字 `12` 偏宽（16.7→20.7pt），副标题左移 2pt 且分隔点两侧偏松（宽 246→255.4pt），右侧 `+` 按钮略大（16.7→18.3pt）。 (astra, fable)
8. **Featuring Laufey carousel** — 封面间距偏窄（15→12.3–12.7pt），直角封面变为约 4pt 圆角，标题偏宽（`This Is Laufey` 79.4→88pt），第三张卡第二行提前一个字母截断（`presents Best Po…`→`presents Best P…`）。 (astra, fable)
9. **Mixed results list** — 行距由 64pt 缩至 62pt，前三张封面变为约 4pt 圆角，歌名笔画偏粗，副标题分隔点偏松，`⊕` 略大（16.7→18.3pt）。 (astra, fable)
10. **Artist content tabs** — 标签与下划线整体下移约 7pt（操作行到标签间距 14.4→24.3pt），绿色下划线偏粗（2→2.7pt）且平头变为圆头。 (astra, fable)
11. **Popular tracks list** — 行距由 64pt 缩至 62pt，封面与文字整体右移约 4pt（封面 x=42→46pt），播放量偏宽（72.3→78.7pt），行尾 `•••` 偏亮（`#878787`→`#B3B3B3`）且右移至 x=359.7–374.7pt。 (astra, fable)
