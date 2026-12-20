## Coverage
- 逐一比对了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并核对了 `compare/` 的两张总览和八张局部图，覆盖全部 16 个组件。
- 在 3024×1890 原图上测量边界、文字墨迹范围、间距、圆角和虚线，取样背景、文字与阴影。下文按原图 → 候选图排列，长度均为 CSS px，坐标从视口左上角算起。文字颜色取笔画深处的近似值。
- 两份详情页的画布底色均为 `#f3f5f7`。详情页内容居中，宽 928，左栏 330、栏距 32、右栏 566，两栏都从 y=68 开始。弹窗均水平居中，没有额外标题栏或关闭按钮。

## Findings

### High
None.

### Medium
1. **[Registration card] 确认文字变小，邮箱和操作区更突出** (`compare/s1-right-column-card.png`, `src/features/event-detail/registration-card.tsx:31`, `src/features/event-detail/registration-card.tsx:44`, `src/features/event-detail/registration-card.tsx:83`, `src/features/event-detail/ticket-modal.tsx:30`, `src/features/event-detail/reminder-dialog.tsx:95`)
   - **Evidence**: 确认行从同一位置起排，宽 519.5 → 489.5，笔画更细。原图正文和邮箱都约为 `#66686b`，候选图分别为 `#5c6168` 和 `#464a50`。You're In 的字重也略轻。头像直径 40 → 42，倒计时上移约 3，圆头变成约 8 的圆角，橙色从约 `#de763b` 变为 `#c85d17`。日历和邀请按钮文字宽 105.5 → 99.5、91 → 85.5，颜色更深。日历图标更细，扫码框换成小二维码，钱包多了深色轮廓，分享箭头变成折线箭头。取消行短了 6，下划线更深。分隔线宽 532 → 528，底栏文字右移 2、上移 3–4，标题约从 `#9fa1a3` 变为 `#848990`。卡片上下沿从 y=362、662 变为 359、657，底边阴影更淡，距底边 2 处约为 `#edeff1` → `#eff1f3`。
   - **Impact**: 确认行右端多出约 30 的空白，邮箱、操作图标和底栏比原图抢眼。

2. **[Modal container] 内边距明显收窄，底部缩短** (`compare/s2-modal.png`, `compare/overview-screen-2-ticket-modal.png`, `src/features/event-detail/ticket-modal.tsx:52`, `src/features/event-detail/ticket-modal.tsx:54`, `src/features/event-detail/ticket-modal.tsx:74`)
   - **Evidence**: 外框 340×432.5 → 336×423，底边 y=574.5 → 566。顶部和左右内边距均为 28 → 20。原图表面偏灰白，左上角透出淡红，坐标 (600,170) 为 `#f6efef`，候选图为纯白 `#ffffff`。原图底边有一圈明显的近阴影，候选图更均匀，下方远处的阴影更短，(701,650) 处为 `#c4c6c8` → `#cecfd2`。
   - **Impact**: 二维码框和票面文字都更靠近外缘，整张票更紧凑，白底与遮罩的分界更明显。

### Low
1. **[Top navigation] 导航图标更细，文字和搜索图标偏左** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event-detail/top-nav.tsx:17`, `src/features/event-detail/top-nav.tsx:36`, `src/features/event-detail/top-nav.tsx:59`)
   - **Evidence**: 星标及导航图文颜色偏深，菜单文字约为 `#a0a0a3` → `#85878e`。票根图标 15×13 → 13×10，日历 15×15 → 13×12.5，指南针线条更细，铃铛底部改为分离的小弧线。三个菜单文字、Create Event 和搜索图标均左移约 3。
   - **Impact**: 顶栏对比度略高，菜单文字更贴近图标。

2. **[Event cover] 红色光晕下方变淡、上方略浓** (`compare/s1-left-column-top.png`, `compare/overview-screen-1-event-detail.png`, `src/features/event-detail/event-cover.tsx:18`)
   - **Evidence**: 封面同为 330×330，圆角轮廓一致。底边下方 (450,402) 为 `#f1cace` → `#f1e1e5`，左侧 (280,245) 为 `#f2dfe3` → `#f1e5e9`，上方 (450,60) 为 `#f3e9ec` → `#f1e3e7`。
   - **Impact**: 原图下缘的红光更集中，候选图四周的光晕更均匀。

3. **[Presented by] 社区信息上移，订阅图标轮廓不同** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event-detail/community-sidebar.tsx:26`, `src/features/event-detail/community-sidebar.tsx:66`, `src/features/event-detail/subscribe-button.tsx:58`)
   - **Evidence**: 标志、微标签、社区名和订阅按钮整体上移约 3，标志多了细边。社区名宽 127 → 124，箭头左移 3。订阅图标由侧脸勾线变成圆头正面人像加勾。介绍仍为三行，首行上移 3、末行上移 5，末行到地球图标的空隙约 16 → 20。地球线条更细，约为 `#9ea0a2` → `#8a8f97`。
   - **Impact**: 社区信息更贴近封面，介绍排得更紧，网站图标与文字离得更远。

4. **[Hosted By] 分隔线下移，姓名与头像间距增大** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/community-sidebar.tsx:83`, `src/features/event-detail/community-sidebar.tsx:98`, `src/features/event-detail/community-sidebar.tsx:124`)
   - **Evidence**: 标题下移 3.5，分隔线 y=617.5 → 623，线到首张头像的间距 16 → 12。头像行距 38 → 36，姓名距头像 8 → 10，两行姓名宽分别为 110 → 105.5、75.5 → 71。X 图标高 13 → 10，颜色约为 `#9c9fa0` → `#8a8f97`。
   - **Impact**: 主持人列表更紧，姓名和社交图标略小。

