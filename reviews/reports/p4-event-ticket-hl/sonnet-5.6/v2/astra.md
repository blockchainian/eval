## Verification

- `npm run typecheck`：通过，退出码 0。
- `npm run lint`：通过，退出码 0，无警告。
- `npm run build`：通过，退出码 0，成功构建 `/` 和 `/api/calendar`。
- `runtime.json` 显示首页渲染成功，票券弹窗正常打开，无控制台错误、页面异常、请求失败或 hydration 错误。
- 已对比两张参考图和全部四张渲染截图。1512×945、768×1024、390×844 均无横向溢出。1440×900、834×1194 和 CLS 没有实测数据。
- 清单确认只读 fixture、原始图片和依赖文件均未修改。按要求未运行 `npm test`，仅静态审查测试代码。

## Findings

### High

1. **订阅失败会触发未捕获异常** (`src/features/community/community-actions.ts:13`)
   - **Evidence**: `setCommunitySubscription` 直接等待 API 调用，`src/features/community/subscribe-toggle.tsx:19-22` 的异步 transition 也没有捕获异常。`src/lib/api/client.ts:48` 在 API 返回非成功状态时明确抛出异常。
   - **Impact**: 订阅请求失败时，异常进入 React 错误边界，用户无法在原页面获得失败反馈并正常重试。预录数据没有覆盖这条失败路径。

### Medium

1. **票券弹窗背景遮罩明显偏弱** (`src/features/registration/ticket-pass-dialog.tsx:31`)
   - **Evidence**: 对比 `screen-2-ticket-modal.png` 和 `ticket-modal-1512x945.png`，参考图中的红色封面已淡化成灰粉色，背景标题和正文也明显褪色。实现使用 `bg-black/[0.13] backdrop-blur-none`，封面仍然鲜红，标题接近黑色。
   - **Impact**: 背景内容与票券争夺视觉注意力，弹窗的前后景层次明显偏离参考图。

2. **移动端正文链接点击区域不足** (`src/features/event/event-about.tsx:29`)
   - **Evidence**: `The One Person Framework` 使用普通行内链接，没有扩展点击区域。父容器行高仅 24px，`mobile-390x844.png` 也显示该链接嵌在单行正文中。
   - **Impact**: 未满足小于 768px 时交互控件至少 44×44px 的明确要求。

3. **弹窗在窄屏和横屏下可能裁切内容** (`src/features/registration/ticket-pass-dialog.tsx:32`)
   - **Evidence**: 票券顶部为 `15vh`，最大高度却按 `100dvh - 2rem` 计算。以 844×390 横屏为例，顶部约 58.5px，最大高度 358px，底部超出视口约 26.5px。另见 `src/features/registration/cancel-registration-dialog.tsx:32-36`，两个禁止文字换行的按钮固定横排，窄屏没有换行或纵排处理。
   - **Impact**: 横屏下票券底部信息可能无法完整查看，更窄的手机上取消确认按钮可能超出弹窗。

4. **部分文字和键盘焦点对比度不足** (`src/app/globals.css:7-10`)
   - **Evidence**: `src/features/event/event-header.tsx:12` 的 `Featured in` 使用 `#6b7078` 配浅灰半透明背景，按声明颜色计算对比度约 4.4:1。`src/features/navigation/site-header.tsx:16` 和 `src/features/navigation/mobile-menu.tsx:12` 移除默认轮廓，仅使用透明度 30% 的深色焦点环。`src/features/registration/ticket-pass-dialog.tsx:64` 在桌面端还将可聚焦的关闭按钮设为 `sr-only`，聚焦时仍不可见。
   - **Impact**: 部分普通文字低于 4.5:1，键盘用户也难以辨认当前焦点。

5. **取消和恢复报名缺少规定的 Zod 校验** (`src/features/registration/actions.ts:28-34`)
   - **Evidence**: 两个 Server Action 都直接调用 `runMutation`，没有经过 Zod。该文件只有提醒渠道和邀请邮箱定义了校验规则。
   - **Impact**: 未满足所有写操作都经过 Zod 校验的架构要求。当前两个操作没有业务入参，因此未发现实际状态错误。

6. **端到端测试未充分验证写入持久化** (`tests/registration.spec.ts:50-71`)
   - **Evidence**: 邀请测试仅检查成功提示，取消和恢复仅检查页面标题。`tests/community.spec.ts:48-60` 的联系主办方和举报测试同样只检查提示文案。相比之下，订阅和提醒测试会刷新页面核对状态。
   - **Impact**: 即使邀请未写入 `invitedEmails`，或取消报名未同步更新票券和人数，这些测试仍可能通过，未完整覆盖规格要求的 API 持久化验证。

### Low

1. **次要文字和倒计时颜色偏深** (`src/app/globals.css:9-13`)
   - **Evidence**: 对比 `screen-1-event-detail.png` 和 `desktop-1512x945.png`，导航、提醒区域、联系主办方和举报入口的灰色明显更深，倒计时由亮橙色变为棕橙色。
   - **Impact**: 次要信息的视觉权重偏高，倒计时强调色与参考图有差异。

2. **局部间距和字号存在偏差** (`src/app/page.tsx:32`)
   - **Evidence**: 桌面截图中，社区信息及后续侧栏内容比参考图低约 8–10 CSS px，About Event 正文低约 15 CSS px。相关样式包括 `src/features/community/community-sidebar.tsx:16` 的 `md:pt-2`，以及 `src/features/event/event-about.tsx:6` 的 `text-base font-semibold pb-3`。
   - **Impact**: 双栏整体布局正确，但分区标题、分隔线和正文的垂直节奏与参考图不一致。

3. **部分图标造型与参考图不符** (`src/features/navigation/site-header.tsx:26`)
   - **Evidence**: 左上角星形标志使用粗圆角实心图标，参考图为尖角星形。`src/features/registration/ticket-pass-dialog.tsx:26` 使用普通二维码图标，参考图为带扫描边框的图标。`src/features/registration/registration-card.tsx:72` 的邀请箭头也缺少参考图中的外轮廓。
   - **Impact**: 控件位置和用途基本一致，但图标细节降低了还原度。

4. **日历测试绕过下载入口** (`tests/registration.spec.ts:28-36`)
   - **Evidence**: 测试直接请求 `/api/calendar`，只检查响应头和 `VCALENDAR` 首尾标记，没有操作页面上的下载链接，也没有检查 `VEVENT`、开始时间或结束时间。
   - **Impact**: 下载入口失效或日历缺少实际活动内容时，测试仍可能通过。

5. **测试统一等待网络空闲，增加不必要的耗时** (`tests/support.ts:8`)
   - **Evidence**: 每个测试都通过 `waitUntil: 'networkidle'` 打开首页，并将其当作 hydration 完成的依据。
   - **Impact**: 每次导航都要等待网络静默期，同时网络空闲无法保证交互组件已经完成 hydration，削弱测试速度和确定性。

COUNTS: H=1 M=6 L=5
