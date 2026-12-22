## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全屏图，并逐张看过 `compare/` 下的 10 张对比图：`overview-screen-1`、`overview-screen-2`、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 在原图上测量，数值均为 CSS px：
  - 画布底色、两栏的左右边界、封面外框与圆角、封面光晕取样。
  - 导航、左栏、右栏每一行文字和图标的外框与最深像素颜色。
  - 徽标胶囊、日期与地点方块、报名卡片、倒计时胶囊、操作按钮的边界与填充色。
  - 弹窗外框、四角圆角、下方阴影衰减、遮罩在画布、封面、深色文字上的合成色。
  - 二维码外框、虚线节距、二维码黑白模块颜色、票面文字行位置与分隔线。
- 16 个组件全部核对。Page layout、Event cover、Presented by、Hosted By、Going、Utility links、Featured badge、Event title、Schedule & venue rows、Ticket details 的自身差异都在 2 px 以内；其中的灰色偏深统一记在第 1 条。

## Findings

### High
None.

### Medium
1. **[Top navigation] 三级灰整体偏深，弱化层级消失** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/app/globals.css:11`)
   - **Evidence**: 参考图的弱化灰约为 `#999b9d`，候选统一渲染为 `#686c71`，来源是 `--text-tertiary` 这一个变量。导航内受影响的有品牌星标、Events / Calendars / Discover 的文字和图标、时钟、搜索和铃铛图标。参考图里时钟 `#989a9c` 明显浅于 Create Event `#585a5c`，候选里两者是 `#686c71` 和 `#5c6064`，几乎同色。同一变量还连带改深了这些位置：Presented by 的箭头和网站地球图标、Hosted By 的 X 图标、Contact the Host 和 Report Event、Featured in 文字与箭头，参考为 `#919395`、地点行的外链箭头，参考为 `#a6aaab`、报名卡片底部 Get Ready for the Event 整行，参考为 `#97999b`。导航自身另有两处小差异：时钟文字宽 112 px 变成 109 px，起点右移 4.5 px；Calendars 图标换成了带表头横线的方角样式。
   - **Impact**: 导航、工具链接和卡片底部提示行本应退到背景里，现在和正文次级文字一样醒目，不用并排对比就能看出整页灰度层级变平。

### Low
1. **[Registration card] 倒计时胶囊偏矮、强调色偏暗，钱包图标样式不同** (`compare/s1-right-column-card.png`, `src/features/registration/components/registration-card.tsx:29`, `src/features/registration/components/confirmed-registration.tsx:42`)
   - **Evidence**: 倒计时胶囊参考为 133.5 × 28 px，候选为 131 × 25 px。倒计时数字参考为亮橙 `#e37b45`，候选为 `#b84e0f`。钱包图标参考是无描边的浅色扁平图标，候选带深色 `#1e2328` 描边且条纹颜色更饱和。Invite a Friend 按钮宽 135 px 变成 132 px。卡片多了一圈 1 px 纯白描边。取消报名链接的下划线由 `#e7e6e9` 变深为 `#c8c9cc`。确认文案以下的内容整体上移 1 到 1.5 px，卡片下沿由 662 px 变成 660 px。
   - **Impact**: 并排看时胶囊更扁、橙色更沉，钱包图标更抢眼，卡片结构和层级与参考一致。
2. **[About Event] 链接和下划线偏深** (`compare/s1-right-column-about.png`, `src/features/event/components/event-about.tsx:38`)
   - **Evidence**: 链接 The One Person Framework 的文字参考约为 `#6a7076`，候选为 `#5c6064`。下划线参考为 `#e0e2e4`，候选为 `#c4c7c9`。正文行位置差在 1.5 px 以内，最长一行宽 555 px 对 551.5 px。
   - **Impact**: 链接下划线在候选里更明显，需要并排才看得出。
3. **[Backdrop] 遮罩合成偏不透明** (`compare/overview-screen-2.png`, `compare/s2-modal.png`, `src/app/globals.css:8`)
   - **Evidence**: 遮罩盖在画布上两边都是 `#ced0d1`。盖在红色封面上参考为 `#b58285`，候选为 `#c5808b`。盖在深色标题和正文上参考为 `#686c6d`，候选为 `#7d8083`。
   - **Impact**: 弹窗后面的文字更淡，封面更粉，页面比参考显得更发白。
4. **[Modal container] 阴影更浅更短** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`)
   - **Evidence**: 弹窗左右边界同为 586 到 926 px，顶边同为 142 px，圆角一致。底边参考为 574.5 px，候选为 573 px。底边正下方的阴影参考由 `#949494` 起，下方 30 px 处约 `#b8babb`，到 100 px 以外仍比遮罩底色深，为 `#c3c5c7` 到 `#c8cacb`；候选由 `#a4a5a6` 起，30 px 处约 `#c1c2c3`，约 50 px 处已回到遮罩底色 `#ced0d1`。
   - **Impact**: 候选弹窗的悬浮感比参考弱，尺寸和位置一致。
5. **[QR frame] 虚线节距偏大，二维码变成纯黑配纯白底** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-pass-dialog.tsx:30`)
   - **Evidence**: 虚线框位置和 2 px 线宽一致，为 x 614 到 898 px、顶边 170 px。虚线参考是 4 px 线段配 2 px 间隔，候选是 6.5 px 线段配 3.5 px 间隔。二维码同为 200 px，参考的黑模块为 `#131517`、浅模块为 `#f9fafa`，与框内底色 `#f9f8f8` 融为一体；候选为纯黑 `#000000` 配纯白 `#ffffff`，在 `#f7f5f5` 的框内露出一块白色方底。
   - **Impact**: 并排看时虚线更稀疏，二维码对比更硬，周围多出一块白底。

COUNTS: H=0 M=1 L=5
