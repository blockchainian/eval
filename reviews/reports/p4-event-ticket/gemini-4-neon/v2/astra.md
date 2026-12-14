## Verification
- `npm run typecheck` 通过，退出码 0。
- `npm run lint` 通过，退出码 0。
- `npm run build` 通过，退出码 0。三项均无警告。
- `runtime.json` 显示 `/` 和 `/api/calendar` 均返回 200，二维码弹窗成功打开。没有页面异常或 hydration 错误。控制台的 6 条警告来自浏览器扩展相关脚本，未发现应用报错。
- 桌面、平板、手机三个尺寸均无横向溢出或图片加载失败。现有记录未提供 CLS 数据。
- `manifest.json` 确认只读 fixture、图片和依赖清单均未修改。

## Findings

### High

1. **提交完成后会清掉用户新输入的内容** (`src/features/event-detail/event-utility-links.tsx:63-76`)
   - **Evidence**: 联系主办方和举报表单只在请求期间禁用提交按钮，输入框仍可编辑。请求成功后，第 74、94 行直接清空当前内容。`src/features/registration/invite-friend-dialog.tsx:48-60,103-110` 存在相同问题。请求期间关闭再打开弹窗，旧请求也能覆盖新会话的状态。
   - **Impact**: 用户提交第一条消息后继续输入，第一条请求成功时，尚未发送的新内容会丢失。三个规定的写入流程都存在实际的状态错误。

### Medium

1. **邀请名单增长后弹窗会超出屏幕** (`src/features/registration/invite-friend-dialog.tsx:76,119-163`)
   - **Evidence**: 弹窗完整渲染所有已邀请邮箱，名单允许无限换行，没有最大高度或滚动区域。底部操作按钮排在名单之后。弹窗使用固定居中定位，成功提示中的长邮箱也没有断行保护。
   - **Impact**: 连续邀请多人后，手机上的输入框或提交按钮会移出可视区域，用户无法通过弹窗内部滚动找回这些控件。

2. **部分手机链接的点击区域不足 44px** (`src/features/event-detail/presented-by-card.tsx:18-29`)
   - **Evidence**: 社区名称链接由 36px 图标和两行文字撑高，没有设置最小高度。`src/features/event-detail/about-event-section.tsx:11-19` 的正文链接也是普通行内链接，正文行高约 25px。`mobile-390x844.png` 可以看到这两处。
   - **Impact**: 未满足 `SPEC.md` 对手机交互控件至少 `44×44px` 的明确要求。

3. **倒计时文字和部分焦点提示对比度不足** (`src/app/globals.css:13`)
   - **Evidence**: `src/features/registration/registration-card.tsx:64-68` 在白底上使用 `#c85d17` 显示 12px 倒计时文字，对比度约为 `4.17:1`。`src/features/registration/reminder-preference-dialog.tsx:103,161` 移除了默认焦点轮廓，改用透明度仅 20% 的深色焦点环。
   - **Impact**: 倒计时低于规定的 `4.5:1`，这些焦点提示也低于交互控件要求的 `3:1`，影响低视力用户和键盘用户。

4. **提醒选项缺少单选组的键盘操作** (`src/features/registration/reminder-preference-dialog.tsx:148-160`)
   - **Evidence**: 三个普通按钮被赋予 `radio` 角色，但没有方向键处理，也没有管理组内的 `tabIndex`。每个选项都是独立的 Tab 停靠点。
   - **Impact**: 辅助技术将其识别为单选组，键盘操作却不符合单选组行为。用户仍可逐项 Tab 并选择，因此未构成完全阻断。

5. **客户端收到超出需求的票据和提醒数据** (`src/features/registration/registration-card.tsx:103,148-151`)
   - **Evidence**: 二维码弹窗接收整个 `EventTicket`，实际只使用活动标题、姓名、邮箱和二维码地址。`ticketId`、`eventSlug`、`status`、`checkInCode` 等字段也随之传入。提醒弹窗同样接收未使用的 `profileComplete`。
   - **Impact**: 违反 `SPEC.md` 要求的最小化 Server Component 到 Client Component 数据传递，增加了不必要的序列化数据。

6. **联系和举报弹窗重复实现了整套表单逻辑** (`src/features/event-detail/event-utility-links.tsx:29-97,101-272`)
   - **Evidence**: 两套独立状态、开关处理、异步提交、错误反馈、成功页和表单结构基本逐段重复，主要差异是文案、字段名和调用的 Server Action。
   - **Impact**: 同一种表单行为需要维护两份实现。前述异步提交覆盖输入的问题也同时出现在两套逻辑中，属于明显的重复核心逻辑。

### Low

1. **封面光晕被页面背景遮住** (`src/features/event-detail/event-cover.tsx:11-17`)
   - **Evidence**: 光晕使用 `-z-10`，外层没有建立独立层叠上下文。`src/app/page.tsx:26` 又设置了不透明的页面背景。三个尺寸的截图中，封面周围均看不到主题色光晕。
   - **Impact**: 缺少规格要求的封面环境光效果。

2. **平板导航栏丢失当前时间** (`src/features/navigation/top-nav-bar.tsx:62-64`)
   - **Evidence**: 时间只在 `lg` 及以上显示，而 `src/features/navigation/mobile-nav-menu.tsx:29` 从 `md` 开始隐藏移动菜单。`tablet-834x1194.png` 中两处时间入口都不可见。
   - **Impact**: 在 768–1023px 范围内无法查看规定的 `viewer.clockDisplay`。

3. **部分导航和钱包控件给出了无法兑现的操作提示** (`src/features/navigation/top-nav-bar.tsx:43-100`)
   - **Evidence**: Calendars、Discover、Create Event 指向页面中不存在的锚点，搜索和通知按钮没有操作处理。`src/features/navigation/mobile-nav-menu.tsx:62-89` 重复了这些锚点。`src/features/registration/apple-wallet-button.tsx:28-80` 标为添加到钱包，弹窗实际只能查看签到码并关闭。
   - **Impact**: 用户点击后无法完成控件名称暗示的操作。规格没有要求实现这些额外业务页面或钱包服务，因此按轻微交互问题计。

4. **参会人数摘要未使用等宽数字** (`src/features/event-detail/going-section.tsx:38-40`)
   - **Evidence**: 标题使用了 `tabular-nums`，包含动态人数的 `going.summaryText` 没有使用。
   - **Impact**: 参会人数的数字排版未完全满足规格要求。

COUNTS: H=1 M=6 L=4