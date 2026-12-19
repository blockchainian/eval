## Coverage
- 逐项对比了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并核对了 `compare/` 的两张总览和八张局部图，覆盖全部 16 个组件。
- 原图均为 3024×1890，以下尺寸和坐标都按 CSS px 计，先写参考图，再写候选图。量了边界、行宽、字距、图标、虚线和阴影，抽样比对了底色和文字深色部分。文字颜色为近似值。
- 两图画布均为 `#f3f5f7`，内容居中，宽 928。两栏从 y=68 开始，宽 330 和 566，间隔 32。报名卡均位于 (654, 362)，大小 566×300。弹窗均从 (586, 142) 开始，宽 340。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航和时钟与创建入口一样深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/event.css:18`, `src/features/event/navigation.tsx:19`)
   - **Evidence**: 星标、三个导航项、时钟、搜索和铃铛从约 `#a1a3a5` 变为 `#61666b`，与 Create Event 同色。星标尖端更圆，票形图标高从 13.5 缩到 11，日历多了一条横线，指南针指针更细长，铃舌与钟身分开。Create Event 起点左移 2。
   - **Impact**: 整行导航都很醒目，创建入口原有的深浅对比消失。
2. **[Presented by] 社区介绍换行提前，左栏下半段下移** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event/event.css:153`, `src/features/event/community.tsx:11`)
   - **Evidence**: 前两行末尾从 “Join us” 和 “make” 变成 “Join” 和 “and”，末行宽从 77 增至 118.5。介绍首行从 y=478.5 移至 481.5，直到底部链接都低约 3–4。小标签短约 2.5，社区名低约 2.5，右箭头右移 3、下移 4，颜色从约 `#a3a1a4` 变为 `#131517`。地球图标从约 `#9ea1a3` 变为 `#61666b`，订阅图标改成分开的圆头和双肩。红色标志四角多出深红色块，左上角 (296, 429) 对应点从 `#d91530` 变为 `#cd0a21`。
   - **Impact**: 简介三行的长短和阅读节奏变了，右箭头和网站入口更突出。
3. **[Registration card] 倒计时偏棕，底栏失去浅灰层次** (`compare/s1-right-column-card.png`, `src/features/event/event.css:99`, `src/features/event/registration.tsx:37`, `src/features/event/ticket-pass.tsx:13`)
   - **Evidence**: 倒计时数字从亮橙约 `#e8753c` 变为棕橙 `#a5460c`。底栏两行字和箭头从约 `#a0a2a4` 变为 `#61666b`，分隔线从 `#ebebed` 变为 `#e6e6e8`。You're In 更粗，字面宽从 84.5 增至 86.5。日历图标多了日期点，扫码框换成二维码，钱包多了深色描边，邀请箭头从 13×11.5 的空心弧形变为 11×8 的折线。取消提示宽从 459.5 增至 464.5，下划线从 `#e5e5e7` 加深到 `#cdd0d4`。
   - **Impact**: 倒计时的亮色减弱，准备事项和确认信息同样醒目，几个操作按钮的图形也不同。
4. **[About Event] 正文行宽增加，末段提前折行** (`compare/s1-right-column-about.png`, `src/features/event/event.css:130`, `src/features/event/event.css:150`)
   - **Evidence**: “We have…” 一行从 448 增至 459，演讲者介绍首行从 544 增至 556.5。末段首行原本能放下 “demonstration,”，候选图在 “exciting” 后换行。粗体小标题略重，链接从约 `#6a7076` 变为 `#5e666e`，下划线从约 `#e3e5e6` 变为 `#cdd0d4`。
   - **Impact**: 视口底部少显示一个完整单词，行内链接更显眼。

### Low
1. **[Event cover] 红色光晕更窄更淡** (`compare/s1-left-column-top.png`, `src/app/page.tsx:23`)
   - **Evidence**: 封面均为 330×330。沿 y=225 向左量至绿色通道恢复到 240，光晕从约 34 缩到 25.5。下缘外 (450, 415) 从 `#f2d6d8` 变为 `#f0dce1`。
   - **Impact**: 封面两侧及下方的红色映光更弱。
2. **[Hosted By] X 图标偏右且更深** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:25`, `src/features/event/event.css:162`)
   - **Evidence**: X 左缘从 x=608 移至 611，颜色从约 `#9ea0a2` 变为 `#61666b`。首位主持人姓名宽从 110 增至 112.5，分隔线从 `#e5e7e9` 变为 `#e1e3e5`。
   - **Impact**: X 更贴近右边界，和姓名之间的明暗差距缩小。
