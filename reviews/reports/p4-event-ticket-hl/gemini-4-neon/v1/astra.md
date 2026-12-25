## Verification
- `npm run typecheck`、`npm run lint`、`npm run build` 均通过，退出码均为 0，无警告。按限制未运行 `npm test`，下文的测试问题来自静态检查。
- `_review_artifacts/runtime.json` 显示 `/` 渲染成功，票券弹窗已打开，控制台、页面和水合错误及失败请求均为 0。1512×945、768×1024、390×844 均无横向溢出。
- 已将两张参考图分别与桌面详情页、票券弹窗截图对照，并检查平板和手机截图。手机内容顺序符合要求。预录证据未覆盖 1440×900、834×1194 或 CLS。清单显示只读数据、图片和依赖文件均未改动。

## Findings

### High
1. **默认配置下，端到端测试在重置数据时就会失败** (`tests/event-ticket.spec.ts:3`)
   - **Evidence**: 第 3–16 行在每个用例前和整组结束后向默认端口 `4108` 发送 `POST /api/reset`。Playwright 启动的服务和应用默认都用 `4010`，见 `playwright.config.ts:22`、`mock-api/server.ts:4`、`src/config/env.ts:4`。
   - **Impact**: 未设置 `MOCK_API_URL` 时，新用例无法重置应用使用的服务，默认的 `npm test` 无法通过。

2. **页面重新取数后，订阅和邀请列表仍会显示旧值** (`src/features/event-detail/subscribe-toggle.tsx:17`)
   - **Evidence**: 订阅状态和 `src/features/registration/invite-friend-dialog.tsx:32` 的邮箱列表只在首次挂载时读取服务端属性，之后只接收各自提交的结果。另一标签页更改订阅或发出邀请后，原页保存提醒会触发 `revalidatePath('/')`，但这两份本地状态会保留。
   - **Impact**: 原页拿到新数据后，`aria-pressed` 和受邀名单仍可能与 API 不一致。再次切换订阅还会根据旧值提交错误的目标状态。

3. **上一次提交的结果会覆盖重新打开的表单** (`src/features/event-detail/contact-host-dialog.tsx:21`)
   - **Evidence**: 第 21–51 行在关闭时清空状态，异步请求返回后仍直接设置成功或错误状态。`src/features/event-detail/report-event-dialog.tsx:21` 同样处理。发送后立即按 Escape 关闭，等响应返回再打开，便会看到上一次的结果。
   - **Impact**: 新一次联系或举报会直接显示旧的成功页。如果在响应前重新打开并输入，旧请求成功还会清空新草稿。

### Medium
1. **取消和恢复报名缺少规定的 Zod 校验** (`src/features/registration/registration-actions.ts:19`)
   - **Evidence**: 第 19–24、37–42 行直接调用取消和恢复接口。同文件仅为提醒和邀请定义了校验规则。
   - **Impact**: 这两个操作没有表单参数，正常路径仍可用，但未满足所有写操作都由 Zod 校验的要求。

2. **客户端组件收到了用不到的完整记录** (`src/features/navigation/top-nav.tsx:98`)
   - **Evidence**: `mobile-nav-menu.tsx:46` 只用姓名和时钟，却接收整个 `viewer`。`src/features/registration/registration-card.tsx:93` 将完整票券传给两个入口，`ticket-modal.tsx:52–85` 只使用二维码地址、标题、姓名和邮箱。
   - **Impact**: 用户 ID、票券 ID 和签到码等无关字段也进入客户端载荷，违反最小化传参要求。

3. **部分手机控件的点击高度不足 44 px** (`src/features/registration/cancel-registration-dialog.tsx:43`)
   - **Evidence**: 取消入口沿用约 21 px 的行高，`src/features/event-detail/community-section.tsx:29` 的社区链接也只有一行高。联系与举报弹窗的提交、取消和完成按钮沿用 `src/components/ui/button.tsx:20` 的 36 px 默认高度，见 `contact-host-dialog.tsx:123`、`report-event-dialog.tsx:122`。
   - **Impact**: 在 390×844 下，这些操作的触控区域低于规格要求的 44×44 px。

4. **首页图标、倒计时和键盘焦点对比度不足** (`src/features/navigation/top-nav.tsx:23`)
   - **Evidence**: 首页图标 `#9aa0a6` 与底色 `#f3f5f7` 的对比度约为 2.4:1。`src/features/registration/registration-card.tsx:65–68` 的 12 px 倒计时用 `#b54d0c` 配 `#eeedf1`，约为 4.47:1。导航和 `ticket-modal.tsx:33` 等处移除原生轮廓，仅用 20% 不透明度的深色焦点环。
   - **Impact**: 图标和焦点提示低于 3:1，倒计时低于正文要求的 4.5:1。

