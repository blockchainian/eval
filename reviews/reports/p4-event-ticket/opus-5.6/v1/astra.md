## Verification
- `npm run typecheck` 通过，退出码 0。`npm run lint` 通过，退出码 0，无警告。
- `npm run build` 失败，退出码 1。Turbopack 从 `src/app` 解析依赖时报 `Could not find the Next.js package (next/package.json)`。命令输出中的 Next.js 调用栈位于审查目录外，预录生产构建通过。清单显示依赖声明、锁文件和 Next.js 配置均未改动。本次构建门槛未通过，现有证据不足以把依赖解析失败归因于候选代码。
- `_review_artifacts/runtime.json` 记录 5 项检查全部通过，覆盖生产 SSR、API 状态变化、响应式布局、弹窗和性能。四张截图中，`/` 在 1440×900、834×1194、390×844 下均未见横向裁切，桌面票券弹窗显示完整。记录未逐项列出 `/`、`/api/calendar` 和资源请求的状态码，也未提供控制台、hydration 错误明细、溢出像素数或 CLS 实测值，无法独立确认这些数值。按审查范围未运行 `npm test`。
- `_review_artifacts/manifest.json` 确认 `mock-api/fixture.ts` 和全部预提取图片保持原样，无模板文件被删除。

## Findings

### High
1. **确认取消后仍能选择保留，但报名照样被取消** (`src/features/registration/cancel-registration-dialog.tsx:24-28`)
   - **Evidence**: 第 51–55 行只在请求期间禁用取消按钮。`Keep It` 仍可点击，只会关闭弹窗。此时取消操作已经发出，成功后仍会刷新页面，失败时错误也只显示在已关闭的弹窗里。现有测试 `tests/mutations.spec.ts:137-145` 只覆盖提交前选择保留。
   - **Impact**: 请求尚未返回时，用户可以选中与正在执行的操作相反的选项。即使最后点了保留，报名和票券仍会失效，取消确认流程给出了错误反馈。

### Medium
1. **封面和邀请成功提示在手机上会横向溢出** (`src/features/event/event-cover.tsx:8-13`)
   - **Evidence**: 根据样式推算，375px 宽时，居中的 320px 封面两侧各有 27.5px 空间，绝对定位的光晕却各向外延伸 32px，右侧超出 4.5px。父容器未裁切，见 `src/app/page.tsx:38`。另在 390px 宽时，`src/features/registration/invite-friend-dialog.tsx:33,96-98` 的成功提示可用宽度为 318px，直接插入完整邮箱。用连续 60 个小写 w 加 `@example.com` 可通过校验，但这段文本无法在可用宽度内断行。`src/components/ui/dialog.tsx:41` 的滚动容器会出现横向滚动。
   - **Impact**: 较窄手机上的活动页和目标手机尺寸下的邀请结果都可能需要左右滚动。预录手机截图只展示 390px 宽的初始页面。

### Low
1. **多个控件看起来可用，点击却没有结果** (`src/features/navigation/navigation-links.ts:12-13`)
   - **Evidence**: `Calendars` 和 `Discover` 指向页面中不存在的锚点，移动菜单点击后还会关闭。桌面和移动端的创建活动按钮、搜索、通知以及钱包按钮也没有绑定操作，见 `src/features/navigation/site-header.tsx:57-78`、`src/features/navigation/mobile-navigation-menu.tsx:35-57` 和 `src/features/registration/registration-card.tsx:93-95`。
   - **Impact**: 鼠标和键盘用户都会把它们当成可用操作。规格没有定义这些入口的后续页面或服务，因此只计交互反馈问题。
2. **联系和举报表单重复了同一套状态处理** (`src/features/event-support/contact-host-dialog.tsx:33-83`)
   - **Evidence**: `src/features/event-support/report-event-dialog.tsx:33-83` 重复了提交状态、成功后焦点转移、失败后回填、错误关联和提交锁定逻辑。两处主要差异是动作、字段标识、文案和按钮配色。
   - **Impact**: 同一项表单行为或无障碍修正需要维护两份实现，容易出现遗漏。
3. **仅在文件内部使用的声明对外导出** (`src/features/navigation/navigation-links.ts:3`)
   - **Evidence**: `NavigationLink` 只用于本文件第 10 行的数组类型。`tests/support/event-test.ts:8` 的 `MockApi` 也只在本文件第 60–63 行用于定义和创建测试夹具。两者均无外部导入。
   - **Impact**: 两个模块都暴露了调用方不需要的内部实现，增加了可见接口。

COUNTS: H=1 M=1 L=3
