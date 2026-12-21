# cand-4 视觉还原度评审（vis-r2）

## Coverage

- 评审范围：`reference/` 3 张、`rendered/` 3 张、`compare/` 14 张全部看过；`src/` 只用来定位样式行。
- 方法：用 Pillow/numpy 在 1179×2556 原图上量包围盒、颜色和笔画宽度，数值都换算成 pt（像素 ÷ 3）。量测脚本在 `.scratch/m1.py`–`m12.py`。
- 16 个组件全部对比过，每个组件最多一条。全局字体问题只在「Screen 1 layout & canvas」报一次，其他组件不再重复由字体引起的字宽差异。
- 已排除：状态栏、灵动岛黑色胶囊、底部 Home 指示条、小于 2pt 的差异、字体栅格化差异。
- 没发现凭空多出来的界面元素（无悬浮播放条、横幅、抽屉）。
- 整体结论：三屏的结构、网格、配色、图片都对得上，主要区块位置偏差都在 3pt 以内；问题集中在字体、图标字形、配图裁切和个别字号。

## Findings

### High

无。

### Medium

1. **[Screen 1 layout & canvas] 全局用了系统字体，字形和字宽跟参考不一致** (`compare/overview-screen-1.png`, `src/theme/tokens.ts:60`)
   - **Evidence**: `typography` 没有设 `fontFamily`，三屏文字全是系统字体，参考是另一套圆润的几何字体。同字号下候选文字普遍更宽更重：S1 标题 “Search” 70.7→74.3pt；S2 副标题 “Song • Laufey” 79.3→89.0pt（+12%）；S3 播放量 “937,554,546” 72.3→84.3pt（+17%），“Video • 126,318,780” 129.3→155.0pt（+20%）；Featuring 卡片标题 “This Is Laufey” 76.7→90.3pt（+18%），第三张卡片的截断从 “presents Best Po…” 变成 “presents Best…”；底栏 “Your Library” 59→64pt。次级文字颜色也偏暗：参考约 (194–197)，候选 (179,179,179)（`src/theme/tokens.ts:14`）。画布底色 (20,17,21) 和各区块位置都对得上。
   - **Impact**: 三屏一眼看上去字更挤更粗，还改变了一处标题截断。

2. **[Start browsing grid] 磁贴配图放大并且裁切过多** (`compare/s1-start-browsing.png`, `src/features/search-home/browse-tile.tsx:67`)
   - **Evidence**: 磁贴本身的位置、尺寸、颜色都一致（行 1 y 231–295pt，行 2 y 311–375pt）。配图内容比参考大：Music 封面用多尺度相关匹配估出约 1.35 倍；Podcasts 封面在参考里能看到完整的 “GOOD HANG” 和左上角 logo，候选只剩 “GOO / HAN”。配图左边缘在顶部往左多出约 5pt（153.7→148.3pt），下方拐角往右约 6pt（148.7→154.7pt）。标签高 2pt（y 244.0→242.0pt），宽 +6%（Music 40.7→43.3pt）。
   - **Impact**: 四张磁贴的配图一眼就能看出比参考大、内容被切掉。

3. **[Discover something new] 卡片标签字号偏大约 18%，圆角偏小，底部压暗更重** (`compare/s1-discover.png`, `src/features/search-home/discover-card.tsx:65`)
   - **Evidence**: 标签宽度 “Music for you” 77.3→91.0pt（+18%），“#avoidant” 61.0→69.3pt（+14%），“#sad girl” 52.0→59.7pt（+15%）；字高 11.7→14.0pt（+20%）。卡片圆角参考约 8pt，候选约 4pt（`:55`）。卡片高 193.0→190.4pt（底边 628.0→625.7pt）。底部渐变更暗：卡片下半段平均亮度低 20–35%（卡 1 约 31–46→21–36，卡 3 约 55–103→41–79；`:34`）。
   - **Impact**: 标签明显更大，几乎占满卡片宽度；卡片角更方、下半截更黑。

