## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并逐一查看了 `compare/` 的两张总览和八张局部图，覆盖全部 16 个组件。
- 在 3024×1890 原图上测了边界、间距、文字占宽、笔画覆盖面积和虚线周期，采样了底色、前景、光晕及阴影。下文尺寸和坐标均为 CSS px，按原图像素除以 2，数值按参考图 → 候选图排列。
- 两图画布均为 `#F3F5F7`。内容从 x=292 到 1220，左栏、间隔、右栏分别为 330、32、566，两栏都从 y=68 开始。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航和创建入口失去了明暗层次** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/app/globals.css:30`, `src/features/event/site-header.tsx:9`)
   - **Evidence**: 星标、三个导航项、时钟、搜索和通知从约 `#9D9FA0` 变成 `#60666A`，与 Create Event 同色。导航文字笔画较细，Create Event 较粗且左移 4.5。星标可见宽度从约 16 增至 18，票形图标高度从 14 降至 11，撕线从靠右移到中间。日历多了一条横线，铃铛底边变平，铃舌分开。
   - **Impact**: 整条导航更醒目，Create Event 在右侧工具中不再突出。

2. **[Presented by] 订阅按钮变宽，社群名更重** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event/subscription-toggle.tsx:16`, `src/app/globals.css:160`, `src/components/ui/button.tsx:23`)
   - **Evidence**: 订阅按钮从 30×30 的圆形变成 36×30 的椭圆，底色从约 `#EAE5E7` 变为 `#F0EFF2`，头像由侧面轮廓换成正面。社群名宽 127 → 132，下移 2.5，右箭头右移 6.5。简介和网站图标下移约 2，箭头与网站图标由浅灰变为 `#60666A`。
   - **Impact**: 订阅按钮向左扩展，社群名和辅助图标更抢眼。

3. **[Event title] 两行大标题更粗，单词挤得更紧** (`compare/s1-right-column-title.png`, `src/app/globals.css:74`)
   - **Evidence**: 换行相同，两行可见宽度均增加约 3。以绿色通道低于 130 的像素计算，标题笔画覆盖面积从约 8430 增至 9966 平方 CSS px，增加 18%。Ruby 与 SG 间留白从 12 缩到 9.5，SG 与 November 从 15 缩到 12.5。
   - **Impact**: 标题在整页中的视觉分量更大，第一行的词间分隔更弱。

4. **[Registration card] 操作行变宽，倒计时和底栏的强调色改变** (`compare/s1-right-column-card.png`, `src/app/globals.css:111`, `src/app/globals.css:140`, `src/features/event/ticket-dialog.tsx:14`, `src/components/ui/button.tsx:23`)
   - **Evidence**: 倒计时胶囊高 25.5 → 28，数字由亮橙约 `#E67137` 变为棕橙 `#A64912`。确认标题宽 84.5 → 88，邮箱加粗并提前约 3.5 开始。四个按钮宽度依次由 148.5、30、30、135 变为 154、36、36、140，高均为 30。按钮文字更粗，扫码图标变成四角取景框，钱包多了黑边，邀请图标由空心弯箭头变为单线箭头。取消提示宽 459.5 → 470.5，链接下划线由 `#E7E6E9` 加深到 `#ABB0B5`。底栏两侧各缩进 2，分隔线略深，两行文字和箭头从约 `#9EA0A2` 变成 `#60666A`。
   - **Impact**: 左侧按钮组占用更多空间，倒计时不如原图鲜亮，准备事项和取消链接反而更突出。

### Low
1. **[Event cover] 封面上方和两侧的红色光晕更窄** (`compare/s1-left-column-top.png`, `src/app/globals.css:57`)
   - **Evidence**: 封面同为 330×330。以绿色通道中位数降至 235 为界，上方光晕从约 10 缩至 4.5，左侧从 26 缩至 21.5。右侧坐标 (633, 300) 由 `#F4DEE3` 变为 `#F1E2E6`，下方 (440, 405) 由 `#F3CCCD` 变为 `#EECAD1`。
   - **Impact**: 封面周围的红光更集中在下沿，略偏粉紫。

2. **[Hosted By] 姓名偏粗，X 图标偏小** (`compare/s1-left-column-bottom.png`, `src/app/globals.css:73`, `src/features/event/event-details.tsx:78`)
   - **Evidence**: 栏标题和姓名笔画更粗，两行姓名宽度从 110、75.5 增至 117、79。X 从约 12×13 缩至 10.5×10.5，左边缘右移 3.5，颜色从约 `#9A9D9E` 变为 `#60666A`。
   - **Impact**: 姓名更突出，社交图标更细、更靠右。

