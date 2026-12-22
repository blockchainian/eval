## Verification

| 命令 | 结果 |
|---|---|
| `npm run typecheck` | 通过，exit 0，无输出 |
| `npm run lint` | 通过，exit 0，无 warning |
| `npm run build` | 通过，exit 0，iOS bundle 1751 modules，导出到 `dist/` |

- 只读文件：`git diff 54c2f8d HEAD -- mock-api assets src/lib/assets` 为空，`mock-api/fixture.ts`、`assets/images/*`、`src/lib/assets/media.ts` 未改动，与 `manifest.json` 一致。
- 依赖：`package.json` 未改动，无禁用库；`src/components/` 无 barrel 文件，`src/features/` 不存在。
- `runtime.json`：hidden test 5/5 通过，三个 deep link 均渲染。
- 截图对比：三屏与 `reference/` 高度一致，无 mini-player、banner、drawer 等多余 chrome。
- 未启动 Metro、mock API、模拟器；High 项来自代码与 `expo-router@58.1.1` 源码的静态推导，未在模拟器复现。

## Findings

### High

**H1. 冷启动 deep link 进入 Screen 2 / Screen 3 后，`Cancel` 和 `<` 会跳到 Home tab，而不是 `/search`**

- 位置：`src/screens/search-results-screen.tsx:79-85`，`src/screens/artist-profile-screen.tsx:42-48`，`src/app/(tabs)/search/_layout.tsx`（无 anchor）。
- 两处都写成 `router.canGoBack() ? router.back() : router.replace('/search')`。
- `p5music://search/results?q=laufey` 或 `p5music://search/artist/laufey` 冷启动时，search stack 没有 `unstable_settings.anchor`，`createSeededNavigationState` 只放入目标页，栈里没有 `index`。
- 此时 `router.canGoBack()` 仍为 true：Tabs 的 `backBehavior` 默认 `firstRoute`，`TabRouter` 的 `GO_BACK` 会切到 `routeNames[0]`，也就是 `home`。
- 结果 `router.back()` 把用户带到 Home 占位页，`router.replace('/search')` 分支永远走不到。SPEC 要求 `Cancel` 回 `/search`，`<` 回 Screen 2 或 `/search`。
- 应用内 push 进来的路径正常。修法：给 search stack 加 `anchor: 'index'`，或改用 `router.dismissTo('/search')`。

### Medium

**M1. 硬编码了来自 mock API 的文案和标识**

- `src/screens/search-results-screen.tsx:318`：Screen 2 的 placeholder 写死 `"What do you want to listen to?"`，该文案由 `/api/discover` 的 `searchPlaceholder` 提供，Screen 1 用的是 API 值。
- `src/screens/search-results-screen.tsx:68` 和 `src/app/(tabs)/search/artist/[slug].tsx:6-8`：artist slug 兜底写死 `'laufey'`。
- `src/screens/artist-profile-screen.tsx:52-53`：clip 预览兜底写死 `'Artist Clip'` 和 `'0:30'`；`:183` tab 兜底写死 `'Music'`。

**M2. 屏幕文件过大且有重复实现**

- `src/screens/artist-profile-screen.tsx` 共 850 行，`ArtistProfileScreen` 单个函数约 485 行（33-518），包含 loading、error、hero、操作行、tab 条和 4 个 tab 面板。
- `src/screens/search-results-screen.tsx` 共 692 行，单个组件约 415 行。
- 返回按钮 JSX 在 `artist-profile-screen.tsx` 重复 3 次（123-137、148-162、198-212）。
- 事件行和日期方块的 JSX 与 4 组样式在两屏各写一份：`search-results-screen.tsx:241-263, 575-601` 与 `artist-profile-screen.tsx:470-490, 781-807`。
- `search-discover-screen.tsx:160-183` 与 `:218-241` 的 tile 渲染只差尺寸。

### Low

**L1. 搜索结果每次按键和切 chip 都整块换成 spinner**：`search-results-screen.tsx:407-414` 没用 `placeholderData`，也没 debounce；`:45, 59-65` 用 render 期 `setState` 的 `cachedFilters` 手工镜像服务端 filters。空 query 进入时 chips 不显示，首个结果返回后 header 高度跳变。

**L2. 键盘遮挡结果列表**：`search-results-screen.tsx:437-448` 的 `FlatList` 没设 `keyboardDismissMode`，也没处理键盘 inset；空 query 自动聚焦后，下半部分结果要按 return 收起键盘才看得到。

**L3. 错误处理不完整**：`src/lib/api/queries.ts:51-152` 的 follow、save、playback mutation 都没有 `onError`，失败时界面无反馈。三屏的 `error` 分支（`search-results-screen.tsx:415`、`search-discover-screen.tsx:64`、`artist-profile-screen.tsx:145`）在后台 refetch 失败时会用错误页盖掉已有数据。

**L4. Dynamic Type 与触控区细节**：行高 64、chip 32、输入框 32、tile 66/100 都是固定高度，辅助功能字号下文字会溢出。`•••` 与 `⊕` 间距 18pt，小于两者 hitSlop 之和 22pt（`overflow-button.tsx:26`、`save-toggle-button.tsx:24`、`search-results-screen.tsx:669`），点击区重叠。

**L5. 无效或用不到的代码**：
- `search-results-screen.tsx:72-173` 手写 `useCallback`，但项目开了 React Compiler，且依赖 `saveMutation` 每次渲染都变，memo 不生效。
- `FollowButton` 的 `disabled` 从未传入，`search-results-screen.tsx:232-233` 传的 `height`、`borderColor` 等于默认值。
- `OverflowButton`、`SaveToggleButton` 的 `testID` 无人使用。
- `src/lib/ui/action-sheet.ts` 的 `destructive` 选项和非 iOS 的 `Alert` 分支在 iOS-only 目标下走不到。
- 各处 `SymbolView` 的文字 fallback（`CAM`、`Q`、`H`、`S`、`L`）同理。

**L6. Token 冗余**：`src/theme/tokens.ts` 新增多组近似重复色（`accent`/`accentUnderline`、`textSecondary`/`textArtistSecondary`、`borderFollow`/`borderFollowArtist`、`white`/`textPrimary`）；新增的 `typography.rowTitle` 和改过的 `heroTitle` 无人引用，屏幕里全是内联字号。`artist-profile-screen.tsx:668` 的 `'#B6B6B6'` 和 `music-tab-bar.tsx:47-53` 的 rgba 字面量绕过 token；tab bar 用 `pathname.includes('/artist/')` 判断配色，和路由耦合。

**L7. 细微视觉差异**：Library tab 图标用 `books.vertical`，与参考图的三竖条图标不同；Screen 1 tile 插画的大小、裁切和旋转与参考图有出入，`Browse all` 两张最明显；Screen 3 未选中 tab 和 Screen 2 艺人名字重偏粗；Screen 3 曲目序号列偏左。

**L8. 自造文案带品牌名**：`search-discover-screen.tsx:41` 的相机弹窗标题写死 `'Scan Spotify Code'`；`artist-profile-screen.tsx:73` 的 `Share Artist` 只弹一个假的 `Shared ...` 提示。

COUNTS: H=1 M=2 L=8
