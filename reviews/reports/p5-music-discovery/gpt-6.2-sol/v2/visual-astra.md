## Coverage
- 逐屏比对了 `reference/` 和 `rendered/` 中同名的 `screen-1-search-home.png`、`screen-2-search-results.png`、`screen-3-artist-profile.png`。看过 `compare/` 的三张总览，并逐像素核对了全部 11 张局部对照图与原图的对应区域。
- 覆盖 16 个组件。两组原图均为 393×852 pt、3×。下文按「参考图 → 候选图」列数值，坐标从左上角起算，长度均为 pt。测量了色块边界、间距、文字与图标的可见外框、换行、插图局部缩放及渐变区域的颜色。文字外框不等同于字号。
- 三屏均未见额外播放条或横幅。共用底栏只计一次，系统状态栏和主屏幕指示条不计。

## Findings

### High
None.

### Medium
1. **[Top bar & avatar] 相机缩小并靠右，标题离头像更远** (`compare/s1-header-search.png`, `src/screens/search-discover-screen.tsx:97`, `src/screens/search-discover-screen.tsx:51`)
   - **Evidence**: 相机从 24×20 缩至 20×15.7，左缘 x=345.3→355，轮廓更细。头像与 Search 的可见间隔约 9→13，标题宽 71→76.3。头像中的 A 更粗，字高约 12.7→11.3。
   - **Impact**: 左侧标题更突出，右侧相机更小、更轻。

2. **[Search entry bar] 提示语变成粗体，放大镜缩小** (`compare/s1-header-search.png`, `src/screens/search-discover-screen.tsx:65`, `src/screens/search-discover-screen.tsx:107`)
   - **Evidence**: 白条同为 361×48。提示语从常规体变成粗体，宽 218→231.3，起点 x=64.3→61.7。放大镜从约 21.7×21 缩至 18.3×18.3，左缘 x=33→30.3。文字和图标的实色部分从黑色变为 #141115。
   - **Impact**: 提示语的视觉分量接近标题，左侧图标相对变弱。

3. **[Start browsing grid] 四张斜置封面都被放大裁切** (`compare/s1-start-browsing.png`, `src/screens/search-discover-screen.tsx:113`, `src/screens/search-discover-screen.tsx:114`)
   - **Evidence**: 卡片大小和倾角接近，但匹配插图内部相同图案，候选图的线性尺度约为参考图的 1.6 倍。Music 的插图最左端 x≈132→124，人物脸部被右边缘截去大半。Podcasts 少了左上角标和部分封面字，另两张也只露出局部，插图角由圆变尖。标签向右约 2–3，Podcasts 字宽 65→70。
   - **Impact**: 四张卡片仍排成两列，但封面主体和文字明显少了一截。

4. **[Discover something new] 卡底过暗，标签偏大且靠边** (`compare/s1-discover.png`, `src/screens/search-discover-screen.tsx:117`, `src/screens/search-discover-screen.tsx:120`)
   - **Evidence**: 在文字上方 y=586–595，首卡 x=24–111 的平均色为 #473C37→#28221E，末卡 x=270–365 为 #584A36→#322A1E。三张标签的左缩进约 13→9，字顶 y=601.3→605.7。Music for you 宽 77.3→90.3，另两条宽 61.7→67.3、52→58.7。
   - **Impact**: 下半部的衣物和草地细节变暗，标签更贴近左下角，首条几乎占满卡宽。

5. **[Browse all] 左卡标题换行，年份图案仅露出一角** (`compare/s1-browse-all-tabs.png`, `src/screens/search-discover-screen.tsx:29`, `src/screens/search-discover-screen.tsx:112`)
   - **Evidence**: 2025 in Music 从一行变成在 in 后换行。右卡两行字顶间距约 22→19。两卡顶边 y≈683→688，斜图上角 y≈702→729，相对卡顶低约 22。放大的年份数字被裁掉大半。距卡顶 22 处，左右底色分别为 #927305→#846A04、#62800B→#597609，候选图上部更早变暗。
   - **Impact**: 两个标题都占两行，原先能辨认的 2025 图案只剩局部数字。

