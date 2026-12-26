## Verification
- `npm run typecheck` 通过，退出码 0。
- `npm run lint` 通过，退出码 0。
- `npm run build` 通过，退出码 0，成功导出 iOS bundle。仅出现 Node 环境变量冲突警告。
- `runtime.json` 记录了 4 项通过、1 项跳过。模拟器成功启动首页，并通过 `expoctl navigate` 进入搜索结果和艺人页，未记录运行时错误。三个 `p5music://` 深链未直接验证，也没有独立的控制台、安全区或溢出检测结果。
- 已逐一对比三组参考图和 393×852 pt 实机渲染截图。未发现明显安全区碰撞或候选代码添加的播放器等额外界面。截图右上角的蓝色齿轮没有对应的候选实现，不计为缺陷。
- 清单确认只读文件均未修改或删除，未新增禁用依赖。按审查限制未重新运行 `npm test`，预录验证显示测试套件通过。

## Findings

### High

1. **搜索结果页写死了 API 提供的占位文案** (`src/features/search-results/search-header.tsx:55`)
   - **Evidence**: 输入框直接使用 `"What do you want to listen to?"`。该文案来自 `mock-api/fixture.ts:176` 的 `searchPlaceholder`，首页已在 `src/features/search-home/search-home-screen.tsx:153` 正确读取。
   - **Impact**: API 更新文案后，两页会显示不同内容，违反 `SPEC.md:5` 禁止硬编码 API 文案的要求。

2. **连续操作会丢失播放状态切换** (`src/features/artist-profile/artist-profile-screen.tsx:239-267`)
   - **Evidence**: Play、Shuffle 和当前曲目的切换均根据上次响应中的 `profile.playback` 取反。`src/hooks/use-music-mutations.ts:132-151` 仅在请求成功后更新缓存，操作期间按钮仍可点击。初始暂停时，在首次响应返回前连续点击两次 Play，两次请求都会提交 `isPlaying: true`。
   - **Impact**: 两次切换后仍在播放。Shuffle 和重复点击当前曲目同样会丢失操作，服务端最终状态与用户操作不符。

3. **写入请求失败时没有错误反馈** (`src/hooks/use-music-mutations.ts:17-57`)
   - **Evidence**: Follow、Save 和 Playback 三组 mutation 仅处理成功响应，见同文件 `63-126`、`132-152`。`search-results-screen.tsx:76-82` 和 `artist-profile-screen.tsx:193-195,239-267,274-285` 均未消费 mutation 错误。现有错误页只处理读取请求。
   - **Impact**: 数据加载后再发生网络故障，关注、收藏或播放操作会静默失败，用户无法得知操作没有保存，搜索页要求的错误处理不完整。

4. **VoiceOver 无法独立操作搜索行内的按钮** (`src/features/search-results/search-result-row.tsx:73-125`)
   - **Evidence**: 整行是具有独立名称和按钮角色的 `Pressable`，内部又嵌套菜单和收藏按钮。`src/features/search-results/top-artist-row.tsx:23-63` 对 Follow 使用相同结构。iOS 会将可访问的父容器作为整体焦点，代码也没有提供对应的 `accessibilityActions`。
   - **Impact**: VoiceOver 用户无法独立聚焦这些子按钮，影响搜索结果页的关注、收藏和菜单操作。

### Medium

1. **部分触控区域不足 44×44 pt** (`src/features/search-results/search-header.tsx:66-79`)
   - **Evidence**: 清除按钮只有 15 pt 图标和四周 10 pt `hitSlop`，外层输入框高度也只有 36 pt。`src/features/artist-profile/artist-action-bar.tsx:276-285` 的内容标签只规定最小高度，短标签如 Clips 没有最小宽度或额外触控区域。
   - **Impact**: 清除搜索和切换内容标签不满足 `SPEC.md:32` 的最小触控要求。

2. **放大系统字体后，固定布局容不下内容** (`src/features/artist-profile/artist-action-bar.tsx:269-285`)
   - **Evidence**: 四个标签固定横排、间隔 24 pt，没有换行或横向滚动。操作栏也采用不可换行的左右两组布局。`src/components/ui/follow-pill-button.tsx:52-54` 和 `src/features/search-results/search-header.tsx:153-169,195-202` 分别固定了按钮、输入框和筛选标签的高度。
   - **Impact**: 在目标宽度上使用较大的 Dynamic Type 字号时，标签会超出屏幕，固定高度控件也可能裁切文字。

