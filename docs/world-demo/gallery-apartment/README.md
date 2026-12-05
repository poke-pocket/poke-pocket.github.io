# 日式外廊公寓

单户面宽 15.00、进深 20.00，沿用原有入户轴线，东北角内收形成进深 3.65 的独立阳台。经公共外廊进入玄关后，西侧是干湿分离的卫浴，东侧是一字厨房，向北穿过障子门即可抵达起居区和阳台。每层三户，由西侧钢梯连接各层外廊，顶层可经北平台进入屋顶。尺寸均为游戏场景单位。

| 图纸 | 阅读方式 |
| --- | --- |
| [单户设计稿](unit-concept.png) | 从上往下看玄关、起居区和独立阳台的相对位置。 |
| [单户尺寸图](unit-plan.svg) | 中间户的墙体、门洞、家具和动线。端户在外侧墙增设上悬窗。 |
| [整栋分层图](floors.html) | 选择 2 至 10 层配置，再选择楼层或屋顶。各层标高随配置更新。 |
| [三户陈设实模对照](resident-interiors.jpg) | 默认陈设种子 17 下，102、201 和 203 室的起居布局及家具细节。 |
| [书桌电脑实模](study-computers.jpg) · [开机桌面](computer-desktop.jpg) | 四户书桌的实景，以及入座后看到的电脑桌面。 |
| [收纳家具近景](storage-furniture.jpg) | 四个住户家中的书架、落地挂衣架、玄关挂钩和阳台洗衣篮。 |
| [家具细节前后对照](furniture-detail.jpg) | 用相同种子与机位对照起居区和厨房。 |
| [102 室实模俯视](unit-model.png) | 从实际体素模型中取出一层，剖去顶板、门楣与遮挡俯视的灯具。 |

厨房沿东墙依次布置双头灶与烟机、备餐抽屉、水槽和冰箱。外廊一侧的房号牌与各户门号对应。入户门内外都有把手，向内全开时，把手与玄关鞋柜之间的净宽约为 1.89。住户绕过门扇前端即可在柜前换鞋。鞋柜和起居衣柜的上下两排都能分别推开左、右门。卫浴朝外廊的一侧设磨砂高窗，窗下的镜子正对洗面盆。床头贴东墙或西墙，沙发放在对侧。书桌与北窗共用中心线，沙发的两个座位均面向茶几。起身后，可从茶几两端走回起居区。厨卫与起居间的推拉门全开后保留一段拉手，方便从两侧关门。

「日式外廊公寓配置」中的「住户陈设」按种子和房号生成家具。相同种子和参数能还原每一户，也可以点「换一组陈设」重新搭配。可单独调整床靠东墙的比例、沙发与茶几尺寸、木色深暖程度、小家电配备率和装饰疏密。调高小家电配备率，会有更多住户在书桌上放电脑、在厨房用小电器。灶具、冰箱和洗衣机每户都有。书桌的长度和进深也按户变化。装饰疏密会影响桌上盆栽、文具和小狐狸或机器人手办出现的概率。尺寸图展示其中一种摆法。

「收纳家具配备率」调节各户配备书架、衣架和洗衣篮的概率。书架有两至四层，位于书桌一侧。壁挂衣架设在玄关，落地款靠书桌另一侧的实墙摆放。洗衣篮放在阳台洗衣机旁，机盖可完整翻起。

点击电脑后，角色会走到椅前坐下。镜头平滑移到屏幕正前方，屏幕自动点亮。桌面有便笺、时钟和四则计算器。便笺按电脑单独保存，时钟与游戏世界同步。按 Esc 可从应用返回桌面，再按一次即可离座。

钢梯临空一侧的扶手沿坡度连续设置。三层及以上的公寓，半层折返平台在北侧和西侧设护栏，南侧连接上下梯段。地面入口可直接进入第一段楼梯。屋后检修梯设在西端住户书桌窗旁的实墙上，屋顶护栏在梯口两侧收齐。

水槽和灶台下方各有两扇柜门，水槽柜内为盆底和排水管留出空间。入口旁的窄柜把铰链设在靠外墙的一边，住户可从厨房内侧取物。每户阳台西端设一台上开盖洗衣机，水阀固定在侧墙。机盖向上翻起，东侧通道可通往空调外机。外廊晾衣杆可在场景配置中开关。

尺寸图和模型共用 `tools/world-demo/src/gallery/unit-plan.json`。修改定位后，在项目根目录运行 `node scripts/draw-gallery-apartment.mjs` 更新图纸。公寓专项测试可用 `npx vitest run tools/world-demo/src/galleryApartment.test.ts` 运行。

<details><summary>内置 ImageGen 单户设计稿提示词</summary>

Use case: stylized-concept. A single Japanese gallery apartment, strictly orthographic straight down, north at the top, one roofless furnished dollhouse model on ivory paper. One unit only, outer rectangle proportion 15 wide x 20 deep plus an outdoor access gallery along its bottom (south). Architectural design study with precise walls, open doorways and gentle daylight. Layout: northeast corner is a private recessed balcony occupying the right half of the top 3.65 units, with pale concrete tile, open-air top edge and dark thin metal rail, an AC condenser in its far-right corner, framed sliding glass doors along its south edge. Northwest corner is interior, with an oak work desk and tucked stool exactly under a wide north-facing window. Bed midway along west wall with its pillows at west, low sage sofa on east wall faces a small low wood table. Low-pile woven oatmeal rug. A wood-trimmed paper screen sliding door in the cross wall leads down from this living/sleeping room into the entry/kitchen. The bottom 8.35 of the dwelling is service space: bottom left is enclosed bathroom, shower in its upper-left corner with a glass slider, WC lower-left, vanity lower-right; bath doorway in the east wall. Bottom right is the tiled genkan entered from the gallery below, slim shoe cabinet along its left edge, a compact single-wall kitchen of stove, hood, prep counter, sink and fridge along the east wall, everything faces west. Front (south) door hinged inward, slightly right of centre. Warm ash wood, subtle pale aqua tile, off-white plaster and muted charcoal trim. Crisp miniature voxel-friendly stepped joinery, furniture scale consistent, disciplined editorial architectural render. No text, dimensions, arrows, people, multi-unit building or perspective. Portrait framing, complete exterior edges, private balcony and gallery clearly differentiated.

</details>