5. **邀请名单变长后弹窗会超出视口** (`src/features/registration/invite-friend-dialog.tsx:150`)
   - **Evidence**: 第 150–163 行逐条展开全部邮箱。`src/components/ui/dialog.tsx:39` 将弹窗固定居中，未限制高度，也没有内部滚动区。30 条邮箱仅列表就约高 701 px，另有标题、表单和按钮。
   - **Impact**: 在 390×844 下，弹窗上下两端会被裁掉，滚动页面也无法查看完整名单。

6. **订阅测试在写入完成前就可能刷新页面** (`tests/event-ticket.spec.ts:91`)
   - **Evidence**: 第 91–94 行看到 `aria-pressed=false` 就刷新。`src/features/event-detail/subscribe-toggle.tsx:25–30` 在等待服务端操作前就乐观更新了这个值。
   - **Impact**: 刷新可能中断提交或读到旧值，持久化检查取决于请求时序，不符合确定性要求。

7. **邀请、联系和举报测试没有核实持久化结果** (`tests/event-ticket.spec.ts:129`)
   - **Evidence**: 第 129–133 行只检查当前弹窗的本地邮箱列表，第 146–148、161–163 行只匹配成功文案。三个用例都未核对服务端保存的内容或返回的记录。
   - **Impact**: 即使界面显示成功但实际写入内容有误，这些断言仍能通过，缺少规格要求的持久化验证。

8. **票券位置偏低，二维码占比偏大** (`src/features/registration/ticket-modal.tsx:49`)
   - **Evidence**: 对照 `screen-2-ticket-modal.png` 和 `ticket-modal-1512x945.png`，票券顶边从约 142 px 下移到 263 px。`src/components/ui/dialog.tsx:39` 按视口居中。票券内边距约从 28 px 缩至 20 px，二维码从约 200 px 增至 216 px。
   - **Impact**: 票券整体下移约 120 px，二维码四周留白减少，标题和持票人信息更贴近卡边。

9. **弹窗遮罩未能弱化背景的红色封面** (`src/components/ui/dialog.tsx:20`)
   - **Evidence**: `screen-2-ticket-modal.png` 中封面呈低饱和灰粉色，背景文字也明显淡化。`ticket-modal-1512x945.png` 只叠加了 18% 黑色，封面仍是深红色，背景标题仍接近黑色。
   - **Impact**: 大面积红色封面和深色标题仍然抢眼，削弱了票券的视觉层级。

10. **详情页多处字号偏小，关键信息缺少强调** (`src/features/registration/registration-card.tsx:73`)
    - **Evidence**: 对照 `screen-1-event-detail.png` 与 `desktop-1512x945.png`，确认信息整行使用 14 px 常规字重，参考图中较大的加粗邮箱没有保留。主持人姓名、提醒标题和活动正文也偏小，见 `hosts-and-going-section.tsx:52`、`reminder-dialog.tsx:104`、`event-about.tsx:66`。
    - **Impact**: 邮箱和主持人姓名不够突出，正文每行容纳更多字，首屏底部比参考图多露出近一行内容。

### Low
1. **订阅失败时没有提示** (`src/features/event-detail/subscribe-toggle.tsx:27`)
   - **Evidence**: `event-actions.ts:43–50` 返回错误信息，按钮只处理 `result.ok` 为真的分支。
   - **Impact**: 请求失败时乐观状态会回退，用户看不到失败原因。

2. **提醒更新期间重新拼写了 API 摘要** (`src/features/registration/reminder-dialog.tsx:43`)
   - **Evidence**: 第 43–50、71 行把资料状态和提醒前缀写死，重复了 `mock-api/server.ts:228` 的文案。稳定状态下才使用 `readiness.summary`。
   - **Impact**: 乐观更新期间未遵守 API 文案来源约束，服务端修改措辞后会短暂显示旧格式。

3. **详情页间距和装饰细节有偏差** (`src/app/page.tsx:28`)
   - **Evidence**: `desktop-1512x945.png` 的双栏间距为 36 px，参考图约为 32 px。`event-cover.tsx:18` 的红色光晕扩散到导航和日期区，`hosts-and-going-section.tsx:81` 的头像重叠也更少。
   - **Impact**: 右栏起点略向右移，封面周围染色范围更大，参会者头像组更宽。

COUNTS: H=3 M=10 L=3
