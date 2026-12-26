类型检查、Lint 和 iOS 导出均通过，预采集运行记录也未报告崩溃。但实现仍存在 API 文案硬编码、VoiceOver 核心操作不可独立访问、视觉还原偏差以及明确要求的测试覆盖缺口。

Full review comments:

- [P1] 从发现接口读取搜索框占位文案 — src/features/search-results/search-header.tsx:55-55
  结果页将 `What do you want to listen to?` 写死在 `TextInput` 中，而该文案由 `mock-api/fixture.ts:176` 的 `searchPlaceholder` 提供。用户从首页进入空搜索或清空查询时，结果页不会反映接口文案的变化。应复用首页的 discover 查询和缓存，避免绕过 [SPEC.md:5](../../../../runs/p5-music-discovery/gemini-4-neon/v1/SPEC.md#L5) 的数据绑定要求。

- [P1] 将搜索结果的行操作与内部按钮拆成独立的 VoiceOver 元素 — src/features/search-results/search-result-row.tsx:73-78
  整行 `Pressable` 默认是可访问元素，且设置了独立的按钮角色和标签；iOS VoiceOver 会将其子元素合并，导致用户无法独立聚焦内部的收藏和更多操作按钮。`top-artist-row.tsx:23-63` 对 Follow 按钮也存在同样问题。应像 `artist-track-row.tsx` 一样使用普通容器，将主操作和辅助按钮作为同级可访问元素，满足 [SPEC.md:32](../../../../runs/p5-music-discovery/gemini-4-neon/v1/SPEC.md#L32)。

- [P2] 为关注、收藏和播放请求失败提供可见反馈 — src/hooks/use-music-mutations.ts:17-20
  三个 mutation 都只处理成功响应，调用页面也没有读取 mutation 的错误状态。页面加载后若 API 暂时不可用，点击 Follow、收藏或播放只会产生触觉反馈，随后控件恢复原状，用户无法判断操作失败。应在共享 mutation 或调用页面处理失败并提供轻量提示，尤其是搜索结果页要求的错误状态，见 [SPEC.md:27](../../../../runs/p5-music-discovery/gemini-4-neon/v1/SPEC.md#L27)。

- [P2] 为搜索列表补上 iOS 键盘避让 — src/features/search-results/search-results-screen.tsx:169-176
  从首页打开搜索框并输入 `laufey` 时，软件键盘保持显示，但列表没有自动调整键盘 inset，也没有拖动收起键盘的配置。固定的 110 pt 底部留白只能覆盖标签栏，无法让末尾结果滚动到键盘上方。应启用 iOS 的 `automaticallyAdjustKeyboardInsets` 或等效避让机制，同时保留现有的点击处理。

- [P2] 补足清除按钮和内容标签的最小触控区域 — src/features/search-results/search-header.tsx:70-77
  清除按钮只有 15 pt 图标和每侧 10 pt 的 `hitSlop`，实际目标仅约 35×35 pt；`artist-action-bar.tsx:276-280` 的内容标签也只保证高度，短标签 Clips 的宽度不足 44 pt。应为这些控件提供至少 44×44 pt 的实际可点击区域，并确保扩展区域不被父容器截断，见 [SPEC.md:32](../../../../runs/p5-music-discovery/gemini-4-neon/v1/SPEC.md#L32)。

- [P2] 让艺人页操作区和标签栏适应较大的动态字体 — src/features/artist-profile/artist-action-bar.tsx:269-279
  内容标签使用不可滚动、不可换行的横排布局，固定间距合计 72 pt，文字放大后四个标签会超出 393 pt 屏宽，右侧 Merch 无法完整显示。上方操作区同样使用固定间距和不可收缩的按钮组，Following 文案放大后会挤压播放控件。应让标签可横向滚动，并在大字号下调整操作区布局，而非仅依赖默认字体缩放，见 [SPEC.md:32](../../../../runs/p5-music-discovery/gemini-4-neon/v1/SPEC.md#L32)。

- [P2] 缩小首页分类封面并恢复标题可用宽度 — src/features/search-home/browse-category-grid.tsx:104-115
  对比两张 `screen-1-search-home.png`，分类卡片的封面明显放大且裁切过多，Music、Podcasts 和 Live Events 的人物主体大部分移出卡片；同时 `maxWidth: '64%'` 使参考图中单行的 `2025 in Music` 被拆为两行。应协调调整 `search-home-screen.tsx:160-185` 的封面尺寸、定位和标题宽度，使两组分类卡片恢复参考图的图文比例。

- [P2] 按参考图调整 Featuring 卡片宽度和间距 — src/features/search-results/featuring-carousel.tsx:64-73
  在目标屏宽下，参考图 `screen-2-search-results.png` 能完整显示三张约 113 pt 的封面，而实现将卡片和封面固定为 128 pt，导致第三张封面及标题被屏幕右边缘截断，后续歌曲列表也整体下移。应根据可用宽度计算三列尺寸，并同步调整卡片间距和封面高度。

- [P2] 将底部标签栏渐变向内容区域延伸 — src/app/(tabs)/_layout.tsx:13-17
  三张实拍图中的渐变都只覆盖标签栏自身，参考图则在标签栏上方已开始明显变暗。首页 Browse all 卡片因此几乎保持全亮，结果页和艺人页的末尾歌曲文字也直接叠在标签图标和标签文字后面。应将渐变覆盖范围向上扩展并调整透明度停点，恢复参考图的底部层次。

- [P2] 恢复搜索筛选标签与顶部背景的明暗层次 — src/theme/tokens.ts:6-6
  在 `screen-2-search-results.png` 中，未选中的筛选标签明显比顶部背景亮，而当前 `#2A272B` 与顶部的 `#211E21` 过于接近，使整排标签的轮廓和视觉层次明显弱于参考图。应按参考图提高未选中标签的表面亮度。

- [P2] 收紧艺人页操作栏与内容标签之间的垂直间距 — src/features/artist-profile/artist-action-bar.tsx:269-275
  对比 `screen-3-artist-profile.png`，听众数的位置基本一致，但操作区之后的标签及 Popular 列表整体下移约 27–31 pt，导致第五首歌比参考图更深入底部标签栏。`tabsRow` 的 18 pt 顶部外边距叠加较高的播放按钮和标签容器造成了主要偏移；应调整这组间距和控件尺寸，同时保留最小触控区域。

- [P2] 补齐 Artists、Playlists 和暂停播放的集成测试 — tests/music-discovery.test.tsx:209-218
  筛选测试只点击了 Songs、Albums 和 Profiles，没有验证 Artists、Playlists 的查询及结果；播放测试在第 344–379 行也只验证了开始播放和切歌，没有执行暂停。即使这些分支失效，现有测试仍会通过。应补充对应的 UI 和真实 API 状态断言，覆盖 [SPEC.md:39-41](../../../../runs/p5-music-discovery/gemini-4-neon/v1/SPEC.md#L39-L41) 明确列出的行为。

- [P3] 调整底部导航图标的轮廓和选中样式 — src/app/(tabs)/_layout.tsx:60-66
  三张参考图中的 Search 图标是带实心圆心的放大镜，Your Library 是三条简洁的书脊轮廓；当前分别使用加粗的空心放大镜和带内部细节的书本符号，Home 的屋顶轮廓也不同。应选用更接近参考图轮廓和填充方式的图标，而非仅通过字重区分选中状态。

- [P3] 复用已有测试的本地 API 服务生命周期逻辑 — tests/music-discovery.test.tsx:43-49
  新增测试重复了 `tests/smoke.test.tsx:14-55` 的端口分配、健康检查，以及后续的子进程启动、环境变量恢复和关闭逻辑。两处维护同一套服务管理流程容易发生配置漂移，建议抽取共享测试辅助模块，在各套件中分别保留自己的状态重置和断言。
