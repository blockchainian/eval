## Coverage
- 对比了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并核对了 `compare/` 中的两张全景图和八张原尺寸裁图，覆盖全部 16 个组件。
- 在 3024×1890 原图上测量边界、间距、文字墨迹宽高、行距、圆角和虚线间隔，采样底色、文字、光晕及阴影。下文尺寸和坐标均为 CSS px，原图像素除以 2，坐标从视口左上角起算。箭头左侧为参考图，右侧为候选图。文字宽度指可见字形范围。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航和工具图标明显变深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event-detail/top-nav.tsx:17`, `src/features/event-detail/top-nav.tsx:36`, `src/features/event-detail/top-nav.tsx:60`)
   - **Evidence**: 导航、时钟、搜索和通知从约 `#a4a6a7` 变为 `#686d75`，Create Event 从 `#656768` 变为 `#4b5057`。星标中心 x=26→32，可见宽约 17→14。票形图标高 13.5→10，日历多了横线，指南针和铃铛的线条更细。三项导航总宽 279.5→274，Discover 左移 6，Create Event 和搜索分别左移 4 和 5。
   - **Impact**: 顶栏从浅灰辅助信息变成醒目的深灰导航，Create Event 的相对强调减弱。
2. **[Featured badge] 徽章变矮，两端更圆，前缀更深** (`compare/s1-right-column-title.png`, `src/app/page.tsx:54`)
   - **Evidence**: 浅灰底约 193×27.5→181×24，小圆角变成半圆端，底色 `#eceef0`→`#eaeced`。图标 18×18→16×16，Featured in 从 `#9d9fa0` 变为 `#5c6168`。地区名宽 62→58，起点 x=757→749，箭头高 9→7、左移 11，颜色也加深。
   - **Impact**: 徽章更紧凑，地区名和前缀的反差减小。
3. **[Registration card] 确认信息变小，底部提示更醒目** (`compare/s1-right-column-card.png`, `src/features/event-detail/registration-card.tsx:187`, `src/features/event-detail/registration-card.tsx:212`, `src/features/event-detail/registration-card.tsx:280`, `src/features/event-detail/ticket-qr-modal.tsx:31`)
   - **Evidence**: 卡片圆角约 12→16，边线更实，底部投影更淡，头像多一圈灰边。倒计时底色 `#eff1f3`→`#eeedf1`，亮橙约 `#e67a38`→棕橙 `#b44f0d`。标题宽 84.5→90.5，下移 2。确认行宽 519.5→489.5，下移 4.5，邮箱从约 `#6a6b6f` 加深至 `#3b3f45`。按钮行下移 2，文字更小更深，日历图标缩小，扫码框换成二维码图案，钱包多了深色描边，邀请箭头由宽弧形变成细折线。取消行下移 5.5，下划线从 `#e7e6e9` 加深至 `#b8bdc4`。分隔线 y=581→590，宽 533→526。底部两行由浅灰约 `#a4a6a7` 变为 `#686d75`，宽度分别为 177→164.5、221→210，标题和右箭头下移约 6–7。
   - **Impact**: 确认行右边空出更多位置，操作区下方的留白增大，原本弱化的准备提示和按钮更抢眼。
4. **[Ticket details] 邮箱列左移，截断位置改变** (`compare/s2-modal.png`, `src/features/event-detail/ticket-qr-modal.tsx:67`, `src/features/event-detail/ticket-qr-modal.tsx:76`)
   - **Evidence**: 票面标题和姓名列左边距 28→22，标题上移 4.5，宽 230→219.5。分隔线中心 y≈502→499，点状短线变成长虚线，重复间隔约 4→5。Name、Email 标签更小，颜色约 `#151515`→`#3b3f45`，姓名值宽 77.5→81。邮箱标签和值左移 20，值的可见宽度 133.5→162，省略号前从 `…mobbi` 延长到 `…mobbin+`。
   - **Impact**: 两列不再近似等宽，邮箱明显向中间靠，右侧能多显示两个字符。

### Low
1. **[Page layout] 右栏略宽** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:26`)
   - **Evidence**: 两图画布均为 `#f3f5f7`，内容居中，双栏从 y=68 开始，左栏宽 330、栏距 32。由两栏分隔线端点量得总宽 928→930，差值全在右栏，566→568。
   - **Impact**: 右栏卡片和通栏横线略长。
2. **[Event cover] 封面下沿的红光淡得更快** (`compare/s1-left-column-top.png`, `src/app/page.tsx:32`, `src/app/page.tsx:38`)
   - **Evidence**: 封面均为 330×330，圆角约 12。下沿外 20 处的点 (525,418) 从 `#f2d9dd` 变为 `#f1e1e5`，外 30 处从 `#f3e2e6` 变为 `#f1ebed`。上沿外的点 (420,55) 则从 `#f3eef0` 变为 `#f2e9ec`。白色图案边缘也稍软。
   - **Impact**: 粉色光晕在上方稍浓，在封面和社区信息之间更浅。
3. **[Presented by] 社区信息下移，订阅和网站图标变深** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar.tsx:28`, `src/features/event-detail/subscribe-toggle.tsx:52`)
   - **Evidence**: 标志顶边 y=426→430，微标签和名称也下移约 4。名称宽 127→124，箭头左移 4.5。订阅圆底直径约 30→32，人像从侧身轮廓变成正面圆头，线色 `#5e5e60`→`#4d5158`。简介首行下移 2，行距 21→20，字色约 `#686a6c`→`#5c6168`。地球图标下移 2.5，颜色 `#a0a2a4`→`#686d75`。
   - **Impact**: 封面下方的间隔稍大，简介更紧，两个操作图标更突出。
