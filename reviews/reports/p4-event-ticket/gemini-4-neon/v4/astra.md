## Verification
- `npm run typecheck` — PASS，退出码 0。
- `npm run lint` — PASS，退出码 0，无警告。
- `npm run build` — PASS，退出码 0，成功生成 `/` 和 `/api/calendar`。
- `_review_artifacts/runtime.json` — 首页正常渲染，票券弹窗成功打开，零错误，三视口均无横向溢出。

## Findings

### High
1. **提交过程中输入的新内容会被清空** (`src/features/event-detail/contact-host-dialog.tsx:40-52`)
   - **Evidence**: 提交时输入框仍可编辑，请求成功后无条件 `setMessageText('')`（联系、举报、邀请三处相同）。
   - **Impact**: 提交中继续输入的新内容会被前一次请求完成清空。

2. **提醒更新时硬编码 API 文案** (`src/features/registration/reminder-settings-dialog.tsx:56-62`)
   - **Evidence**: 乐观更新直接拼接 `Profile Complete`、`Profile Incomplete` 和 `Reminder:`，绕过 API 提供的完整摘要文案。
   - **Impact**: 违反 SPEC 禁止硬编码 API 文案的要求。

### Medium
1. **多处手机点击区域不足 44px** (`src/features/registration/cancel-registration-dialog.tsx:48`)
   - **Evidence**: 取消报名、场地链接、社区名称链接、正文链接在移动端均为普通文本行高。
   - **Impact**: 不满足手机端 ≥ 44×44px 点击区域要求。

2. **倒计时文字和表单控件对比度不足** (`src/app/globals.css:13`)
   - **Evidence**: 13px `#c85d17` 白底对比度约 4.17:1；表单输入框边框与聚焦边框 `neutral-400` 对比度低于 3:1。
   - **Impact**: 低于 WCAG AA 4.5:1 与 3:1 要求。

3. **邀请名单增长后弹窗超出视口** (`src/features/registration/invite-friend-dialog.tsx:132-147`)
   - **Evidence**: 已邀请名单和弹窗未限制最大高度或提供纵向滚动。
   - **Impact**: 名单变长后输入框和按钮移出视口。

4. **窄屏取消确认按钮超出弹窗** (`src/features/registration/cancel-registration-dialog.tsx:86-107`)
   - **Evidence**: 两个长文本按钮带 `shrink-0 whitespace-nowrap` 固定同行，320px 宽屏幕溢出裁切。
   - **Impact**: 窄屏手机按钮文字被裁切。

5. **向客户端传递未使用的票券和操作结果数据** (`src/app/page.tsx:55-62`)
   - **Evidence**: `checkInCode` 传给未读取它的 `ticket-pass-dialog.tsx`；邀请 Action 返回完整邀请名单。
   - **Impact**: 违反最小化客户端数据传递要求。

### Low
1. **二维码边角受到裁切** (`src/features/ticket-pass/ticket-pass-dialog.tsx:65-74`)
   - **Evidence**: 二维码位于 `overflow-hidden rounded-lg` 容器中，外角少量黑色像素被圆角裁去。
   - **Impact**: 不符合二维码不得裁切的要求。

2. **订阅测试在服务端写入完成前就可能刷新** (`tests/event-ticket.spec.ts:102-112`)
   - **Evidence**: 看到乐观更新的 `aria-pressed="false"` 后立即刷新，与 Server Action 写入存在竞态。
   - **Impact**: 持久化测试存在偶发失败风险。

3. **联系主办方和举报测试未验证持久化** (`tests/event-ticket.spec.ts:169-205`)
   - **Evidence**: 仅检查客户端成功提示，未校验 mock API 记录。
   - **Impact**: 未完整覆盖持久化验证。

4. **联系主办方和举报弹窗重复实现表单逻辑** (`src/features/event-detail/contact-host-dialog.tsx:20-146`)
   - **Evidence**: `contact-host-dialog.tsx` 与 `report-event-dialog.tsx` 重复实现五组状态、提交、错误处理和布局。
   - **Impact**: 重复维护两份表单逻辑。

COUNTS: H=2 M=5 L=4
