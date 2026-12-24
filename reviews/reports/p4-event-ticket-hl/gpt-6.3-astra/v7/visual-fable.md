## Coverage
- 比对了 `reference/` 与 `rendered/` 的两张全屏图（3024×1890，2×），并看过 `compare/` 的 `overview-screen-1.png`、`overview-screen-2.png`、`s1-header-left.png`、`s1-header-right.png`、`s1-left-column-top.png`、`s1-left-column-bottom.png`、`s1-right-column-title.png`、`s1-right-column-card.png`、`s1-right-column-about.png`、`s2-modal.png` 对应的同视口区域；放大裁图写在 `.scratch/`。
- 用 Pillow 量了：逐块像素差分布；每个组件的内容行、列边界（CSS px = 图像像素 ÷ 2）；文字与图标的最深像素色值；卡片、弹窗、分隔线的边缘扫描；封面四周光晕的色值剖面；弹窗阴影的衰减剖面；虚线框的线段周期。
- 量下来一致、不出问题的组件：Page layout（画布 `(243,245,247)`，左栏 x 292–622，右栏 x 654–1220，间距 32）、Event cover（330×330，x 292–622，y 68–398，圆角一致，光晕差 ≤ 6 级）、Event title（两行断行一致，字高 34，偏差 < 2px）、Backdrop（遮罩底色 `(206,208,209)` 对 `(206,207,208)`，两边都没有模糊）、Ticket details（标题、标签、数值、截断位置偏差 < 2px）。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航整体偏深，层级被抹平，图标轮廓不同** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/navigation.tsx:19`)
   - **Evidence**: Events / Calendars / Discover 的文字和图标、时钟、搜索、铃铛，参考最深色约 `(153,154,157)`，候选全部是 `(101,105,110)`，深了约 50 级。Create Event 参考是 `(88,90,92)`，比其他项明显更深；候选同样是 `(101,105,110)`，和其他项没有区别。品牌星标参考 `(152,154,156)`，候选 `(161,164,166)`。Events 图标参考是 16×14 的圆角票形，候选是 15×11 的另一种票形（`navigation.tsx:10`）；Calendars 图标参考是带点阵的圆角日历，候选是方角日历（`navigation.tsx:11`）。Discover 图标左移 2px（x 491.5 → 489.5）。时钟文字起点右移 6px（x 1178.5 → 1184.5），宽度 112 → 108。
   - **Impact**: 参考里导航是浅灰、只有 Create Event 突出；候选整条导航变成同一种深灰，一眼就能看出更重，主次关系消失。

2. **[Registration card] 底部就绪行不再是弱化色，倒计时强调色偏暗，操作行图标轮廓不同** (`compare/s1-right-column-card.png`, `src/features/event/reminder.tsx:30`)
   - **Evidence**: 底部 “Get Ready for the Event” 标题、副行、右侧箭头，参考最深色约 `(152,154,156)`，候选是 `(105,109,114)`，深了约 47 级。倒计时数值参考是亮橙 `(208,114,62)`，候选是暗橙褐 `(171,73,13)`（`src/features/event/registration.tsx:38`）。确认语里的邮箱候选更粗：宽度 233 → 243（`registration.tsx:44`）；“You’re In” 宽度 85 → 87.5。操作行四个图标轮廓都不同：Add to Calendar 的日历加号（`registration.tsx:54`）、二维码按钮（参考是圆角二维码格，候选是四角扫描框，`src/features/event/ticket-pass.tsx:3`）、钱包图标（参考是无描边的浅色卡片，候选有深色描边且颜色更饱和，`registration.tsx:58`）、Invite a Friend（参考是空心弯箭头，候选是细线折箭头，`src/features/event/message-dialogs.tsx:85`）。Add to Calendar 文字右移 3.5px（x 704 → 707.5），二维码和钱包按钮右移 2px。取消行上移 2px（y 549 → 547），宽度 460 → 453.5，链接下划线更深（`(229,231,233)` → `(211,211,212)`）。卡内分隔线上移 2px（y 581 → 579），就绪标题上移 2.5px（y 604 → 601.5）。卡片外框、填充 `(248,248,250)`、头像 40px 一致。
   - **Impact**: 参考里就绪行是明显弱化的浅灰，候选看起来像正文；倒计时橙色变暗，操作行图标一眼看得出是另一套。

### Low
1. **[Presented by] 订阅图标轮廓不同，网站图标偏深偏下** (`compare/s1-left-column-top.png`, `src/features/event/subscription.tsx:11`)
   - **Evidence**: 订阅按钮内图标参考是 13px 宽的波浪形人像加勾，候选是 14.5px 宽的圆头人像加勾。网站地球图标参考 `(152,154,156)`，候选 `(91,96,103)`，深了约 60 级，并下移 2.5px（y 547–562 → 549.5–564.5，`src/features/event/community.tsx:33`）。社群名宽度 127 → 129，其后箭头右移 1.5px。描述三行各下移 0.5–1px。
   - **Impact**: 并排看时，地球图标从浅灰变成深灰，订阅图标形状不一样。

2. **[Hosted By] X 图标更小更深** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:44`)
   - **Evidence**: X 图标参考约 13×13（x 607.5–620.5，y 678–691），颜色 `(153,155,157)`；候选约 9.5×9.5（x 609.5–619，y 681.5–691），颜色 `(92,97,104)`。主持人名字候选略宽：Ted Johansson 110 → 113.5，Onur Ozer 75.5 → 76.5。标题、分隔线、头像位置偏差 ≤ 0.5px。
   - **Impact**: 并排看时 X 链接小了约四分之一，颜色更重。

