## Verification

- `npm run typecheck` 通过，退出码 0。
- `npm run lint` 通过，退出码 0，无警告。
- `npm run build` 通过，退出码 0。
- `runtime.json` 显示 `/` 和 `/api/calendar` 均返回 200，二维码弹窗成功打开。三个视口均无横向溢出、损坏图片或页面异常。控制台警告来自浏览器扩展，未计入缺陷。
- 已对比两张参考图与桌面详情页、二维码弹窗、平板和手机共四张渲染截图。移动端内容顺序符合要求。现有证据未覆盖写操作实测或 CLS 数值。
- `manifest.json` 确认只读 fixture、图片资源和依赖清单均未修改。

## Findings

### High

1. **乐观更新硬编码了 API 提供的提醒文案** (`src/features/event-detail/reminder-dialog.tsx:54`)
   - **Evidence**: 乐观更新直接拼接 `Profile Complete`、`Profile Incomplete` 和 `Reminder:`。`mock-api/fixture.ts:241` 和 `mock-api/server.ts:228` 已提供完整的 `readiness.summary`。
   - **Impact**: 违反 `SPEC.md` 明确禁止硬编码 API 文案的约束。服务端调整文案时，保存期间会显示不同的内容。

2. **移动端导航菜单没有可用的导航目标** (`src/features/event-detail/mobile-nav-menu.tsx:31`)
   - **Evidence**: 第 31–35、108 行使用 `#events`、`#calendars`、`#discover` 和 `#create-event`，页面没有对应的目标元素。第 125–139 行的搜索和通知按钮只关闭菜单。`top-nav.tsx:10-14,67-91` 也使用无目标链接和无处理函数的按钮。
   - **Impact**: 用户能打开菜单，但无法通过菜单执行其中任何导航操作，移动端导航流程不可用。

3. **提交期间继续输入的内容会丢失** (`src/features/event-detail/invite-friend-dialog.tsx:47`)
   - **Evidence**: 邀请表单只在请求期间禁用提交按钮，邮箱输入框仍可编辑。请求完成后第 59 行无条件清空输入框。`contact-host-dialog.tsx:42-54,99-110` 和 `report-event-dialog.tsx:42-54,99-110` 存在相同模式。
   - **Impact**: 用户提交后，在响应返回前输入的新邮箱、留言或举报内容会被上一笔请求清掉。关闭后立即重开弹窗，也可能收到上一笔请求的成功状态。

### Medium

1. **手机端多个交互目标小于 44px** (`src/features/event-detail/event-header.tsx:22`)
   - **Evidence**: `mobile-390x844.png` 中地区链接约高 24px。`cancel-registration-dialog.tsx:48` 的取消报名按钮和 `about-event-section.tsx:16` 的正文链接均使用行内文字高度，没有扩大点击区域。`ticket-pass-dialog.tsx:106` 的关闭按钮获得焦点后也只有约 28px 高。
   - **Impact**: 多处不满足移动端至少 `44×44px` 的明确要求，尤其影响取消报名操作。

2. **倒计时文字对比度不足** (`src/app/globals.css:7`)
   - **Evidence**: `registration-card.tsx:78-82` 使用 `#b5500e` 文字和 `#ebeaf0` 背景，对比度约为 4.26:1，字号为 12px。
   - **Impact**: 低于普通文字要求的 4.5:1，三个视口均受影响。

3. **提醒选项缺少单选组键盘行为** (`src/features/event-detail/reminder-dialog.tsx:108`)
   - **Evidence**: 第 108–155 行使用 `radiogroup` 和 `radio` 角色，但所有选项都是独立的可聚焦按钮，只有点击处理，没有方向键切换或组内焦点管理。
   - **Impact**: 辅助技术将其识别为单选组，但用户无法按单选组的常规键盘方式操作。仍可通过 Tab 和空格完成选择。

