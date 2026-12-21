## Coverage

- 范围：只读了 `reference/`、`rendered/`、`compare/` 的 14 张对比图和 `src/`；量测脚本和裁图都在 `.scratch/`。
- 方法：三屏按 16 个组件逐个对比，尺寸、位置、颜色全部用 Pillow/numpy 在 1179x2556 原图上量出，再除以 3 换成 pt。
- 16 个组件全部检查。15 个有差异；Full-bleed artist hero 无可报差异：主图与参考逐像素一致，相关系数 1.0、偏移 0，高度同为 318pt，返回箭头差 1pt 左右。
- 三屏画布底色一致：Screen 1/2 为 #141115，Screen 2 头部 #211e21，Screen 3 为 #111111。各区块纵向位置偏差都在 2pt 以内。
- 没有发现参考里不存在的额外界面元素。
- 已排除：状态栏和灵动岛、Home 指示条、小于 2pt 的偏移、抗锯齿、文案和数字内容。

## Findings

### High

无。

### Medium

1. **[Start browsing grid] 卡片配图偏小偏低，画面被放大裁切** (`compare/s1-start-browsing.png`, `src/screens/search-discover-screen.tsx:387`)
   - **Evidence**: 参考的斜置配图顶角被卡片上沿裁掉，配图从卡片顶 0pt 处开始；候选配图顶角在卡片顶下方 9pt 才出现（y 238.7 对 229.7），圆角完整可见，可见高度 55.3pt 对 62pt。候选图内容被放大裁切，Podcasts 卡只剩 “GOO / HAN”，参考能看到完整的 “GOOD HANG”。另外卡片高 66pt 对 63pt，列间距 14pt 对 17pt，圆角约 6pt 对约 4pt，标题左内距 11.3pt 对 8.6pt。
   - **Impact**: 四张卡的配图一眼就能看出比参考小、位置低、内容不全。

2. **[Browse all] 卡片配图裁切错误，卡片偏矮，标题行距偏紧** (`compare/s1-browse-all-tabs.png`, `src/screens/search-discover-screen.tsx:418`)
   - **Evidence**: 参考配图是一条高约 80pt 的斜置封面，能看到完整竖排 “2025” 和条纹；候选是 62pt 方块，只露出放大后的 “20” 局部，顶端低约 8pt。卡片底边在 y 783pt，参考在 789pt，矮 6pt，候选底部圆角在底栏渐变上方露了出来。“2025 in Podcasts” 两行文字块高 29.7pt 对 33.7pt，行距紧 4pt。标题左内距多 2.3pt。
   - **Impact**: 两张卡的封面图案和参考明显不是同一个画面，卡片底边也提前收住。

3. **[Bottom tab bar] 四个图标换成了另一套图形** (`compare/s1-browse-all-tabs.png`, `src/components/ui/music-tab-bar.tsx:22`)
   - **Evidence**: Home 参考是无烟囱的简洁房子轮廓，候选是带烟囱、门洞填实的房子，高 18.7pt 对 20.7pt。Search 选中态参考是外环加内圆的放大镜，候选是实心粗体放大镜。Your Library 参考是两条竖线加一个斜切矩形，候选是一排书本。Create 加号 19.3pt 对 22pt，小 12%。未选中颜色 #b8b8b8 对约 #c5c5c5。图标和标签的位置都在 1.5pt 以内。三屏表现相同。
   - **Impact**: 底栏四个图标里三个形状不同、一个偏小，三屏都能一眼看出。

4. **[Upcoming event row] 日期块月份变灰，加号图标偏大** (`compare/s2-artist-event.png`, `src/screens/search-results-screen.tsx:590`, `src/components/ui/save-toggle-button.tsx:37`)
   - **Evidence**: “Dec” 参考是白色 #ffffff，候选是灰色 #bab7ba。“12” 宽 19.7pt 对 16.3pt，宽 21%，日期块内文字整体高约 2pt。右侧加号圆圈 18.7pt 对 16.7pt，大 12%，线宽 2.0pt 对 1.7pt，右缘在 374.3pt 对 376.7pt。副标题分隔点两侧空隙更大，整行宽 255.3pt 对 246pt。加号图标在 Mixed results list 每一行有同样的偏差，只在这里报一次。
   - **Impact**: 日期块的主次关系变了，行尾图标比参考重。

