## Coverage
- 对比了 `reference/` 与 `rendered/` 的两张全屏图，以及 `compare/` 下全部 10 张对比图。
- 用 Pillow 在原图上量了每个组件的外框、行位置、最深像素颜色、笔画宽度和墨量，脚本在 `.scratch/`，数值均为 CSS px。
- 无差异的组件：Page layout、Event cover、Going、Utility links、Schedule & venue rows、Backdrop。画布同为 #f3f5f7，左栏 292–622，右栏 654–1220，封面 330×330，遮罩同为 (206,208,209)，其余偏移都在 2 px 以内。

## Findings

### High
None.

### Medium
1. **[Top navigation] 弱化色整体偏深，Create Event 的强调消失** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/app/globals.css:10`, `src/app/globals.css:30`)
   - **Evidence**:
     - 品牌标、Events / Calendars / Discover、时钟、搜索、铃铛在参考图是 (152,154,156)，候选是 (100,108,113)。
     - Create Event 参考 (88,90,92)，候选 (92,100,105)。参考里它比其余项深约 64 级，候选只差 8 级。
     - 根因是 `--text-tertiary: #646c71`。同一个 token 还让地球图标、主办人 X 图标、Contact the Host / Report Event、场地箭头、Get Ready 页脚文字都从约 (152,154,156) 变成 (100,108,113)，这些不再单列。
     - 品牌标参考 20×19.5，候选 17×17，小 15%。
     - Events 和 Calendars 的图标字形不同，候选用的是 lucide 的 Ticket 和 CalendarDays。
     - Discover 右移 3 px，时钟左移 3.5 px。
   - **Impact**: 导航整行比参考更重，Create Event 不再突出；左栏和卡片页脚里本该最淡的一层文字也和正文灰度接近。
2. **[Registration card] 倒计时强调色不对，邮箱没有加粗** (`compare/s1-right-column-card.png`, `src/app/globals.css:13`, `src/app/globals.css:119`, `src/features/event/registration-card.tsx:27`)
   - **Evidence**:
     - 倒计时数值参考是亮橙色，最饱和像素 (255,119,54)，中位 (228,124,72)；候选是棕橙色 (169,74,16)，字重也更粗。
     - 确认语里的邮箱参考为半粗，候选为常规字重，整行墨量 10014 降到 8900。
     - "You're In" 更粗，竖笔 3.0 变 3.3 px，撇号参考是弯引号，候选是直引号。
     - 二维码按钮图标字形不同，候选是 lucide ScanQrCode；Invite a Friend 的图标参考是空心分享箭头，宽 13 px，候选是普通前进箭头，宽 12 px。
     - 两个图标按钮右移 2 px，Invite 按钮宽 135.5 变 137。
     - 取消报名那行末尾从 x=1134 延到 1144.5，长 10.5 px。
     - 倒计时胶囊底色 (241,243,244) 变 (237,239,240)，按钮底色 (240,239,242) 变 (238,237,241)。
     - 页脚文字右移 2 px，箭头左移 2 px。
   - **Impact**: 卡片里唯一的强调色从亮橙变成暗棕，邮箱不再突出，图标也和参考不是同一套。

### Low
1. **[Presented by] 社群名更粗、位置偏下，订阅图标不同** (`compare/s1-left-column-top.png`, `src/app/globals.css:171`, `src/features/event/subscribe-button.tsx:11`)
   - **Evidence**:
     - "RubySG Meetups" 宽 127 变 133，行位置 443.5–458.5 变 446–461.5，下移 2.5 px。
     - 名称后的箭头从 x=470.5 右移到 478.5。
     - 订阅按钮里的图标字形不同，候选是 lucide UserCheck，图标下移 1.5 px。
   - **Impact**: 并排看社群名更重、略低，箭头离得更远。
