## Verification

- `npm run typecheck` 通过，退出码 0。
- `npm run lint` 通过，退出码 0，无警告。
- `npm run build` 通过，退出码 0，成功导出 iOS bundle。仅出现 Node 环境变量颜色配置警告。
- `_review_artifacts/runtime.json` 显示 5 项检查全部通过，三条深链均成功打开、访问真实 mock API 并渲染非空页面。未报告运行时错误，但没有单独提供控制台、安全区或溢出检测结果。
- 已逐屏对照全部 3 张参考图与 3 张预录截图。只读文件完整，未发现违规依赖、替代素材或额外播放器。测试套件按预录记录通过，本次未另行执行。

## Findings

### High

1. **搜索框硬编码 API 文案** (`src/features/search/search-results-screen.tsx:204`)
   - **Evidence**: 结果页直接写入 `placeholder="What do you want to listen to?"`。这段文案来自 `mock-api/fixture.ts:176` 的 `searchPlaceholder`，首页已在 `src/features/discover/search-discover-screen.tsx:141` 正确读取该字段。
   - **Impact**: API 更新搜索提示后，两屏会显示不同文案，违反禁止硬编码 API 文案的明确要求。

2. **连续点击歌曲会丢失播放切换** (`src/features/artist/artist-profile-screen.tsx:104–114`)
   - **Evidence**: `handleSelectTrack` 根据上一次查询返回的播放状态计算下一次 `isPlaying`。顶部播放按钮在请求期间禁用，但 `artist-popular-track-row.tsx:46–55` 的歌曲按钮始终可点。首次播放请求返回前再次点击同一首歌，两次都会提交 `isPlaying: true`。
   - **Impact**: 连续点击同一首歌无法按要求先播放再暂停，最终服务端状态与用户操作不符。

3. **菜单操作可能执行与所选文案相反的动作** (`src/features/search/search-result-row.tsx:25–32`)
   - **Evidence**: 菜单根据打开时的 `isSaved` 显示保存或移除，但提交时只传 ID。`src/lib/queries/music-queries.ts:109–110` 未收到目标状态时，服务端会反转当前值。保存请求期间菜单仍可打开。艺人页歌曲菜单及关注菜单也有相同问题，见 `artist-popular-track-row.tsx:34–39`、`artist-profile-screen.tsx:136–141`。
   - **Impact**: 例如点击保存后立即打开菜单，菜单仍显示 **Save to Library**。第一次请求完成后再选该项，实际会取消保存。

4. **关注、收藏与播放请求失败时没有错误反馈** (`src/lib/queries/music-queries.ts:53–218`)
   - **Evidence**: 三类 mutation 都只处理成功结果。搜索页和艺人页调用 `mutate` 后只读取 `isPending`，没有处理 mutation 的 `error`。现有错误页面只处理 GET 查询失败。
   - **Impact**: 页面加载成功后若 POST 失败，用户只会看到按钮恢复原状，无法获知操作失败。搜索页要求的错误状态未覆盖这些交互。

5. **艺人加载失败后丢失返回入口** (`src/features/artist/artist-profile-screen.tsx:152–179`)
   - **Evidence**: 加载和失败分支提前返回，包含返回按钮的 `ArtistHeroHeader` 仅在成功分支第 209–213 行渲染。错误页只有 **Try again**。搜索栈原生导航栏也已隐藏。
   - **Impact**: 直接通过艺人深链进入且请求失败时，没有可执行 `handleGoBack` 的控件，无法按要求返回 `/search`。

### Medium

1. **多处触控区域不足 44×44 pt** (`src/features/search/search-results-screen.tsx:344–349`)
   - **Evidence**: 清除按钮只有 34×34 pt，没有 `hitSlop`。艺人预览按钮在 `artist-action-bar.tsx:53,178–180` 中宽 30 pt，两侧各扩展 6 pt 后仍只有 42 pt。筛选按钮高 32 pt，外层横向滚动容器也未预留垂直扩展空间。
   - **Impact**: 清除搜索、预览和筛选操作无法保证规格要求的最小触控面积。

