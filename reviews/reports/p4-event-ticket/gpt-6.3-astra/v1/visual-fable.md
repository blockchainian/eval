## Coverage
- 对比图像：`reference/` 与 `rendered/` 的两张全屏图，以及 `compare/` 下全部 10 张对比图（`overview-screen-1/2`、`s1-header-left/right`、`s1-left-column-top/bottom`、`s1-right-column-title/card/about`、`s2-modal`）。
- 测量方式：用 Pillow + numpy 在 3024×1890 原图上取像素，脚本在 `.scratch/m1.py`–`m10.py`，数值一律换算为 CSS px。
- 测量项目：画布色、内容区与两栏的左右边界和起始 y、导航各项的包围盒与墨色、封面尺寸与圆角与光晕取样、左栏每行文字的位置与宽度、分隔线位置、徽标与日期地点小块、标题大写字高、卡片边界与按钮和倒计时胶囊、弹窗与 QR 框的边界、遮罩前后的颜色与文字锐度。
- 两边画布色一致，均为 `#f3f5f7`；封面均为 330×330；QR 码均为 200×200。

## Findings

### High
None.

### Medium
1. **[Page layout] 内容区偏宽、栏间距偏大、整体下移 36px** (`compare/overview-screen-1.png`, `src/app/page.tsx:23`)
   - **Evidence**: 参考内容区 x 292–1220，宽 928；候选 x 268–1244，宽 976。左栏两边都是 330，但候选左缘在 268，比参考的 292 左移 24。栏间距参考 32，候选 58。右栏参考 566，候选 588。两栏起始 y 参考 68，候选 104，下移 36。
   - **Impact**: 封面和左栏整体往左下偏，两栏之间的空隙接近翻倍，首屏能看到的正文少了一段。

2. **[Top navigation] 品牌标、链接位置、色阶和头像尺寸都不对** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/header.tsx:24`)
   - **Evidence**:
     - 品牌标：参考 18×19、浅灰 `#989a9c`、x 17–35；候选 28×28、近黑 `#131517`、x 36–64。
     - 链接起点：参考 Events 从 x 292 开始，与内容列左缘对齐；候选从 x 92 开始，紧贴品牌标。
     - 色阶：参考三个链接同为浅灰 `#9a999c`；候选 Events 是近黑加粗并换成倾斜的票券图标，Calendars / Discover 是 `#5c6168`。
     - 时钟：参考 `#989a9c`，候选 `#5c6168`。参考里只有 Create Event 较深 `#585a5c`，候选整排同色，层次没了。
     - 搜索与通知图标：参考 15px、`#999b9d`；候选 16px 和 16×18、`#5c6168`。
     - 头像：参考 24px、右缘 1496；候选 32px、右缘 1480。
     - 垂直中心：参考 y≈26，候选 y≈32。
   - **Impact**: 参考的导航是一排很淡的灰色、链接对齐内容列；候选变成靠左的一组深色导航并带选中态，一眼就不一样。

3. **[Presented by] logo、名称、订阅按钮的尺寸和图标不符，描述换行不同** (`compare/s1-left-column-top.png`, `src/features/community/community.tsx:15`)
   - **Evidence**:
     - logo：参考 32px，候选 40px。
     - 社区名：参考宽 127，约 16px medium；候选宽 115.5，约 14px semibold。后面的箭头参考浅灰 `#9f9c9d`，候选近黑。
     - 订阅按钮：参考 30px 圆、人形订阅图标 `#5c5c5e`；候选 36px 圆、对勾图标（`src/features/community/subscription.tsx:13`）。
     - 描述：参考断行为 “…Join us / every month…and make / new friends.”，行距 21；候选为 “…Join / us every month…and / make new friends.”，行距 20。
     - 网站图标：参考 15px、`#989a9c`；候选 16px、`#5b6067`。
   - **Impact**: 这一行的主次关系变了：logo 和按钮变大，名称变小变粗，按钮图标换了，描述三行的断句也不同。

4. **[Hosted By] 分隔线画在标题上方，头像和名字比例不符** (`compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:7`)
   - **Evidence**:
     - 分隔线：参考标题在 y 593.5，线在标题下方 y 618；候选线在标题上方 y 630.5，标题在 647.5，标题下方没有线。这个写法同时作用于 Going，只在这里计一次。
     - 头像：参考 24px，候选 28px。
     - 名字：“Ted Johansson” 参考宽 110，约 16px；候选宽 100.5，约 14px。
     - X 图标：参考 13px、浅灰 `#999b9d`、贴右缘；候选 15×14、`#5c6168`、距右缘 8.5。
   - **Impact**: 参考是“标题加下划线”的小节结构，候选变成“上边线加标题”；头像变大、名字变小、X 图标变深。

