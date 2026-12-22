## Coverage
- 逐一对照了 `reference/` 和 `rendered/` 中的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并检查了 `compare/` 的两张总览和八张局部图，覆盖全部 16 个组件。
- 以下均按参考图 → 候选图排列。用 3024×1890 原图量边界、间距、字形外接框和虚线周期，除以 2 得到 CSS px。坐标从视口左上角算起。颜色取自实色区或笔画内部，均为近似值。
- 两图画布均为 `#f3f5f7`，内容居中，左右栏宽 330 和 566，栏间距 32，均从 y=68 开始。未发现独立的页面布局偏差。

## Findings

### High
None.

### Medium
1. **[Modal container] 票券下方多了圆形关闭按钮** (`compare/s2-modal.png`, `src/features/registration/components/ticket-qr-dialog.tsx:37`, `src/features/registration/components/ticket-qr-dialog.tsx:68`)
   - **Evidence**: 两张票券均从 (586, 142) 开始，宽 340。参考图下方只有阴影，候选图在中心 (756, 607) 多了直径 44 的白底 × 按钮。票面左侧 (602, 307) 从微粉的 `#f7f0f0` 变为均匀的 `#f8f8f8`。下方阴影收得更快，(685, 618) 从 `#bfc1c2` 变为 `#ced0d2`。
   - **Impact**: 白色按钮突出在票券外，挡住背景中的部分准备提示，票底的投影也更短。
2. **[About Event] 正文变宽，末段提前换行** (`compare/s1-right-column-about.png`, `src/features/event/components/event-about.tsx:13`, `src/features/event/components/event-about.tsx:45`)
   - **Evidence**: 相同栏宽下，末段首行从以 **demonstration,** 结束变成以 **exciting** 结束，行末从 x=1215.5 退到 1107.5。**We have…** 一行宽 448 → 453，粗体小标题宽 355 → 348.5，笔画略细。链接从 `#696e74` 变为 `#5c6168`，下划线从约 `#e3e5e6` 加深到 `#c2c4c5`。
   - **Impact**: 视口底部少显示一个完整单词，行尾多出约 108 的空白，链接下划线更显眼。
3. **[Registration card] 倒计时和准备提示的强调方式变了** (`compare/s1-right-column-card.png`, `src/features/registration/components/registration-card.tsx:23`, `src/features/registration/components/confirmed-registration.tsx:31`, `src/features/registration/components/reminder-channel-dialog.tsx:61`)
   - **Evidence**: 倒计时由亮橙 `#f67534` 变为暗橙 `#b04a0c`，胶囊向左多伸约 3。底部两行和箭头由浅灰约 `#9da0a1` 变成 `#666b72`，文字向右缩进 2，分隔线宽约 532 → 528。卡片圆角约 12 → 16，高 300 → 304。**You’re In** 宽 84.5 → 89.5，下移 2，确认行及以下内容下移约 4，卡底 y=662 → 667。日历图标棱角更直，二维码图标换成扫描框，钱包多了深色描边，邀请箭头由弧形空心箭头变成直角折线。取消提示末端向左收了 10，下划线从 `#e7e6e9` 加深到 `#c6c6c8`。
   - **Impact**: 倒计时不如原图鲜亮，准备提示接近正文的醒目程度。卡片变高，连带下方介绍区下移约 5。
4. **[Top navigation] 原本淡灰的导航与主操作几乎同色** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/components/site-header.tsx:25`, `src/app/globals.css:11`)
   - **Evidence**: 星标、三项导航、时钟、搜索和铃铛从约 `#9ea0a2` 加深到 `#666b72`，接近 **Create Event** 的 `#5c6168`。星标中心从 x=26 移到 28，票形图标高 14 → 11，日历外框更方，铃舌与铃身分开。**Discover** 和搜索图标分别左移约 2 和 3。
   - **Impact**: 整排导航更抢眼，**Create Event** 与周围项目的明暗层次减弱。
5. **[Featured badge] 徽标文字变宽，右箭头外移** (`compare/s1-right-column-title.png`, `src/features/event/components/event-heading.tsx:17`)
   - **Evidence**: 色块宽约 192.5 → 202，图标仍为 18×18。**Featured in** 宽 66.5 → 69.5，**Singapore** 宽 62 → 65，箭头左缘 x=829 → 839.5。前缀和箭头由约 `#979b9c` 加深到 `#666b72`，底色从 `#eceef0` 变为 `#eeeff1`。
   - **Impact**: 徽标向右多占约 10，前缀与地区名之间的对比减弱。

### Low
1. **[Event cover] 封面上缘和侧边的红晕更深** (`compare/s1-left-column-top.png`, `src/features/event/components/event-cover.tsx:15`)
   - **Evidence**: 封面均为 330×330。上沿外 (450, 64) 从 `#f4e6e8` 变为 `#f1dfe3`，左侧 (288, 280) 从 `#f2d6d8` 变为 `#eed1d7`，底边外 (450, 400) 从 `#efc8ca` 变为 `#edc3ca`。
   - **Impact**: 封面周围的粉色更浓，略偏紫。