2. **艺人页放大字体后会横向溢出** (`src/features/artist/artist-tab-strip.tsx:52–68`)
   - **Evidence**: 四个标签固定排成一行，间距各 24 pt，没有横向滚动、换行或收缩机制。`artist-action-bar.tsx:168–176,199–203` 的两组操作也是固定单行布局。标签和关注文字均允许随系统字体放大。
   - **Impact**: 在 393 pt 宽度下使用较大的辅助功能字号，标签和操作按钮会超出可用宽度，影响 Dynamic Type 用户操作。

3. **底栏渐变覆盖不足，艺人头图又过暗** (`src/app/(tabs)/_layout.tsx:13–16`)
   - **Evidence**: 三屏底栏渐变仅覆盖 82 pt 高的容器。对照 `screen-1-search-home.png`，底部分类卡保持大面积亮色。对照 `screen-3-artist-profile.png`，第五首歌的文字和封面明显穿过底栏图标。与此同时，`artist-hero-header.tsx:39–42` 在头图 72% 高度处已叠加 55% 深色，底部完全不透明，人物面部明显比参考图暗。
   - **Impact**: 底栏与滚动内容的视觉分隔被削弱，艺人头图也损失了参考图保留的细节和亮度层次。

4. **首页分类封面裁切过重** (`src/features/discover/browse-category-tile.tsx:47–56`)
   - **Evidence**: 对照 `screen-1-search-home.png`，候选图的 Music 人脸、Podcasts 人物和 Live Events 演唱者均被明显裁掉。`browse-category-tile.tsx:80–85` 对所有素材采用相同的右下偏移和旋转，`search-discover-screen.tsx:156–157,192–193` 固定使用两档尺寸。
   - **Impact**: 两组分类卡均偏离参考图的封面构图，部分图片主体难以辨认。

### Low

1. **三屏存在累积间距和字重偏差** (`src/features/search/search-results-screen.tsx:315–342`)
   - **Evidence**: 对照 `screen-2-search-results.png`，搜索头部底边约比参考图低 10 pt，首张 Featuring 封面低约 15 pt，首条歌曲低约 19 pt。首页标题、搜索提示以及艺人页歌曲标题也偏粗，见 `search-discover-screen.tsx:237–266`、`artist-popular-track-row.tsx:145–149`。
   - **Impact**: 页面整体结构一致，但文字层次和首屏内容位置有可见偏差。

2. **部分图标轮廓和尺寸不一致** (`src/app/(tabs)/_layout.tsx:40,67`)
   - **Evidence**: 三屏底栏使用 SF Symbols 的 `house` 和 `books.vertical`，与参考图的房屋轮廓、三条书脊图标不同。首页相机和艺人页随机播放图标也偏小，见 `search-discover-screen.tsx:92–96`、`artist-action-bar.tsx:114–120`。
   - **Impact**: 图标含义仍清楚，但视觉一致性略有下降。

3. **新查询加载时筛选栏会消失并重置滚动位置** (`src/features/search/search-results-screen.tsx:51,244–282`)
   - **Evidence**: 筛选栏完全依赖当前查询的 `searchPayload.filters`。`music-queries.ts:39–42` 切换到未缓存的查询键时没有保留筛选数据，导致整个横向滚动容器卸载后重新挂载。
   - **Impact**: 输入新关键词或首次切换筛选时，结果区会上下跳动，滚动到右侧的 **Profiles** 也会回到初始位置。

4. **列表头部会随父组件更新重复挂载** (`src/features/artist/artist-profile-screen.tsx:202,306`)
   - **Evidence**: `renderProfileHeader` 在页面组件内部定义，并直接作为 `ListHeaderComponent` 传入。搜索结果页第 90、289 行也采用相同模式。查询数据或 mutation 状态变化时，头部组件类型会变化。
   - **Impact**: 播放、关注、收藏等操作会带来额外的头部组件重建，搜索推荐横向列表的滚动状态也可能丢失。

5. **活动行展示逻辑重复** (`src/features/search/search-upcoming-event-row.tsx:13–44`)
   - **Evidence**: `src/features/artist/artist-secondary-rows.tsx:56–88` 重复了同一活动数据的日期、标题、副标题、收藏状态、无障碍名称和点击处理，主要差异是间距与测试标识。
   - **Impact**: 同一类活动的展示与交互需要在两处维护，容易产生跨屏不一致。

COUNTS: H=5 M=4 L=5
