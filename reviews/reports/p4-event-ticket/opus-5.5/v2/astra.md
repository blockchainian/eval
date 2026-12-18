## Verification

- `npm run typecheck`：通过，退出码 0。
- `npm run lint`：通过，退出码 0，无警告。
- `npm run build`：通过，退出码 0。
- `runtime.json`：`/` 和 `/api/calendar` 均返回 200，二维码弹窗成功打开。三个目标尺寸均无横向溢出、图片加载失败、页面异常或 hydration 错误。控制台有 6 条浏览器扩展相关警告。
- `manifest.json`：只读 fixture、图片资源和依赖清单均未修改。预录证据未提供 CLS 测量值。

## Findings

### High

None.

### Medium

1. **移动端菜单项之间没有间距** (`src/features/navigation/components/mobile-nav-menu.tsx:23`)
   - **Evidence**: 第 9–10 行为每个菜单项设置了 `min-h-11`，但第 23–35 行连续排列的 Events、Calendars 和 Discover 没有设置间距或外边距，相邻点击区域直接接触。
   - **Impact**: 不符合 `SPEC.md` 对移动端相邻交互控件至少间隔 8px 的要求，增加误触风险。

2. **多个交互控件的焦点指示对比度不足** (`src/components/ui/button.tsx:7`)
   - **Evidence**: 通用按钮移除了默认轮廓，仅使用 `ring-neutral-900/20` 表示键盘焦点。`src/features/community/components/subscribe-toggle.tsx:39` 使用 25% 不透明度，`src/features/registration/components/reminder-settings-dialog.tsx:93` 使用 30%。这些焦点环在浅色背景上的对比度均低于 3:1。
   - **Impact**: 键盘用户难以辨认当前焦点，违反 `SPEC.md` 的交互控件对比度要求。

3. **Apple Wallet 按钮的无障碍名称与实际操作不符** (`src/features/registration/components/ticket-pass-dialog.tsx:39`)
   - **Evidence**: 第 36–41 行把二维码和 Apple Wallet 按钮都设为同一个 `Dialog` 的触发器。后者的名称是 `Add ticket to Apple Wallet`，实际打开的仍是二维码弹窗。
   - **Impact**: 屏幕阅读器用户会收到错误的操作提示。规格没有要求完整的 Wallet 集成，但现有控件明确承诺了它无法执行的操作。

### Low

1. **订阅按钮形状不符合规格** (`src/features/community/components/subscribe-toggle.tsx:39`)
   - **Evidence**: 按钮采用固定高度、水平内边距和可见文字。`desktop-1440x900.png` 与 `mobile-390x844.png` 均显示为长胶囊形。
   - **Impact**: `SPEC.md` 要求右对齐的圆形订阅按钮。订阅功能和 `aria-pressed` 状态不受影响。

2. **平板端隐藏了用户时间** (`src/features/navigation/components/top-nav.tsx:57`)
   - **Evidence**: `viewer.clockDisplay` 使用 `hidden lg:inline`，仅在宽度达到 1024px 时显示。`tablet-834x1194.png` 中导航栏没有时间。
   - **Impact**: 平板端缺少规格要求的顶部导航信息。

COUNTS: H=0 M=3 L=2