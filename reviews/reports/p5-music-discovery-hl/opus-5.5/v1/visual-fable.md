## Coverage
- 对比了 `reference/` 与 `rendered/` 的三张全屏图，以及 `compare/` 下全部 14 张对比图：3 张 overview，加 `s1-header-search`、`s1-start-browsing`、`s1-discover`、`s1-browse-all-tabs`、`s2-header-chips`、`s2-artist-event`、`s2-featuring`、`s2-results-list`、`s3-hero-header`、`s3-actions-tabs`、`s3-popular-tracks`。
- 用 Pillow 在 1179×2556 原图上量了每个组件的包围盒、间距、圆角内缩、文字宽度和取样颜色，全部换算成 iOS pt；Screen 3 头图另做了图块匹配，六处偏移都是 0 pt。脚本和裁图在 `.scratch/`。
- 画布色 `#141115` / `#111111`、16 pt 左右边距、Screen 2 顶部 `#211E21` 面板到 y=155 pt、各行 64 pt 行距、48 pt 封面、播放按钮 48 pt 都对得上；三屏都没有多出来的 mini-player、横幅或抽屉。
- Top bar & avatar 的差异都在 2 pt 以内，不列。
- 候选的正文字体比参考稿宽 3–19%，这一点只写在量到具体后果的组件里。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 卡片插图被放大裁掉，卡片尺寸和间距也偏** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile.tsx:28`)
   - **Evidence**: 倾斜方块的轮廓一致，左边沿各高度只差 1.3–2 pt，但方块里的图被放大：参考稿 Podcasts 能看到完整的 “GOOD HANG” 字样和整张封面，候选只剩 “GOO / HAN”；Music 封面底部的标志同样被裁掉，放大倍数目测约 1.4 倍，未做像素测量。卡片 172.7×64.0 pt，参考 174.3×66.3 pt；列间距 16.0 对 14.7 pt，行间距 16.0 对 14.3 pt；圆角约 3–4 pt 对约 6 pt，顶行内缩 1.7 对 4.3 pt；标签宽 3–6%，Music 43.3 对 40.7 pt，Podcasts 68.7 对 64.7 pt；标签距卡片顶 13.0 对 14.3 pt。四个底色一致。
   - **Impact**: 四张卡的插图一眼看上去更大、更糊、内容不全，卡片略矮、角更方。

2. **[Browse all] “2025” 插图太小太靠下，几乎看不出来** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile.tsx:42`)
   - **Evidence**: 参考稿插图从卡片顶往下约 20 pt 就出现，在 +30 pt 和 +45 pt 处左边沿分别在 x≈156 和 149 pt，亮黄和亮绿的 “2025” 字样清楚可读。候选在 +30 和 +45 pt 处没有任何插图像素，到 +60 pt 才出现，左边沿 x≈156 pt，露出的只是一小块带圆环的深色图形，其余被标签栏渐变盖住。标签距卡片顶 13.0 对 14.7 pt；“2025 in Podcasts” 两行行距 19.7 对 22.3 pt；“2025 in Music” 宽 104.7 对 98.7 pt。顶部渐变色一致，`#8F7204` 对 `#8C7204`，`#61800A` 对 `#61810B`。
   - **Impact**: 两张卡右侧本该醒目的斜置 “2025” 图案基本消失，卡片看起来像只有渐变和文字。

3. **[Bottom tab bar] 三个图标换了形状，文字偏高偏宽** (`compare/s1-browse-all-tabs.png`, `src/app/(tabs)/_layout.tsx:36`)
   - **Evidence**: 三屏都一样。Home 是带烟囱和门的房子，参考是纯轮廓房子；Search 是实心粗柄放大镜，参考是双环放大镜；Your Library 是一排书的图形，参考是两条竖线加一块斜板。Create 加号 19.3 对 22.0 pt。文字 y=802.3–810.3 pt，参考 806.0–814.0 pt，高了 3.7 pt；图标到文字的间隙 7.0 对 9.7 pt。文字宽 5–9%：Home 29.7 对 28.3，Search 35.7 对 32.7，Your Library 64.0 对 59.0，Create 34.3 对 32.3 pt。未选中色 `#B3B3B3` 对约 `#C3C0C3`。上方渐变更重：Screen 2 第 4 行标题最亮处 `#C7C6C7` 对 `#F3F0F3`，Screen 3 第 4 行播放数 `#7E7D7E` 对 `#9B9B9B`。四个标签的水平位置和选中态一致，没有多出 mini-player。
   - **Impact**: 不用并排也能看出 Your Library 和 Home 图标不是同一套，文字贴图标更近，标签栏上方的内容被压得更暗。