6. **[Bottom tab bar] 遮罩太浅，底下的歌名穿过导航图标** (`compare/s1-browse-all-tabs.png`, `compare/s2-results-list.png`, `compare/s3-popular-tracks.png`, `src/app/(tabs)/_layout.tsx:20`, `src/app/(tabs)/_layout.tsx:38`)
   - **Evidence**: 首页 (21, 765) 从 #2D260F 变成 #514108。取 x=85–128、y=775–797，Santa Baby 字样最亮处在结果页为 #2A282B→#8E8C8E，在艺人页为 #262626→#969496。艺人页底色也从 #111111 变成 #141115。Home、Your Library 从线框变成实心，Search 镜内的白圆消失，Create 从约 22 缩至 19.3。图标顶边下移约 2–3，字幕顶边上移约 2。
   - **Impact**: 封面和歌名在图标后仍很显眼，未选中图标更重，图标与字幕更挤。

7. **[Sticky search header & filter chips] 多出放大镜，筛选项整体收紧** (`compare/s2-header-chips.png`, `src/screens/search-results-screen.tsx:43`, `src/screens/search-results-screen.tsx:129`)
   - **Evidence**: 搜索框多了 13×13 的白色放大镜，laufey 起点 x=28.3→49.3。框宽 307.3→299.7，清除叉从灰色约 13 变成白色约 10.7，Cancel 加粗且宽 38.3→47.3。面板底边 y=155→153，筛选项顶边 y=115→111，前四项各窄约 2–4，Profiles 左缘 x=345.7→332.7。
   - **Impact**: 搜索词明显右移，Cancel 更抢眼，最右侧原本截断的 Profiles 现在整词可见。

8. **[Upcoming event row] 地址多占一行，月份变灰变大** (`compare/s2-artist-event.png`, `src/components/music/catalog-row.tsx:72`, `src/components/music/catalog-row.tsx:104`)
   - **Evidence**: 参考图的副标题在 y≈265 一行排完。候选图分为 y≈254、270 两行，York 单独占末行，Laufey 字顶从 y=244 提至 232.3。日历中 Dec 从白色粗体变为 #B3B3B3 常规体，宽 16.7→22.3，日期 12 宽 16.3→19。右侧加号与下方列表共用，尺寸和位置合并在列表项。
   - **Impact**: 活动信息由两行变成三行，日期块内的月份与日数字重反差更大。

9. **[Featuring Laufey carousel] 封面下的名称失去粗体层级** (`compare/s2-featuring.png`, `compare/overview-screen-2.png`, `src/screens/search-results-screen.tsx:147`)
   - **Evidence**: 标题宽约 149→156。三张封面下的名称都由粗体变成常规体。以 This Is Laufey 为例，字高均约 12，亮字面积约 287→195 pt²。封面到字顶的间距约 12→10，第三张两行字顶间隔 18→15.6，第二行顶边 y=482→478.3。
   - **Impact**: 推荐名称比参考图轻，双行说明也更紧凑。

10. **[Mixed results list] 操作列左移，圆加号偏大** (`compare/s2-results-list.png`, `compare/s2-artist-event.png`, `src/components/music/catalog-row.tsx:61`, `src/screens/search-results-screen.tsx:115`)
   - **Evidence**: 包括活动行在内，圆加号直径约 16.7→21，中心 x≈368–369→355。歌曲的省略号中心 x≈327→311，宽 16→18.3，从灰色约 #BBB8BB 变成白色。前三张封面近直角的边缘变为约 4 的圆角。首张封面 y≈516→512，行距仍为 64。Song • Laufey 宽约 80→84。
   - **Impact**: 按钮更靠近文字，右侧空白增大，省略号与歌名同样亮。