4. **[Browse all] 大磁贴配图明显放大，双行标签行距偏紧** (`compare/s1-browse-all-tabs.png`, `src/features/search-home/browse-tile.tsx:77`)
   - **Evidence**: “2025 in Music” 配图里的黑色卡片左边缘比参考往左多出 12–23pt（同一高度上 144.0→124.3pt、138.3→121.0pt），图案被放大并裁掉右侧。“2025 in Podcasts” 两行行距 22.3→19.3pt（−13%）。标签高 3.6pt（y 696.3→692.7pt），宽 +6%（98.7→104.7pt）。标题 “Browse all” 高 1.7pt，磁贴顶边 683.0→681.7pt。
   - **Impact**: 配图占掉磁贴右半边更多面积，跟参考的构图不一样。

5. **[Bottom tab bar] Home 和 Your Library 图标字形不对，渐变遮罩起点低约 30pt** (`compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:54`)
   - **Evidence**: 三屏共用。Home 参考是无烟囱的线框小屋，候选是带烟囱和实心门的 SF Symbol `house`；Your Library 参考是“两根竖条加一块斜板”，候选是书架图标 `books.vertical`（`:64`）。选中的 Search 图标笔画更粗（中位笔画 2.3→3.3pt）。图标整体低 2–2.7pt（顶边 775.7→778.3pt），标签高 1.3–1.7pt，图标和标签间距 9.7→6.6pt；Create 加号 22→20pt。渐变遮罩：S1 上参考的磁贴从约 703pt 就开始变暗，候选到约 733pt 才开始（`TAB_BAR_FADE_HEIGHT = 36`，`:11`）。
   - **Impact**: 四个图标里两个一眼就能看出不是同一套，底栏上方内容也比参考亮。

6. **[Sticky search header & filter chips] Cancel 字号偏大 18%，筛选胶囊逐个变宽累计右移 14pt** (`compare/s2-header-chips.png`, `src/features/search-results/search-field-header.tsx:136`)
   - **Evidence**: “Cancel” 38.0×9.3→44.7×11.0pt（宽高都 +18%），左边缘 338.0→330.7pt。输入框右边缘 322.3→317.3pt（窄 5pt），高 32→34pt（`:114`）；清除按钮 X 左移 10pt（299.7→289.3pt）；查询文字高 14.3→15.7pt（+10%，`:122`）。胶囊整体低 2pt（y 115–147→117–149pt），每个宽 4–6pt（Songs 67.6→72.7pt，Playlists 78.7→85.0pt；`src/components/ui/pill-button.tsx:51`），间距 9.4→8.0pt，第 5 个胶囊起点 346.3→360.3pt（+14pt），参考露出 “Profil”，候选只露出 “Pr”。头部底边 155→157pt。
   - **Impact**: Cancel 明显更大，胶囊一排的节奏和右侧露出的内容跟参考不一样。

