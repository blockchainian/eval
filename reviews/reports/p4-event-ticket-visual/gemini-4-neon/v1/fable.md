## Verification
- `npm run typecheck`：通过（exit 0）。`npm run lint`：通过（exit 0，无警告）。`npm run build`：通过（exit 0，`/` 和 `/api/calendar` 均为动态路由）。
- `runtime.json`：`build_ok: true`；`/` 和 `/api/calendar` 都返回 200（后者 `text/calendar`）；`page_errors` 为空；控制台只有浏览器扩展的警告；三个视口都没有横向溢出和坏图；`qr_modal_opened: true`。
- 截图对照：`desktop-1440x900.png` 对 `screen-1-event-detail.png`，`desktop-qr-modal-1440x900.png` 对 `screen-2-ticket-modal.png`。平板和手机没有参考图，按 `SPEC.md` 的响应式要求和代码判断。
- `manifest.json`：只读的 `mock-api/fixture.ts` 没被改，`package.json` 没变，没有新增依赖，也没有 barrel 文件。
- 我跑 typecheck 时误在工作目录里写了一个日志文件 `.next-review-typecheck.log`，读完已删除，其他文件没动过。

## Findings

### High
None.

### Medium
1. **平板视口顶部导航挤压换行** (`src/features/event-detail/top-nav.tsx:63`)
   - **Evidence**: `tablet-834x1194.png` 里 "12:55 PM GMT+7" 和 "Create Event" 都折成两行，时钟紧贴 "Discover"。原因是 `md`（768px）起就显示全部导航项，文字没有 `whitespace-nowrap`，再加上 `md:ml-16` 的固定左边距（`top-nav.tsx:44`、`:63`、`:69`）。
   - **Impact**: 违反 `SPEC.md` 对 834×1194 视口的响应式要求；参考图里导航是单行。

2. **票券弹窗打开时出现参考图没有的黑色关闭按钮，压住二维码虚线框** (`src/features/event-detail/ticket-pass-dialog.tsx:102`)
   - **Evidence**: `desktop-qr-modal-1440x900.png` 右上角有黑底 "Close ticket pass" 按钮，盖在虚线框右上角；`screen-2-ticket-modal.png` 没有这个元素。`DialogClose` 是弹窗里唯一可聚焦的元素，用了 `sr-only focus-visible:not-sr-only focus-visible:absolute`，弹窗一打开它就自动获得焦点并显示出来。
   - **Impact**: 弹窗和 `screen-2-ticket-modal.png` 明显不一致，键盘用户每次打开都会看到这个遮挡。

3. **手机视口多个可点控件小于 44×44** (`src/features/event-detail/event-header.tsx:22`)
   - **Evidence**: 按类名估算的高度如下。
     - "Featured in Singapore" 链接：`px-2.5 py-1 text-xs`，约 24px 高，`mobile-390x844.png` 可见。
     - "canceling your registration" 行内按钮：没有最小尺寸，约 20px 高（`cancel-registration-dialog.tsx:48`）。
     - 票券弹窗的关闭按钮：`px-2.5 py-1.5 text-xs`，约 28px 高（`ticket-pass-dialog.tsx:106`）。
   - **Impact**: 违反 `SPEC.md` 在 `< 768px` 下交互控件至少 `44×44 px` 的要求；同页其他控件都加了 `h-11`/`size-11`，这几个漏了。

