## Coverage
- 对比了 `reference/` 和 `rendered/` 的两张全屏图，以及 `compare/` 下全部 10 张对比图。另外在 `.scratch/` 里按原始像素裁剪放大了品牌标、订阅按钮、主办人行、日程行、按钮行、卡片顶部和卡片底部行。
- 用 Pillow 量了这些数据，单位都是 CSS px：画布色；两栏左右边界；每个文字行和图标的包围盒与最深色值；分隔线位置和颜色；封面边界和四周光晕的逐点颜色；卡片、胶囊、按钮的边界和填充色；弹窗边界和圆角轮廓；QR 虚线框和 QR 尺寸；点线分隔位置；遮罩下的取样色；文字横向笔画的中位宽度。
- 三个组件没有可报告的差异：
  - Page layout：画布同为 `rgb(243,245,247)`，左栏 x 292–622，右栏 x 654–1220，封面顶 y 68，两边一致。
  - Going：标题、分隔线、头像、摘要之间的间距两边一致，只有随上方带来的 3 px 位移。
  - QR frame：虚线框相对弹窗左上角都在 28–312 px，QR 宽 198 对 200 px。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航整体偏深，品牌标下沉** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/site-header.tsx:17`)
   - **Evidence**: 参考图里 Events、Calendars、Discover 的图标和文字、时钟、搜索、铃铛都是浅灰 `rgb(152,154,156)`，只有 Create Event 是深灰 `rgb(88,90,92)`。候选图全部是同一个 `rgb(98,103,106)`，Create Event 的强调层级没了。品牌标在参考图里是 y 16.5–35.5 的浅灰细四角星 `rgb(152,154,156)`；候选图是 y 24–41.5 的 ✦ 字形，颜色 `rgb(98,103,106)`，笔画更胖，中心比导航文字中线低约 7 px，见 `site-header.tsx:18`。时钟和 Create Event 各左移 3 px。
   - **Impact**: 顶栏从一条很淡的辅助栏变成明显的深灰栏，Create Event 不再突出，左上角品牌标看起来掉在导航行下面。

2. **[Registration card] 强调色、钱包图标和底部行的层级不对** (`compare/s1-right-column-card.png`, `src/features/event/registration-card.tsx:26`, `src/features/event/ticket-dialog.tsx:16`, `src/features/event/reminder-dialog.tsx:42`)
   - **Evidence**:
     - 倒计时时间：参考是亮橙 `rgb(233,109,35)`，候选是深锈色 `rgb(164,75,20)`，来自 `src/app/globals.css:13`。
     - 钱包按钮图标：参考是 14×7 px 的彩色卡包图标，候选只有 6×5 px 的深色小块。
     - 底部 Get Ready for the Event 行：参考的标题、摘要、右箭头都是浅灰 `rgb(151,153,155)`，候选都是 `rgb(98,103,106)`。
     - 图标字形：QR 按钮参考是圆角点阵图形，候选是带扫描角的 QR 图标；Invite a Friend 参考是 13×11.5 px 的分享箭头轮廓，候选是 12×8.5 px 的细线转发箭头。
     - 标题 You're In：候选用直撇号，宽 89 对 84.5 px，横向笔画 3.5 对 3 px。确认文案候选约 15px，参考约 16px，行宽 510.5 对 519.5 px。
     - 间距：标题到确认文案 32.5 对 29.5 px，按钮行距卡片顶 143 对 141 px，按钮宽 154 和 140 对 149 和 135 px，卡片高 303.5 对 302 px。卡片表面、边框、圆角、分隔线一致。
   - **Impact**: 倒计时不再是醒目的橙色，钱包按钮看起来像图标没加载好，本该弱化的底部行变得和正文一样重。

3. **[About Event] 正文换行不同，小标题过粗** (`compare/s1-right-column-about.png`, `src/features/event/event-about.tsx:11`)
   - **Evidence**:
     - 行距两边都是 24 px，但候选字宽更大：We have an exciting talk… 一行宽 469.5 对 448.5 px，多 4.7%。结果换行变了：参考第一行止于 The One Person，候选止于 The One；参考 Join us at … for an exciting demonstration, 一行放下，候选在 exciting 后折行。
     - 小标题 Build and deploy a Rails 8 app in under 30 mins 的横向笔画中位宽 3.5 对 2.5 px，明显更黑。源码在 `font-semibold` 的 `h3` 里又套了 `strong`，见 `event-about.tsx:22`。
     - 同样的字宽偏大在全页 14–16px 文字上都有，幅度 2–5%，也造成 Presented by 描述换行不同和弹窗邮箱提前截断，这个根因只在这里记一次。
   - **Impact**: 正文段落每行断在不同的词上，可见范围内少显示一行内容；小标题比参考重一档，抢了正文的注意力。

### Low
1. **[Event cover] 光晕范围偏小** (`compare/s1-left-column-top.png`, `src/app/page.tsx:29`)
   - **Evidence**: 封面尺寸、位置、圆角一致，都是 x 292–622、y 68–398。封面下方 28 px 处参考是 `rgb(243,224,229)`，候选是 `rgb(241,231,234)`；36 px 处是 `rgb(243,231,235)` 对 `rgb(242,238,241)`。参考的粉色到约 60 px 才退回画布色，候选约 45 px。封面上方 3 px 处是 `rgb(242,230,232)` 对 `rgb(242,234,237)`。
   - **Impact**: 封面周围的红色光晕略窄略淡，并排看才看得出。

2. **[Presented by] 图标颜色和订阅图标字形不同** (`compare/s1-left-column-top.png`, `src/features/event/attendee-community.tsx:15`, `src/features/event/subscription-toggle.tsx:34`)
   - **Evidence**: 社区名后的箭头参考是 `rgb(159,156,157)`，候选是 `rgb(98,103,106)`。网站地球图标参考是 `rgb(152,154,156)`，候选是 `rgb(97,102,105)`，见 `attendee-community.tsx:20`。订阅按钮里参考是 13×14 px 的单线人像加勾，候选是 15×13 px 的另一种人像加勾图标。描述段落顶部 y 481 对 478，到地球图标的间距 13 对 15.5 px。描述换行不同属于 About Event 里记的字宽问题。logo、Presented by 小字、社区名位置一致。
   - **Impact**: 箭头和地球图标比参考深一档，订阅图标轮廓不同，描述下移 3 px。

3. **[Hosted By] 主办人行距偏紧，X 图标偏深** (`compare/s1-left-column-bottom.png`, `src/features/event/attendee-community.tsx:27`)
   - **Evidence**: 两行头像顶部是 638 和 672，参考是 633.5 和 672.5，行距 34 对 39 px。X 图标参考是 13×13 px 的浅灰 `rgb(153,155,157)`，和该行垂直居中；候选是 12×11.5 px 的 `rgb(98,103,106)`，中心比行中线低约 2.5 px，见 `attendee-community.tsx:33`。标题、分隔线、头像尺寸一致。
   - **Impact**: 两位主办人挨得更近，X 链接更显眼且略微偏下。

4. **[Utility links] 链接颜色偏深** (`compare/s1-left-column-bottom.png`, `src/features/event/attendee-community.tsx:52`)
   - **Evidence**: Contact the Host 和 Report Event 在参考里是浅灰 `rgb(151,153,155)`，候选是 `rgb(98,103,106)`。Report Event 顶部 y 879.5 对 876，两行间距 32 对 28.5 px。
   - **Impact**: 两个本该最弱的链接变得和上面的摘要文字一样重，间距略松。

5. **[Featured badge] 胶囊偏大，标签偏深** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:8`)
   - **Evidence**: 胶囊右边界 x 861 对 846，宽了约 15 px。Singapore 宽 68 对 62 px，字号约 14 对 13 px。Featured in 参考是 `rgb(145,147,149)`，候选是 `rgb(98,103,106)`；右箭头参考是 `rgb(150,152,153)`，候选是 `rgb(98,103,106)`。胶囊填充色、高度、图标一致。
   - **Impact**: 徽章比参考长一截，浅色标签和箭头变深。