7. **[Full-bleed artist hero] 歌手名大约 10%，返回箭头大 18% 且更粗** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:45`)
   - **Evidence**: “Laufey” 包围盒 142.3×43.7→156.3×48.0pt（宽 +9.8%，高 +9.9%），中位笔画 8.3→9.3pt，底边 307.0→310.3pt（低 3.3pt）；候选字号 54、字距 −3（`src/theme/tokens.ts:67`）。返回箭头 8.3×15.3→10.3×18.0pt（高 +18%），笔画 2→3pt（`src/screens/artist-profile-screen.tsx:102`）。头图高度（318.7 vs 318.0pt）、裁切和明暗都一致。
   - **Impact**: 头图上最显眼的歌手名比参考更大更重，刚好卡在 10% 这条线上。

### Low

1. **[Top bar & avatar] 相机图标字形不同** (`compare/s1-header-search.png`, `src/features/search-home/search-home-header.tsx:35`)
   - **Evidence**: 候选用的 SF Symbol 右上角多一个闪光灯小点，机身更扁：24.0×20.0→23.3×18.3pt，笔画 2.0→1.3pt。头像（32pt，x 16–48，y 75–107）和标题位置一致。
   - **Impact**: 并排看能看出图标不是同一个。

2. **[Search entry bar] 占位文字偏粗** (`compare/s1-header-search.png`, `src/features/search-home/search-bar-link.tsx:48`)
   - **Evidence**: 占位文字中位笔画 1.33→1.67pt（+25%），深色像素多 30%，宽 217.3→222.7pt。搜索条本身（x 16–377，y 127–175，圆角）完全一致。
   - **Impact**: 参考是常规字重，候选像中等字重，层次略重。

3. **[Top artist result row] 认证徽章偏大，Follow 按钮矮 2pt** (`compare/s2-artist-event.png`, `src/features/search-results/top-artist-row.tsx:42`)
   - **Evidence**: 徽章 10.7→13.7pt（+28%），蓝色更饱和 (31,120,231)→(25,120,244)。Follow 外框高 34→32pt，文字 38.7×9.0→42.7×10.3pt（`src/components/ui/follow-button.tsx:50`）。整行低 2pt（头像顶 171→173pt）。
   - **Impact**: 徽章相对名字显得偏大。

4. **[Upcoming event row] 日期块文字和加号图标略大** (`compare/s2-artist-event.png`, `src/components/music/event-row.tsx:62`)
   - **Evidence**: “Dec” 宽 16.3→19.7pt（+20%），“12” 宽 16.0→18.3pt。加号图标 16.7→18.3pt（+10%），笔画 1.7→1.3pt，颜色 (194,191,194)→(179,179,179)（`src/components/ui/save-button.tsx:18`）。整行低 2pt（日期块 y 235–283→237–285pt）。
   - **Impact**: 日期块里的字更挤，加号更细更暗。

5. **[Featuring Laufey carousel] 区块标题上移，跟上一行间距缩小约 4pt** (`compare/s2-featuring.png`, `src/features/search-results/featuring-shelf.tsx:73`)
   - **Evidence**: 标题 “Featuring Laufey” y 307.3→305.0pt（高 2.3pt），而上方活动行低 2pt，间距合计少约 4pt。封面位置和尺寸一致（114.3 vs 112.7pt，间距 129.3pt 相同）。第三张卡片标题的截断差异来自全局字体，已在 Medium 1 报。
   - **Impact**: 标题跟上一行贴得稍紧。

6. **[Mixed results list] 行整体上移 2–3pt，行尾图标位置和样式有偏差** (`compare/s2-results-list.png`, `src/features/search-results/result-row.tsx:41`)
   - **Evidence**: 缩略图顶边 515→513pt、708→705pt；缩略图 49.3→48.0pt，候选有约 2pt 圆角，参考是直角（`:67`）。“…” 左移 4.6pt（319.3→314.7pt），点更大（2.7→3.3pt）。加号 16.7→18.3pt，笔画更细，颜色 194→179。副标题颜色 (196)→(179)。
   - **Impact**: 并排看行尾两个图标的间距和粗细不一样。

7. **[Listener count & action row] 听众数下移、操作行上移，间距缩小 5pt** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-actions.tsx:100`)
   - **Evidence**: 听众数 y 330.3→333.0pt（低 2.7pt）；操作行高 2.3pt（小封面 356.0→353.7pt，播放键 352.0→349.7pt）。随机播放图标 23.0×20.0→21.7×17.0pt（高 −15%），颜色 196→179（`:65`）。小封面描边 (167)→(138)（`:122`）。Follow 文字 38.7→42.7pt。播放键 48pt、颜色 (30,216,96) 一致。
   - **Impact**: 文字和按钮行贴得更近，随机图标更扁更暗。

8. **[Artist content tabs] 选中下划线更粗更高，标签逐个右移** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tabs.tsx:91`)
   - **Evidence**: 下划线粗 2→3pt，y 438.0–440.0→434.7–437.7pt（高 3.3pt），宽 44.0→46.3pt。标签起点 Clips 82.7→85.0pt，Events 143.0→147.7pt，Merch 216.0→222.7pt（+6.7pt）；标签顶边 415→413pt；未选中颜色 190→179。
   - **Impact**: 下划线更重，靠右的标签位置偏了几 pt。

9. **[Popular tracks list] 序号偏大 22%，“…” 偏亮，副标题上移** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/popular-track-row.tsx:95`)
   - **Evidence**: 序号数字高 9.3→11.3–11.7pt（+22%），x 右移约 1.7pt。副标题高 2.6pt（532.3→529.7pt），标题和副标题间距约 13→9pt。“…” 颜色 (135)→(179)，宽 18.0→16.7pt，右移 2.7pt（`:73`）。封面和行位置一致（y 500–548pt，行距 64pt）。
   - **Impact**: 序号和行尾图标比参考抢眼。

COUNTS: H=0 M=7 L=9