5. **[Going] 头像堆叠明显偏大** (`compare/s1-left-column-bottom.png`, `src/features/community/community.tsx:52`)
   - **Evidence**: 参考头像 24px，六个总宽 95.5，相邻步进约 14；候选头像 32px，总宽 152，步进约 24。
   - **Impact**: 头像组宽出近六成，从一小撮紧凑头像变成一排大头像。

6. **[Featured badge] 胶囊的形状和表面处理不对** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:13`)
   - **Evidence**:
     - 表面：参考 189×28 圆角矩形，填充 `#eeedf0`，无描边；候选 187×30 全圆角胶囊，填充 `#fafbfc`，带 1px 描边 `#e8e9ea`。
     - 图标：参考 17×17 圆角方形；候选 20px 圆形。
     - 文字：“Featured in Singapore” 参考宽 130，候选宽 122。
     - 箭头：参考浅灰 `#969899`，候选近黑 `#131517`。
   - **Impact**: 参考是比画布略深的灰底小标签，候选是带边框的白色药丸，表面明暗反了。

7. **[Event title] 字号偏大、字重偏重、换行不同** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:21`)
   - **Evidence**: 大写字高参考 34，约 48px；候选 38，约 52px，大 12%。候选笔画更粗、字距更紧。参考断行为 “Ruby SG November / Meetup”，候选为 “Ruby SG / November Meetup”。
   - **Impact**: 标题更大更黑，两行的长短关系颠倒。

8. **[Registration card] 卡片表面、倒计时、文字层级、按钮和底部行都不符** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:40`)
   - **Evidence**:
     - 表面：参考 566×296，无硬描边，靠柔和投影；候选 588×302，1px 描边 `#e5e6e8`，无投影。
     - 头像：参考 40px，候选 44px。
     - 倒计时胶囊：参考 127.5×26.5，数值与标签同字号，橙色 `#ff7736`；候选 144×32，数值约 19px 粗体，橙色 `#c85d17`（`registration-card.tsx:52`）。
     - 标题 “You're In”：参考宽 85，候选宽 79.5。
     - 确认文案：参考整行宽 520，约 16px，邮箱与前文同为灰色 `#646669`；候选宽 473，约 14px，邮箱是近黑 `#131517`（`registration-card.tsx:27`）。
     - 按钮：参考高 30、填充 `#f0eff2`；候选高 36、填充 `#eaeaeb`（`src/components/ui/button.tsx:13`）。
     - 按钮图标：QR 参考 13px 圆角点阵、`#5a5c5e`，候选 16px 二维码、`#262626`；钱包参考 14×10，候选 21×17 带深色外框；邀请参考是弯箭头，候选是方框加上箭头。
     - 取消行：参考宽 460，约 14px，链接是浅色下划线；候选宽 439，约 13px，链接加粗并带实色下划线。
     - 底部行：参考分隔线内缩 x 671–1203，标题约 16px、浅灰 `#9d9fa1`；候选分隔线通栏 x 657–1243，标题约 14px、近黑 `#131517`，副文 `#5c6168`（`src/features/registration/reminder-settings.tsx:51`）。
   - **Impact**: 卡片从浮起的无边卡变成描边平卡；倒计时数字、邮箱、底部行标题都被加重，原本很淡的底部行变成最显眼的一行，按钮更高更深。

9. **[About Event] 分隔线位置、小标题和链接样式不符** (`compare/s1-right-column-about.png`, `src/features/event/event-details.tsx:53`)
   - **Evidence**:
     - 分隔线：参考标题在 y 691，线在下方 y 715.5；候选线在上方 y 748.5，标题在 765.5。
     - 小标题：参考与下一行正文同段，行距 24；候选单独成段，到正文间距 42，且字重更重，同一句宽 360 对参考 344.5（`event-details.tsx:61`）。
     - 链接：参考灰色 `#676c71` 加浅色下划线；候选与正文同为 `#131517` 加实色下划线（`event-details.tsx:67`）。
   - **Impact**: 标题区结构反了，小标题变成一个更粗的独立段落，链接从灰色变成黑色下划线文字。