### Low
1. **和参考图的细节偏差（字号、间距、表面）** (`src/features/event-detail/event-header.tsx:45`)
   - **Evidence**: 以下数值按截图像素估算。
     - 字号整体小 1–2px：标题 44px 对参考约 48px；确认文案 14px 对约 16px；主持人名 14px 对约 16px；正文 15px 对约 16px。
     - 栏间距 40px 对参考约 32px，右栏更窄（约 522 对 566）。
     - 桌面导航链接没和内容列左边对齐（x≈238 对 274），用的是写死的 `lg:ml-40`（`top-nav.tsx:44`）。
     - 报名卡是纯白 `#fff`，参考是接近底色的浅色卡；"Starting in" 标签是 `rounded-lg`，参考是胶囊形。
     - "Get Ready" 行的分隔线通栏，参考是内缩的。
     - About 里的小标题和下一段之间多了段距，参考是紧贴的。
     - 弹窗里 Name/Email 的值是 14px 加粗，参考约 16px 常规；弹窗垂直居中，参考偏上。
     - 手机上地球图标因为 `size-11` 居中而向右缩进（`community-card.tsx:60`）。
   - **Impact**: 布局结构和层级都对，属于对 `screen-1-event-detail.png` / `screen-2-ticket-modal.png` 的细微还原偏差。

2. **两个表单弹窗几乎逐行重复，导航项也定义了两遍** (`src/features/event-detail/report-event-dialog.tsx:1`)
   - **Evidence**: `report-event-dialog.tsx`（145 行）和 `contact-host-dialog.tsx`（144 行）diff 下来只有文案、字段名和调用的 action 不同。`PRIMARY_LINKS`（`top-nav.tsx:10`）和 `NAV_ITEMS`（`mobile-nav-menu.tsx:31`）内容完全一样。
   - **Impact**: 可避免的重复，改一处要同步改另一处。

3. **Apple Wallet 按钮标签和行为不符，且两个触发按钮都绕过了 `DialogTrigger`** (`src/features/event-detail/ticket-pass-dialog.tsx:38`)
   - **Evidence**: 钱包按钮的 `aria-label="Open Apple Wallet ticket pass"`，实际 `onClick` 打开的是同一个二维码弹窗。两个按钮都靠 `setOpen(true)` 打开（`:25-36`、`:38-56`），没有 `aria-haspopup` / `aria-expanded`；两个按钮的 `aria-label` 都含 "ticket"。
   - **Impact**: 无障碍名称误导用户；`SPEC.md` 里"`aria-label` 含 `QR` 或 `ticket` 的二维码按钮"变成有两个匹配项。

4. **邀请列表把 prop 复制进了本地 state** (`src/features/event-detail/invite-friend-dialog.tsx:29`)
   - **Evidence**: `useState(initialInvitedEmails)` 之后再用 action 返回值手动 `setInvitedEmails`；而 `inviteFriendAction` 已经 `revalidatePath('/')`，`registration.invitedEmails` 这个 prop 本身就会刷新。
   - **Impact**: 同一份数据有两个来源，prop 之后的更新不会反映到弹窗里；目前流程下不会出错。

5. **把整个 `ticket` 对象传给客户端组件** (`src/features/event-detail/registration-card.tsx:108`)
   - **Evidence**: `<TicketPassDialog ticket={ticket} />` 传了完整的 `EventTicket`，其中 `ticketId`、`eventSlug`、`status` 在 `ticket-pass-dialog.tsx` 里没用到。
   - **Impact**: 轻微偏离 `SPEC.md` 的 "Pass only minimal serializable props"。

6. **倒计时文字对比度略低于 4.5:1** (`src/features/event-detail/registration-card.tsx:80`)
   - **Evidence**: `--accent-countdown: #b5500e`（`globals.css:14`）配 `--surface-control: #ebeaf0` 底，12px 半粗体，按 WCAG 公式手算约 4.26:1。
   - **Impact**: 差一点没达到 `SPEC.md` 对小字 `>= 4.5:1` 的要求。

7. **提醒方式的 radiogroup 没实现方向键切换** (`src/features/event-detail/reminder-dialog.tsx:108`)
   - **Evidence**: 三个 `role="radio"` 的 `<button>` 各自都能 Tab 到，没有 roving `tabIndex` 和方向键处理。
   - **Impact**: ARIA radiogroup 的键盘模式不完整；用 Tab 加 Enter 仍能操作。

COUNTS: H=0 M=3 L=7