2. **[Presented by] 小标签更宽，订阅图标轮廓不同** (`compare/s1-left-column-top.png`, `src/features/community/components/community-summary.tsx:29`, `src/features/community/components/subscription-toggle.tsx:52`)
   - **Evidence**: **Presented by** 宽 73.5 → 76.5，社区名右箭头右移 2.5。订阅图标从侧面人像变为圆头正面人像，宽 13 → 15。介绍首行宽 328 → 324，网站图标从 `#9c9e9f` 变为 `#656b71`。
   - **Impact**: 小标签和两个操作图标更醒目，介绍的三行换行位置相同。
3. **[Hosted By] X 图标更宽更深** (`compare/s1-left-column-bottom.png`, `src/features/event/components/event-hosts.tsx:28`, `src/features/event/components/event-hosts.tsx:49`)
   - **Evidence**: X 宽 12 → 14，颜色从 `#9c9e9f` 变为 `#666b72`。标题宽 67 → 65，分隔线从 `#e5e7e9` 变为 `#e1e3e5`，两个人名的笔画略细。
   - **Impact**: 第二行右端的社交图标比原图突出。
4. **[Going] 头像裁切和摘要字宽略有不同** (`compare/s1-left-column-bottom.png`, `src/features/event/components/event-attendees.tsx:14`, `src/features/event/components/event-attendees.tsx:28`)
   - **Evidence**: 六张头像中，第三张和末张露出的绿色背景更多，第五张紫色头像露出的文字更少。标题宽 58 → 56，摘要宽 223.5 → 220.5，文字由约 `#646667` 变为 `#5c6168`，分隔线由 `#e5e7e9` 变为 `#e1e3e5`。
   - **Impact**: 头像叠放时露出的细节不同，摘要略紧。
5. **[Utility links] 两个辅助链接颜色偏深** (`compare/s1-left-column-bottom.png`, `src/features/event/components/contact-host-dialog.tsx:20`, `src/features/event/components/report-event-dialog.tsx:20`)
   - **Evidence**: 两行从约 `#9ba0a0` 变为 `#666b72`。**Contact the Host** 宽 111.5 → 108，**Report Event** 宽 83.5 → 81.5，整组下移约 2。
   - **Impact**: 辅助链接与上方参会摘要的视觉分量更接近。
6. **[Event title] 两行标题的下伸笔画更长** (`compare/s1-right-column-title.png`, `src/features/event/components/event-heading.tsx:34`)
   - **Evidence**: 换行点相同。按深色笔画边界量，**Ruby** 的 y 和 **Meetup** 的 p 下缘分别从 y=157、212 延至 160、215。**November** 宽约 219.5 → 223，字色由偏蓝黑的 `#0c1216` 变成 `#131416`。
   - **Impact**: 两行字看起来略高，第二行下方的留白稍少。
7. **[Schedule & venue rows] 日期框更深，定位针更窄** (`compare/s1-right-column-title.png`, `src/features/event/components/event-heading.tsx:43`, `src/features/event/components/event-heading.tsx:66`)
   - **Evidence**: 月份宽 17.5 → 20，月份底色从 `#e7e9eb` 变为 `#e0e1e3`，框线从 `#e6e8ea` 变为 `#dadcdd`。时间行宽 173.5 → 171。定位针宽 17 → 15，地点主行下移约 2，外链箭头从 `#abadae` 加深到 `#666a71`。
   - **Impact**: 日期框和外链箭头更显眼，定位针轮廓更细长。
8. **[Backdrop] 遮罩下的封面偏红** (`compare/overview-screen-2-ticket-modal.png`, `src/app/globals.css:8`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白处 (100, 220) 为 `#ced0d1` → `#cdd0d2`。封面左侧纯色区在第一屏为 `#d9132d` → `#d9122e`，加遮罩后为 `#b58285` → `#c47a85`。
   - **Impact**: 弹窗后方的红色更鲜明，原图更灰。
9. **[QR frame] 虚线更疏，码块更黑** (`compare/s2-modal.png`, `src/features/registration/components/ticket-qr-dialog.tsx:40`)
   - **Evidence**: 沿框顶边测得，线段与间隔从约 4 和 2 变成 6 和 4。码块中位色从 `#131517` 变为 `#000000`。外框均为 284×276，二维码均为 200×200，左右各留 42，上下各留 38，图案相同。
   - **Impact**: 围框从密短线变成长虚线，二维码对比更强。
10. **[Ticket details] 票面文字稍细，分隔点更方** (`compare/s2-modal.png`, `src/features/registration/components/ticket-qr-dialog.tsx:50`, `src/features/registration/components/ticket-qr-dialog.tsx:53`)
   - **Evidence**: 标题和姓名、邮箱两列的笔画略细，尤其是两项值。分隔线仍约每 4 一个点，原图的圆点变成约 2×2 的方点。两列起点和邮箱省略位置一致。
   - **Impact**: 姓名和邮箱的强调略弱，分隔线轮廓更硬。

COUNTS: H=0 M=5 L=10