2. **[Hosted By] 主办人名字更粗，第二行偏上，X 图标偏右** (`compare/s1-left-column-bottom.png`, `src/app/globals.css:181`, `src/app/globals.css:161`)
   - **Evidence**:
     - "Ted Johansson" 宽 110 变 116.5，约宽 6%，对应 font-weight 600。
     - 第二行从 y=672.5 上移到 670，行距 38.5 变 36。
     - X 图标 607.5–620.5 变 610.5–622.5，右移约 3 px，字形更实。
     - "Hosted By" 标题略粗，宽 67 变 68.5；"37 Going"、"About Event" 用同一个 `.section-label`，同样略粗。
   - **Impact**: 名字比参考更醒目，两行更挤。
3. **[Featured badge] 标签和箭头颜色偏深** (`compare/s1-right-column-title.png`, `src/app/globals.css:69`)
   - **Evidence**:
     - "Featured in" 参考 (145,147,149)，候选 (92,100,105)。
     - 箭头参考 (150,152,153)，候选 (92,100,105)，右移 3 px。
     - 胶囊宽 191 变 194，底色 (236,238,240) 变 (234,236,238)。
   - **Impact**: "Featured in" 和加粗的 "Singapore" 对比变弱。
4. **[Event title] 标题更粗、字距更紧** (`compare/s1-right-column-title.png`, `src/app/globals.css:80`, `src/app/globals.css:81`)
   - **Evidence**:
     - "R" 竖笔 6.4 变 7.2 px，"M" 竖笔 5.75 变 7.1 px，第一行墨量多 12%，第二行多 15%。
     - 字距更紧，第一行可分开的字形段从 14 段并成 11 段。
     - 行高度 43.5 变 45.5，第一行宽 416 变 418.5，"Meetup" 宽 162 变 164.5。
     - 换行位置和行距一致。
   - **Impact**: 标题比参考更黑更挤，断行没变。
5. **[About Event] 粗体小标题偏窄，链接下划线偏深** (`compare/s1-right-column-about.png`, `src/app/globals.css:165`, `src/app/globals.css:141`)
   - **Evidence**:
     - "Build and deploy a Rails 8 app in under 30 mins" 宽 355 变 348，窄 7 px。
     - 链接下划线参考 (224,226,228)，位于 y=865.5；候选 (193,198,203)，位于 y=864。
   - **Impact**: 小标题更紧，下划线更明显。
6. **[Modal container] 面板不透底** (`compare/s2-modal.png`, `src/app/globals.css:237`)
   - **Evidence**: 参考面板压在封面上的部分带粉色，左缘 (249,233,231)，左上 (246,239,239)；候选整块是不透明的 (248,248,248)。外框同为 x 586–926，圆角一致，高度 432.5 对 434。
   - **Impact**: 参考的面板有一点透出背后内容的质感，候选是纯色。
7. **[QR frame] 虚线更疏，二维码是纯黑纯白** (`compare/s2-modal.png`, `src/app/globals.css:245`, `src/app/globals.css:249`)
   - **Evidence**:
     - 虚线参考是 4 px 实、2 px 空，候选是 6 px 实、4 px 空；颜色 #e8e8e8 对 #e4e5e6。
     - 二维码模块参考约 (19,21,23)，底色与框内一致为 #f8f8f8；候选是 #000 画在 #fff 方块上，方块外的框内底色是 #fafafa。
     - 框和二维码的外框位置一致，二维码都是 240.5 px 宽。
   - **Impact**: 虚线颗粒更粗，二维码对比更硬，周围能看到一块白底。
8. **[Ticket details] 标题和取值略粗** (`compare/s2-modal.png`, `src/app/globals.css:250`, `src/app/globals.css:259`)
   - **Evidence**:
     - 标题 "R" 竖笔 2.53 变 2.78 px，墨量多 5%。
     - "Alex Smith" 的 "l" 竖笔 1.82 变 2.03 px。
     - 取值行和点状分隔线都下移 1.5 px。截断位置一致。
   - **Impact**: 并排看文字稍重。

COUNTS: H=0 M=2 L=8
