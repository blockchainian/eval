## Verification
- `npm run typecheck`：通过（exit 0，无报错）。
- `npm run lint`：通过（exit 0，无 error 和 warning）。
- `npm run build`：通过（exit 0，Next.js 16.5.1；路由 `ƒ /`、`○ /_not-found`、`ƒ /api/calendar`）。
- `runtime.json`：`ok: true`，`consoleErrors`、`pageErrors`、`failedRequests` 均为空，`modalOpened: true`。桌面 1440、平板 834、手机 390 三个视口都没有横向溢出。截图里手机端的内容顺序、1440×900 下报名卡在首屏内、票据弹窗结构都符合 SPEC。

## Findings

### High
None.

### Medium
1. **传给客户端组件 `TicketDialog` 的 props 不是最小集** (`src/app/page.tsx:56`)
   - **Evidence**: `ticketDialog={<TicketDialog ticket={ticket} />}` 把接口返回的整个 `EventTicket` 传进了 `'use client'` 组件。`src/features/ticket/components/ticket-dialog.tsx:9-11` 的 `Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>` 只是类型约束，运行时 `ticketId`、`eventSlug`、`checkInCode`、`status` 仍会被序列化进 RSC payload 发到浏览器。
   - **Impact**: 违反 SPEC 的 Client Boundaries 要求 "Pass only minimal serializable props from Server to Client Components"。用不到的 `checkInCode` 也被暴露到了客户端，功能本身不受影响。

### Low
1. **手机端 About 正文里的行内链接点击区不足 44px，且被自家测试排除** (`src/features/event/components/about-event.tsx:16`)
   - **Evidence**: 链接是行内 `<a>`，只加了 `max-md:py-3`。按 Inter 字体度量推算，高度约 19.4px + 24px ≈ 43.4px；这是推算值，不是实测。`tests/responsive.spec.ts:103-110` 的 44×44 断言用 `!aboutElement.contains(control)` 把这些链接排除了。
   - **Impact**: SPEC 要求 `< 768px` 时交互控件至少 `44×44 px`，这里差不到 1px，实际影响很小。

2. **mutation 失败后的错误提示不会清掉** (`src/features/registration/components/reminder-dialog.tsx:54`)
   - **Evidence**: `ReminderDialog` 用 `onOpenChange={setIsOpen}`，`errorMessage`（`:21`）只在下次提交时清空。失败后关掉弹窗再打开，旧错误还在；同目录的 `cancel-registration-dialog.tsx:21-24` 在 `changeOpen` 里是清掉的。`src/features/community/components/subscribe-button.tsx:55-62` 的错误浮层同理，绝对定位压在社区描述上，只有再点一次按钮才消失。
   - **Impact**: 只在服务端失败时出现，属于错误路径上的小 UX 瑕疵。

3. **乐观更新靠字符串替换拼接口文案** (`src/features/registration/components/reminder-dialog.tsx:23-32`)
   - **Evidence**: reducer 用 `current.summary.replace(\`Reminder: ${current.reminderChannel}\`, \`Reminder: ${nextChannel}\`)` 改写 `readiness.summary`，等于在客户端写死了接口文案格式 `Reminder: <channel>`。
   - **Impact**: 与 SPEC 的 "do not hardcode copy … that come from the API" 相悖。接口文案格式一变，乐观摘要就静默失效，要等 revalidate 才更新；当前 fixture 下表现正确。

COUNTS: H=0 M=1 L=3