5. **[Going] 参加者摘要更窄、更细** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/community-sidebar.tsx:139`, `src/features/event-detail/community-sidebar.tsx:162`)
   - **Evidence**: 标题和摘要笔画略细。摘要从同一横坐标起排，宽 223 → 213.5，颜色约为 `#64676a` → `#5c6168`。头像堆叠和分隔线基本一致。
   - **Impact**: 头像下的文字视觉分量略轻，行尾多出约 10 的空白。

6. **[Utility links] 两条链接颜色更深、行距略大** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/host-action-dialogs.tsx:63`, `src/features/event-detail/host-action-dialogs.tsx:174`)
   - **Evidence**: 链接约为 `#9ea0a2` → `#7e838a`，两行宽度分别为 111 → 107.5、83.5 → 81.5，行首顶部间距约 28 → 30。
   - **Impact**: 两条辅助链接比原图更显眼。

7. **[Featured badge] 徽章更宽，两端更圆** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:22`)
   - **Evidence**: 底色同为 `#eceef0`，右缘 x=845.5 → 852，端部圆角约 8 → 13.5。小图标边角也更圆。Featured in 约为 `#9a9d9e` → `#787d85`，地区名右移 2.5，箭头右移 4。
   - **Impact**: 徽章更像胶囊，前缀与地区名之间的明暗差距缩小。

8. **[Event title] 首行更宽，两行靠得更近** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:36`)
   - **Evidence**: 换行位置一致，首行墨迹宽 415 → 424.5，第二行 161.5 → 164.5。首行顶部 y=114 → 118.5，两行墨迹间的空隙约 12.5 → 7。字色约为 `#0d1418` → `#131517`。
   - **Impact**: 标题与徽章距离略大，两行标题在竖向上更紧。

9. **[Schedule & venue rows] 图块偏白，定位针缩小** (`compare/s1-right-column-title.png`, `src/features/event-detail/event-header.tsx:44`, `src/features/event-detail/event-header.tsx:67`)
   - **Evidence**: 两块底色 `#f3f5f7` → `#f8f9fa`，圆角约 8 → 10。日期数字更深，时间行宽 173.5 → 170.5。定位针墨迹 17×19 → 14×17，线条更细。地点行下移约 2，外链箭头下移 4，约为 `#abafb0` → `#8a8f97`。
   - **Impact**: 图块从背景中略微凸显，定位针的视觉分量减轻，外链箭头位置偏低。

10. **[About Event] 正文和小标题笔画更细，小标题下留白增多** (`compare/s1-right-column-about.png`, `src/features/event-detail/about-event.tsx:10`, `src/features/event-detail/about-event.tsx:20`, `src/features/event-detail/about-event.tsx:26`, `src/features/event-detail/about-event.tsx:38`)
   - **Evidence**: 扣除上方卡片底边的位移，栏目标题离卡片约近 2.5。栏目标题宽 79.5 → 75，第二段首行 448 → 440，粗体小标题 355 → 339。小标题到下一行的墨迹间距 9 → 13.5。链接约为 `#6a6f74` → `#5c6168`，下划线约为 `#e3e5e6` → `#c4c7cc`，可见换行一致。
   - **Impact**: 正文显得更轻，小标题与下一行分得更开，链接下划线更醒目。

11. **[Backdrop] 遮罩下的封面偏粉红** (`compare/overview-screen-2-ticket-modal.png`, `src/features/event-detail/ticket-modal.tsx:51`)
   - **Evidence**: 打开弹窗前，封面 (310,120) 为 `#d9132d` → `#d9132e`，打开后为 `#b58285` → `#c57a86`。空白处 (100,350) 为 `#ced0d1` → `#ced0d3`。两图背景文字和封面边缘都清晰。
   - **Impact**: 候选图保留了更多红色，弹窗后面的封面更抢眼。

12. **[QR frame] 虚线变细，框内留白增大** (`compare/s2-modal.png`, `src/features/event-detail/ticket-modal.tsx:55`)
   - **Evidence**: 虚线框 284×276 → 296×282，圆角约 16 → 12。线宽 2 → 1，单段长 4 → 3，颜色约为 `#e7e7e7` → `#d8d9dd`。从边框内缘到码图，左右留白 40 → 47，上下 36 → 40。码图上移 4，同为 200×200，对齐后二值图案完全一致，深色块由近黑 `#131517` 变为纯黑。
   - **Impact**: 二维码周围空白更多，边框更细密，码图对比度更高。

13. **[Ticket details] 分隔点更密，邮箱多露出一个字母** (`compare/s2-modal.png`, `src/features/event-detail/ticket-modal.tsx:65`, `src/features/event-detail/ticket-modal.tsx:74`)
   - **Evidence**: 码框底边到标题墨迹的间距约 22.5 → 18.5。分隔线点径和点距分别为 2 → 1、4 → 2，颜色约为 `#e4e4e4` → `#d4d5d9`。Name 和 Email 标签由近黑 `#111211` 变为 `#2c3035`，两列起点间距 146 → 148。邮箱可见宽度 133.5 → 141.5，截断处从 `mobbi…` 变为 `mobbin…`。
   - **Impact**: 标题更贴近码框，分隔线接近细实线，邮箱截断得稍晚。

COUNTS: H=0 M=2 L=13