6. **[Event title] 标题略大略粗** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:14`)
   - **Evidence**: 首行字形高 45.5 对 43.5 px，宽 425 对 416 px，横向笔画中位宽 7.5 对 6.5 px。首行顶部 y 116.5 对 114。换行和行距一致。
   - **Impact**: 标题比参考重一点、低 2.5 px，并排才看得出。

7. **[Schedule & venue rows] 行距略大，外链箭头偏深** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:29`)
   - **Evidence**: 日期行和地点行主文字顶部是 243 和 303，参考是 240 和 298，行距 60 对 58 px。ARC 380 后的箭头参考是 8 px 的浅灰 `rgb(166,170,171)`，候选是 7 px 的 `rgb(97,102,105)`，见 `event-heading.tsx:32`。两个图块的尺寸、边框、图标一致。
   - **Impact**: 地点行比参考低约 5 px，箭头更显眼。

8. **[Backdrop] 遮罩下的内容压得更暗** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 画布处两边一致，`rgb(206,208,209)` 对 `rgb(206,207,209)`。封面红色参考是 `rgb(181,130,133)`，候选是 `rgb(165,114,122)`。遮罩下的深色标题文字参考约 `rgb(110,112,114)`，候选约 `rgb(98,100,103)`。
   - **Impact**: 弹窗后面的封面和文字比参考深、艳一些，浅色区域看不出差别。

9. **[Modal container] 弹窗略高，表面不透底** (`compare/s2-modal.png`, `src/features/event/ticket-dialog.tsx:19`)
   - **Evidence**: 左右边界都是 x 586–926，左上圆角轮廓逐行相差不到 1 px。纵向是 y 140.5–578 对 142–574.5，高 437.5 对 432.5 px。参考表面是 `rgb(246,246,246)` 到 `rgb(249,249,249)`，压在封面上的左侧一条透出淡粉 `rgb(246,239,239)`；候选是纯色 `rgb(247,247,247)`。没有多余的标题栏或关闭按钮。
   - **Impact**: 弹窗比参考高 5 px，少了盖在封面上那一点半透明的粉色。

10. **[Ticket details] 标签和值的间距偏大，邮箱截断更早** (`compare/s2-modal.png`, `src/features/event/ticket-dialog.tsx:31`)
   - **Evidence**: Name 和 Email 标签到值的间距 13 对 10 px，值行距弹窗顶 403.5 对 398 px。点线分隔距弹窗顶 361.5 对 359 px。标题横向笔画 3 对 2.5 px，略粗。邮箱显示为 alexsmith.mob… ，参考是 alexsmith.mobbi… ，值宽 127.5 对 133.5 px。标题位置、两列起点一致。
   - **Impact**: 姓名和邮箱比参考低约 4 px，邮箱少显示两个字符。

COUNTS: H=0 M=3 L=10