5. **[Artist content tabs] 未选中标签加粗，选中与未选中的粗细对比消失** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile-screen.tsx:660`)
   - **Evidence**: 参考选中项 “Music” 笔画 2.3pt，未选中的 Clips/Events/Merch 是 1.3pt 细体；候选四项都是 2.0pt 左右。标签间距每处少 2pt（23–24.3pt 对 25–26.6pt），“Merch” 起点在 214pt 对 218.3pt，累计左移 4.3pt。下划线位置和 44x2pt 尺寸一致。
   - **Impact**: 参考靠粗细加颜色区分当前标签，候选只剩颜色，整排标签显得一样重。

### Low

1. **[Screen 1 layout & canvas] 全局字体不是参考字体** (`compare/overview-screen-1.png`, `src/theme/tokens.ts:47`)
   - **Evidence**: 样式里没有指定字体，渲染出来是系统字体，字形和字距与参考不同，三屏所有文字都受影响。标题类偏窄：“Start browsing” 125.0pt 对 130.7pt，“Discover something new” 208.7pt 对 216.7pt，“Featuring Laufey” 142.7pt 对 148.3pt。正文和标签偏宽：“Search” 87.3pt 对 83.0pt，“Music for you” 84.3pt 对 77.3pt，“36.2M monthly listeners” 149.7pt 对 140.0pt，“Your Library” 62.3pt 对 59.0pt。没有造成换行变化。字体问题只在这里报一次。
   - **Impact**: 文字整体观感和参考有细微差别，并排看才明显。

2. **[Top bar & avatar] 头像字母和相机图标样式不同** (`compare/s1-header-search.png`, `src/screens/search-discover-screen.tsx:304`)
   - **Evidence**: 头像字母 “A” 参考是细体 12.0x12.7pt，候选是粗体 10.3x11.3pt。相机图标参考线宽 2.0pt、24x20pt、无闪光点；候选线宽 1.7pt、23.3x18.3pt、右上多一个闪光点，整体左移 2pt。头像圆 32pt、位置和颜色一致。
   - **Impact**: 头像字母更小更重，相机图标更细，放大对比可见。

3. **[Search entry bar] 放大镜偏小，占位文字右移** (`compare/s1-header-search.png`, `src/screens/search-discover-screen.tsx:143`)
   - **Evidence**: 放大镜 19.3pt 对 21.3pt，起点 34.3pt 对 33.0pt。占位文字起点 66.7pt 对 64.7pt，右移 2pt。白色底条的位置、361x48pt 尺寸和圆角一致。
   - **Impact**: 图标和文字的间距略有不同，需要并排看。

4. **[Discover something new] 卡片标题左内距偏小** (`compare/s1-discover.png`, `src/screens/search-discover-screen.tsx:409`)
   - **Evidence**: 三张卡标题起点分别是 27.3/151.7/277.0pt，参考是 29.0/154.3/280.3pt，左移 1.7–3.3pt。卡片尺寸 110.3x191.7pt 对 111x192pt，位置、圆角和图片内容一致。
   - **Impact**: 标题略靠左，需要并排看。

5. **[Sticky search header & filter chips] 筛选条每个胶囊偏窄，整排累计左移** (`compare/s2-header-chips.png`, `src/screens/search-results-screen.tsx:513`)
   - **Evidence**: 胶囊宽 64.4/66.7/72.0/77.0pt，参考是 66.4/68.4/74.6/77.3pt，左右内距约 13.4pt 对 15.4pt。第 4 个起点 252.3pt 对 259.0pt，第 5 个 340.0pt 对 347.0pt，所以候选右缘露出完整的 “Profile”，参考被裁成 “Profil”。清除按钮 11.0pt 对 12.3pt，右移 2.3pt。输入框右缘 325.3pt 对 323.3pt。头部高度、底色和胶囊高度 32pt 一致。
   - **Impact**: 筛选条右端露出的内容比参考多一点。

6. **[Top artist result row] 艺人名偏粗，认证徽章偏大** (`compare/s2-artist-event.png`, `src/screens/search-results-screen.tsx:566`)
   - **Evidence**: “Laufey” 笔画 2.0pt 对 1.67pt。认证徽章 11.7pt 对 10.0pt，右缘 145.0pt 对 140.0pt。头像 47.3pt、Follow 按钮 73.3x34pt 对 72.3x34pt，位置一致。
   - **Impact**: 名字略重、徽章略大，需要并排看。

7. **[Featuring Laufey carousel] 封面多了圆角，标题截断位置不同** (`compare/s2-featuring.png`, `src/screens/search-results-screen.tsx:626`)
   - **Evidence**: 参考封面是直角，候选圆角约 4pt。封面同为 114pt，第三张起点 273.0pt 对 274.3pt。第三个标题截成 “presents Best P…”，参考是 “presents Best Po…”。
   - **Impact**: 封面四角和参考不同，放大可见。

8. **[Mixed results list] 缩略图多了圆角，标题偏粗，更多按钮左移** (`compare/s2-results-list.png`, `src/screens/search-results-screen.tsx:646`)
   - **Evidence**: 歌曲和专辑缩略图参考是直角，候选圆角约 4pt；尺寸同为 48pt。四行整体上移 1.7–2pt（514/578/642/706 对 515.7/580/644/708）。行标题笔画 2.0pt 对 1.67pt。三点按钮在 315.7–330.7pt，参考在 319.3–335.3pt，左移约 4pt。
   - **Impact**: 列表行的细节和参考有小出入，需要并排看。

9. **[Listener count & action row] 三点按钮变灰，随机播放图标形状不同** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile-screen.tsx:278`)
   - **Evidence**: 三点按钮参考是白色 #ffffff、宽 18pt、点径 2.7pt；候选是灰色 #bababa、宽 16.7pt、点径 3.3pt。随机播放图标参考是细线开口箭头 22.7x20pt，候选是实心箭头 23.3x18.3pt，左移 1.7pt。预览缩略图 32x40pt、Follow 按钮、48pt 播放按钮和颜色 #1ed860 一致。
   - **Impact**: 两个次要图标的颜色和形状与参考不同，放大可见。

10. **[Popular tracks list] 三点按钮偏亮偏右，序号左移，数字变宽** (`compare/s3-popular-tracks.png`, `src/components/ui/overflow-button.tsx:17`, `src/screens/artist-profile-screen.tsx:698`)
    - **Evidence**: 行尾三点按钮参考是暗灰 #878787、宽 18pt、位于 352–370pt；候选是 #bababa、宽 15pt、位于 357.7–372.7pt。序号起点 18.0pt 对 20.7pt，左移 2.7pt。歌名笔画 2.0pt 对 1.67pt。播放量 “937,554,546” 宽 79.0pt 对 72.3pt，“Video • 126,318,780” 一行宽约 146pt 对约 130pt。缩略图 48pt 和圆角一致，各行下移 1pt。
    - **Impact**: 行尾按钮比参考显眼，数字排得更松，需要并排看。

COUNTS: H=0 M=5 L=10