10. **[Backdrop] 遮罩更暗且把页面模糊掉了** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
    - **Evidence**: 画布 `#f3f5f7` 在参考里变成 `#ced0d1`，候选变成 `#b6b8b9`。封面红参考 `#d9132d`→`#b58285`，是一层偏灰的浅色蒙层；候选 `#d9122e`→`#a30d22`，是黑色压暗。描述文字的水平梯度均值参考 25.6→11.0，仍清晰可读；候选 28.7→1.7，已糊到不可读。
    - **Impact**: 参考是一层发白的薄纱，底下页面清楚；候选是压暗加毛玻璃，底下页面看不清。

11. **[Modal container] 弹窗位置低 115px，多出关闭按钮，表面不透** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`)
    - **Evidence**:
      - 位置：参考 x 586–926、y 142–572；候选 x 580–932、y 257.5–688.5，顶边低 115.5，候选是垂直居中。
      - 宽度：参考 340，候选 352。
      - 多余元素：候选右上角有 11px 的关闭 X（`#525252`，x 904.5–915.5），参考没有（`src/features/registration/ticket-pass.tsx:28`）。
      - 表面：参考是半透的灰白 `#f8fafb`，压在封面上的部分透出粉色 `#f7f2f1`；候选是不透明纯白 `#ffffff`。
    - **Impact**: 弹窗从页面上部挪到了正中，多了一个参考没有的关闭按钮，玻璃质感变成实心白板。

12. **[QR frame] 虚线框偏小且没撑满内容宽度** (`compare/s2-modal.png`, `src/features/registration/ticket-pass.tsx:39`)
    - **Evidence**: 参考框 284×276，2px 虚线，距弹窗左右各 28、距顶 28，QR 上内边距 38、左右 42。候选框 242×242，1px 虚线，距弹窗左右各 55、距顶 44，QR 四周内边距 21。
    - **Impact**: 参考的框几乎与弹窗同宽，候选缩成中间一个小方框，四周留白明显变多。

13. **[Ticket details] 标题居中且偏小，分隔线和标签样式不符** (`compare/s2-modal.png`, `src/features/registration/ticket-pass.tsx:49`)
    - **Evidence**:
      - 标题：参考左对齐，x 615 起，宽 230，约 18px；候选居中，x 655–858，宽 203，约 16px。
      - 分隔线：参考是通栏的 2px 点线，线以下区域底色略深 `#efefed`；候选是内缩 24 的 1px 虚线，上下同色。
      - 标签 Name / Email：参考近黑 `#0a0a0a`，字高 10；候选灰色 `#5c6168`，字高 9。
      - 值：“Alex Smith” 参考宽 78.5，约 16px；候选宽 70，约 14px。
      - Email 列：参考距 Name 列 145，显示 “alexsmith.mobbi…”；候选距 131，显示 “alexsmith.mobbin+1@g…”。
    - **Impact**: 参考是左对齐、字偏大的票面信息；候选标题居中、整体小一号，标签变灰，分隔线不再通栏。

### Low
1. **[Event cover] 圆角偏大，光晕分布不同** (`compare/s1-left-column-top.png`, `src/app/page.tsx:37`)
   - **Evidence**: 圆角参考约 13–16，候选约 24。光晕参考偏向下方，下方 8px 处 `#f2cdd0`，上方 8px 处 `#f3e9ec`；候选四边一样，都是 `#f0dee2`，左侧 40px 处仍有 `#f2ecef`，参考该处已回到 `#f2f2f4`（`page.tsx:28`）。
   - **Impact**: 封面四角更圆，光晕像均匀描了一圈，而不是向下投的柔影。

2. **[Utility links] 文字颜色偏深** (`compare/s1-left-column-bottom.png`, `src/features/messages/dialogs.tsx:15`)
   - **Evidence**: Contact the Host / Report Event 参考 `#97999b`，候选 `#5c6168`；字号和行距一致。
   - **Impact**: 两个本该最淡的链接变得和正文说明一样深。

3. **[Schedule & venue rows] 小块和主文字偏重** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:7`)
   - **Evidence**: 小块都是 40×40。描边参考 `#e7e4e7`，候选 `#cecdcf`。NOV / 13 参考灰色 `#5d6165`，候选近黑粗体 `#131417`。定位图标都是约 17×19，参考 `#5f6163`，候选 `#131417`。日期主文字参考宽 185.5，候选宽 198，字重更重。外链箭头参考 10px、`#a6aaab`；候选 8px、`#5c6067`。
   - **Impact**: 两个小块从淡灰变成黑字深边，主文字更粗，整体更重。

COUNTS: H=0 M=13 L=3