3. **首页分类封面裁切过度** (`src/features/search-home/browse-category-grid.tsx:63-73`)
   - **Evidence**: 对比两张 `screen-1-search-home.png`，实际 Music、Podcasts、Live Events 和下方年度分类的封面明显放大，人物和封面文字被截去更多。组件将素材放入正方形并使用 `cover`，再旋转和裁切，尺寸来自 `search-home-screen.tsx:162-164,183-185`。
   - **Impact**: 两组分类卡的封面构图明显偏离参考图，部分封面的主体难以辨认。

4. **搜索结果推荐卡过宽，第三张卡被截断** (`src/features/search-results/featuring-carousel.tsx:60-74`)
   - **Evidence**: `screen-2-search-results.png` 参考图中三张约 113 pt 宽的封面均完整可见。实现固定为 128 pt，第三张封面和标题右侧超出视口。首条歌曲也比参考图低约 25 pt。
   - **Impact**: 推荐区展示密度和首屏可见内容发生明显变化，需要额外横滑才能看全第三张封面。

5. **底部导航渐变覆盖范围不足** (`src/app/(tabs)/_layout.tsx:11-17`)
   - **Evidence**: 渐变使用 `absoluteFill`，范围限于底栏。三组截图中，参考图均在底栏上方开始淡出内容，实际首页年度分类仍保持大面积亮色，结果页和艺人页的歌曲文字直接延伸到导航图标附近。
   - **Impact**: 底栏与滚动内容的视觉层次减弱，背景文字干扰导航内容。

6. **艺人页头部渐变过重，歌曲列表整体下移** (`src/features/artist-profile/artist-hero-header.tsx:32-36`)
   - **Evidence**: `screen-3-artist-profile.png` 中，实际头图下半部明显比参考图暗，底部完全融入黑色背景。头图高度为 326 pt，操作栏另设 18 pt 标签上边距，见 `artist-action-bar.tsx:269-275`。实际首张歌曲封面约从 531 pt 开始，参考图约从 500 pt 开始。
   - **Impact**: 艺人照片细节减少，操作栏、标签和 Popular 区域的纵向比例偏离参考图。

7. **集成测试遗漏指定筛选项和暂停操作** (`tests/music-discovery.test.tsx:190-226`)
   - **Evidence**: 筛选测试只点击 Songs、Albums、Profiles 和重置，没有覆盖 Artists、Playlists。播放测试 `324-379` 验证了开始播放、切歌和开启 Shuffle，未验证暂停。清空搜索的测试 `238-241` 也只断言旧歌曲消失。
   - **Impact**: `SPEC.md:39-41` 明确要求的交互覆盖不完整，这些路径发生回归时，现有测试仍可能通过。

### Low

1. **多处字号、字重和间距与参考图有偏差** (`src/features/search-home/search-home-screen.tsx:292-306`)
   - **Evidence**: 首页分区标题偏小，Discover 卡片间距更窄，`2025 in Music` 从一行变成两行。搜索结果的艺人名和活动标题偏粗，艺人页非活动标签也偏粗。相关位置包括 `browse-category-grid.tsx:104-108`、`top-artist-row.tsx:93-97` 和 `artist-action-bar.tsx:281-288`。
   - **Impact**: 三屏文字层次和局部留白与参考图不完全一致。

2. **筛选标签底色和部分图标样式偏离参考图** (`src/theme/tokens.ts:6`)
   - **Evidence**: 搜索结果页的未选中筛选标签使用 `#2A272B`，比参考图明显更接近页头底色。`src/app/(tabs)/_layout.tsx:47-79` 的书架、首页和搜索图标轮廓也与三张参考图不同。
   - **Impact**: 筛选标签的边界不够明显，底栏图标的视觉风格有差异。

3. **每个收藏按钮都重复订阅减少动态效果设置** (`src/components/ui/save-toggle-button.tsx:22`)
   - **Evidence**: `src/hooks/use-reduced-motion.ts:7-30` 每次挂载都会读取系统设置并注册监听器。每个结果行的收藏按钮、Follow 按钮和艺人操作栏均独立执行。
   - **Impact**: 列表挂载和滚动时产生重复的系统查询及监听器，开销随可见按钮数量增加。

4. **集成测试重复实现已有的服务器启动逻辑** (`tests/music-discovery.test.tsx:43-84`)
   - **Evidence**: 端口分配、健康检查以及 `113-129,144-158` 的服务器生命周期管理，与原有 `tests/smoke.test.tsx:14-93` 大段重复。
   - **Impact**: 后续调整测试服务器启动或清理方式时，需要同步维护两套实现。

COUNTS: H=4 M=7 L=4