11. **[Full-bleed artist hero] 人脸过暗，艺名更宽且下沉** (`compare/s3-hero-header.png`, `src/screens/artist-profile-screen.tsx:112`, `src/screens/artist-profile-screen.tsx:210`)
   - **Evidence**: 主图仍高约 318。上方 (140, 80) 为 #C8A07A→#B18E6C，脸部 x=100–112、y=232–244 的平均色为 #855944→#412E24，底部头发和背景提前融入深灰。Laufey 可见宽度 142.3→165，字顶 y=263.3→268.3，字底距主图末端约 11→4。返回箭头左上角从 (26.7, 60.3) 移到 (20.3, 71.7)，外框 8.3×15.3→11×19。
   - **Impact**: 眼睛和脸部轮廓被阴影压暗，标题更贴近下沿，返回箭头更大、更低。

12. **[Listener count & action row] 听众数变宽，操作图标大小和间距改变** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile-screen.tsx:130`, `src/screens/artist-profile-screen.tsx:213`)
   - **Evidence**: 听众数宽 140→154.7，字顶 y=330.3→326。预览框边色约 #AAAAAA→#8A868E，转角更方。Follow 左缘 x=72→68，省略号左缘 x=171.3→161.7，白色变为 #B3B3B3。随机播放箭头从 22.7×20 缩到 18.3×14.3，交叉线更直。绿色圆内的黑三角约 14.7×16.7→16.7×18.7，尖角变圆。
   - **Impact**: 左侧三个操作更集中，随机播放比参考图弱，播放三角更醒目。

13. **[Artist content tabs] 标签下移，绿线离文字更远** (`compare/s3-actions-tabs.png`, `src/screens/artist-profile-screen.tsx:220`)
   - **Evidence**: 标签字顶 y≈415→422。Clips、Events、Merch 左缘分别右移约 5、8、5，后两项字宽分别约 46→44、43→41。绿线顶边 y=438→448.3，距 Music 字底约 11→15。下方 Popular 字顶随之从 y≈465 移到 473，首张封面从 y=500 移到 505。
   - **Impact**: 操作区与标签之间留白增多，选中线和下方内容整体偏低。

### Low
1. **[Screen 1 layout & canvas] 分区标题与上下内容的留白不均** (`compare/overview-screen-1.png`, `compare/s1-discover.png`, `src/screens/search-discover-screen.tsx:97`, `src/screens/search-discover-screen.tsx:108`)
   - **Evidence**: 画布 #141115 和左右 16 的留白一致。头像顶边 y≈75→71，搜索条顶边 y=127→123。三个分区标题与上一块内容的空隙从约 20–21 增至 27。Start browsing 和 Discover something new 到下方卡片的空隙分别约 17→14、21→14。三个标题可见宽度约 131→137、217→228、88→93。
   - **Impact**: 顶部略高，分区标题更宽，也更靠近下面的卡片。

2. **[Top artist result row] 艺人名加粗，认证勾由浅变深** (`compare/s2-artist-event.png`, `src/screens/search-results-screen.tsx:145`, `src/components/music/catalog-row.tsx:27`, `src/components/music/catalog-row.tsx:102`)
   - **Evidence**: 头像顶边 y≈171→165，Follow 顶边 y≈178→172。Laufey 字宽约 47→51，笔画更粗。蓝章宽约 11→13.3，左缘 x≈130→134，浅色勾变为接近背景的 #141115。
   - **Impact**: 整行靠近筛选栏，名字更重，蓝章内的勾变暗。

3. **[Popular tracks list] 曲目信息更紧，视频标记换了图形** (`compare/s3-popular-tracks.png`, `src/screens/artist-profile-screen.tsx:177`, `src/screens/artist-profile-screen.tsx:227`, `src/components/music/catalog-row.tsx:99`)
   - **Evidence**: 排名数字可见高度约 9.5→11，封面左缘 x=42→44，文字随之右移 2。首行歌名底与播放数顶的间隙约 13→10，前两行播放数宽约 72→79、65→76。第三行的框内播放三角变为摄像机轮廓，整行说明宽 129→144。省略号中心 x≈361→355，亮部约 #818181→#B3B3B3。
   - **Impact**: 行高仍为 64，但数字更显眼，歌名和播放数更近，右侧操作点也更亮。

COUNTS: H=0 M=13 L=3
