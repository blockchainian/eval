## Verification
- `npm run typecheck` 通过，退出码 0。
- `npm run lint` 通过，退出码 0，无警告。
- `npm run build` 通过，退出码 0。
- `runtime.json` 显示页面和票券弹窗均正常渲染，无控制台错误、页面异常或失败请求，三个目标尺寸均无横向溢出。
- 已对照两张参考图和五张预录截图，覆盖两个桌面尺寸、平板、手机及桌面票券弹窗。按要求未运行 `npm test`，交互测试仅做静态审查，实际 CLS 未验证。
- 清单确认只读 fixture、图片资源及依赖文件均未修改。

## Findings

### High
None.

### Medium
1. **次要文字的视觉层级明显减弱** (`src/app/globals.css:9`)
   - **Evidence**: 对比 `screen-1-event-detail.png` 和 `desktop-1512x945.png`，顶部导航、提醒入口、联系主办方及举报入口均明显深于参考图。`site-header.tsx:17`、`reminder-dialog.tsx:42` 和 `event-message-dialogs.tsx:7` 统一使用 `--text-secondary`，与正文辅助信息使用相同颜色。倒计时也从参考图的亮橙色变成了棕橙色。
   - **Impact**: 多处次要信息与正文争夺视觉注意力，削弱了参考图中的信息层级和强调色区分。调整时仍需满足规格要求的 AA 对比度。

### Low
1. **桌面钱包图标过小，部分图标造型偏离参考图** (`src/features/event/ticket-dialog.tsx:15`)
   - **Evidence**: `desktop-1512x945.png` 和 `tablet-834x1194.png` 中，钱包图标明显小于参考图及手机截图。`registration-control.ts:6` 的 `px-3` 与桌面端 30px 宽度组合，压缩了图片可用空间。邀请和订阅图标的轮廓也与参考图不同，见 `event-message-dialogs.tsx:13`、`subscription-toggle.tsx:34`。
   - **Impact**: 钱包图标较难辨认，操作区图标的视觉比例和造型与参考图存在差距。

2. **标题字重和纵向间距有细微偏差** (`src/features/event/event-about.tsx:11`)
   - **Evidence**: `event-about.tsx:22` 的 `font-semibold` 标题内又嵌套了 `<strong>`，使演讲标题明显偏粗。对比两张桌面详情图，`event-heading.tsx:14` 的活动标题略宽，注册卡和下方介绍区域也略低。`ticket-dialog.tsx:25-35` 的票券底部信息间距略大。
   - **Impact**: 部分正文提前换行，详情页及票券的排版密度与参考图略有差异。

3. **首组测试依赖已有 API 状态** (`tests/event-detail.spec.ts:19`)
   - **Evidence**: 重置逻辑只位于 `Event mutations` 分组的第 85–92 行。前面的初始渲染、票券和日历测试直接假定用户已经报名，而 `playwright.config.ts:26-31` 允许复用已有服务。
   - **Impact**: 如果复用的 API 保留了取消报名状态，例如上次测试中断，首组测试会在执行重置前失败，影响测试隔离和重复运行的可靠性。

COUNTS: H=0 M=1 L=3
