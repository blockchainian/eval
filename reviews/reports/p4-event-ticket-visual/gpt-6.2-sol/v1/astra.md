## Verification

- `npm run typecheck` — PASS，退出码 0，无警告。
- `npm run lint` — PASS，退出码 0，无警告。
- `npm run build` — PASS，退出码 0，生产构建成功。
- `runtime.json` 显示 `/` 和 `/api/calendar` 均返回 200，二维码弹窗成功打开，无页面异常。三个目标视口均无横向溢出或损坏图片。控制台警告来自浏览器扩展脚本。
- 已对比两张参考图及四张渲染截图，覆盖桌面详情页、桌面二维码弹窗、平板和手机详情页。其余交互依据静态代码审查，预录数据未提供 CLS 测量结果。
- `manifest.json` 确认只读 fixture、原始图片和依赖清单均未修改。

## Findings

### High

1. **上一次提交的结果会覆盖重新打开的表单** (`src/features/event/message-dialog.tsx:27-45`)
   - **Evidence**: 提交后仅禁用提交按钮，弹窗仍可关闭和重新打开。重新打开时清空 `feedback`，但之前的异步请求完成后仍会执行 `setFeedback`。成功结果会直接卸载当前表单，替换成成功提示。邀请、联系主办方和举报共用这段逻辑。
   - **Impact**: 请求尚未完成时重新打开弹窗并输入新内容，之前的请求返回后会丢失新输入，并显示与当前输入无关的成功提示。

### Medium

1. **手机端部分操作区域不足 44px** (`src/features/event/registration-controls.tsx:48`)
   - **Evidence**: **Register Again** 使用默认 `Button`，高度为 `h-9`，即 36px。`src/app/globals.css:391-403` 的移动端增高规则未覆盖该按钮。邀请邮箱输入框在 `src/app/globals.css:332-341` 使用 14px 字号、上下各 9px 内边距及 1px 边框，计算高度约 41px。
   - **Impact**: 取消报名后的恢复操作和邀请表单均未满足移动端至少 44×44px 的要求。

2. **表单输入框边界对比度不足** (`src/app/globals.css:333-341`)
   - **Evidence**: 邮箱输入框和消息、举报文本框均使用 `#9da1a4` 边框，在白色弹窗背景上的对比度约为 2.6:1。输入区域没有其他明显的背景色区分。
   - **Impact**: 低于规格要求的交互控件 3:1 对比度，影响用户辨认输入区域。

3. **票券弹窗没有接管键盘焦点** (`src/features/event/ticket-dialog.tsx:16-17`)
   - **Evidence**: `initialFocus={false}` 禁用了弹窗打开时的自动聚焦，组件也没有主动设置焦点。`src/app/globals.css:313-326` 还将桌面和平板端唯一的关闭按钮默认设为完全透明，仅在悬停或键盘聚焦时显示。
   - **Impact**: 键盘用户打开票券后缺少明确的弹窗内焦点，触屏平板用户也看不到关闭按钮。

4. **订阅失败提示会遮挡社区介绍** (`src/app/globals.css:245-256`)
   - **Evidence**: `.subscription-error` 在订阅按钮下方绝对定位，宽度为 190px，不占文档布局空间。下方的社区介绍仅预留 14px 间距。`src/features/event/subscribe-button.tsx:13-36` 中的错误提示会一直保留到再次提交。
   - **Impact**: 订阅失败后，错误提示会持续覆盖社区介绍的前几行。

### Low

1. **部分标题字重偏重** (`src/app/globals.css:95-100`)
   - **Evidence**: 对比 `screen-1-event-detail.png` 与 `desktop-1440x900.png`，活动标题和报名标题均比参考图更粗。`src/app/globals.css:224` 的演讲标题已使用 700 字重，`src/features/event/event-details.tsx:44-45` 又在其中嵌套了 `<strong>`，进一步加粗。
   - **Impact**: 标题和正文之间的字重差异比参考图更强，演讲标题尤其明显。

2. **封面阴影和倒计时色调偏差** (`src/app/globals.css:12`)
   - **Evidence**: 桌面渲染图中的倒计时使用深棕橙色，参考图为明亮橙色。`src/app/globals.css:75` 的封面红色阴影扩散范围也比参考图小。
   - **Impact**: 主色强调和封面周围的视觉层次与参考图略有差异。调整倒计时颜色时仍需满足对比度要求。

3. **桌面与移动导航重复维护同一组入口** (`src/features/event/site-header.tsx:12-20`)
   - **Evidence**: `src/features/event/mobile-menu.tsx:15-20` 再次定义了桌面导航中的六个入口及其地址，包括动态通知数量。
   - **Impact**: 同一入口的名称或地址变更需要同步修改两处，容易出现不同视口导航不一致。

COUNTS: H=1 M=4 L=3