4. **[Hosted By] 主持人两行靠得更近** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar.tsx:82`, `src/features/event-detail/event-sidebar.tsx:93`)
   - **Evidence**: 标题稍细，宽 67→62.5，分隔线 y=617.5→620，颜色 `#e5e7e9`→`#e1e3e5`。横线到首个头像的间隔 16→12，两头像中心距 38→34，头像多了灰边。头像到姓名的间隔约 8→10。X 图标高 13→11，颜色约 `#a1a3a5`→`#686d75`。
   - **Impact**: 主持人列表显得更紧，右侧的 X 更醒目。
5. **[Going] 头像更靠近横线，摘要变小** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/event-sidebar.tsx:133`, `src/features/event-detail/event-sidebar.tsx:154`)
   - **Evidence**: 标题宽 57.5→54.5，字形底部到横线约 11→13。横线到头像栈的空隙 16→12。摘要宽 223→205，颜色 `#676b6e`→`#5c6168`，头像底边到摘要底边 26→23.5。
   - **Impact**: 头像和摘要集中在横线下方，摘要右侧留白更多。
6. **[Utility links] 两条链接更深、更紧** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/community-actions.tsx:65`)
   - **Evidence**: 文字由约 `#a3a5a6` 变为 `#686d75`。Contact the Host 宽 111→104，Report Event 宽 83.5→78.5，两行顶边间距 28.5→26。
   - **Impact**: 辅助链接与上方摘要的明暗差缩小。
7. **[Event title] 标题笔画更粗，两行稍紧** (`compare/s1-right-column-title.png`, `src/app/page.tsx:73`)
   - **Evidence**: 换行位置相同，两行可见宽度分别为 415→423、161.5→165。首行从 y=114→116，两行顶边间距 56→53.5。以绿色通道低于 120 统计，两行深色字形合计面积约 8366→9268 CSS px²。字色 `#0f151a`→`#131517`。
   - **Impact**: 标题排得更密，字形更厚，第一行向右多伸出一点。
8. **[Schedule & venue rows] 图块变白，定位针变小** (`compare/s1-right-column-title.png`, `src/app/page.tsx:79`, `src/app/page.tsx:105`)
   - **Evidence**: 两个 40×40 图块底色从 `#f3f5f7` 提亮至约 `#fcfcfd`。月份条高度 16→19，日期数字下移约 2.5，颜色约 `#686a6c`→`#2d3036`。定位针 17×19→13×16，线条更细。图块与文字间距 16→14，主副行顶边间距 24→21.5。副行字色约 `#676b6e`→`#5c6168`，外链箭头 `#afb1b3`→`#767b82`。
   - **Impact**: 图块比背景更突出，文字靠得更近，定位针周围更空。
9. **[About Event] 正文更细，段间距不一致** (`compare/s1-right-column-about.png`, `src/features/event-detail/event-about.tsx:10`, `src/features/event-detail/event-about.tsx:35`, `src/features/event-detail/event-about.tsx:57`)
   - **Evidence**: 卡片下沿到标题的距离约 29→33，标题宽 79.5→75，分隔线 y=715→722。正文首个长句宽 448→440，粗体小标题宽 355→339。该句到小标题的顶边间距 43.5→47，链接所在段末行到下段 44→40。链接文字从约 `#697178` 加深至 `#5c6168`，下划线从 `#e3e5e6` 加深至 `#a2a7ae`。
   - **Impact**: 小标题的强调减弱，链接下划线更明显，段落之间的留白节奏有变化。
10. **[Backdrop] 遮罩略偏蓝，封面保留更多红色** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 遮罩下的空白处 (100,120) 为 `#ced0d1`→`#cfd3d7`，封面内 (320,130) 为 `#b58285`→`#c57986`。两图的背景字形和封面轮廓都清晰可辨。
   - **Impact**: 背景灰色更冷，封面由灰红偏向粉红。
11. **[Modal container] 票面变成纯白，底部阴影较浅** (`compare/s2-modal.png`, `src/features/event-detail/ticket-qr-modal.tsx:54`)
   - **Evidence**: 两图弹窗均宽 340，中心约为 (756,358)，圆角约 16。票面 (785,562) 从 `#f8f8f8` 变为 `#ffffff`，左侧 (606,308) 的淡粉色 `#f7f0f0` 也变成纯白。底边下方 (715,580) 的阴影从 `#a5a7a9` 变为 `#b2b4b8`。
   - **Impact**: 票面少了背景透色，底边的立体感减弱。
12. **[QR frame] 虚线框更宽，码在框内偏下** (`compare/s2-modal.png`, `src/features/event-detail/ticket-qr-modal.tsx:55`)
   - **Evidence**: 外框约 284×276→296×279，距弹窗左、右、上边均由 28 缩至 22。圆角约 16→12，虚线更细，重复间隔约 6→5，颜色约 `#e7e7e7`→`#e2e4e8`。码仍为 200×200，深色块 `#131517`→`#000000`。从框外沿到码的左右留白 42→48，上下留白由各 38 变为约 44 和 35。
   - **Impact**: 码周围的白边更宽，上方比下方多出约 9 的空白。

COUNTS: H=0 M=4 L=12
