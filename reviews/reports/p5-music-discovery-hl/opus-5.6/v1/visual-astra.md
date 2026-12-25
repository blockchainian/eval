## Coverage
- 逐对核对了 `reference/` 和 `rendered/` 下的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`，并检查了 `compare/` 的 3 张总览和 11 张局部对照图，覆盖全部 16 个组件。
- 在 393 × 852 pt、3× 的原图上量了边界、间距、文字和图标的可见范围、封面内相同图案的位置及尺寸，并取样比较颜色和渐变。下文均为参考图 → 候选图，长度单位为 iOS pt，坐标从屏幕左上角起算。文字宽度指可见字形占宽。
- 未计入系统界面和 Expo 齿轮遮挡区。首页画布和搜索入口未见达到报告门槛的差异，三屏均未见额外浮层。

## Findings

### High
None.

### Medium
1. **[Start browsing grid] 四张斜封面都放大裁切，人物被切掉** (`compare/s1-start-browsing.png`, `src/features/discover/browse-tile.tsx:35`, `src/features/discover/browse-tile.tsx:57`)
   - **Evidence**: Live Events 的麦克风右端从 x≈351 移到 x≈368，右边的歌手完全消失。Music 和 Podcasts 只露出部分人像和封面文字，Audiobooks 只保留了插画局部。卡片标题也更宽，Music 从 41 变为 44，Podcasts 从 65.3 变为 70，Live Events 从 81.7 变为 85.7。分区标题从 131 缩至 129。
   - **Impact**: 两列网格仍然对齐，但四张卡片右侧都难以看清原来的封面主体。
2. **[Browse all] 两张年度封面的数字放大，条纹大幅减少** (`compare/s1-browse-all-tabs.png`, `src/features/discover/browse-tile.tsx:13`, `src/features/discover/browse-tile.tsx:37`)
   - **Evidence**: 左卡数字 0 的黑色内孔从 7.7 × 9 放大到 13.7 × 16，顶边从 y=724.3 移到 704.3。两卡上方的 2 几乎被裁掉，右下角的弧线和斜纹只剩一小部分。2025 in Music 占宽从 100 增至 107，右卡第二行 Podcasts 从 65.3 增至 70。
   - **Impact**: 参考图能看出连续的年份设计，候选图主要露出单个数字的局部。
3. **[Featuring Laufey carousel] 标题变宽，第三张卡片提前省略** (`compare/s2-featuring.png`, `src/features/search-results/components/featuring-carousel.tsx:16`, `src/features/search-results/components/featuring-carousel.tsx:63`)
   - **Evidence**: This Is Laufey 占宽从 79.7 增至 88，Laufey Radio 从 76.7 增至 81.7，Pop Rising 从 61.3 增至 66。第三张第二行由「presents Best Po…」变为「presents Best…」。
   - **Impact**: 封面下的粗体标题占据更多横向空间，最后一张少露出两个字母。
4. **[Popular tracks list] 播放量数字间距明显拉开，行尾菜单更亮** (`compare/s3-popular-tracks.png`, `src/features/artist-profile/track-play-count.tsx:31`, `src/features/artist-profile/popular-track-row.tsx:62`, `src/features/artist-profile/popular-track-row.tsx:86`)
   - **Evidence**: 前两行播放量占宽分别从 72.3 增至 78.7、64.7 增至 75.7。第三行数字从 x=163 移到 167.7，含 Video 的整行从 129.3 增至 143.7。前两首歌名占宽分别从 104 变为 106.7、141.3 变为 137.7。前三行的三点菜单从 18 缩至 16，首行左点中心附近从约 `#828282` 变为 `#B3B3B3`。
   - **Impact**: 多行播放量向右延伸，尤其是带视频标记的第三行。右侧菜单也比参考图醒目。

### Low
1. **[Top bar & avatar] Search 标题略宽** (`compare/s1-header-search.png`, `src/features/discover/discover-header.tsx:60`)
   - **Evidence**: 头像直径同为 32，标题均从 x=57 起，字形占宽从 71 增至 73.3。
   - **Impact**: 标题右端向外多出约 2.3。
2. **[Discover something new] 卡片底部标签更宽** (`compare/s1-discover.png`, `src/features/discover/discover-card-button.tsx:44`)
   - **Evidence**: Music for you 占宽从 77.3 增至 83，#sad girl 从 52 增至 54。首卡文字右边缘到卡边的留白从约 19 缩至 13。
   - **Impact**: 首卡标签更贴近右侧，三张卡片仍各占一行文字。
3. **[Bottom tab bar] 渐变更早压暗内容，图标和标签略有变化** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:17`, `src/app/(tabs)/_layout.tsx:87`)
   - **Evidence**: 首页左卡在 (65, 710) 附近从 `#8C7007` 变为 `#7D6406`。结果页 Best Laufey songs 在 y=720 的文字绿色通道峰值从 240 降到 205，艺人页 Falling Behind 在 y=704 从 255 降到 228。更靠下的 Santa Baby 在 y=764 从 69 升到 78。Home 屋顶由圆肩变为尖顶，Search 图标高度从 21 增至 23，书架从 20 增至 22。Search 标签占宽从 33 增至 35，Your Library 从 59 增至 62.3。
   - **Impact**: 底栏上方的内容更早变暗，靠近图标处又略清晰。选中的放大镜和书架轮廓更大。
