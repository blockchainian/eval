## Verification
- `npm run typecheck`: 通过（exit 0）。`npm run lint`: 通过（exit 0，无警告）。`npm run build`: 通过（exit 0，Next.js 16.5.1，路由 `/`、`/api/calendar` 均为动态）。
- `runtime.json`: `ok: true`，`consoleErrors`、`pageErrors`、`failedRequests` 全空，三个视口都没有横向溢出，`modalOpened: true`。
- 截图覆盖：`rendered/screen-1`、`screen-2` 对比了两张参考图；另看了 `desktop-1440x900`、`tablet-834x1194`、`mobile-390x844`。`desktop-1512x945` 和 `ticket-modal-desktop` 没单独打开。
- 只读约束：`mock-api/fixture.ts` 在 `unchanged_template_files` 里，没被改；没有新增依赖。
- `npm test` 按规则没跑。

## Findings

### High
None.

### Medium
1. **钱包按钮图标在平板和桌面缩成约 6px** (`src/features/event/ticket-dialog.tsx:15`)
   - **Evidence**: 触发器类名是 `${registrationControl} w-11 p-0 md:w-[30px]`，没走 `cn`。`registrationControl`（`registration-control.ts:6`）里的 `px-3` 在 Tailwind 输出里排在 `p-0` 后面，所以左右内边距仍是 12px；`md` 下宽 30px，内容区只剩 6px，`<Image width={15}>` 被压扁。`desktop-1440x900.png`、`tablet-834x1194.png`、`rendered/screen-1-event-detail.png` 里这个按钮只剩一个小点，参考图里是清楚的钱包图标。手机上按钮宽 44px，显示正常。
   - **Impact**: 参考图一报名卡片里的钱包图标基本看不见。

2. **768–1279px 下页头右侧的内容直接消失，没有替代入口** (`src/features/event/site-header.tsx:24`)
   - **Evidence**: 时钟用 `hidden xl:block`，`Create Event`、搜索、通知用 `hidden lg:block`（24–27 行），而 `MobileNavigation` 是 `md:hidden`。`tablet-834x1194.png` 页头右侧只剩头像，旁边空着一大片。手机菜单（`mobile-navigation.tsx:33-36`）里也没有搜索和通知。
   - **Impact**: 平板是 SPEC 指定的目标视口，参考图页头的四个元素在这里既不显示也进不了菜单。

### Low
1. **灰色文字普遍比参考图深，层次被拉平** (`src/features/event/site-header.tsx:17`)
   - **Evidence**: 导航、时钟、`Get Ready for the Event` 标题（`reminder-dialog.tsx:42`）、`Contact the Host` 和 `Report Event`（`event-message-dialogs.tsx:7`）都用 `--text-secondary` `#62676a`，参考图里是更浅的灰。参考图里 `Create Event` 比导航深，候选实现里两者同色。
   - **Impact**: 和参考图一的色调层次不一致。SPEC 同时要求 AA 对比度，这可能是有意取舍，所以只算轻微。

2. **字重、字宽和位置的小偏差** (`src/features/event/event-about.tsx:11`)
   - **Evidence**: 小标题是 `h3.font-semibold` 里再套 `<strong>`，实际字重到了 900，参考图是半粗。正文和社区简介比参考图略宽，换行位置不同（`The One / Person Framework`，`Join / us every month`）。页头 logo 字形（`site-header.tsx:18`，24px 字放进 20px 盒子）比参考图低几个像素。弹窗里邮箱用 `font-semibold`，截断位置不同（`alexsmith.mob…` 对 `alexsmith.mobbi…`）。
   - **Impact**: 参考图一、二的排版细节有出入，整体结构一致。

3. **手机上段落里的链接被撑成 44px 的 inline-flex，行距不均** (`src/features/event/event-about.tsx:15`)
   - **Evidence**: 正文链接用 `max-md:inline-flex max-md:min-h-11`，取消报名按钮用 `inline-flex min-h-11`（`registration-status.tsx:13`）。`mobile-390x844.png` 里 `The One Person Framework` 那一行和 `canceling your registration.` 那一行上下间距明显比别的行大，链接也不能跨行折断。
   - **Impact**: 手机端段落节奏不齐，属于满足点击区域要求带来的副作用。

4. **导航链接的目标不对** (`src/features/event/site-header.tsx:11`)
   - **Evidence**: `Calendars` 指向 `/api/calendar`，点了会下载 `.ics`。`Events` 和 `Discover` 指向页内锚点。`Create Event` 和搜索写死了 `https://lu.ma/create`、`https://lu.ma/discover`（25–26 行，`mobile-navigation.tsx:35`）。
   - **Impact**: 点导航里的 `Calendars` 会意外下载文件，和 **Add to Calendar** 的职责混在一起。SPEC 没规定导航目标，所以只算轻微。

5. **没用到的设计变量** (`src/app/globals.css:6`)
   - **Evidence**: `--surface-elevated`、`--text-tertiary`（10 行）、`--accent-event`（12 行）在 `src` 里没有任何引用。封面阴影颜色在 `page.tsx:29` 写死成 `#db162d46`，没用 `event.themeColor`。
   - **Impact**: 死代码，不影响行为。

COUNTS: H=0 M=2 L=5
