## Verification

- `npm run typecheck` 通过，退出码 0。
- `npm run lint` 通过，退出码 0，无警告。
- `npm run build` 通过，退出码 0。
- `_review_artifacts/runtime.json` 显示 `/` 和 `/api/calendar` 均返回 200，二维码弹窗成功打开。三个目标视口均无横向溢出、无损坏图片。没有页面异常或水合错误，控制台警告来自浏览器扩展。
- 已对比两张参考图和全部四张渲染截图。桌面双栏布局、移动端内容顺序和票券主体基本吻合。预录证据未覆盖其他交互流程或 CLS，相关判断依据源码。
- `manifest.json` 确认只读 fixture、图片和依赖清单均未修改。

## Findings

### High

1. **表单提交失败后丢失用户输入** (`src/components/form-dialog.tsx:94`)
   - **Evidence**: 第 77、94–125 行使用 `useActionState` 和非受控输入框。`src/features/event/actions/event-actions.ts:17-26` 对超过 2,000 字符的内容返回错误结果，表单既没有 `maxLength`，也没有保存或回填输入。React 会在 Action 正常返回后重置非受控字段，包括返回错误状态的情况。邀请、联系主办方和举报共用此实现。
   - **Impact**: 用户提交过长的消息，或遇到 API 返回错误时，会看到错误提示，但原文已被清空，无法直接修改并重试。

2. **取消报名提交后仍可选择保留报名** (`src/features/registration/components/cancel-registration-dialog.tsx:61`)
   - **Evidence**: 第 33–42 行发起取消请求后，第 64 行仅禁用确认按钮。**Keep Registration** 仍可点击，点击只关闭弹窗，已发出的取消请求继续执行。
   - **Impact**: 用户在等待期间选择保留报名，服务端仍会取消报名并使票券失效，最终状态与用户最后一次明确操作相反。

### Medium

1. **客户端组件实际接收了多余的服务端数据** (`src/features/registration/components/registration-card.tsx:74`)
   - **Evidence**: 第 74、97 行分别直接传递完整的 `ticket` 和 `registration.readiness`。`ticket-pass-dialog.tsx:16-19` 和 `readiness-reminder.tsx:21` 使用的 `Pick` 仅限制 TypeScript 类型，不会过滤运行时对象。传入客户端的数据仍包含未使用的 `ticketId`、`eventSlug`、`status` 和 `profileComplete`。
   - **Impact**: 违反 SPEC 要求的最小化 Server → Client 属性传递，增加不必要的序列化数据。

2. **键盘焦点指示对比度不足** (`src/features/event/components/subscribe-button.tsx:39`)
   - **Evidence**: 多处控件移除默认轮廓，改用 `focus-visible:ring-neutral-900/20`，在浅色背景上的对比度约为 1.5:1。相同模式见 `event-heading.tsx:12,57`、`mobile-menu.tsx:13,49`、`readiness-reminder.tsx:52` 和 `cancel-registration-dialog.tsx:47`。
   - **Impact**: 焦点状态低于 SPEC 要求的 3:1，键盘用户难以辨认当前操作位置。

3. **订阅错误提示会覆盖社区简介** (`src/features/event/components/subscribe-button.tsx:48`)
   - **Evidence**: 错误提示使用 `absolute top-full mt-1 w-48`，脱离文档流。`community-card.tsx:40` 只为下方简介留出 12px 间距，而 `src/lib/actions/run-api-action.ts:15` 的默认错误消息在该宽度下会换行。
   - **Impact**: 订阅请求失败时，错误消息会与社区简介重叠，影响两段文字的可读性。

### Low

1. **详情页多处文字略小、偏细** (`src/features/event/components/event-heading.tsx:28`)
   - **Evidence**: 对比 `screen-1-event-detail.png` 与 `desktop-1440x900.png`，按封面尺寸统一比例后，主标题略窄，报名确认文字、活动正文和主办方姓名也略小。相关样式见 `registration-card.tsx:62-65`、`event-about.tsx:13` 和 `event-hosts.tsx:24`。
   - **Impact**: 整体层级保留，但标题和正文的视觉分量略弱于参考图。

2. **票券边框和阴影与参考图略有差异** (`src/features/registration/components/ticket-pass-dialog.tsx:31`)
   - **Evidence**: 对比 `screen-2-ticket-modal.png` 与 `desktop-qr-modal-1440x900.png`，候选实现的二维码虚线框更细、更深，外层圆角更大，底部阴影扩散范围更宽。对应第 31–33 行的 `rounded-[20px]`、自定义阴影和 `border-dashed border-black/15`。
   - **Impact**: 票券结构和二维码尺寸基本一致，但边缘和悬浮效果存在细微偏差。

3. **存在未使用的样式和导出** (`src/app/globals.css:13`)
   - **Evidence**: `--accent-event` 和第 27 行的 `--color-event` 没有实际使用，封面直接读取 API 的 `themeColor`。`src/components/form-dialog.tsx:16` 的 `FormDialogAction` 和 `src/features/site-header/nav-links.ts:3` 的 `NavLink` 也只在各自文件内部使用。
   - **Impact**: 留下无效的主题配置和不必要的模块公共接口，增加维护成本。

COUNTS: H=2 M=3 L=3