4. **[Sticky search header & filter chips] 搜索框偏窄，Cancel 明显偏大** (`compare/s2-header-chips.png`, `src/features/search-results/search-results-header.tsx:140`)
   - **Evidence**: 搜索框约 299×32 pt，参考约 307×32 pt，右边沿 x≈315 对 323 pt；圆角约 6 对约 8 pt，顶行内缩 4.0 对 5.7 pt。Cancel 文字 47.7×12.0 pt，参考 38.0×9.3 pt，大了 25%，起点 x=328.0 对 338.0 pt。清除按钮 × 13.7 对 12.3 pt，纯白 `#FFFFFF` 且更粗，参考是灰色 `#C2BFC2`，位置左移 9.4 pt，x=290.3 对 299.7 pt。筛选胶囊底色 `#373438`，参考 `#403E41`；胶囊文字宽 6–11%，Songs 38.7 对 35.3，Playlists 50.7 对 45.7 pt，第 5 个胶囊起点 x=356.7 对 349.7 pt。`laufey` 文字 44.3 对 42.7 pt。顶部面板颜色和高度一致。
   - **Impact**: Cancel 和 × 比参考稿抢眼，搜索框右端短一截，胶囊和搜索框同色，少了一层明暗区分。

5. **[Upcoming event row] 副标题被截断，日期和加号偏大** (`compare/s2-artist-event.png`, `src/components/music/event-row.tsx:81`)
   - **Evidence**: 参考稿完整显示 “Event • Madison Square Garden, New York”，x=77.3–323.3 pt；候选字更宽，排到 x=339.3 pt 后截成 “… New Y…”。“Dec” 宽 19.7 对 16.3 pt，大了 20%；“12” 宽 18.3 对 16.0 pt。右侧加号圆圈 20.0 对 16.7 pt，大了 20%，颜色 `#B3B3B3` 对 `#C2BFC2`。日期方块 48×48 pt、位置和圆角一致，底色 `#1F1C1F` 对 `#211E21`。
   - **Impact**: 场馆后面的城市名读不全，这一行右侧的加号也比参考稿重。

### Low
1. **[Screen 1 layout & canvas] Discover 标题下方间距偏小，后面两段整体上移** (`compare/overview-screen-1.png`, `src/features/search-home/search-home-screen.tsx:161`)
   - **Evidence**: “Discover something new” 标题到卡片的间距 17.0 pt，参考 21.0 pt。Discover 卡片顶 y=431.0 对 435.7 pt，“Browse all” 标题顶 641.7 对 648.0 pt，Browse all 卡片顶 677.0 对 681.7 pt，累计上移 4.7–6.3 pt。搜索栏到 “Start browsing” 的间距、画布色、左右边距和顶部安全区都一致。
   - **Impact**: 并排看时屏幕下半部分略微上提，Browse all 卡片多露出约 5 pt。

2. **[Search entry bar] 放大镜偏小，占位文字右移** (`compare/s1-header-search.png`, `src/features/search-home/search-home-header.tsx:56`)
   - **Evidence**: 放大镜 17.7×17.7 pt，参考 21.0×21.0 pt，小 16% 且线更细。占位文字起点 x=66.7 对 64.7 pt，宽 222.7 对 217.3 pt。白底栏 361×48 pt、圆角和位置一致。
   - **Impact**: 搜索图标比参考稿轻，文字离图标远一点。

3. **[Discover something new] 底部遮罩偏暗，标签偏宽** (`compare/s1-discover.png`, `src/features/search-home/discover-card.tsx:55`)
   - **Evidence**: 第 1 张卡最底 10 pt 的平均亮度 24–28，参考 49–54；第 3 张 10–14 对 22–29。“Music for you” 宽 82.0 对 77.3 pt，“#sad girl” 53.3 对 52.0 pt。卡片 109.7×189.7 pt 对 110.7×191.3 pt，间距 16 pt，圆角内缩曲线接近，4 pt 处 0.7 对 1.3 pt。标签到卡底的距离一致，14.3 对 14.0 pt。
   - **Impact**: 卡片下半截比参考稿更黑，图片底部细节被压掉一些。

4. **[Top artist result row] 认证徽章偏大，Follow 胶囊略扁** (`compare/s2-artist-event.png`, `src/components/music/verified-badge.tsx:4`)
   - **Evidence**: 徽章 13.7×13.7 pt，参考 10.3×10.3 pt，大了 33%。Follow 胶囊 74.7×32.0 pt，参考 72.3×34.0 pt；描边约 1.0 pt `#7C7C7C` 对约 1.3 pt `#868487`；文字宽 42.7 对 38.7 pt。“Artist” 颜色 `#B3B3B3` 对 `#C1BEC1`。头像 48 pt 圆形和名字位置一致。
   - **Impact**: 名字旁的蓝色徽章更显眼，Follow 按钮略矮略宽。

