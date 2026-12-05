export interface NewsPhotoItem {
  src: string;
  caption: string;
}

export type NewsCardLayout =
  | 'lead_banner'
  | 'feature_tall'
  | 'photo_spotlight'
  | 'wide_horizontal'
  | 'text_wire'
  | 'photo_title'
  | 'archive_right_thumb';

export interface ServerAnnouncement {
  id: string;
  editionId: string;
  version: string;
  tag: string;
  date: string;
  title: string;
  body: string;
  layout?: NewsCardLayout;
  fullWidth?: boolean;
  photo?: string;
  photoCaption?: string;
  photos?: NewsPhotoItem[];
  reporter?: string;
  details?: string[];
}

export interface NewsEdition {
  id: string;
  version: string;
  issueNo: number;
  date: string;
  shortDate: string;
  title: string;
  subtitle: string;
  coverPhoto: string;
  weatherBrief: string;
  isLatest?: boolean;
  articles: ServerAnnouncement[];
}

/**
 * Global Pokémon Center Daily — Versioned Newspaper Editions (newest first).
 * Each edition groups the real shipped milestones of a release into a complete
 * front-page broadsheet issue.
 */
export const NEWS_EDITIONS: NewsEdition[] = [
  {
    id: 'ed_v2_6',
    version: 'v2.6',
    issueNo: 158,
    date: '12月5日',
    shortDate: '2026-12-05',
    title: 'Ink-Style 3D 像素点云渲染引擎上线！六大场景模型独立开关，一键压测与三档推荐配置',
    subtitle: '建筑/地形/花草/特效/角色/天空分项控制 · 硬件深度精准遮挡 · 4000 点云爆发 · 防抖自动调度',
    coverPhoto: '/sprites/news/news-night-streetlights-bus.png',
    weatherBrief: '全境光学观测站 19°C 晴朗 · 像素颗粒度 2x 清晰 · 深度轮廓描边稳定',
    isLatest: true,
    articles: [
      {
        id: 'ann_v2_6_ink_pixel_engine',
        editionId: 'ed_v2_6',
        version: 'v2.6',
        layout: 'lead_banner',
        tag: '科研突破',
        date: '12-05',
        title: 'Ink-Style 双通道 3D 像素与点云引擎实装！建筑、地形、花草、技能特效全部分类独立开关',
        body: '宝可梦技术研究所今日发布全新「3D 像素点云渲染 · Ink Style」图形引擎！依托 WebGL2 硬件深度回写技术，玩家可在「设置 → 性能/画质」中为建筑、地形、花草树木、技能特效、精灵角色、天空云雾六大类 3D 模型分别独立开关像素化、深度轮廓墨线与 6 套色板抖动（自然 / GBA / GBC / 水墨 / 霓虹）。精灵与 NPC 默认关闭二次像素化，既保留原版锐利像素立绘，又与风格化 3D 建筑保持毫秒级精准前后遮挡！',
        photo: '/sprites/news/news-night-streetlights-bus.png',
        photoCaption: '实景光学对比：建筑与地形开启 Ink-Style 墨线像素化，精灵与角色保持原版锐利立绘且完美遮挡',
        reporter: '西尔佛光学实验室 · 联合报道',
        details: [
          '六大 3D 模型分类支持自由组合：可单独仅对「建筑」开启墨线像素，或开启「建筑 + 地形 + 花草 + 技能特效」沉浸风格。',
          '深度反算 3D 法线双边缘着色：建筑屋脊、墙角与路牙自动勾勒 1px 暖色高光棱线，凹槽与外轮廓呈现深靛蓝彩色墨线，叠加 3D 世界空间体素颗粒与冷暖色相偏移阶梯色带！',
          '新增 3D 体积点云树冠（近景 2D 纸片树实时升级为随风摇曳的蓬松 3D 像素点团树冠）+ 飘浮光尘萤火 + 最高 4000 粒子觉醒/收服/首领击破点云爆发！',
          '「关闭」档位采用零额外 RenderTarget 直通架构，关闭后性能消耗严格为 0。',
        ],
      },
      {
        id: 'ann_v2_6_auto_benchmark',
        editionId: 'ed_v2_6',
        version: 'v2.6',
        layout: 'feature_tall',
        tag: '功能更新',
        date: '12-05',
        title: '防抖「自动」性能调度 + 2.5 秒设备实测压测！生成「轻松 / 标准 / 极限」三档专属推荐',
        body: '担心手机发烫或不同设备难以调参？新版画质设置现已内置「自动」自适应调度器与「2.5 秒一键设备压测」。自动模式采用非对称防抖机制（持续低于 38 FPS 达 6 秒才降档、高于 55 FPS 达 18 秒才升档，并附带 25–60 秒防抖冷却锁），告别画面忽清忽糊；点击压测则会在独立离屏画布实测 3D 场景、双通道着色器与 4000 粒子点云承载力，立即给出适配当前设备的「一、轻松 / 二、标准 / 三、极限」三套一键配置！',
        reporter: '宝可梦中心工程部',
        details: [
          '压测评分与三档推荐会自动保存在本地存档中，支持随时切换「一、轻松」「二、标准」「三、极限」或以压测结果启动「自动」模式。',
          '开启省电模式或低画质时会自动收敛描边与点云密度，确保移动设备续航与 60 帧顺滑手感。',
        ],
      },
    ],
  },
  {
    id: 'ed_v2_5',
    version: 'v2.5',
    issueNo: 157,
    date: '12月4日',
    shortDate: '2026-12-04',
    title: '超级进化 · 超极巨化 · 太晶三体系全面觉醒！野外头目现身原野，训练师双轨共鸣开启',
    subtitle: '110 种官方像素真形态实装 · 局内升级抽卡常驻觉醒 · 三位一体时空共鸣 · 野外巨型头目永久继承',
    coverPhoto: '/sprites/news/news-pixel-vfx-combat.png',
    weatherBrief: '密阿雷原野 18°C 晴 · 旷野地带 15°C 极巨云 · 帕底亚大坑 20°C 晶辉 · 洗翠高地 9°C 爽朗',
    isLatest: false,
    articles: [
      {
        id: 'ann_v2_5_true_awakening',
        editionId: 'ed_v2_5',
        version: 'v2.5',
        layout: 'lead_banner',
        tag: '联盟特刊',
        date: '12-04',
        title: '三体系真形态全面觉醒！110 种官方 Mega、超极巨、原始回归与 18 属性太晶实装 3D 战场',
        body: '宝可梦中心联盟今日正式解锁跨世代真形态共鸣系统！从超级喷火龙 X/Y、超级路卡利欧、超级快龙、原始固拉多/盖欧卡、小智版甲贺忍蛙，到超极巨拉普拉斯、超极巨皮卡丘、超极巨卡比兽，以及全物种通用的 18 属性真实 3D 菱面太晶钻晶体——110 种官方 2D 像素真形态（含异色）全面加入 3D 实时变身！玩家更可在掌机「亲密·外观」真形态工坊随时预览与自由切换偏好分支形态。',
        photo: '/sprites/news/news-pixel-vfx-combat.png',
        photoCaption: '战地实拍：超级喷火龙 X、超极巨拉普拉斯与太晶化快龙并肩作战，像素符文阵与 3D 太晶钻晶体交织绽放',
        photos: [
          {
            src: '/sprites/news/news-pixel-vfx-combat.png',
            caption: '超级进化脚下展开旋转像素符文阵，超极巨高空环绕三朵深红极巨云，太晶化悬浮真实 3D 菱面晶钻',
          },
          {
            src: '/sprites/news/news-trainer-summon-duel.png',
            caption: '三系真形态各具专属战斗机制：键石余震冲击波、极巨震地波与太晶碎晶折光连爆',
          },
        ],
        reporter: '宝可梦中心特派记者 · 希罗娜',
        details: [
          '超级进化 / 原始回归 / 羁绊变身每 2~3 次施法自动触发「键石余震冲击波」；原始固拉多与原始盖欧卡觉醒瞬间自动改写战场晴雨天气。',
          '超极巨化伙伴每隔数秒自动踩出「极巨震地波」，击退近身野怪、削减首领护盾并为全队刷新防护微光。',
          '18 属性太晶化支持全部 590+ 物种，击倒敌怪触发「太晶碎晶折光」溅射周围敌人并高效破盾充能。',
        ],
      },
      {
        id: 'ann_v2_5_trainer_resonance',
        editionId: 'ed_v2_5',
        version: 'v2.5',
        layout: 'feature_tall',
        tag: '研究档案',
        date: '12-04',
        title: '训练师升级 × 研究所研习双轨联动！局内抽卡常驻觉醒，三系同台引爆「三位一体共鸣」',
        body: '大木研究所联合联盟正式发布训练师共鸣晋升细则：局内训练师升级三选一新增「真形态常驻觉醒卡」「觉醒超频 +1」与 6 张改变打法的「流派契约卡」，抽中后伙伴本局永久保持真形态（幼年阶段亦可局内突破觉醒）！局外训练师等级（见习 Lv.1 → 冠军 Lv.6）与研究所新增 4 项真形态研习（键石共鸣、共鸣觉醒槽、头目雷达、时空催化仪）共同拓展常驻觉醒席位至 6/6 全队满编。',
        photo: '/sprites/news/news-trainer-summon-duel.png',
        photoCaption: '当队伍同时凑齐 Mega + 超极巨 + 太晶三体系，隐藏「三位一体共鸣」点亮并每 6 秒召唤天降星陨',
        reporter: '大木研究所首席研究员 · 小茂',
        details: [
          '6 种跨体系合鸣羁绊自动生效：双键石暴击、极巨双塔要塞回血、双棱镜极速冷却、霸主威压、全队 6/6 满员觉醒与隐藏「三位一体 · 时空大共鸣」。',
          '6 张横向流派契约（键石过载、头目猎手雷达、时空合鸣增幅、极巨震地要塞、太晶连锁折射、键石连斩处决）带来迥然不同的肉鸽构筑体验。',
          '同步新增 3 枚荣誉徽章（键石觉醒、时空三位一体、头目驯兽师）与 6 项全新成就奖励。',
        ],
      },
      {
        id: 'ann_v2_5_wild_alpha',
        editionId: 'ed_v2_5',
        version: 'v2.5',
        layout: 'wide_horizontal',
        tag: '生态实录',
        date: '12-04',
        title: '原野惊现巨型头目宝可梦！收服永久继承 1.24 倍巨躯与「霸主威压」，图鉴真形态图谱同步开放',
        body: '生态观测站通报：野外荒原开始稀有出现体型高达 1.42 倍、脚踏深红领地环的巨型「头目宝可梦」！头目战力彪悍且击败后必定倒地可投球收服；收服后将永久保留头目身份、高个体值保底、1.24 倍巨躯与「霸主威压」减速光环，更可与 Mega/超极巨/太晶双重叠加。此外，掌机图鉴详情页现已同步收录全部物种的「真形态图谱」，支持原色与异色一键切换鉴赏。',
        photo: '/sprites/news/news-random-wilds.png',
        photoCaption: '野外巨型头目自带深红领地符文环，收服后成为小队中最具压迫感的霸主王牌',
        reporter: '野外生态观测员 · 望罗',
        details: [
          '己方头目宝可梦出战默认享 +20% 最大 HP、+15% 技能伤害（可经研究所「头目雷达」进一步永久增幅），并自动震慑减速近身野怪。',
          '在掌机队伍、精灵球盒、详情页、收服结算卡及 3D 战场左上角头像均配有高辨识度直角像素「头目」徽章。',
          '打开掌机图鉴任意宝可梦的「进化路线」页签即可浏览其全部官方真形态与属性加成。',
        ],
      },
    ],
  },
  {
    id: 'ed_v2_4',
    version: 'v2.4',
    issueNo: 156,
    date: '11月30日',
    shortDate: '2026-11-30',
    title: '联盟野外对战新规施行！各地馆主携主力小队亲赴原野，宝可梦绝活与终结名场面全面觉醒',
    subtitle: '馆主与劲敌亲手抛球迎战 · 野生宝可梦各展拿手绝活 · 烈焰霜晶破土与十一系终结一击 · 实战渐进悟招',
    coverPhoto: '/sprites/news/news-trainer-summon-duel.png',
    weatherBrief: '常磐原野 16°C 晴 · 华蓝水岸 19°C 微风 · 尼比山道 12°C 朗日 · 未知荒野 15°C 晴',
    isLatest: false,
    articles: [
      {
        id: 'ann_v2_4_trainer_squads',
        editionId: 'ed_v2_4',
        version: 'v2.4',
        layout: 'lead_banner',
        tag: '联盟特刊',
        date: '11-30',
        title: '“出来吧，我的主力小队！”——各地道馆馆主与劲敌小茂巡游原野，亲手抛球发起正统编队对决',
        body: '宝可梦联盟今日发布原野巡回赛通告：小刚、小霞、马志士、莉佳、劲敌小茂以及各地短裤小子、迷你裙少女已全员携专属宝可梦队列奔赴野外！对战开启时，训练家们不再孤身犯险，而是稳坐后排亲手抛出精灵球逐一调度主力迎战；与此同时，野外宝可梦与各境守护者亦纷纷使出看家本领——突进撞击、高空俯冲、滚石毒雾与属性能量齐发，令荒野交锋更添几分真刀真枪的紧张感！',
        photo: '/sprites/news/news-trainer-summon-duel.png',
        photoCaption: '原野交锋现场实拍：对手退守后排掷出精灵球，大岩蛇与卡蒂狗破光而出，与皮卡丘、喷火龙正面针锋相对',
        photos: [
          {
            src: '/sprites/news/news-trainer-summon-duel.png',
            caption: '原野交锋现场实拍：对手退守后排掷出精灵球，大岩蛇与卡蒂狗破光而出，与皮卡丘、喷火龙正面针锋相对',
          },
          {
            src: '/sprites/news/news-pixel-vfx-combat.png',
            caption: '不同物种的宝可梦在实战中各显绝活：利爪猛扑、飞燕俯冲、巨石滚落与雷电天降令战场瞬息万变',
          },
        ],
        reporter: '宝可梦中心战地记者 · 芽衣',
        details: [
          '每位训练家与道馆馆主均携专属多宝可梦队列与剩余精灵球标记登场，需正面击败其派出的全部搭档方可赢得对战奖金、树果与道馆徽章；有主宝可梦受精灵球契约保护，无法被野外收服。',
          '城镇街头切磋同步沿用正式抛球出场仪式，让街角每一场以武会友都充满热血与礼仪。',
          '野外宝可梦与原野守护者全部依自身物种特性出招：格斗、岩石与飞禽类擅长蓄力冲撞与俯冲突袭，毒与岩石类偏爱高抛毒雾与滚石溅射，电、冰、龙、火与超能类则能召来落雷、岩柱、霜晶与星火。',
        ],
      },
      {
        id: 'ann_v2_4_organic_pixel_vfx',
        editionId: 'ed_v2_4',
        version: 'v2.4',
        layout: 'feature_tall',
        tag: '生态实录',
        date: '11-30',
        title: '烈焰裂空、霜晶破土！原野激战迎来高燃视觉盛宴，十一系终结一击震撼定格',
        body: '随队摄影师日前传回最新一组荒野实战影像：喷火龙吐出的炙热火束火花四溅、裂地而出的岩柱与冰晶棱角分明，每一次挥爪、落雷与冲击波都呈现出独一无二的跃动光芒！当强敌在最后一击中落败，更会随终结招式的属性迸发出十一类截然不同的光影名场面，令人目不暇接！',
        photo: '/sprites/news/news-pixel-vfx-combat.png',
        photoCaption: '暮色原野战地特写：喷火龙烈焰奔涌、皮卡丘召来分叉落雷，破土冰晶与岩刺在星芒中交相辉映',
        photos: [
          {
            src: '/sprites/news/news-pixel-vfx-combat.png',
            caption: '暮色原野战地特写：喷火龙烈焰奔涌、皮卡丘召来分叉落雷，破土冰晶与岩刺在星芒中交相辉映',
          },
          {
            src: '/sprites/news/news-trainer-summon-duel.png',
            caption: '巨型暴鲤龙、大岩蛇与苍翠古木林海同框亮相，让野外探索的临场压迫感与自然层次倍增',
          },
        ],
        reporter: '宝可梦中心摄影记者 · 健太',
        details: [
          '火焰光束、能量护盾、月牙剑气、风暴气旋、闪电链与岩冰尖刺呈现出灵动多变的像素光影与立体块面轮廓，每次出招的形态、火花与闪烁节奏各具风采。',
          '击败对手的瞬间将随招式属性绽放十一类专属终结名场面——烈焰爆裂、水浪飞溅、残余电弧、冰晶崩碎、暗影漩涡与念力光柱，并伴随多种击飞退场姿态；终结守护者与精英强敌时更有瞬间慢镜定格。',
          '同步还原暴鲤龙、大岩蛇等巨型宝可梦的真实庞大身姿，以及古木参天、灌木错落的野外多层级植被生态。',
        ],
      },
      {
        id: 'ann_v2_4_progressive_levelup',
        editionId: 'ed_v2_4',
        version: 'v2.4',
        layout: 'photo_spotlight',
        tag: '训练家手记',
        date: '11-30',
        title: '一招起步、越战越强！大木博士揭秘宝可梦实战悟招规律，十一项特训方向因材施教',
        body: '大木研究所最新一期《训练家培育手记》指出，初入荒野的宝可梦往往从最拿手的一记招牌招式起步，在历经一场场激战升级后，才会在关键时刻灵光一闪领悟全新绝招，或是将原有绝活锤炼得更加凌厉——出手骤快、连发加倍、范围拓宽、穿透破阵，走出千变万化的独家战术！',
        photo: '/sprites/news/news-random-world-roguelike.png',
        photoCaption: '荒野远征培育记录：随着实战经验积累，每只搭档都会领悟新招或打磨专属绝活，形成独一无二的队伍配合',
        photos: [
          {
            src: '/sprites/news/news-random-world-roguelike.png',
            caption: '荒野远征培育记录：随着实战经验积累，每只搭档都会领悟新招或打磨专属绝活，形成独一无二的队伍配合',
          },
        ],
        reporter: '大木研究所特约专栏 · 莎莉娜',
        details: [
          '升级抉择不再千篇一律，而是随搭档成长涌现「领悟全新招式」「单一招式专项精进」「全队协同提升」与「野外应急补给」等多元契机。',
          '单招专项精进涵盖威力、攻速、连发数量、覆盖范围、穿透层数、暴击锋芒、生命吸取与异常状态触发等十一个实战方向，轻松雕琢专属王牌。',
          '探险手账同步增设高空巡航与踏浪前行许可，方便热爱风光的训练家随心纵览山海全貌。',
        ],
      },
    ],
  },
  {
    id: 'ed_v2_3',
    version: 'v2.3',
    issueNo: 155,
    date: '11月30日',
    shortDate: '2026-11-30',
    title: '全九世代八百余种正统招式集结成典！未知无缝大荒野面向全体训练家开放远征',
    subtitle: '865 记正统招式图谱与实战演武台 · 十八属性徽章体系 · 每次出发皆遇全新地貌的未知秘境',
    coverPhoto: '/sprites/news/news-random-world-roguelike.png',
    weatherBrief: '未知荒野 18°C 晴 · 苍翠河谷 16°C 微风 · 霜峰雪原 -2°C 飘雪 · 翠绿密林 21°C 多云',
    articles: [
      {
        id: 'ann_v2_3_865_moves_icons',
        editionId: 'ed_v2_3',
        version: 'v2.3',
        layout: 'lead_banner',
        tag: '招式大典',
        date: '11-30',
        title: '《全国招式大典》重磅付梓！跨越九大世代 865 记正统绝招归档，招式演武台随时观摩',
        body: '联盟招式研究院历时数月编纂，终于将横跨关都至帕底亚九大世代的 865 记正统招式与全图鉴 1,025 只宝可梦的习得谱系完整收录！如今翻开招式档案，不仅能以十八枚属性徽章与两百余枚手绘招式纹章快速检索，更可在「招式演武台」中即时观摩每一招的实战风采！',
        photo: '/sprites/news/news-pixel-vfx-combat.png',
        photoCaption: '全套正统招式接入实战体系，涵盖烈焰光束、连锁闪电、守住护盾、冰晶牢笼与经典战术辅助绝招',
        photos: [
          {
            src: '/sprites/news/news-pixel-vfx-combat.png',
            caption: '全套正统招式接入实战体系，涵盖烈焰光束、连锁闪电、守住护盾、冰晶牢笼与经典战术辅助绝招',
          },
          {
            src: '/sprites/news/news-national-dex-1025.png',
            caption: '图鉴、队伍与战术手账全面换装精致招式档案卡，点开任意招式即可在演武台实时预览演示',
          },
        ],
        reporter: '联盟招式研究院 · 健太',
        details: [
          '完整囊括强攻绝招与守住、反射壁、治愈铃声、剑舞、龙之舞、催眠粉、鬼火、电磁波等十二类经典战术辅助与状态招式，攻防博弈全面升温。',
          '肉盾型宝可梦习得前排护主挑衅与弹幕拦截本领，全队出发前均由宝可梦中心免费恢复至充沛状态，并支持一键照料全队。',
          '每一记招式均配齐专属像素纹章与十八属性徽章分类，助力训练家出征前从容构筑梦幻阵容。',
        ],
      },
      {
        id: 'ann_v2_3_infinite_random_world',
        editionId: 'ed_v2_3',
        version: 'v2.3',
        layout: 'feature_tall',
        tag: '秘境开拓',
        date: '11-30',
        title: '未知秘境远征启航！山脉、河谷、霜峰与沙海自然延展，每次踏程皆遇崭新天地',
        body: '冒险家公会今日宣布，通往「随机未知世界」的远征大门已正式成为宝可梦中心首要出发通道！每一次启程，训练家都将踏足一片前所未见的广袤原野——连绵雪峰、蜿蜒碧河、幽深松林与金黄沙海无缝相连，还有脾性各异的野生宝可梦与隐居深处的原野守护者静候挑战！',
        photo: '/sprites/news/news-random-world-roguelike.png',
        photoCaption: '未知秘境全景实拍：错落参天松林、碧波河谷与远方雪山无缝相连，训练家携皮卡丘与妙蛙种子偶遇巨型暴鲤龙',
        photos: [
          {
            src: '/sprites/news/news-random-world-roguelike.png',
            caption: '未知秘境全景实拍：错落参天松林、碧波河谷与远方雪山无缝相连，训练家携皮卡丘与妙蛙种子偶遇巨型暴鲤龙',
          },
          {
            src: '/sprites/news/news-szhk-coast.png',
            caption: '随行等高线勘探图精准描绘每片新秘境的山脊、水域与古道，陪伴训练家纵横千里原野',
          },
        ],
        reporter: '野外生态勘探队 · 莎莉娜',
        details: [
          '每段远征皆会展开一片全新的独立荒野地貌与等高线勘探图，山岭、水域、树海与岩壑浑然天成。',
          '野生宝可梦展现出温顺、护地与好战三种真实生态习性；深入荒野久留更有机会惊动步步升级的传说级守护者。',
          '宝可梦中心大厅服务栏进一步精简明快，卡带档案柜移至顺手位置，随行旅途更加从容自在。',
        ],
      },
    ],
  },
  {
    id: 'ed_v2_2',
    version: 'v2.2',
    issueNo: 154,
    date: '11月30日',
    shortDate: '2026-11-30',
    title: '全国图鉴全 1,025 只宝可梦大合流！三大地区 292 位市民与旅人齐聚街头',
    subtitle: '1～9 世代 1,025 只宝可梦全收录 · 关都/丰缘/神奥 292 位市民进驻 · 3D 全息珍藏卡丝滑直切',
    coverPhoto: '/sprites/news/news-national-dex-1025.png',
    weatherBrief: '上海 13°C 晴 · 东京 15°C 晴 · 帕底亚 22°C 朗日 · 神奥 4°C 微雪 · 丰缘 24°C 海风',
    articles: [
      {
        id: 'ann_v2_2_national_dex_1025',
        editionId: 'ed_v2_2',
        version: 'v2.2',
        layout: 'lead_banner',
        tag: '图鉴盛典',
        date: '11-30',
        title: '历史性里程碑！第 1 至第 9 世代全 1,025 只宝可梦完成统一建档，世代筛选与秒搜上线',
        body: '全球宝可梦中心今日宣布，自 #0001 妙蛙种子至 #1025 桃歹郎共计 1,025 只全国图鉴宝可梦（589 个完整进化家族）已全部统一收录入库！全部精灵均采用统一规格的 44×44 像素风形象与 8 方向大世界步行姿态，并配齐官方正版叫声与专属招式！',
        photo: '/sprites/news/news-national-dex-1025.png',
        photoCaption: '滨海宝可梦中心广场举办全国图鉴 1,025 只盛典：皮卡丘、路卡利欧、甲贺忍蛙、新叶喵与苍穹裂空座同框亮相',
        photos: [
          {
            src: '/sprites/news/news-national-dex-1025.png',
            caption: '滨海宝可梦中心广场举办全国图鉴 1,025 只盛典：皮卡丘、路卡利欧、甲贺忍蛙、新叶喵与苍穹裂空座同框亮相',
          },
          {
            src: '/sprites/news/news-chinese-palettes.png',
            caption: '全部 1,025 只宝可梦均已统一像素密度、朝向与 40×40 专属像素头像，三大盲盒与五大野外生态全面扩容',
          },
        ],
        reporter: '宝可梦中心环球记者 · 芽衣',
        details: [
          '全图鉴涵盖关都、城都、丰缘、神奥、合众、卡洛斯、阿罗拉、伽勒尔、帕底亚九大世代全部 1,025 只宝可梦，包括全世代御三家、历代准神、传说的宝可梦与幻之宝可梦。',
          '图鉴页面新增「1～9 世代快速筛选条」与「即时搜索框」，支持按中文名、进化形态名、英文名、属性或图鉴编号（如 384 / 阿尔宙斯 / 故勒顿）瞬时定位。',
          '图鉴网格、球盒与编队列表全面启用轻量静态像素图与按需渲染优化，浏览全 589 家族列表依旧丝滑不卡顿；详情页、珍藏卡、房间与战斗保留灵动动画。',
        ],
      },
      {
        id: 'ann_v2_2_292_npcs',
        editionId: 'ed_v2_2',
        version: 'v2.2',
        layout: 'feature_tall',
        tag: '人文街景',
        date: '11-30',
        title: '三地跨区交流季启幕！关都、丰缘、神奥共 292 位市民、道馆馆主与旅人现身城市街头',
        body: '随着跨区客运专线扩容，来自关都（78 位）、丰缘（99 位）与神奥（116 位）共计 292 位拥有原生四方向步行像素动画的经典角色陆续漫步于城市广场、林荫大道与公交站台，带来十类街头服务与跨地区趣味双人闲聊！',
        photo: '/sprites/news/news-night-streetlights-bus.png',
        photoCaption: '夜幕街角实拍：三地市民、馆主与旅人在路灯下漫步交谈并搭乘城际公交',
        photos: [
          {
            src: '/sprites/news/news-night-streetlights-bus.png',
            caption: '夜幕街角实拍：三地市民、馆主与旅人在路灯下漫步交谈并搭乘城际公交',
          },
          {
            src: '/sprites/news/news-national-dex-1025.png',
            caption: '街头偶遇的乔伊护士、大木/小田卷/山梨博士、冠军竹兰、大吾及各界达人均配有专属人设对话与功能互动',
          },
        ],
        reporter: '宝可梦中心民生记者 · 莎莉娜',
        details: [
          '292 位 NPC 涵盖医护、美食摊主、铁匠、占卜师、导游、摄影师、研究员、挑战者、道馆馆主与地区冠军等丰富职业，各具独立台词与可触发服务。',
          '新增多组跨地区彩蛋双人闲聊（如小智/赤红、小刚、大吾、竹兰、满充、希罗娜与各地研究员相遇时的互动对白），对话气泡去除了繁琐分页。',
          '全部角色按关都 / 丰缘 / 神奥 1:1:1 均衡亮相城市街道，并完整适配自然站立与原生步行循环，彻底告别畸形拼接帧。',
        ],
      },
      {
        id: 'ann_v2_2_collectible_card_v2',
        editionId: 'ed_v2_2',
        version: 'v2.2',
        layout: 'photo_spotlight',
        tag: '收藏特刊',
        date: '11-30',
        title: '3D 实体全息珍藏闪卡丝滑升级：支持进化形态直切、原地切卡与键盘快翻',
        body: '西尔佛光学工坊对图鉴 3D 全息珍藏卡进行了底层合成加速改造！如今展开闪卡、鼠标 3D 倾斜反光与连续切换不同宝可梦均能稳定保持高帧流畅，卡牌底部同步增设进化阶段与上一只/下一只直切控制栏！',
        photo: '/sprites/news/news-satellite-weather-save.png',
        photoCaption: '西尔佛工坊全息闪卡展台：支持就地一键切换进化阶段与相邻图鉴宝可梦',
        photos: [
          {
            src: '/sprites/news/news-satellite-weather-save.png',
            caption: '西尔佛工坊全息闪卡展台：支持就地一键切换进化阶段与相邻图鉴宝可梦',
          },
        ],
        reporter: '西尔佛工程特讯 · 健太',
        details: [
          '重构全息镭射层、高光层与掌机转台动效为纯 GPU 合成变换，鼠标倾斜零 React 重渲染，切卡无掉帧、无闪白。',
          '卡片底部新增紧凑切卡栏：支持一键切换进化阶段（如皮卡丘 · 雷丘 · 闪光雷丘）、前后翻阅全图鉴、点击翻面（快捷键 F）与收起（Esc），键盘 ← / → 可连续翻卡。',
          '闪卡展开状态下直接点击左侧掌机进化路线节点亦可原地平滑换卡，掌机图鉴详情页实时联动同步。',
        ],
      },
    ],
  },
  {
    id: 'ed_v2_1',
    version: 'v2.1',
    issueNo: 153,
    date: '11月29日',
    shortDate: '2026-11-29',
    title: '城市夜景照明与双光源动态剪影工程竣工！巴士与列车车厢灯光全线点亮',
    subtitle: '双光源实时像素剪影 · 三层楼高路灯连片照明 · 全像素司乘与车厢暖灯上线',
    coverPhoto: '/sprites/news/news-night-streetlights-bus.png',
    weatherBrief: '上海 11°C 晴夜 · 深圳 21°C 微风 · 东京 13°C 星空 · 札幌 -1°C 晴',
    articles: [
      {
        id: 'ann_v2_1_night_lighting',
        editionId: 'ed_v2_1',
        version: 'v2.1',
        layout: 'lead_banner',
        tag: '城市光影',
        date: '11-29',
        title: '全城夜间照明升级完工：三层高路灯连片照亮大道，双光源像素剪影投影震撼实装',
        body: '市政照明署今日点亮新一代三层楼高城市路灯与商铺门廊溢光系统！所有训练家、随行宝可梦与街头市民均已告别旧式静态圆影，正式接入随太阳、月光与双路灯实时变化的像素轮廓剪影投影！',
        photo: '/sprites/news/news-night-streetlights-bus.png',
        photoCaption: '夜色下的城市主干道实拍：连片暖金路灯光池与行人宝可梦实时投射出清晰双光源剪影',
        photos: [
          {
            src: '/sprites/news/news-night-streetlights-bus.png',
            caption: '夜色下的城市主干道实拍：连片暖金路灯光池与行人宝可梦实时投射出清晰双光源剪影',
          },
          {
            src: '/sprites/news/news-szhk-coast.png',
            caption: '白昼与黄昏时段同步随太阳方位拉长轮廓剪影，建筑受光不再闪烁跳变',
          },
        ],
        reporter: '宝可梦中心前线记者 · 芽衣',
        details: [
          '城市路灯抬升至三层建筑高度并连片覆盖干道，同步实装路面暖色光池、体积光锥与动态点光源照明。',
          '角色、宝可梦与 NPC 全部升级为单次绘制双光源像素剪影投影：在两盏路灯间行走时可清晰看到双侧柔和交错的实时轮廓影子。',
          '彻底修复移动过程中建筑受光闪烁与门廊灯光截断问题，昼夜光影衔接更为自然沉浸。',
        ],
      },
      {
        id: 'ann_v2_1_vehicle_passengers',
        editionId: 'ed_v2_1',
        version: 'v2.1',
        layout: 'feature_tall',
        tag: '交通民生',
        date: '11-29',
        title: '公交、出租车、餐车与高铁全面配备像素司机与随机乘客，车厢暖光内灯夜间同步亮起',
        body: '城市交通局联合铁路总署完成全线客运升级：穿梭街头的双层与单层公交、出租车、私家车、餐车及城际高铁均已入驻 2D 像素司机与形态各异的随机乘客，夜间车厢内灯同步点亮，透过车窗一目了然！',
        photo: '/sprites/news/news-rail-viaduct.png',
        photoCaption: '夜行公交与高架城际快线车厢亮起柔和暖灯，司乘人员坐姿清晰自然',
        photos: [
          {
            src: '/sprites/news/news-rail-viaduct.png',
            caption: '夜行公交与高架城际快线车厢亮起柔和暖灯，司乘人员坐姿清晰自然',
          },
          {
            src: '/sprites/news/news-night-streetlights-bus.png',
            caption: '全城客运车辆与餐车已覆盖上百位随机像素乘客造型，坐姿贴合座椅且无穿模遮挡',
          },
        ],
        reporter: '城市交通特派员 · 健太',
        details: [
          '全城公交、出租车、轿车、SUV、流动餐车与高速列车均配备专属像素司机，并由 129 位像素市民随机搭车出行。',
          '车厢内灯支持随昼夜自动亮起与在设置中自由调节，夜晚隔窗可见温暖车厢光影与乘客轮廓。',
          '精细校正了坐姿贴图比例与座椅/扶手间隙，彻底避免车厢内人物截断或穿模。',
        ],
      },
      {
        id: 'ann_v2_1_city_perf',
        editionId: 'ed_v2_1',
        version: 'v2.1',
        layout: 'photo_spotlight',
        tag: '市政简讯',
        date: '11-29',
        title: '道路块生成提速 14 倍！主干道 180 米视野与街区绿化规整全面落地',
        body: '城建工程队采用建筑合批实例化与体素网格优化技术，令道路区块生成速度飙升 14 倍，同时保留 180 米宽广干道视距并清理了影响通行的非公园行道杂树；界面按键同步换装精致像素阶梯弧形投球速切与分层 Esc 返回体验！',
        photo: '/sprites/news/news-rail-repaired.png',
        photoCaption: '优化后的城市干道视野开阔流畅，远近建筑合批渲染大幅降低显卡开销',
        photos: [
          {
            src: '/sprites/news/news-rail-repaired.png',
            caption: '优化后的城市干道视野开阔流畅，远近建筑合批渲染大幅降低显卡开销',
          },
        ],
        reporter: '西尔佛工程特讯 · 健太',
        details: [
          'RoadKit 道路区块生成提速 14 倍，配合体素贪心合并与建筑实例化合批，大幅减少卡顿与显存泄漏。',
          '清理非公园城市街区的杂树与杂草，保留公园葱郁绿意的同时让车行与步行视野更加通透。',
          '新增 Esc 分层优先关闭弹窗/下拉栏逻辑，投球速切弧线重绘为锐利像素阶梯曲线，并移除多余默认焦点外框。',
        ],
      },
    ],
  },
  {
    id: 'ed_v2_0',
    version: 'v2.0',
    issueNo: 152,
    date: '11月28日',
    shortDate: '2026-11-28',
    title: '全球卫星气象实景上线，多禁区现传说级异常天象！无限卡带存档管家启用',
    subtitle: '像素卫星流体云图与禁区异象 · 无限卡带多槽存档与跨页护锁 · 3D 实体珍藏卡初登场',
    coverPhoto: '/sprites/news/news-satellite-weather-save.png',
    weatherBrief: '深港湾 24°C 晴 · 青藏高原 暴雪警戒 · 太平洋 强旋风异象 · 南极圈 极寒封锁',
    articles: [
      {
        id: 'ann_v2_0_satellite_weather',
        editionId: 'ed_v2_0',
        version: 'v2.0',
        layout: 'lead_banner',
        tag: '全球气象',
        date: '11-28',
        title: '全球卫星气象台启用流体像素云图！西北高原、大洋与极地观测到传说级异象封锁',
        body: '全球宝可梦气象中心正式上线连续域变形流体像素卫星云图，以真实不规则地理边界呈现全球气象异象！西北高原、中东大漠、深海洋面与南极洲因受传说宝可梦能量干扰暂列高危禁区，深港湾与维多利亚港海岸线亦已高精度复原！',
        photo: '/sprites/news/news-satellite-weather-save.png',
        photoCaption: '全球卫星气象指挥大厅实拍：巨屏实时演算像素流体云带与各禁区传说异象边界',
        photos: [
          {
            src: '/sprites/news/news-satellite-weather-save.png',
            caption: '全球卫星气象指挥大厅实拍：巨屏实时演算像素流体云带与各禁区传说异象边界',
          },
          {
            src: '/sprites/news/news-szhk-coast.png',
            caption: '海岸雷达噪点滤除完毕，深圳湾与维多利亚港水陆轮廓在 2D 地图与 3D 地形中精准还原',
          },
        ],
        reporter: '全球生态特约记者 · 莎莉娜',
        details: [
          '全球地图以连续流体像素卫星云图取代圆斑贴图，结合真实地理边界展示各传说禁区异象与陆路风险提示。',
          '地图缓存采用 1.8× 过扫描与自适应 1-2-5 经纬网格步长，缩放与拖拽边缘零白边、零黑屏，异象遮罩缓存提速 60 倍。',
          '过滤海岸城市 0 米雷达噪点并恢复双环连贯水体判定，精准重现深圳湾与维多利亚港全貌。',
        ],
      },
      {
        id: 'ann_v2_0_save_manager',
        editionId: 'ed_v2_0',
        version: 'v2.0',
        layout: 'feature_tall',
        tag: '西尔佛档案',
        date: '11-28',
        title: '西尔佛发布新一代「掌机卡带存档管家」：无限动态槽位、存档码迁徙与跨标签防冲突护锁',
        body: '为保障训练家珍贵旅途永不丢失，西尔佛正式在掌机系统设置中内置卡带存档管家：支持无限动态存档槽、顶部空槽一键新建、PKP1 存档码 / JSON 导入导出、URL 独立存档参数隔离以及跨标签页互斥 Web Lock 保护！',
        photo: '/sprites/news/news-handheld-mobile.png',
        photoCaption: '掌机内置卡带存档终端：多标签页打开同一槽位时直接在 LCD 屏内提示一键安全接管或切槽',
        photos: [
          {
            src: '/sprites/news/news-handheld-mobile.png',
            caption: '掌机内置卡带存档终端：多标签页打开同一槽位时直接在 LCD 屏内提示一键安全接管或切槽',
          },
        ],
        reporter: '西尔佛工程特讯 · 健太',
        details: [
          '支持无限动态存档槽（记录上次游玩时间、队长与图鉴进度）、自动备份、PKP1 紧凑存档码及完整 JSON 导入导出。',
          '引入浏览器级 Web Lock 槽位互斥锁与掌机 LCD 原生冲突切换页，彻底杜绝多开网页误覆盖存档，同时支持 ?save= 参数独立隔离测试档。',
          '掌机菜单同步换装 30×30 定制像素图标，所有 PixelGrid 图标合并同类色路径减少 93% DOM 节点，关闭掌机与后台 3D 暂停更丝滑。',
        ],
      },
      {
        id: 'ann_v2_0_collectible_debut',
        editionId: 'ed_v2_0',
        version: 'v2.0',
        layout: 'photo_spotlight',
        tag: '收藏速报',
        date: '11-28',
        title: '图鉴首推「3D 实体全息珍藏卡」：掌机转台侧倾、四角翻面与轻点听叫声惊艳亮相',
        body: '宝可梦图鉴详情页即日起支持一键展开大尺寸 3D 实体全息珍藏卡！开启瞬间掌机优雅向左转台侧倾，卡面支持鼠标 3D 倾斜折射虹光、点击宝可梦聆听原声叫声，轻点任意四角即可翻转欣赏烫金精灵球卡背！',
        photo: '/sprites/news/news-lab-shiny.png',
        photoCaption: '全息珍藏闪卡首展：涵盖属性金属边框、HP/弱点/抵抗档案、代表招式与烫金卡背',
        photos: [
          {
            src: '/sprites/news/news-lab-shiny.png',
            caption: '全息珍藏闪卡首展：涵盖属性金属边框、HP/弱点/抵抗档案、代表招式与烫金卡背',
          },
        ],
        reporter: '宝可梦中心环球记者 · 芽衣',
        details: [
          '点击图鉴详情页右上角「珍藏卡」或任意进化阶段卡片即可展开对应形态的实体全息闪卡。',
          '卡面完整收录宝可梦英文名、HP、身高体重、特性、代表招式、弱点抵抗与专属图鉴编号，SR/SSR 拥有更华丽的虹彩全息层。',
          '点击卡片中央精灵可触发跳跃欢呼与原声叫声，点击卡面四角均可按对应方向物理翻转查看卡背。',
        ],
      },
    ],
  },
  {
    id: 'ed_v1_9',
    version: 'v1.9',
    issueNo: 151,
    date: '11月27日',
    shortDate: '2026-11-27',
    title: '新一代投球速切装置发布，全球训练师等级与徽章展示体系革新',
    subtitle: '长按速切 9 种精灵球 · 全球等级阶梯 · 研究所深研至 Lv.10',
    coverPhoto: '/sprites/news/news-handheld-mobile.png',
    weatherBrief: '上海 12°C 晴 · 东京 14°C 晴 · 伦敦 9°C 细雨 · 纽约 7°C 多云 · 悉尼 23°C 晴',
    articles: [
      {
        id: 'ann_v1_9_ball_switcher',
        editionId: 'ed_v1_9',
        version: 'v1.9',
        layout: 'lead_banner',
        tag: '装备革新',
        date: '11-27',
        title: '全球宝可梦中心发布新一代投球速切装置：长按瞬切 9 种球类，分级捕获率全面实装',
        body: '全球宝可梦中心装备研发署今日向全境训练家推送新款轮盘投球组件：轻点即可直接投掷当前选定精灵球，长按即可在左侧展开全图标球盒栏，秒切超级球、高级球、先机球、捕网球、黑暗球、计时球乃至必中大师球！',
        photo: '/sprites/news/news-handheld-mobile.png',
        photoCaption: '新款左置精灵球速切组件实拍：长按即弹出 9 种持有精灵球图标栏',
        photos: [
          {
            src: '/sprites/news/news-handheld-mobile.png',
            caption: '新款左置精灵球速切组件实拍：长按即弹出 9 种持有精灵球图标栏',
          },
          {
            src: '/sprites/news/news-gym-arena.png',
            caption: '不同品级与情境专用球现已分别生效：夜间黑暗球、水/虫捕网球、开局先机球与大师球必中机制全线验证通过',
          },
        ],
        reporter: '宝可梦中心环球记者 · 芽衣',
        details: [
          '标准精灵球保持无限补给；超级球（1.6×）、高级球（2.3×）、大师球（100% 必中）及各类情景球均在野外收服判定中真实生效。',
          '捕网球对水/草系加成显著，先机球在遭遇初期表现极佳，黑暗球于黄昏及夜晚自动触发高额倍率，计时球则随战斗回合递增收服率。',
          '训练家菜单同步接入《宝可梦中心日报》头条入口与研究所直达快捷入口，各子页面统一支持层级返回导航。',
        ],
      },
      {
        id: 'ann_v1_9_global_ranks',
        editionId: 'ed_v1_9',
        version: 'v1.9',
        layout: 'feature_tall',
        tag: '全球联讯',
        date: '11-27',
        title: '全球训练师等级体系去地域化！17 枚跨区徽章与 6 格自选展示柜正式开放',
        body: '全球宝可梦中心联盟宣布启用统一的无地域训练师等级阶梯——从「见习训练师 Lv.1」一路晋升至「冠军训练师 Lv.6」，并扩充至 17 枚跨区域道馆与荣誉徽章，支持任选 6 枚钉选至顶部信息卡展示或设为追逐目标！',
        photo: '/sprites/news/news-gym-reopen.png',
        photoCaption: '全球宝可梦中心认证大厅启用全新 6 格自选展示与目标追踪徽章盒',
        photos: [
          {
            src: '/sprites/news/news-gym-reopen.png',
            caption: '全球宝可梦中心认证大厅启用全新 6 格自选展示与目标追踪徽章盒',
          },
          {
            src: '/sprites/news/news-gym-arena.png',
            caption: '跨城巡礼、道馆挑战与大师荣誉三大类别共计 17 枚徽章已全数入库',
          },
        ],
        reporter: '宝可梦中心前线记者 · 芽衣',
        details: [
          '全新标准训练师等级阶梯：见习训练师（Lv.1）→ 进阶训练师（Lv.2）→ 精英训练师（Lv.3）→ 王牌训练师（Lv.4）→ 大师训练师（Lv.5）→ 冠军训练师（Lv.6）。',
          '玩家可在研究所「徽章与等级」页自由钉选最多 6 枚已获徽章或未获目标徽章，主界面左上角徽章盒实时同步点亮与追踪。',
          '系统设置键位页新增完整 3D 冒险与战斗全快捷键一览表，并修复 3D 场景热键偶发冲突。',
        ],
      },
      {
        id: 'ann_v1_9_lab_squad',
        editionId: 'ed_v1_9',
        version: 'v1.9',
        layout: 'photo_spotlight',
        tag: '特训专刊',
        date: '11-27',
        title: '研究所永久强化突破至 Lv.10！队伍一键休整与原位互动全面升级',
        body: '全球研究所将多项核心强化上限拓展至 Lv.10 并引入更具成长深度的阶梯星沙曲线；队伍管理界面新增一键治疗、一键喂食、自动编队与按级排序，精灵详情页亦支持原位快速喂果、治疗与洗澡！',
        photo: '/sprites/news/news-mega-lab.png',
        photoCaption: '研究所深度特训台升级完工，训练上限最高拓展至 Lv.10',
        photos: [
          {
            src: '/sprites/news/news-mega-lab.png',
            caption: '研究所深度特训台升级完工，训练上限最高拓展至 Lv.10',
          },
          {
            src: '/sprites/news/news-lab-shiny.png',
            caption: '队伍卡片新增 HP / 饱食度 / 经验条与异常角标，整备一目了然',
          },
        ],
        reporter: '全球科研特约记者 · 莎莉娜',
        details: [
          '研究所训练、韧性、敏捷、钻研、贸易、财运等核心项目上限拓展至 Lv.10，配套分段成长星沙消耗曲线，长线养成更有目标感。',
          '队伍管理页标签精简为紧凑图标序号与右上角人数角标，底部常驻一键治疗、一键喂食、自动编队与按级排序。',
          '精灵详情页新增原位快捷照料栏，无须切回球舱即可直接选择树果喂食、一键恢复体力与清洁互动。',
        ],
      },
    ],
  },
  {
    id: 'ed_v1_8',
    version: 'v1.8',
    issueNo: 150,
    date: '11月26日',
    shortDate: '2026-11-26',
    title: '东亚 14 城跨海航路全线复航！华夏古道观测到地域限定变色个体',
    subtitle: '东亚 14 城道馆复航 · 华夏地域限定色 · 西尔佛掌机固件检修',
    coverPhoto: '/sprites/news/news-east-asia-tour.png',
    weatherBrief: '上海 18°C 晴 · 深圳/香港 25°C 多云 · 东京/京都 16°C 樱风 · 札幌/哈尔滨 -3°C 小雪',
    articles: [
      {
        id: 'ann_east_asia_14_gyms',
        editionId: 'ed_v1_8',
        version: 'v1.8',
        layout: 'lead_banner',
        tag: '航线复航',
        date: '11-26',
        title: '东亚跨海航路全线复航！京都、大阪、札幌、福冈、冲绳五地道馆恢复接待',
        body: '此前受太平洋秋季异常气流与跨海信标干扰，飞往京都、大阪、札幌、福冈及冲绳的定期航班一度停飞，各地道馆亦暂缓跨区接待。经航空管理局与全球宝可梦中心联合检修信标，今起东亚 14 城航线全面恢复通航，各地不动产登记处亦同步恢复训练家跨城置业落户服务！',
        photo: '/sprites/news/news-east-asia-tour.png',
        photoCaption: '空域信标检修完毕后首班复航客机掠过樱花古塔与海滨道馆广场',
        photos: [
          {
            src: '/sprites/news/news-east-asia-tour.png',
            caption: '空域信标检修完毕后首班复航客机掠过樱花古塔与海滨道馆广场',
          },
          {
            src: '/sprites/news/news-gym-arena.png',
            caption: '京都圆朱凤王古殿、大阪通天阁雷炎馆、札幌雪峰冰馆等道馆现已恢复挑战预约',
          },
        ],
        reporter: '宝可梦中心环球记者 · 芽衣',
        details: [
          '随着太平洋空域恢复平静，北京、上海、杭州、广州、深圳、成都、哈尔滨、香港与东京、京都、大阪、札幌、福冈、冲绳 14 座地标道馆均已恢复全天候接待。',
          '民航规程重申：常规巡礼往返均按实景航程核定往返机票（起飞 3,000 币起），仅在当地办理置业迁居的训练家可申购单程迁居客票。',
          '各地城建署同步公布最新置业地价（依城市区位 108,000–320,000 币不等）；在当地拥有私宅的训练家日后乘机往返无须另付旅馆宿费，并可享受私宅全队状态休整。',
          '卫星定位模块已完成室内基站校频，无卫星环境下将自动借由基站网络锚定家乡。',
        ],
      },
      {
        id: 'ann_chinese_species_palettes',
        editionId: 'ed_v1_8',
        version: 'v1.8',
        layout: 'feature_tall',
        tag: '生态特刊',
        date: '11-26',
        title: '季风转暖！华夏古道重现凤王与熊猫踪迹，多地观测到青花瓷、朱砂红等地域变色个体',
        body: '伴随秋末山地雾气散去，先前隐居深山竹林与古刹遗迹的凤王、顽皮熊猫、功夫鼬、小火焰猴、老翁龙及古老封印地宝可梦近日频繁现身郊野。观测站同时证实，京沪杭蓉及北国雪原的野生族群中本就栖息着青花瓷、朱砂红等地域变色个体！',
        photo: '/sprites/news/news-chinese-palettes.png',
        photoCaption: '江南古园实拍：竹林宫灯间现身的青花瓷与翡翠青地域变色个体',
        photos: [
          {
            src: '/sprites/news/news-chinese-palettes.png',
            caption: '江南古园实拍：竹林宫灯间现身的青花瓷与翡翠青地域变色个体',
          },
          {
            src: '/sprites/news/news-lab-shiny.png',
            caption: '经宝可梦中心校准图鉴波频后，上述 13 支族群与 16 种战斗招式档案现已完整收录',
          },
        ],
        reporter: '全球生态特约记者 · 莎莉娜',
        details: [
          '受暖湿气流回升影响，凤王、晃晃斑、小火焰猴、铜镜怪、暖暖猪、功夫鼬、顽皮熊猫、老翁龙、熊徒弟及四处古老遗迹宝可梦陆续回归视野。',
          '受各地水土矿脉长期滋养，沪深「青花瓷」、北京「朱砂红」、杭州「翡翠青」、成都「水墨丹青」、广港「敦煌丹霞」及北境「冰裂釉」等地域色个体在野外均有目击报告。',
          '校准完成后，击晕投球收服即可完整保留其原本的地域体色。',
        ],
      },
      {
        id: 'ann_mobile_and_combat_upgrade',
        editionId: 'ed_v1_8',
        version: 'v1.8',
        layout: 'photo_spotlight',
        tag: '西尔佛通告',
        date: '11-26',
        title: '西尔佛掌机检修固件推送！宝可梦中心寄放箱重申「战后存取」规程',
        body: '西尔佛工程部已排查修复随身掌机宽屏掉帧、摇杆偶发回弹卡滞与返回键失灵等硬件故障；宝可梦中心亦重申：随身球盒满 60 只期间需先放生或战后办理寄放箱存取！',
        photo: '/sprites/news/news-handheld-mobile.png',
        photoCaption: '西尔佛技术工坊实拍：工程师连夜完成掌机全屏显示模块与卫星雷达驱动检修',
        photos: [
          {
            src: '/sprites/news/news-handheld-mobile.png',
            caption: '西尔佛技术工坊实拍：工程师连夜完成掌机全屏显示模块与卫星雷达驱动检修',
          },
        ],
        reporter: '西尔佛工程特讯 · 健太',
        details: [
          '为避免野外激战中传输信号波动导致精灵球遗失，随身球盒达到容量上限后请先放生多余伙伴或返回大厅后再前往寄放箱寄存。',
          '西尔佛掌机固件已修复切换全屏时的画面拖影、触控缩放卡顿及摇杆卡向问题，并优化音频播放表现。',
          '野外补给投放规程已重新规范，空投专注提供随从特训强化、被动秘笈与伤药补给，野生伙伴请统一通过正规投球收服。',
        ],
      },
    ],
  },
  {
    id: 'ed_v1_7',
    version: 'v1.7',
    issueNo: 149,
    date: '11月25日',
    shortDate: '2026-11-25',
    title: '1:10 真实地球高程与深港跨湾步道重开，全城双向公交站投入运营',
    subtitle: '真实山脉 DEM 高程 · 全城双向公交网络 · 统一地平线雾效与像素快门',
    coverPhoto: '/sprites/news/news-szhk-coast.png',
    weatherBrief: '深圳 25°C 多云 · 香港 24°C 微风 · 重庆 16°C 阴 · 成都 15°C 轻雾',
    articles: [
      {
        id: 'ann_real_dem_overland',
        editionId: 'ed_v1_7',
        version: 'v1.7',
        layout: 'lead_banner',
        tag: '摄影特写',
        date: '11-25',
        title: '深港跨湾步道修缮重开！1:10 真实地貌可徒步贯通森林、雪山与沙海',
        body: '此前因南海大潮冲刷封闭检修的深港沿岸海滨栈道今日重新开放！伴随高空测绘回传的真实地球高程数据拼接完毕，训练家不仅可沿海岸线跨城徒步，还能在原野中自然攀登真实山峰并穿越森林、雪山、沙漠与熔岩裂谷。',
        photo: '/sprites/news/news-szhk-coast.png',
        photoCaption: '修缮重开的跨湾木栈道与晴空海湾，训练家正携水系伙伴沿真实海岸徒步前行',
        photos: [
          {
            src: '/sprites/news/news-szhk-coast.png',
            caption: '修缮重开的跨湾木栈道与晴空海湾，训练家正携水系伙伴沿真实海岸徒步前行',
          },
          {
            src: '/sprites/news/news-rail-viaduct.png',
            caption: '地理局已完成全境高程拼图，Z9 地质滤镜精准保留全部真实山脊与山城坡度',
          },
        ],
        reporter: '地理测绘特派员 · 阿驯',
        details: [
          '海堤加固完工后，训练家可直接从深圳湾向南徒步跨越海岸边界进入香港维港生态圈。',
          '采用 1:10 真实地球大尺度比例，街道雷达毛刺已平滑过滤为舒缓城建坡度，而郊外真实山脉与山城起伏得到完整保留。',
          '顶部导航卡新增基于实时移速计算的动态预计到达时间（ETA），高空地图支持从全球视角一路平滑推近至街景。',
        ],
      },
      {
        id: 'ann_v1_7_bus_mist',
        editionId: 'ed_v1_7',
        version: 'v1.7',
        layout: 'wide_horizontal',
        tag: '城市基建',
        date: '11-25',
        title: '全城双向 3D 公交候车亭落成，地平线薄雾与 16-bit 精灵球快门同步上线',
        body: '全球宝可梦中心联合各城市交通署完成全城双向公交站点与实体候车亭建设，并统一了地形、水面、天空与体素建筑的远景地平线雾效；进图加载同步升级为经典红白精灵球开合像素快门！',
        photo: '/sprites/news/news-rail-repaired.png',
        photoCaption: '统一地平线雾效消除了远景贴图接缝，城市公交与远山层次浑然一体',
        photos: [
          {
            src: '/sprites/news/news-rail-repaired.png',
            caption: '统一地平线雾效消除了远景贴图接缝，城市公交与远山层次浑然一体',
          },
        ],
        reporter: '城建专线记者 · 健太',
        details: [
          '所有城市主干道均已布设双向 3D 实体公交候车亭与站牌，随时可沿途候车穿行各街区。',
          '统一远景地平线薄雾着色器，彻底消除了海面、山脊与高楼远端的边界切线。',
          '重构进图资源调度并引入 16-bit 拜耳抖动像素精灵球快门动画，大幅消除开场卡顿。',
        ],
      },
      {
        id: 'ann_v1_7_hud_dock',
        editionId: 'ed_v1_7',
        version: 'v1.7',
        layout: 'text_wire',
        tag: '中心快讯',
        date: '11-25',
        title: '顶部状态栏与随行球盒条焕新统一为 76px 精简高度',
        body: '随身终端顶部 HUD 完成全面对齐：左置城市定位与像素天气、中置正在播放的 BGM 曲目、右置无边框高清像素功能键，主角卡下方新增可折叠像素精灵球队伍条。',
        reporter: '终端评测记者 · 芽衣',
        details: [
          '顶部主角名片、状态信息条与功能按钮统一对齐至 76px 高度，视野更开阔清爽。',
          '主角名片下方挂载可折叠像素精灵球随行条，随时一眼查看全队状态并快速管理。',
        ],
      },
    ],
  },
  {
    id: 'ed_v1_6',
    version: 'v1.6',
    issueNo: 148,
    date: '11月24日',
    shortDate: '2026-11-24',
    title: '全球经典道馆全面重开，冰川与火山山区铁路全线复通',
    subtitle: '六大经典道馆恢复挑战 · 五大生态区山区快线贯通',
    coverPhoto: '/sprites/news/news-gym-reopen.png',
    weatherBrief: '海滨道馆 21°C 晴 · 冰川雪岭 -4°C 晴 · 火山裂谷 31°C 干热',
    articles: [
      {
        id: 'ann_gym_reopen',
        editionId: 'ed_v1_6',
        version: 'v1.6',
        layout: 'lead_banner',
        tag: '联盟电讯',
        date: '11-24',
        title: '尼比与华蓝等经典道馆全面重开，馆主巡逻挑战同步开启',
        body: '此前因风暴海岸强雷雨及山谷大雾暂停接待的多座经典道馆今日正式恢复开放！小刚、小霞、马志士等馆主已整装待发重返竞技场与原野巡逻，击败即可点亮徽章永久增益！',
        photo: '/sprites/news/news-gym-reopen.png',
        photoCaption: '雨后放晴的海滨道馆广场，彩旗飘扬、训练家陆续抵达现场',
        photos: [
          {
            src: '/sprites/news/news-gym-reopen.png',
            caption: '雨后放晴的海滨道馆广场，彩旗飘扬、训练家陆续抵达现场',
          },
          {
            src: '/sprites/news/news-gym-arena.png',
            caption: '道馆室内竞技场与徽章展示台已就绪，首场友谊赛火热开打',
          },
        ],
        reporter: '宝可梦中心前线记者 · 芽衣',
        details: [
          '尼比道馆（小刚）、华蓝道馆（小霞）、枯叶道馆（马志士）等经典馆主现已恢复全天候挑战。',
          '击败对应道馆馆主即可点亮灰色、蓝色、橙色、彩虹、深红、绿色等徽章，永久强化对应属性宝可梦。',
          '宝可梦中心同步上线道馆挑战成就与奖励体系，推进徽章收集即可晋升更高训练师等级。',
        ],
      },
      {
        id: 'ann_rail_repaired',
        editionId: 'ed_v1_6',
        version: 'v1.6',
        layout: 'wide_horizontal',
        fullWidth: true,
        tag: '交通简讯',
        date: '11-24',
        title: '通往天空冰川与红莲火山的山区铁路全线复通',
        body: '前几日因野生快龙与卡比兽在阶梯峡谷激战，导致前往岩石沙漠、天空冰川及红莲火山的铁路桥与海滨步道受损。经宝可梦救援队连夜抢修，五大生态区现已全线恢复通行！',
        photo: '/sprites/news/news-rail-viaduct.png',
        photoCaption: '午后青碧峡谷高架桥，快龙与皮卡丘伴随复通快车一路巡航护航',
        photos: [
          {
            src: '/sprites/news/news-rail-viaduct.png',
            caption: '午后青碧峡谷高架桥，快龙与皮卡丘伴随复通快车一路巡航护航',
          },
          {
            src: '/sprites/news/news-rail-repaired.png',
            caption: '首班复通快车驶过新修峡谷石桥，远处可见天空冰川与红莲火山',
          },
        ],
        reporter: '交通频道随行记者 · 健太',
        details: [
          '青翠森林、岩石沙漠（仙人掌峡谷）、风暴海岸（热带椰林）、天空冰川（冰晶雪松）与红莲火山（熔岩黑曜石）全部开放。',
          '沿途发现大量稀有野生与飞行系宝可梦在山坡草地间栖息、翱翔，击晕稀有与异色精灵后请把握时机投球收服。',
          '旅途补给站已全面接入掌机系统，随时可查看操作指南或向中心意见箱反馈路况。',
        ],
      },
    ],
  },
  {
    id: 'ed_v1_5',
    version: 'v1.5',
    issueNo: 147,
    date: '11月23日',
    shortDate: '2026-11-23',
    title: '宝可梦中心科研突破：「超进化共鸣」与 16 项永久特训开放',
    subtitle: 'Lv.5 亲密超进化觉醒 · 16 项永久特训 · 官方异色与主题外观上架',
    coverPhoto: '/sprites/news/news-mega-lab.png',
    weatherBrief: '全球科研中心超进化共鸣波频稳定 · 各地友好商店异色外观同步补货中',
    articles: [
      {
        id: 'ann_mega_lab',
        editionId: 'ed_v1_5',
        version: 'v1.5',
        layout: 'lead_banner',
        tag: '研究档案',
        date: '11-23',
        title: '全球研究所突破：「超进化共鸣」与稀有异色外观正式开放',
        body: '当训练家与伙伴亲密度达 Lv.5 时可在战斗齐射中觉醒超进化/超极巨化形态！研究所同步扩充至 16 项永久特训，友好商店则全新上架官方异色与多款主题外观！',
        photo: '/sprites/news/news-mega-lab.png',
        photoCaption: '研究所实拍：悬浮的虹色进化钥石正释放共鸣星辉波动',
        photos: [
          {
            src: '/sprites/news/news-mega-lab.png',
            caption: '研究所实拍：悬浮的虹色进化钥石正释放共鸣星辉波动',
          },
          {
            src: '/sprites/news/news-lab-shiny.png',
            caption: '实验台近景：研究员正在记录异色宝可梦与虹色棱晶的能量波形',
          },
        ],
        reporter: '全球科研特约记者 · 莎莉娜',
        details: [
          '研究所新增「携带上限、气势披带复活、焦点会心、磐石护甲、收服大师、冒险补给包」等共 16 项永久特训。',
          '精灵详情页新增「亲密·外观」档案，解锁 Lv.2–Lv.10 全套亲密度被动奖励。',
          '友好商店全新上架「官方异色 ★」「岩浆裂纹」「苍蓝圣炎」「花见·樱之灵」「太阳法老」等主题外观。',
        ],
      },
      {
        id: 'ann_v1_5_heroes',
        editionId: 'ed_v1_5',
        version: 'v1.5',
        layout: 'archive_right_thumb',
        fullWidth: true,
        tag: '主角档案',
        date: '11-23',
        title: '四位传奇主角与专属觉醒技档案正式接入宝可梦中心终端',
        body: '赤红、小霞、小刚、小茂四位可切换主角携专属像素立绘与觉醒技能树全面开放，通过冒险与委托获取星星沙子即可逐步解锁并强化专属流派！',
        photo: '/sprites/news/news-lab-shiny.png',
        photoCaption: '四主角专属技能树与每日/每周委托系统现已上线',
        photos: [
          {
            src: '/sprites/news/news-lab-shiny.png',
            caption: '四主角专属技能树与每日/每周委托系统现已上线',
          },
        ],
        reporter: '宝可梦中心档案员 · 健太',
        details: [
          '四位主角各自拥有 3 项可升级专属技能，满级后激活高阶觉醒光环效果。',
          '每日委托与每周悬赏同步开放，完成后可直接领取丰厚星星沙子用于研究所特训。',
        ],
      },
    ],
  },
];

/** Flattened list of all announcements across editions (newest first) for archive & quick previews */
export const DEFAULT_ANNOUNCEMENTS: ServerAnnouncement[] = NEWS_EDITIONS.flatMap(
  (ed) => ed.articles,
);

/** Freshest announcements from the latest 2 editions for the Hub marquee ticker */
export const LATEST_TICKER_ANNOUNCEMENTS: ServerAnnouncement[] = NEWS_EDITIONS.slice(0, 2).flatMap(
  (ed) => ed.articles,
);