4. **[Sticky search header & filter chips] 输入框略短，末尾筛选项向右移** (`compare/s2-header-chips.png`, `src/features/search-results/components/search-input-bar.tsx:68`, `src/features/search-results/components/search-filter-chips.tsx:24`)
   - **Evidence**: 输入框宽从 307.3 缩至 305.3，清除图标左缘从 x=299.3 移到 297.3。筛选项宽度逐项累积后，Profiles 左缘从 x=345.7 移到 348.7。
   - **Impact**: 清除图标稍靠左，最右侧筛选项少露出约 3。
5. **[Top artist result row] Follow 更扁，认证勾更亮** (`compare/s2-artist-event.png`, `src/features/search-results/components/top-artist-row.tsx:29`, `src/components/ui/pill-button.tsx:52`)
   - **Evidence**: Follow 外框从 72.3 × 34 变为 76 × 32，左缘从 x=305 移到 301。认证章的勾由浅蓝变白，勾内红通道最高点的颜色从 `#9DECFF` 变为 `#FFFFFF`。
   - **Impact**: 同一行右端的按钮更宽更矮，蓝章上的勾更突出。
6. **[Upcoming event row] 场馆副标题排得更松** (`compare/s2-artist-event.png`, `src/components/catalog/event-row.tsx:53`, `src/components/catalog/event-row.tsx:67`)
   - **Evidence**: 分隔点左缘从 x=112.7 移到 115，场馆名从 x=120.3 移到 124.3。整行副标题从 246 增至 255.3，末端到加号的间距从约 37 缩至 27。日历中的 12 占宽从 16.3 增至 18.3。
   - **Impact**: 地点文字更靠近右端加号，仍在一行内显示完整。
7. **[Mixed results list] 单曲封面多了圆角，更多操作偏左** (`compare/s2-results-list.png`, `src/features/search-results/components/search-result-row.tsx:32`, `src/features/search-results/components/search-result-row.tsx:46`, `src/features/search-results/components/search-result-row.tsx:83`)
   - **Evidence**: From The Start 和 Lover Girl 的 48 × 48 封面从直角变为圆角，顶边左端从 x=16 缩进到约 18.3。两行三点菜单左缘从 x=319.3 移到 316。首行标题从 104.3 增至 106.7，Song 和 Album 副标题中的分隔留白变宽，两行占宽分别增加 4.4 和 3。第四行标题增宽 2.6，Playlist 上移 2。
   - **Impact**: 单曲和专辑封面的角形不再一致，单曲菜单离加号更远，副标题略显松散。
8. **[Full-bleed artist hero] 艺人名更粗，末字母形状不同** (`compare/s3-hero-header.png`, `src/features/artist-profile/artist-hero.tsx:43`, `src/theme/tokens.ts:38`, `src/features/artist-profile/artist-back-button.tsx:37`)
   - **Evidence**: Laufey 左缘同为 x=18.3，占宽从 142.3 增至 151。名字中亮色笔画的面积按绿色通道超过 230 计，从约 2,389 增至 2,893 平方 pt。末尾 y 的斜直尾变成向左弯的钩。返回箭头高度从 15.3 增至 17.3。
   - **Impact**: 照片构图相同，左下角名字的白色笔画更密，右端伸得更远。
9. **[Listener count & action row] 播放三角变小，随机播放图标变高** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/playback-controls.tsx:37`, `src/features/artist-profile/artist-action-row.tsx:63`, `src/features/artist-profile/clip-preview-button.tsx:23`, `src/features/artist-profile/artist-header.tsx:45`)
   - **Evidence**: 绿色圆钮直径同为 48，黑三角从 15 × 16.7 缩至 12.3 × 14.7，随机播放图标从 20 增高到 24。听众文字从 140 增宽到 144.7。Follow 从 72.3 增宽到 76，三点菜单左缘从 x=171.3 移到 175，占宽从 18 缩至 16。左侧预览图原有约 2 的底部内空隙，候选图的窗格紧贴下边框。
   - **Impact**: 绿色圆钮里留白更多，旁边的交叉箭头更突出，左侧几个控件略显紧凑。
10. **[Artist content tabs] Music 下划线变长，后续标签向右移** (`compare/s3-actions-tabs.png`, `src/features/artist-profile/artist-tabs.tsx:42`, `src/features/artist-profile/artist-tabs.tsx:55`)
   - **Evidence**: Music 占宽从 41 增至 44，绿色下划线从 44 增至 47.3。Clips、Events、Merch 的左缘分别右移 3.3、4.3、5。
   - **Impact**: 选中项稍宽，越往右的标签偏移越明显。

COUNTS: H=0 M=4 L=10