4. **邀请记录增长后弹窗会超出视口** (`src/features/event-detail/invite-friend-dialog.tsx:120`)
   - **Evidence**: 第 120–133 行完整渲染所有已邀请邮箱，列表和第 80 行的弹窗都没有最大高度或纵向滚动。提交按钮始终位于列表之后。API 会持续累积不同邮箱。
   - **Impact**: 连续邀请多人后，居中的固定定位弹窗会超出手机视口，导致输入框或底部操作按钮被裁切。

5. **二维码票券的位置和内部比例明显偏离参考图** (`src/features/event-detail/ticket-pass-dialog.tsx:58`)
   - **Evidence**: 对比 `screen-2-ticket-modal.png` 和 `desktop-qr-modal-1440x900.png`，按参考图的 2 倍像素比例折算，票券顶部约为 142px，实际为 245px。二维码从约 200px 增至 220px，外侧留白从约 28px 减至 20px。第 106 行还使打开时出现参考图没有的黑色关闭标签。
   - **Impact**: 票券整体位置偏低，二维码区域更拥挤，顶部多出的标签破坏了参考图的视觉层次。

6. **详情页文字层级和注册卡样式偏差明显** (`src/features/event-detail/registration-card.tsx:86`)
   - **Evidence**: 对比 `screen-1-event-detail.png` 和 `desktop-1440x900.png`，确认邮件正文从约 16px 降至 14px，邮箱失去独立加粗。`reminder-dialog.tsx:88-92` 的提醒标题变小、变细，`hosts-section.tsx:52` 的主持人姓名也从约 16px 降至 14px。注册卡使用纯白背景，操作按钮高 36px，参考图为浅灰卡面和约 30px 高的按钮。
   - **Impact**: 注册确认信息、提醒入口和主持人信息的主次关系减弱，卡片的视觉重量与参考图不同。

7. **客户端接收了不必要的完整票券对象** (`src/features/event-detail/registration-card.tsx:108`)
   - **Evidence**: `TicketPassDialog` 接收完整的 `EventTicket`，但 `ticket-pass-dialog.tsx:61-98` 只使用活动标题、姓名、邮箱、二维码地址和签到码。`ticketId`、`eventSlug` 和 `status` 均未使用。
   - **Impact**: 违反 `SPEC.md` 要求服务端仅向客户端传递最少必要属性的约束。

8. **联系主持人和举报弹窗重复实现同一套表单逻辑** (`src/features/event-detail/contact-host-dialog.tsx:24`)
   - **Evidence**: `contact-host-dialog.tsx:24-143` 与 `report-event-dialog.tsx:24-144` 重复实现弹窗状态、关闭重置、异步提交、错误处理、成功状态和文本输入表单。主要差异仅为文案、字段名、提交动作和按钮样式。
   - **Impact**: 两份完整的表单流程需要同步维护，提交期间丢失输入的问题也已同时出现在两处。

### Low

1. **详情页间距、导航对齐和封面光晕有偏差** (`src/app/page.tsx:30`)
   - **Evidence**: 对比两张详情页截图，参考图封面距顶部约 68px，实际为 88px。两栏间距从约 32px 增至 40px。`top-nav.tsx:44` 的导航起点没有与封面左缘对齐，`event-cover.tsx:18` 的红色光晕也扩散到了导航和右栏。
   - **Impact**: 整体双栏结构保持一致，但页面顶部和两栏之间的留白与参考图有可见差异。

2. **桌面和移动导航重复维护链接定义** (`src/features/event-detail/top-nav.tsx:10`)
   - **Evidence**: `PRIMARY_LINKS` 与 `mobile-nav-menu.tsx:31-35` 的 `NAV_ITEMS` 完全重复定义三个链接的名称、地址和图标。
   - **Impact**: 同一组导航配置存在两份来源，修改时容易遗漏一个视口。

3. **存在未使用的样式变量和操作返回值** (`src/app/globals.css:5`)
   - **Evidence**: `--surface-card` 没有被使用。`actions.ts:77,137` 分别返回 `isSubscribed` 和 `readiness`，对应的客户端仅检查 `result.ok` 和错误信息。
   - **Impact**: 增加了无效配置和不必要的响应数据。

COUNTS: H=3 M=8 L=3