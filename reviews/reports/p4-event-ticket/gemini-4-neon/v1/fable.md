**要点**
- 能合，没有 P0/P1 问题。
- 先修封面光晕，它完全没显示出来。

**结论**：功能、数据接线、Server Actions、日历代理、三档响应式和票务弹窗都符合 SPEC；只读文件（`SPEC.md`、`mock-api/fixture.ts`、`public/images/*`）没被改动。

**验证结果**（来自 `_review_artifacts/verify.json`）：
- `typecheck` exit 0，`lint` exit 0，`build` exit 0。
- 运行时 `errors: []`。
- 横向溢出：1440、834、390 三档都是 `overflowX:false`，`scrollWidth` 等于 `innerWidth`。`globals.css` 新加的 `body { overflow-x: clip }` 会遮住溢出，不过静态检查没找到真实溢出源。

**Findings**

- [P2] 封面氛围光晕实际不可见 — src/features/event-detail/components/event-cover.tsx:15-22
  光晕层用了 `-z-10`，但外层 `relative` 容器不是层叠上下文，所以它被画到 `src/app/page.tsx:26` 那个不透明的 `bg-[var(--surface-canvas)]` 根容器下面。`desktop-1440.png` 封面四周采样全是纯画布色 `(243,245,247)`，SPEC 要求的 `themeColor` 径向光晕没有出现。修法：给外层容器加 `isolate`。渐变本身也偏弱（`opacity-25` 加 72% 透明止点），修完层级后看效果再调。

- [P3] 提醒的乐观更新硬编码了 API 文案 — src/features/event-detail/components/reminder-preference-dialog.tsx:52-59
  乐观态把 `summary` 拼成 `Profile Complete · Reminder: ${channel}`，照抄了服务端格式，违反“不硬编码来自 API 的文案”。`profileComplete` 为 false 或服务端改文案时会闪错内容。修法：乐观态只改 `reminderChannel`（单选选中态），`summary` 等 revalidate 后的服务端值。

- [P3] 移动端有交互控件小于 44px — src/features/event-detail/components/cancel-registration-dialog.tsx:44-53
  “canceling your registration” 是行内按钮，高约 20px。`presented-by-card.tsx:21-26` 的社区链接高 40px，`about-event-section.tsx:26-34` 的行内链接也一样偏小。其他控件都做了 `min-h-11`/`size-11`，只漏了这几处。修法：给取消触发器加纵向 padding 配负 margin 扩大点击区，社区链接加 `min-h-11`。

- [P3] 平板档导航栏不显示时钟 — src/features/event-detail/components/top-nav-bar.tsx:79-81
  `viewer.clockDisplay` 是 `hidden lg:inline`，而移动菜单是 `md:hidden`，所以 768–1023px 哪里都看不到时钟（见 `tablet-834.png`）。修法：改成 `md:inline`。

- [P3] 取消链接后的句号在平板上单独掉到下一行 — src/features/event-detail/components/registration-card.tsx:111-118
  触发器是不可断行的行内按钮，后面的 “.” 被挤到新行（见 `tablet-834.png`）。修法：把触发器和句号包进同一个 `whitespace-nowrap` 的 span，或让触发器文本可断行。

- [P3] 用了已弃用的 `priority` 属性 — src/features/event-detail/components/event-cover.tsx:29
  项目装的是 Next 16.5.1，自带文档写明 `priority` 从 v16 起弃用，`AGENTS.md` 也要求留意弃用提示。修法：换成 `preload`，需要时加 `fetchPriority="high"`。

- [P3] 传给客户端组件的 props 不是最小集 — src/features/event-detail/components/registration-card.tsx:96
  `TicketQrModal` 收到整个 `ticket`，其中 `ticketId`、`eventSlug`、`checkInCode`、`status` 都没用到。`ReminderPreferenceDialog`（同文件 140-143）也收到整个 `readiness`，`profileComplete` 没用到。SPEC 要求只传最小可序列化 props。修法：只传用到的字段。

- [P3] 表单弹窗和导航项重复 — src/features/event-detail/components/utility-links.tsx:24-279
  Contact 和 Report 两个弹窗几乎逐行相同，一个组件里塞了 10 个 state/transition hook，`invite-friend-dialog.tsx` 又是第三份同样的模式。导航项数组在 `top-nav-bar.tsx:15-19` 和 `mobile-nav-menu.tsx:22-26` 各定义了一遍。修法：抽一个按 action 和文案参数化的表单弹窗组件，导航项放到共享常量。

- [P3] actions 里有死代码和重复样板 — src/features/event-detail/actions.ts:62-72
  `formatActionError` 的 `ApiRequestError` 分支和后面的 `Error` 分支返回值相同，是多余的。多数 action 的返回数据没人用（96、167-173、201-207、235、263 行；只有 `invitedEmail` 被读取）。7 个 action 还各重复了一遍 parse → try → revalidate → catch。修法：删掉没用的返回值和多余分支，抽一个共享执行函数。

- [P3] 导航栏加了 SPEC 没要求的假功能 — src/features/event-detail/components/nav-utility-controls.tsx:24-92
  SPEC 只要带 `aria-label` 的 Search 和 Notifications 图标按钮。这里做了一个只对当前活动标题做本地过滤的“搜索”弹窗和一个通知弹窗，文案是自己编的，还多了一块客户端状态。修法：简化成纯图标按钮。

- [P3] 提醒选项的 radiogroup 没有对应的键盘行为 — src/features/event-detail/components/reminder-preference-dialog.tsx:126-172
  选项声明了 `role="radio"`，但每个都能 Tab 到，也不支持方向键，跟读屏器播报的行为对不上。修法：用原生 `<input type="radio">`，或实现 roving tabindex。
