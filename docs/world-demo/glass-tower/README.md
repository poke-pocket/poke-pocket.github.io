# 玻璃大楼

商业裙房占地 100 × 76 米，与下沉广场同尺度。两座建筑均按每米 2 个场景单位建模，并使用同一角色。中部塔楼基座尺寸为 32 × 36 米，首层层高 4.4 米，其余楼层均为 3.6 米。三楼南侧退进 2.4 米，形成朝向内街的露台。

从南侧商业入口穿过内街，沿中轴进入大堂，左侧是接待与候客区，右侧是咖啡吧。北侧候梯厅的 A 至 D 四部客梯贯通各层。每层东北角分设男女卫生间，每间有四个带独立门的蹲位和两个洗手盆；男卫另设两个小便位。候梯厅旁设一间带坐便器、扶手和壁挂洗手盆的无障碍卫生间。北侧设有收货入口，可通过封闭的员工通道直达柜台后方。二楼有书架、选物展台、收银区与阅读座位。三楼及以上为办公区域，东侧折返楼梯与客梯均贯通所有营业楼层。

每个办公层设四组背靠背卡座，每组六席，共 24 个工位。每席配有电脑和可坐的办公椅，桌组共用低屏风，绿植放在组端。西侧走廊串联十人会议室、六人项目会议室、独立文印室和南侧洽谈室。会议套间布局将南侧分成两间四人会议室，各自有门。复印机、取纸台和耗材柜都在文印室内。办公层南侧设独立茶水间，内有水槽、咖啡机、微波炉、冰箱和双人桌。窗边沙发面向休息区，三楼中轴通往露台。

三楼露台从门槛到栏板都铺室外石板，排水槽沿栏板布置。坐在长椅上可以望向中庭，起身时落脚在长椅前方的石板步道。经过花箱时，通道最窄处约 1.4 米。候梯厅的双面吊牌朝进厅方向指引客梯和卫生间，朝出梯方向标出本层目的地，三楼可见公共露台的指引。

各层候梯厅东侧设有刷卡门，员工从这里进入柜后工作走道和物料间。物料柜贴两侧实墙布置，柜门朝向取货走道。首层书局和二楼书廊的独立书架均可从两面选书。二楼三排书架分前后两组，每组各四节，靠窗一侧也留有通道。收银、点单和取杯标识固定在各自的台面上，朝向顾客。

南街主入口正对塔楼大堂，东西两廊各有一个朝南的街口。门前缓坡与人行道相接，设置停车位时坡道随之延长，北侧卸货口也留出通道。六家店铺的收银机和台下抽屉朝向店员。食堂和面包店的后厨均从收货廊进入，冷藏柜、双槽洗涤池和备餐台沿墙布置，末端分别接炉灶和双层烤炉。

- [早期外观概念](concept.png)
- [裙房总平面](podium-plan.svg)
- [面包店后厨模型剖视](bakery-kitchen.jpg)
- [塔楼分层平面](floor-plans.svg)
- [早期模型的书架与靠窗通道](book-gallery.jpg)
- [早期模型的露台长椅与步道](terrace.jpg)
- 初版模型的[外观](exterior.jpg) · [首层大堂](lobby.jpg) · [三楼工作室](office.jpg) · [早期双会议室剖视](meeting-floor.jpg)

## 生成器

从 `tools/world-demo/src/glassTower.ts` 导入 `buildGlassTower(options?)`，调用后返回 `THREE.Group`。该模块同时导出 `GlassTowerOptions`、`defaultGlassTowerOptions` 与 `officeFloorRange`。

| 参数 | 可选值 | 默认值 |
| --- | --- | --- |
| `officeFloors` | 1 至 6 个办公层（总层数为 3 至 8 层） | `3` |
| `entranceSign` | 铜字门楣 `brass`、乳白灯箱 `opal`、柱面竖牌 `pier`，可在大堂前原地切换 | `brass` |
| `officeLayout` | `studio`（开放工位配会议室）或 `meeting`（四间会议室） | `studio` |

图纸与模型共用 `glassTower/plan.ts` 中的米制坐标。修改布局后，在仓库根目录运行 `node docs/world-demo/glass-tower/draw-plans.mjs` 即可更新分层平面。

四个客梯井各由对应的轿厢提供站立面，楼梯按每级踏面注册地面。地图区域、地面、碰撞体与可交互门分别通过 `userData.mapAreas`、`groundSurfaces`、`demoColliders` 与 `demoDoors` 进行注册。


<details><summary>塔楼概念稿的生成提示词（内置 ImageGen）</summary>

Architectural concept study, landscape board, single axonometric architectural model view from southwest, street at bottom. Freestanding modern five-storey glass office and retail building in a walkable voxel game, 25.2 metres wide by 19.2 deep, a two-storey glazed podium with a centered recessed/open south entrance under a slim champagne metal canopy, warm reception to west and espresso bar to east, three typical glazed office levels set back 2.4 metres from the south edge only; the podium roof terrace runs across this south edge. Pale blue-green glazing, dark teal mullions, warm bronze vertical fins at every third bay, ivory slab edges, slim rooftop plant enclosure. Subtle orthographic technical model rendering, block-built furniture discernible through lightly transparent glass, human-scale pedestrians at the approach. Off-white studio background, soft daylight, restrained architectural model photography, polished but feasible in three.js. No typography, no labels, no graphics, no watermarks.

</details>