3. **[Going] 摘要文字略宽，末张头像背景更清晰** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:29`, `src/features/event/event.css:163`)
   - **Evidence**: 摘要同从 x=293 起，宽从 223 增至 227。头像仍为六张，最右头像背后的绿叶从模糊色块变成可辨认的叶片，分隔线从 `#e5e7e9` 变为 `#e1e3e5`。
   - **Impact**: 摘要末尾稍向右伸，头像叠放区右端的纹理更突出。
4. **[Utility links] 两条辅助链接偏深** (`compare/s1-left-column-bottom.png`, `src/features/event/event.css:166`)
   - **Evidence**: Contact the Host 和 Report Event 从约 `#9fa2a4` 变为 `#61666b`，与上方人数摘要同色。
   - **Impact**: 两条链接不再比摘要淡。
5. **[Featured badge] 前缀和箭头偏深，内容靠右** (`compare/s1-right-column-title.png`, `src/features/event/event.css:42`)
   - **Evidence**: Featured in 和箭头从约 `#9c9e9f` 变为 `#585e63`。图标左缘从 x=659 移至 661，地区名和箭头也右移约 2，胶囊右缘从约 846 延至 848。
   - **Impact**: Singapore 与前缀的明暗对比减弱。
6. **[Event title] 标题笔画更粗，首行后半段左移** (`compare/s1-right-column-title.png`, `src/features/event/event.css:56`)
   - **Evidence**: 同样在 Meetup 前换行。November 起点从 x=852.5 移至 849.5。第二行 M 的字面宽从 35 增至 37.5，主色从约 `#0e1419` 变为 `#131517`。
   - **Impact**: 两行标题看起来更厚实，第一行后半段更靠近 SG。
7. **[Schedule & venue rows] 定位针变窄，外链箭头加深** (`compare/s1-right-column-title.png`, `src/app/page.tsx:31`, `src/features/event/event.css:68`)
   - **Evidence**: 定位针宽从 17 缩至 15，中心孔更大。外链箭头从约 `#acb0b1` 变为与场地名相同的 `#131517`。日期文字右缘从 x=901.5 延至 903.5，时间右缘从 884.5 缩至 882。
   - **Impact**: 外链箭头更抢眼，定位针外轮廓更细长。
8. **[Backdrop] 遮罩下的红色更浓** (`compare/overview-screen-2-ticket-modal.png`, `src/features/event/event.css:169`)
   - **Evidence**: 页面空白处从 `#ced0d1` 变为 `#cccecf`。两张未遮罩封面在 (450, 80) 都是 `#d9132d`，加遮罩后分别为 `#b58285` 和 `#af747d`。两图背景文字边界仍清晰。
   - **Impact**: 弹窗背后的封面更暗、更偏红。
9. **[Modal container] 底部阴影更短** (`compare/s2-modal.png`, `compare/overview-screen-2-ticket-modal.png`, `src/features/event/event.css:170`)
   - **Evidence**: 底边内侧 (695, 573) 从 `#efefef` 变为 `#f8f8f8`。下方 (752, 610) 从 `#bbbdbf` 变为 `#cacbcc`，到 (752, 630) 参考图仍为 `#c1c3c4`，候选图已恢复到背景卡片色 `#cecfd0`。
   - **Impact**: 弹窗下缘更平，投影淡得更快。
10. **[QR frame] 虚线更稀，码面黑白对比更强** (`compare/s2-modal.png`, `src/features/event/event.css:180`, `src/features/event/ticket-pass.tsx:16`)
   - **Evidence**: 边框均为 284×276，线宽 2。上边每段从约 4 的实线加 2 的间隔变为 6 的实线加 4 的间隔。二维码均为 200×200，二值图案逐点一致，深浅区域中位色从 `#131517` 和 `#f9fafa` 变为 `#000000` 和 `#ffffff`。
   - **Impact**: 外框短划数量减少，码面出现更明显的白色方底。
11. **[Ticket details] 邮箱少显示一个字符** (`compare/s2-modal.png`, `src/features/event/event.css:188`, `src/features/event/ticket-pass.tsx:18`)
   - **Evidence**: 邮箱省略号前的末尾从 “mobbi” 变为 “mobb”。姓名字面宽从 77.5 增至 80。票面标题笔画略粗，分隔线从浅灰圆点变为边缘分明的方点，间距均为 4。
   - **Impact**: 同样宽的两列里，姓名略宽，邮箱更早截断。

COUNTS: H=0 M=4 L=11