5. **[Featuring Laufey carousel] 说明文字偏宽，封面间距略大** (`compare/s2-featuring.png`, `src/features/search-results/featuring-section.tsx:56`)
   - **Evidence**: 封面间距 17.3 pt，参考 15.7 pt；封面 112.3 对 113.3 pt。“This Is Laufey” 宽 86.7 对 79.3 pt，“Laufey Radio” 80.3 对 76.0 pt，第三个标题因此早一个字符截断，“Best P…” 对 “Best Po…”。标题位置、封面图和两行限制一致。
   - **Impact**: 并排看时第二、三张封面右移约 2–4 pt，文字略显松。

6. **[Mixed results list] 副标题偏宽，图标偏大，封面带圆角** (`compare/s2-results-list.png`, `src/features/search-results/search-result-row.tsx:66`)
   - **Evidence**: “Song • Laufey” 宽 89.0 pt，参考 79.3 pt，宽 12%，圆点两侧空得更开；颜色 `#B3B3B3` 对 `#C4C1C4`。加号圆圈 20.0 对 16.7 pt。三点图标 x=314.7–331.3 对 319.3–335.3 pt，左移 4.6 pt，点径 3.3 对 2.7 pt。封面顶行内缩 2.3 pt，参考 0 pt 为直角。各行整体高 1.3–1.7 pt。行距 64 pt、封面 48 pt、标题层级一致。
   - **Impact**: 右侧操作图标更大更靠左，副标题字距更松，封面角略圆。

7. **[Full-bleed artist hero] 标题字形偏矮，返回箭头偏大，上下遮罩偏暗** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:25`)
   - **Evidence**: “Laufey” 宽度相同，142.3 对 142.0 pt，但字形高 39.7 对 43.7 pt，矮 9%，底边高 2.3 pt。返回箭头 10.3×19.0 pt，参考 8.3×15.3 pt，左移 3 pt。顶部多了一层暗化，y=5 pt 行平均亮度 78 对 102；底部更黑，y=240–260 pt 为 23–26 对 32–33，最后几行 5 对 9。头图高 318.0 对 318.3 pt，图片裁切位置完全一致。
   - **Impact**: 艺人名显得更扁更重，状态栏下方和头图底部都比参考稿暗一档。

8. **[Listener count & action row] 听众数文字偏宽，随机播放图标偏小** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-actions.tsx:69`)
   - **Evidence**: “36.2M monthly listeners” 宽 154.7 pt，参考 140.0 pt，宽 10.5%，颜色 `#B3B3B3` 对 `#C2C2C2`。随机播放图标 20.0×15.7 pt，参考 22.7×20.0 pt，且是实心箭头的另一款图形。三点图标 x=175.3–193.7 对 171.3–189.3 pt，颜色 `#B3B3B3` 对 `#FFFFFF`。Follow 胶囊 74.7 对 72.3 pt 宽，文字 42.7 对 38.7 pt。播放三角 16.7×18.7 对 14.7×16.7 pt。预览缩略图描边亮度 155 对 168。缩略图外框 32×40 pt、播放按钮 48 pt 和绿色一致。
   - **Impact**: 这一行的灰色图标比参考稿小而暗，三点从白色变成灰色。

9. **[Artist content tabs] 下划线偏粗且带圆头** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tabs.tsx:71`)
   - **Evidence**: 下划线厚 3.0 pt、两端圆头，参考厚 2.0 pt、直角；顶边 y=436.7 对 438.0 pt；宽 46.3 对 44.0 pt。“Music” 宽 44.0 对 41.0 pt，后面三个标签起点各晚 2.3–2.7 pt。未选中色 `#B3B3B3` 对 `#BDBDBD`。标签间距约 26.5 pt 和绿色一致。
   - **Impact**: 选中指示条比参考稿厚一半，并排看更重。

10. **[Popular tracks list] 播放数字距偏宽，三点偏亮，整体下移 2 pt** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:116`)
    - **Evidence**: “937,554,546” 宽 84.3 pt，参考 72.3 pt，宽 17%；第 3 行 “Video • 126,318,780” 宽 154.3 对 129.3 pt，宽 19%；颜色 `#B3B3B3` 对 `#BEBEBE`。右侧三点 `#B3B3B3`，参考 `#878787`，点径 3.3 对 2.7 pt，右移约 2 pt。封面 y=502–550 对 500–548 pt，标题顶 510.7 对 507.7 pt。行距 64 pt、序号、封面 48 pt 和圆角、标题宽度一致。
    - **Impact**: 播放数看起来被拉开，行尾三点比参考稿亮很多。

COUNTS: H=0 M=5 L=10
