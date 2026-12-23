## Verification
- `npm run typecheck`：通过（exit 0）。`npm run lint`：通过（exit 0，无 warning）。`npm run build`（`expo export --platform ios`）：通过（exit 0，1780 个模块，导出到 `dist`）。
- `_review_artifacts/runtime.json`：`ok: true`，`rc: 0`，5 项检查全过，0 失败。
  - 静态项：22 个素材和只读文件完整；没有禁用依赖；没有 barrel、没有旧版 `SafeAreaView`、用了 `expo-image`；typecheck、lint、iOS 导出和测试套件都过。
  - 运行项：模拟器里构建、启动、三个 deep link 都能打开，命中真实 mock API，页面非空白。
  - 记录里没有 console 或 runtime 报错，也没有安全区或溢出问题。
- `manifest.json`：`mock-api/fixture.ts`、`assets/images/*`、`src/lib/assets/media.ts` 都在 `unchanged_template_files` 里，`deleted_template_files` 为空。
- 截图对比：三屏的 reference 和 rendered 都逐张看过（1179×2556）。布局、深色底、渐变、字号层级、图标轮廓、tab bar 都对得上，没有多加的 chrome。分类卡片里的封面比参考图放得大，是因为给的素材本身就是裁过的局部图，尺寸和倾角与参考一致，不算缺陷。
- 没跑 `npm test`（不在允许的命令里），测试只做了静态阅读：用的是真实 mock API 子进程，没有 mock `fetch` 或 API client。

## Findings

### High
None.

### Medium
None.

### Low
1. **部分圆角封面没加 `borderCurve: 'continuous'`** (`src/features/artist/popular-track-row.tsx:94`)
   - **Evidence**: 这几处只有 `borderRadius: radius.xs`，没有 `borderCurve`：`popular-track-row.tsx:94-98`（歌曲封面）、`clip-row.tsx:39-43`（片段缩略图）、`merch-row.tsx:37-41`（周边图）、`browse-category-grid.tsx:66-73`（分类卡片里的倾斜封面）。同项目的卡片、按钮、日期块都加了。
   - **Impact**: `SPEC.md` 的 iOS UX 条目要求用 `borderCurve: 'continuous'`，这 4 处没做到。圆角只有 4pt，肉眼差别很小。

2. **三个 mutation hook 重复了同一套乐观更新骨架** (`src/hooks/use-follow-artist.ts:38`)
   - **Evidence**: `use-follow-artist.ts:38-59`、`use-save-library-item.ts:52-73`、`src/features/artist/use-artist-playback.ts:41-62` 各自写了一遍相同的流程：`onMutate` 先改缓存再 `cancelQueries`，`onError` 回滚并 `Alert.alert`，`onSettled` 用 `isMutating({ mutationKey }) === 1` 判断是最后一个才 `invalidateQueries`。
   - **Impact**: “最后一个 pending 才重新拉取”这段不算简单的核心逻辑存在三份，改一处要同步改三处。属于局部可避免的重复，不影响行为。

COUNTS: H=0 M=0 L=2