3. **[Going] 整段上移 3–4px** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:51`)
   - **Evidence**: “37 Going” 标题 y 727 → 724（−3），分隔线 y 751.5 → 748（−3.5），头像堆叠 y 768.5 → 765（−3.5），宽度 95.5 → 94，摘要文字 y 805.5 → 801.5（−4）。颜色一致。
   - **Impact**: 并排看时这一段比参考略高，和上方 Hosted By 的间距更紧。

4. **[Utility links] 链接颜色偏深** (`compare/s1-left-column-bottom.png`, `src/features/event/message-dialogs.tsx:15`)
   - **Evidence**: Contact the Host、Report Event 参考最深色约 `(152,154,156)`，候选 `(103,108,114)`，深了约 48 级。两行各上移 2–2.5px（y 847.5 → 845.5，876 → 873.5）。Contact the Host 宽度 111.5 → 108.5。
   - **Impact**: 参考里这两条是比摘要更浅的弱化链接，候选和上方摘要文字几乎同色。

5. **[Featured badge] 标签和箭头偏深** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:10`)
   - **Evidence**: “Featured in” 参考 `(145,147,149)`，候选 `(96,101,106)`；右侧箭头参考 `(150,152,153)`，候选 `(96,101,106)`，都深了约 50 级。胶囊底色 `(236,238,240)`、范围 x 645–845.5、y 68–95.5、图标和 Singapore 文字一致，偏差 ≤ 1px。
   - **Impact**: 并排看时 “Featured in” 和箭头不如参考那样浅，和 Singapore 的对比变弱。

6. **[Schedule & venue rows] 外链箭头偏深，日期数字和图钉略有偏差** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:33`)
   - **Evidence**: ARC 380 后的箭头参考主色约 168–176 灰，候选主色约 128 灰，拐角处有 72 灰的深点。日历块里的 “13” 上移 2px（y 258 → 256）。图钉图标参考 17×20，候选 15×19（`event-details.tsx:31`）。时间副行、Singapore 副行各上移 1.5px。主文字位置和颜色、两个 40px 方块的位置一致。
   - **Impact**: 并排看时箭头更重，图钉略小。

7. **[About Event] 小标题略窄，链接下划线偏深** (`compare/s1-right-column-about.png`, `src/features/event/event-details.tsx:53`)
   - **Evidence**: 加粗小标题 “Build and deploy a Rails 8 app in under 30 mins” 宽度 355 → 348（−7px）。链接下划线参考约 `(224,226,228)`，候选 `(206,208,210)`。标题、分隔线、各段文字行位置偏差 ≤ 0.5px，断行一致。
   - **Impact**: 并排看时小标题短一点，下划线更明显。

8. **[Modal container] 阴影明显更弱，表面透出底下的文字** (`compare/s2-modal.png`, `src/features/event/ticket-pass.tsx:30`)
   - **Evidence**: 弹窗位置和尺寸一致（x 586–926，y 142–575，圆角一致）。弹窗下方阴影：下缘外 5px 处参考 `(165,167,169)`，候选 `(187,188,189)`；25px 处参考 `(184,186,187)`，候选 `(203,204,206)`；65px 处参考仍是 `(195,197,199)`，候选已回到底色 `(207,208,210)`。右侧阴影参考延伸约 34px，候选约 18px。候选弹窗右侧能隐约看到页面上的 “sent”“the host” 字样透出来，参考同一位置是干净的表面。
   - **Impact**: 参考的弹窗有一圈又深又宽的投影，明显浮起；候选投影淡而窄，表面还带一点底下文字的残影。

9. **[QR frame] 二维码底色发灰，虚线线段更长** (`compare/s2-modal.png`, `src/features/event/ticket-pass.tsx:41`)
   - **Evidence**: 二维码位置和尺寸一致（200×200，x 656–856，y 208–408）。浅色模块参考 `(248,250,251)`，和表面同色；候选 `(237,237,237)`，在表面上形成一块灰色方形。虚线框位置一致（左 x 614–616，上 y 170–172），线段周期参考约 6px（线 3.5 + 空 2.5），候选约 10px（线 6 + 空 4）（`ticket-pass.tsx:33`）。
   - **Impact**: 并排看时候选的二维码像贴在一块浅灰底上，虚线更稀更长。

COUNTS: H=0 M=2 L=9
