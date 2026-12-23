## Verification

- `npm run typecheck` — PASS，退出码 0。
- `npm run lint` — PASS，退出码 0，无警告。
- `npm run build` — PASS，退出码 0，成功生成 `/` 和 `/api/calendar` 路由。
- `_review_artifacts/runtime.json` 记录首页渲染成功，票券弹窗正常打开。控制台错误、页面异常、请求失败均为 0，未发现 hydration 错误。桌面、平板、手机三个视口均无横向溢出。
- 已检查全部 5 张截图。清单确认只读 fixture、图片及依赖文件均未修改。按审查限制，未运行 `npm test`，未实测 CLS 和其他交互流程。

## Findings

### High

None.

### Medium

1. **倒计时文字对比度不足** (`src/app/globals.css:13`)
   - **Evidence**: `src/features/registration/components/registration-card.tsx:76-77` 在白色背景上使用 `#c85d17` 显示 14px 倒计时文字，对比度约为 4.17:1。三种视口截图均显示这一配色。
   - **Impact**: 低于 `SPEC.md` 要求的普通文字 4.5:1，影响倒计时的可读性。

2. **两个报名操作缺少规定的 Zod 校验** (`src/features/registration/actions/cancel-registration.ts:7`)
   - **Evidence**: 取消报名和 `src/features/registration/actions/restore-registration.ts:7` 的恢复报名均直接调用 `runEventMutation`。该公共函数只处理请求、错误和重新验证，没有 Zod 校验。
   - **Impact**: 两个操作没有用户输入参数，当前正常流程仍能工作，但未满足所有写操作均使用 Zod 校验的明确架构要求。

3. **票券弹窗接收了完整的 API 对象** (`src/app/page.tsx:56`)
   - **Evidence**: 服务端直接传入 `ticket`。`src/features/ticket/components/ticket-dialog.tsx:9-13` 的 `Pick` 只限制 TypeScript 类型，实际序列化时仍包含未使用的 `ticketId`、`eventSlug`、`checkInCode` 和 `status`，字段见 `src/types/event.ts:113-122`。
   - **Impact**: 违反仅向客户端传递必要属性的要求，额外下发了弹窗无需使用的签到码等数据。

4. **订阅失败提示会遮挡社区介绍** (`src/features/community/components/subscribe-button.tsx:55-62`)
   - **Evidence**: 错误提示使用 `absolute top-full right-0 mt-1 w-56`，位于按钮下方 4px。`src/features/community/components/community-card.tsx:37` 的介绍文字仅与上一行间隔 12px，且没有为错误提示预留空间。
   - **Impact**: 订阅失败时，提示层会覆盖介绍文字。用户无法单独关闭提示，需要再次操作订阅按钮才能清除。

5. **部分手机宽度下取消按钮间距不足** (`src/features/registration/components/cancel-registration-dialog.tsx:44`)
   - **Evidence**: 取消按钮使用 `max-md:min-h-11 max-md:-my-3`。`registration-card.tsx:51` 仅提供 16px 上间距。当较宽手机能将取消说明排列在一行时，按钮的负上边距将其与上方全宽邀请按钮的触控间距压缩至约 4px。
   - **Impact**: 低于 `SPEC.md` 对全部 `<768px` 视口规定的 8px 最小触控间距。390px 截图中说明已换行，因此该截图没有暴露此问题。

### Low

1. **联系主办方和举报测试未验证实际持久化** (`tests/community-and-feedback.spec.ts:52-72`)
   - **Evidence**: 两条测试只验证错误提示和成功文案，没有核实 `mock-api/server.ts:262-268`、`280-286` 中的消息及举报记录写入。现有 mock API 也没有提供这两类记录的读取接口。
   - **Impact**: 如果操作错误地返回成功但没有保存数据，测试仍能通过，未完整覆盖规格要求的持久化验证。

2. **多处控件显示可操作但没有实际行为** (`src/features/navigation/components/site-header.tsx:58-66`)
   - **Evidence**: 搜索、通知和 `src/features/registration/components/registration-card.tsx:45-47` 的 Apple Wallet 按钮均没有操作处理器。`src/features/navigation/navigation-links.ts:12-16` 中三个导航链接指向页面不存在的锚点。
   - **Impact**: 用户点击后得不到有效反馈。规格没有定义这些附加功能的完整流程，因此仅计为轻微体验问题。

3. **提醒设置重新打开后仍显示上次错误** (`src/features/registration/components/reminder-dialog.tsx:39-54`)
   - **Evidence**: 保存失败时设置 `errorMessage` 并重新打开弹窗。关闭和再次打开只调用 `setIsOpen`，错误信息直到下一次提交才被清除。
   - **Impact**: 用户重新进入提醒设置时，仍会看到上一次操作的失败提示。

4. **端到端测试普遍等待网络空闲** (`tests/support/fixtures.ts:50-57`)
   - **Evidence**: 首页打开和重新加载统一使用 `waitUntil: 'networkidle'`，`tests/smoke.spec.ts:8` 也使用相同等待方式。
   - **Impact**: 每次导航都引入额外等待，并受无关网络活动影响。网络空闲也不能直接证明目标交互已经完成 hydration，削弱了测试的速度和确定性。

5. **联系和举报表单存在重复实现** (`src/features/event/components/contact-host-dialog.tsx:16-60`)
   - **Evidence**: `report-event-dialog.tsx:16-60` 重复了相同的提交状态、文本域、错误处理和成功弹窗结构。对应的 `contact-host.ts:8-25` 与 `submit-event-report.ts:8-25` 也重复了文本提取、长度校验和结果组装逻辑。
   - **Impact**: 两处表单的共同校验或错误处理发生变化时，需要同步维护多份实现，增加行为不一致的风险。

COUNTS: H=0 M=5 L=5