3. **[Going] 摘要占宽增加，头像叠得稍紧** (`compare/s1-left-column-bottom.png`, `src/app/globals.css:150`, `src/app/globals.css:172`)
   - **Evidence**: 标题略粗，头像组的可见宽度约 96.5 → 94，摘要从 223.5 增至 230，字形稍细。
   - **Impact**: 头像组更紧凑，下面一行文字向右多伸出约 6.5。

4. **[Utility links] 两条辅助链接颜色偏深** (`compare/s1-left-column-bottom.png`, `src/app/globals.css:60`, `src/app/globals.css:177`)
   - **Evidence**: Contact the Host 和 Report Event 的文字从约 `#9C9EA0` 变为 `#60666A`，笔画略粗，与上方摘要同色。
   - **Impact**: 两条链接不再弱于参会摘要，左栏底部更显眼。

5. **[Featured badge] 前缀和箭头偏深** (`compare/s1-right-column-title.png`, `src/app/globals.css:64`, `src/app/globals.css:73`)
   - **Evidence**: Featured in 左移约 2，与箭头一起由约 `#989A9C` 变为 `#60666A`。地区名更粗，右箭头笔画更细。胶囊顶边两端收得更圆，顶行平直部分约 182.5 → 178。
   - **Impact**: 前缀与地区名之间的明暗差距缩小，文字更靠近左侧图标。

6. **[Schedule & venue rows] 主次文字更靠近，日期更宽** (`compare/s1-right-column-title.png`, `src/app/globals.css:84`, `src/app/globals.css:99`, `src/features/event/event-details.tsx:25`)
   - **Evidence**: 日期、地点名称都略粗，日期宽 191 → 199.5，时间宽 173.5 → 177.5。两组主次文字顶边间距均从 24 缩至 21.5。月份缩写宽 17.5 → 19.5，月栏底色由 `#E4E6E7` 变为 `#E1E2E4`。定位针内圈在 y=312.5 的空白宽度从 1.5 增至 4，外链箭头右移 3，颜色由约 `#ABADAE` 变为 `#60666A`。
   - **Impact**: 日期更醒目，两行信息在各自图标旁排得更紧。

7. **[About Event] 小标题更紧，链接下划线更深** (`compare/s1-right-column-about.png`, `src/app/globals.css:130`, `src/app/globals.css:153`, `src/features/event/event-details.tsx:46`)
   - **Evidence**: 栏标题加粗，宽 80 → 82.5。正文稍细，换行相同，粗体小标题宽 355 → 348.5。跨行链接由约 `#686C71` 变为 `#60666A`，下划线从约 `#E0E2E4` 变为 `#ABB0B5`。
   - **Impact**: 小标题更紧凑，正文里的两段下划线更显眼。

8. **[Backdrop] 蒙层下的深色文字更浅，红色略偏紫** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白背景同为 `#CED0D1`。标题 N 的竖笔内部在第一屏分别约为 `#0D161A` 和 `#10181E`，打开弹窗后分别为 `#717676` 和 `#7B7F80`。封面红底从约 `#B58285` 变为 `#B5838A`。
   - **Impact**: 背景标题与灰底的对比稍弱，封面色调稍冷。

9. **[Modal container] 票面缺少透色，下方阴影更短** (`compare/s2-modal.png`, `src/app/globals.css:196`)
   - **Evidence**: 弹窗左上角同在 (586, 142)，宽 340。覆盖红色封面的票面在 (590, 180) 从 `#F6EFED` 变为统一的 `#F8F8F8`，下沿 (701, 573) 也由 `#EFEFEF` 变为 `#F8F8F8`。弹窗下方 y=620、x=740–800 的背景中位色从 `#C0C2C3` 变为 `#CED0D0`。
   - **Impact**: 票面左边的暖色和下沿的渐暗消失，阴影更贴近弹窗。

10. **[QR frame] 虚线更疏，二维码黑白对比更强** (`compare/s2-modal.png`, `src/app/globals.css:204`, `src/features/event/ticket-dialog.tsx:26`)
   - **Evidence**: 外框同为 284×276，二维码同为 200×200。上边框从每段长约 4、间隔 2 变为每段长 6、间隔 4。二维码深浅区域的中位色从 `#131517`、`#F9FAFA` 变为 `#000000`、`#FFFFFF`。
   - **Impact**: 边框的线段更长，码图的白色方底从浅灰票面中显出来。

11. **[Ticket details] 标题更重，姓名和邮箱下移** (`compare/s2-modal.png`, `src/app/globals.css:208`, `src/app/globals.css:218`)
   - **Evidence**: 按与页面标题相同的阈值，票面标题笔画覆盖面积从约 1265 增至 1412 平方 CSS px。姓名和邮箱值略粗，顶边从 y=540 移到 542.5。邮箱截断位置相同，含省略号的文字宽度从 133.5 增至 135.5。
   - **Impact**: 票面标题更醒目，两列的值离标签更远，更靠近底边。

COUNTS: H=0 M=4 L=11
