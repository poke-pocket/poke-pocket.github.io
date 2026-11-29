import type { SpeciesId } from '../types/pet';
import type { WeatherKind } from '../utils/weatherSystem';
import type { NpcSocialProfile, NpcSpecialServiceId } from '../world3d/townTypes';
import { EXTRA_STREET_CITIZEN_ARCHETYPES } from './npcExtraArchetypes3D';
import { SPECIAL_ROSTER_ARCHETYPES } from './npcSpecialRoster3D';
import { HOENN_LEGENDS_ARCHETYPES } from './npcHoennLegends3D';
import { HOENN_SPECIALISTS_ARCHETYPES } from './npcHoennSpecialists3D';
import { HOENN_CITIZENS_ARCHETYPES } from './npcHoennCitizens3D';
import { SINNOH_LEGENDS_ARCHETYPES } from './npcSinnohLegends3D';
import { SINNOH_JOBS_ARCHETYPES } from './npcSinnohJobs3D';
import { SINNOH_TOWNSFOLK_ARCHETYPES } from './npcSinnohTownsfolk3D';

export type DialogueEmote = 'happy' | 'music' | 'exclaim' | 'question' | 'sparkle' | 'heart';

export interface EmoteLine {
  emote: DialogueEmote;
  text: string;
}

export interface StreetCitizenArchetype {
  archetypeId: string;
  sprite: string;
  name: string;
  role: string;
  species: SpeciesId;
  greetings: string[];
  chatLines: string[];
  battleLines: string[];
  askIntros: string[];
  soloMusings: EmoteLine[];
}

export interface DialogueWorldContext {
  nightGlow?: number;
  weatherKind?: WeatherKind;
  townName?: string;
}

/**
 * 16 distinct GBA pixel-art street citizen archetypes with unique voices, jobs, partner Pokémon,
 * greetings, chat lines, battle cries, direction intros, and ambient street musings!
 */
const BASE_STREET_CITIZEN_ARCHETYPES: readonly StreetCitizenArchetype[] = [
  {
    archetypeId: 'youngster',
    sprite: '/sprites/people/youngster.png',
    name: '短裤小子 阿弘',
    role: '街头见习训练家',
    species: 'pikachu',
    greetings: [
      '嘿！我刚给皮卡丘喂了树果，要不要来一场街头切磋？',
      '穿短裤在城里奔跑最痛快啦！你也是来旅行的训练家吗？',
      '哟！你的眼神超有气势，感觉和搭档很有默契呢！',
    ],
    chatLines: [
      '我超爱穿短裤！不管晴天还是吹风，跑起来腿脚都特别轻快！',
      '想去城郊高铁站的话，路边公交站就能免费坐环线大巴直达哦！',
      '刚才那辆公交车窗里坐着好几位训练家，大家都在赶着去道馆吧！',
      '听说城外草丛里藏着异色野生宝可梦，我攒够精灵球就去碰碰运气！',
      '宝可梦中心的乔伊小姐人超温柔，打完切磋去充个电立刻满血复活！',
      '我把零花钱全拿去友好百货买超级球了，总有一天我要收服快龙！',
    ],
    battleLines: [
      '短裤的尊严就赌在这局了！去吧，皮卡丘！',
      '太好了！正手痒呢，让我看看你的连招有多猛！',
      '街头切磋开始！咱们堂堂正正分个胜负吧！',
    ],
    askIntros: [
      '这片街区我跑得最熟了！',
      '问我就对了，我天天在这条大街上跑步！',
      '包在我身上！',
    ],
    soloMusings: [
      { emote: 'happy', text: '穿短裤散步果然最舒服，一点都不闷热！' },
      { emote: 'sparkle', text: '皮卡丘的十万伏特今天状态超绝！' },
      { emote: 'music', text: '刚才路过的红色轿跑好帅呀，我也想坐坐看～' },
      { emote: 'exclaim', text: '哇，树果饭店的香味顺着马路飘过来了！' },
      { emote: 'happy', text: '今天一定要在广场找到对手切磋一局！' },
      { emote: 'heart', text: '回去前去友好百货给皮卡丘买颗橙橙果吧～' },
    ],
  },
  {
    archetypeId: 'lass',
    sprite: '/sprites/people/lass.png',
    name: '迷你裙少女 小奈',
    role: '学院派训练家',
    species: 'jigglypuff',
    greetings: [
      '你好呀！今天街上的阳光和微风都刚刚好呢～',
      '呀，你身边的宝可梦好精神呀！要不要聊会儿天？',
      '嗨！我是从训练家学院放学出来逛街的，很高兴认识你！',
    ],
    chatLines: [
      '夜晚亮灯后的宝可梦中心和树果饭店超有氛围感，特别适合打卡！',
      '我刚在友好百货挑了新饰品和超级球，心情一下子变好啦！',
      '胖丁一开心就会哼起小调，不过千万别听太久，会打瞌睡的哦～',
      '听说不同城市的建筑色彩和气候都不一样，好想坐高铁全都逛一遍！',
      '在学院里老师总说，属性相克和走位节奏一样重要呢！',
      '公交车晚上开着暖黄车厢灯停在站台边，看起来像童话里的巴士！',
    ],
    battleLines: [
      '那就用这场切磋来检验我的学院特训成果吧！',
      '胖丁，展示我们练了一周的华丽节奏吧！',
      '请多多指教哦，我可不会因为是友谊赛就手下留情～',
    ],
    askIntros: [
      '我知道怎么走哦！',
      '刚好我经常逛这附近，给你指路吧～',
      '没问题，记好这个方向就行！',
    ],
    soloMusings: [
      { emote: 'music', text: '胖丁刚才又在包里轻轻哼歌了♪' },
      { emote: 'sparkle', text: '友好百货橱窗里的蝴蝶结发饰好可爱呀！' },
      { emote: 'heart', text: '夕阳照在街道长椅上的感觉真温柔呢～' },
      { emote: 'happy', text: '等下坐公交去城郊高铁站看看复兴号列车吧！' },
      { emote: 'music', text: '晚饭去树果饭店吃拉面还是买点甜树果呢？' },
      { emote: 'sparkle', text: '今天作业全写完啦，可以专心陪宝可梦特训！' },
    ],
  },
  {
    archetypeId: 'boy',
    sprite: '/sprites/people/boy.png',
    name: '小学生 豆豆',
    role: '见习捕虫少年',
    species: 'caterpie',
    greetings: [
      '哇！大哥哥大姐姐，你的宝可梦看起来好厉害！',
      '嘿嘿，我在数今天从路口开过去多少辆出租车！',
      '你好呀！我的绿毛虫再过一阵子说不定就要进化啦！',
    ],
    chatLines: [
      '刚才我看见公交车里面坐了好多乘客，陈师傅开车特别稳！',
      '妈妈说放学后只能逛到天黑，街灯一亮我就得乖乖回家写作业。',
      '公园草坪边经常能捡到圆滚滚的小树果，绿毛虫可喜欢吃了！',
      '等我长大拿到训练家执照，第一站就要坐高铁去挑战其他城市的道馆！',
      '路边那台自动贩卖机里冰镇汽水超好喝，打完对战来一罐最解渴！',
      '我把所有宝可梦图鉴卡片都背下来了，连属性弱点都倒背如流！',
    ],
    battleLines: [
      '别小看我的绿毛虫！我们每天都在认真特训呢！',
      '耶！终于有厉害的训练家愿意陪我对战啦！',
      '看我的吐丝战术！绿毛虫，冲呀！',
    ],
    askIntros: [
      '我知道我知道！我放学天天走那条路！',
      '那里离这儿可近啦！',
      '嘻嘻，让我来当你的小小向导吧！',
    ],
    soloMusings: [
      { emote: 'exclaim', text: '哇！刚才开过去一辆亮黄色的出租车！' },
      { emote: 'happy', text: '绿毛虫今天胃口真好，又吃掉两片嫩叶子！' },
      { emote: 'question', text: '高铁跑得比快龙飞得还快吗？好想亲眼看看！' },
      { emote: 'music', text: '数路灯、数公交、再数数云朵的形状～' },
      { emote: 'sparkle', text: '要是能在公园遇到一只闪光宝可梦就好了！' },
      { emote: 'happy', text: '放学时间真自由，先绕着广场跑两圈！' },
    ],
  },
  {
    archetypeId: 'picnicker',
    sprite: '/sprites/people/picnicker.png',
    name: '野餐少女 晴子',
    role: '公园散步达人',
    species: 'bulbasaur',
    greetings: [
      '中心公园的喷泉和绿荫好惬意呀，你也来散散步吗？',
      '嗨～我刚烤好一篮树果三明治，闻起来香不香？',
      '慢下来吹吹风，和宝可梦一起享受午后时光最幸福了～',
    ],
    chatLines: [
      '妙蛙种子最喜欢趴在公园长椅旁的阳光里打盹，背上的种子会微微发亮。',
      '逛累了就去树果饭店喝碗热汤，或者去驿站大酒店开间二楼套房睡个好觉！',
      '公园的石子路边常有野生蘑菇和树果树，留心观察总会有小收获哦！',
      '城里和平区特别安心，大家牵着搭档散步聊天的画面真治愈。',
      '我最喜欢看傍晚时街灯一盏接一盏亮起，整条大道都暖融融的！',
      '和陌生训练家聊聊天，经常能打听到意想不到的远行见闻呢～',
    ],
    battleLines: [
      '饭后运动刚刚好！妙蛙种子，用藤鞭打个招呼吧！',
      '来一场轻松愉快的草坪友谊赛如何？',
      '别看我们平时爱野餐，认真对战起来也很有干劲哦！',
    ],
    askIntros: [
      '我刚从那边散步回来呢！',
      '沿着人行道慢慢走就能找到哦～',
      '让我翻翻我的野餐手绘地图给你看看！',
    ],
    soloMusings: [
      { emote: 'heart', text: '今天的树果三明治甜度刚刚好，妙蛙种子好开心～' },
      { emote: 'music', text: '听着喷泉的水声发会儿呆，烦恼全都飘走啦♪' },
      { emote: 'happy', text: '公园草坪软乎乎的，好适合铺开野餐垫呀！' },
      { emote: 'sparkle', text: '刚才路过餐车，阿明主厨烤的松饼好香哦！' },
      { emote: 'heart', text: '和宝可梦一起散步的日子，每天都是好天气～' },
      { emote: 'happy', text: '待会儿去友好百货买点果酱回去做新点心吧！' },
    ],
  },
  {
    archetypeId: 'camper',
    sprite: '/sprites/people/camper.png',
    name: '露营少年 小拓',
    role: '野外勘探员',
    species: 'charmander',
    greetings: [
      '嗨！准备出城探险吗？城外的矿石敲碎能掉星星沙子和金币哦！',
      '哟，旅行者！指南针、伤药和精灵球都带齐了吗？',
      '刚从郊外营地补给回来，我的小火龙今天干劲爆棚！',
    ],
    chatLines: [
      '出城前一定要先去宝可梦中心把体力和伤药补满，有备无患！',
      '野外不同地貌栖息着完全不同的精灵，雪山、海岸和沙漠各有奇遇。',
      '如果你找不到城里的设施，点「询问打听」我直接给你标好自动带路！',
      '小火龙尾巴上的火焰是我夜里露营时最可靠的暖炉和指路灯！',
      '公路沿途偶尔能碰到旅行补给箱，跑长途的时候别忘了顺手收下！',
      '要是想跨城挑战其他地区，直接去城郊虹桥高铁站发车最省时间。',
    ],
    battleLines: [
      '野外生存靠的就是临场应变！小火龙，热身开始！',
      '来吧！看看你的实战反应能不能跟上我的节奏！',
      '露营达人的全力一战，可别眨眼哦！',
    ],
    askIntros: [
      '看我的野外指南针，方向绝对准！',
      '我刚做过地形标记，照着走就行！',
      '方向感这块交给我准没错！',
    ],
    soloMusings: [
      { emote: 'sparkle', text: '检查装备：精灵球、伤药、指南针，全部齐全！' },
      { emote: 'happy', text: '小火龙尾巴的火苗烧得这么旺，今天状态满分！' },
      { emote: 'exclaim', text: '听说郊外山坡新冒出了闪亮的晶簇矿石！' },
      { emote: 'music', text: '在城里补完给养，明天再向荒野深处出发！' },
      { emote: 'question', text: '下次要不要开辆 SUV 去郊外公路兜风露营呢？' },
      { emote: 'happy', text: '野外地图随时按 M 键就能看，再也不怕迷路啦！' },
    ],
  },
  {
    archetypeId: 'cooltrainer_m',
    sprite: '/sprites/people/cooltrainer_m.png',
    name: '精英训练家 龙崎',
    role: '道馆挑战者',
    species: 'dratini',
    greetings: [
      '眼神不错嘛，看得出你和身边的搭档经历过不少硬仗。',
      '哟，同行者。我正在为下一座名城道馆做最后调整，要过两招吗？',
      '真正的强者在街上擦肩而过也能感应到彼此的斗志。',
    ],
    chatLines: [
      '我走遍了各地道馆，每座城市的气候都会悄悄影响野生精灵的战力。',
      '迷你龙虽然看起来纤细，但只要悉心培养，它的爆发力无人能挡。',
      '别忘了随时调整随从出战阵容，合理搭配属性才能无伤横扫精英头目。',
      '城郊高铁站能直达东亚和世界各地的名城道馆，是挑战者的最佳中转站。',
      '战斗结束后及时回酒店或宝可梦中心休整，保持巅峰状态才是职业素养。',
      '夜晚在路灯下复盘战术，总能想到白天忽略的技能衔接细节。',
    ],
    battleLines: [
      '正合我意！让我见识一下你的全队配合吧，去吧迷你龙！',
      '好斗志！别保留实力，全力攻过来吧！',
      '高手过招，点到为止却绝不敷衍——开始吧！',
    ],
    askIntros: [
      '这座城的动线我早已记熟。',
      '记住这个方位，别走冤枉路。',
      '给你标出最短路线。',
    ],
    soloMusings: [
      { emote: 'sparkle', text: '龙系招式的出手时机还能再快零点二秒……' },
      { emote: 'exclaim', text: '下一枚道馆徽章，我势在必得！' },
      { emote: 'happy', text: '这座城市的巡游节奏张弛有度，很适合调整心态。' },
      { emote: 'question', text: '是先去友好百货补充高级球，还是直接去高铁站呢？' },
      { emote: 'sparkle', text: '强敌总在不经意间出现，随时保持戒备！' },
      { emote: 'music', text: '迷你龙今天的精神状态极佳，训练成果初显。' },
    ],
  },
  {
    archetypeId: 'cooltrainer_f',
    sprite: '/sprites/people/cooltrainer_f.png',
    name: '精英训练家 绯月',
    role: '战术研究家',
    species: 'squirtle',
    greetings: [
      '嗨，旅行者！需要打听城内设施，还是想实战检验一下阵容？',
      '你的队列阵型排得很讲究嘛，平时一定花了不少心思配招吧！',
      '刚好在复盘水系战术，遇到同好真是太巧了～',
    ],
    chatLines: [
      '带着水系伙伴下水能直接冲浪滑行，横渡宽阔河湾和海岸超方便！',
      '雨天会强化水系招式的威力，出发前记得留意右上角的实时天气变化。',
      '投掷精灵球收服晕眩精灵时，先选对适配球种能大幅提高成功率哦！',
      '树果饭店的招牌拉面不仅好吃，还能给全队加上一段时间的斗志强化。',
      '我喜欢在跨江大桥上吹风思考配队，视野开阔思路也跟着敞亮起来！',
      '不管是野外头目还是街头切磋，保持冷静观察起手动作就是制胜关键。',
    ],
    battleLines: [
      '战术推演不如实战一局！杰尼龟，展现水幕连击吧！',
      '让我亲自测试一下你的阵容抗压能力如何！',
      '准备迎战吧，我的攻防转换节奏可不慢哦！',
    ],
    askIntros: [
      '路线我已经帮你规划好啦！',
      '照着这个方向走效率最高～',
      '给你报个精准坐标！',
    ],
    soloMusings: [
      { emote: 'sparkle', text: '水系加电系的联防组合，泛用性真是高呀～' },
      { emote: 'happy', text: '刚才在河边试了试冲浪，水花飞溅的感觉真爽快！' },
      { emote: 'question', text: '如果遇到暴风雨天气，电系和水系都会迎来主场吧？' },
      { emote: 'music', text: '打完特训去喝杯冰饮，劳逸结合才走得长远～' },
      { emote: 'sparkle', text: '每一场切磋都是宝贵的实战数据！' },
      { emote: 'heart', text: '杰尼龟的墨镜擦得亮晶晶的，气势满分！' },
    ],
  },
  {
    archetypeId: 'policeman',
    sprite: '/sprites/people/policeman.png',
    name: '巡逻警官 佐藤',
    role: '城市治安巡警',
    species: 'growlithe',
    greetings: [
      '向你致敬！市内巡逻一切正常，迷路了随时找我问路！',
      '你好，训练家！过马路记得留意来往的出租车和公交车哦！',
      '有我和卡蒂狗值守，城里的白天夜晚都平安有序！',
    ],
    chatLines: [
      '城区和平区严禁野生宝可梦伤人，但训练家礼貌切磋是完全允许的！',
      '全城主干道都升级成了三层楼高的连片路灯，夜里巡逻亮堂多了！',
      '陈师傅开的环线公交车准点又安全，市民和游客都赞不绝口。',
      '卡蒂狗的嗅觉特别敏锐，谁在公园落了精灵球它一眼就能找回来！',
      '如果遇到突发暴雨或大雪，记得先到宝可梦中心或酒店大厅避避风雪。',
      '维护交通秩序和帮助远道而来的训练家，就是我每天最骄傲的工作！',
    ],
    battleLines: [
      '市民应急演练开始！让我和卡蒂狗检验一下你的指挥吧！',
      '警务切磋，点到即止！卡蒂狗，出动！',
      '好精神！来一场规范又热血的巡警切磋赛吧！',
    ],
    askIntros: [
      '为市民指路是我的分内职责！',
      '没问题，记清我告诉你的方向！',
      '交给我吧，全城每一条街我都在巡逻图里背熟了！',
    ],
    soloMusings: [
      { emote: 'sparkle', text: '各路段交通顺畅，路灯照明状态良好，继续巡逻！' },
      { emote: 'happy', text: '卡蒂狗今天格外精神，一路上都在向小朋友摇尾巴～' },
      { emote: 'exclaim', text: '提醒各位司机朋友：礼让斑马线，平安每一程！' },
      { emote: 'heart', text: '看着大家在城里安心散步，巡逻再久都值得！' },
      { emote: 'question', text: '公交站台候车的乘客们秩序井然，真不错！' },
      { emote: 'happy', text: '换班后去树果饭店打包一份热拉面慰劳卡蒂狗吧！' },
    ],
  },
  {
    archetypeId: 'sailor',
    sprite: '/sprites/people/sailor.png',
    name: '远航水手 大海',
    role: '港口水手训练家',
    species: 'psyduck',
    greetings: [
      '哟吼！吹着江风散步真痛快，伙计要来场水花四溅的对战吗？',
      '哈哈！刚从码头靠岸上街转转，城里比海上还热闹哩！',
      '稳住下盘，伙计！看你步履稳健，肯定也能扛住大风大浪！',
    ],
    chatLines: [
      '跨江大桥的夜景我百看不厌，倒映在水面上跟星河似的！',
      '可达鸭平时老捂着脑袋发呆，一到关键时刻念力可猛着呢！',
      '跑完长途航线最想念的就是陆地上热乎乎的树果叉烧拉面！',
      '林司机长以前在港务局和我共事过，现在开复兴号高铁照样稳如老船长！',
      '有水系宝可梦的话，别光在桥上走，直接下水冲浪体验一把乘风破浪！',
      '大海虽然辽阔，但每次回到灯火通明的港口城市，心里就特别踏实。',
    ],
    battleLines: [
      '哟吼！大风大浪我都闯过，来接我一记怒涛连击！',
      '可达鸭，别发呆啦！让这位陆地好汉瞧瞧水手的骨气！',
      '哈哈哈哈！热血沸腾起来了，开战吧伙计！',
    ],
    askIntros: [
      '按航向算，往那个方位直走准没错！',
      '老水手的方向感比罗盘还稳！',
      '听我的航线指引吧，伙计！',
    ],
    soloMusings: [
      { emote: 'music', text: '哟吼吼～踩在结实的大马路上，心里还是惦记着海浪声♪' },
      { emote: 'happy', text: '江面上吹来的风带着水汽，闻着就神清气爽！' },
      { emote: 'exclaim', text: '可达鸭，走路看前面，别撞到路边的邮筒啦！' },
      { emote: 'heart', text: '今晚去驿站酒店泡个热水澡，睡个不摇晃的安稳觉！' },
      { emote: 'sparkle', text: '码头边的大桥修得真气派，船从底下过都宽敞！' },
      { emote: 'happy', text: '陆地上的美食餐车也别有一番风味嘛！' },
    ],
  },
  {
    archetypeId: 'gentleman',
    sprite: '/sprites/people/gentleman.png',
    name: '绅士 阿尔弗雷德',
    role: '资深宝可梦学者',
    species: 'gastly',
    greetings: [
      '日安，年轻的训练家。慢步于街巷之间，方能品味城市之韵。',
      '哦呀，真是位朝气蓬勃的旅行者，愿与老夫闲谈片刻否？',
      '旅途漫长，偶尔驻足与路人攀谈，往往能收获意外的雅趣。',
    ],
    chatLines: [
      '老夫年轻时也曾乘车环游诸城，如今看着城际高铁飞驰，深感时代日新月异。',
      '乘坐市内公交可免费往返本城各大站点与城郊高铁站，甚为便利。',
      '驿站大酒店的二楼套房静谧雅致，刷房卡入室休憩颇具仪式感。',
      '鬼斯虽是幽灵系，性情却颇为顽皮，常在夜灯下变幻鬼脸逗乐孩童。',
      '观察一盏街灯与月光同时投下的双影，亦是都市夜游的一桩妙事。',
      '无论胜负，优雅从容地善待每一只伙伴，才是训练家的风度所在。',
    ],
    battleLines: [
      '既然阁下盛情相邀，老夫便以礼相待，请鬼斯登场吧！',
      '呵呵，偶尔活动一下筋骨亦无不可，请赐教！',
      '礼节到位，对战开始！让我领教年轻一代的锐气！',
    ],
    askIntros: [
      '容老夫为您指明方向。',
      '此地老夫颇为熟稔，请循此路前往。',
      '不劳费心，方向就在那边。',
    ],
    soloMusings: [
      { emote: 'sparkle', text: '品一盏红茶，赏一段街景，人生至乐不过如此。' },
      { emote: 'happy', text: '如今的年轻人个个英气勃勃，联盟后继有人呐。' },
      { emote: 'music', text: '步履从容，不急不躁，风景自会映入眼帘。' },
      { emote: 'heart', text: '鬼斯，切莫在街上捉弄路过的小朋友哦。' },
      { emote: 'sparkle', text: '整洁的街区与柔和的灯光，真是令人舒心的城市。' },
      { emote: 'happy', text: '午后去公园长椅坐坐，翻两页宝可梦生态志吧。' },
    ],
  },
  {
    archetypeId: 'beauty',
    sprite: '/sprites/people/beauty.png',
    name: '模特 薇薇安',
    role: '都市街拍达人',
    species: 'vulpix',
    greetings: [
      '嗨～你的宝可梦好上镜呀！要不要聊聊天或者比试一场？',
      '哇，今天的街景光线简直绝了，随便一拍都是杂志封面！',
      '你好呀，帅气的训练家！我刚帮六尾梳理完毛发出来散步～',
    ],
    chatLines: [
      '商业街的霓虹招牌一到黄昏就会亮起暖光，拍剪影照片超好看！',
      '晚上开着车厢灯驶过的轿跑和公交车，把整条街都点缀得像电影画面！',
      '六尾的六条尾巴柔顺极了，每次带它去友好百货买护理道具都回头率百分百。',
      '旅行穿搭和宝可梦配队一样，讲究色彩呼应和个人风格哦！',
      '听说不同城市的建筑色系完全不同，我打算坐高铁挨个去拍一套旅拍大片！',
      '赢了我的话不仅有零花钱奖励，我还把最佳取景机位偷偷告诉你～',
    ],
    battleLines: [
      '镜头准备好了吗？六尾，展示我们最华丽的连招！',
      '优雅与实力可以兼得哦，接招吧！',
      '来一场闪耀全街的华丽对战吧！',
    ],
    askIntros: [
      '那附近我刚去拍过街拍，超熟的！',
      '跟着时尚达人的路线走绝不踩雷～',
      '方向超好找的，听我的！',
    ],
    soloMusings: [
      { emote: 'sparkle', text: '这个角度逆光拍六尾，毛尖都在发光呢！' },
      { emote: 'heart', text: '精致的生活从好好照顾身边的宝可梦开始～' },
      { emote: 'music', text: '待会儿去酒店大堂喝杯下午茶，顺便整理今天的街拍♪' },
      { emote: 'happy', text: '街灯和橱窗光交织在一起，氛围感直接拉满！' },
      { emote: 'sparkle', text: '友好百货有没有上新限量版的奢华球呀？' },
      { emote: 'happy', text: '走路也要挺直背脊，保持最美仪态～' },
    ],
  },
  {
    archetypeId: 'hiker',
    sprite: '/sprites/people/hiker.png',
    name: '登山大叔 健太',
    role: '山岳健行达人',
    species: 'geodude',
    greetings: [
      '哈哈哈哈！城里的平路走起来真轻松，跟爬山完全是两种乐趣！',
      '哟！年轻人腿脚很利索嘛，平时没少跟着宝可梦满世界跑吧？',
      '大叔我刚从城外山岭下山补给，进城闻到拉面香腿都迈不动啦！',
    ],
    chatLines: [
      '别小看我的小拳石，翻山越岭敲碎挡路巨石全靠它一把好力气！',
      '爬完一整座山再进树果饭店干两大碗热拉面，那滋味神仙都不换！',
      '郊外山崖和峡谷里矿石资源最丰富，记得带够精力再去敲晶簇哦！',
      '城里这些三层楼高的大路灯真气派，晚上从山坡上望下来一片金色灯海！',
      '大叔我虽喜欢徒步，可跨城远行还是得佩服复兴号高铁，嗖一下就到！',
      '想锻炼脚力的话，徒步沿着城际公路走到隔壁城市也是一场痛快的修行！',
    ],
    battleLines: [
      '哈哈哈哈！跟大叔我比拼一下谁更有冲劲吧，小拳石上！',
      '山崩地裂般的硬派对战，来接我这招！',
      '热身完毕！让大叔见识见识年轻人的力量！',
    ],
    askIntros: [
      '哈哈，看山看路我最在行！',
      '翻过两个路口就到，对大叔来说几步路的事！',
      '听老山客的准没错！',
    ],
    soloMusings: [
      { emote: 'happy', text: '哈哈！平地走路健步如飞，一天走三万步不带喘的！' },
      { emote: 'exclaim', text: '肚子咕噜噜叫了，树果饭店的大碗拉面我来啦！' },
      { emote: 'sparkle', text: '刚才在城外捡到一块纹路超漂亮的岩石，小拳石爱不释手！' },
      { emote: 'music', text: '爬山看云海，进城看灯火，每一程都痛快！' },
      { emote: 'happy', text: '多走走路强身健体，宝可梦也能跟着长经验！' },
      { emote: 'heart', text: '晚上去酒店睡个大床房，把登山的疲惫全睡没！' },
    ],
  },
  {
    archetypeId: 'scientist',
    sprite: '/sprites/people/scientist.png',
    name: '研究员 陆博士',
    role: '生态与光影研究员',
    species: 'abra',
    greetings: [
      '你好！我正在记录城区昼夜光照与野生宝可梦活跃度的关联数据。',
      '哦？你携带的这组宝可梦搭档能量波长很独特啊，方便交流一下吗？',
      '科学探索不止在实验室里，街头巷尾处处都是鲜活样本！',
    ],
    chatLines: [
      '你注意到了吗？夜里站在两盏路灯或月光下，角色会同时投射出双光源阴影！',
      '不同气候与海拔会实时改变周边生态，从滨海暖风到高山飞雪都能观测到。',
      '凯西每天要睡十八个小时，但关键时刻用瞬间移动帮我省了无数通勤时间。',
      '我刚在研究车辆车厢照明对夜间街道能见度的提升，设置里还能手动开关呢！',
      '收服野生宝可梦时，将目标打至晕眩再搭配高阶球种，捕获率会跃升一大截。',
      '城市交通网络将公交、公路与城际高铁无缝衔接，简直是空间规划的典范！',
    ],
    battleLines: [
      '太好了！正好采集一组高强度的实战属性相克样本，凯西出战！',
      '理论需要实验验证——让我们用对战来检验假设吧！',
      '数据采集仪已就绪，请尽情施展你的战术！',
    ],
    askIntros: [
      '根据我的空间定位记录，目标就在那里。',
      '精确测算过路径了，照这个方向走最近！',
      '让我调出城区坐标给你参考。',
    ],
    soloMusings: [
      { emote: 'sparkle', text: '嗯嗯，双光源阴影投影与光照角度完全吻合！' },
      { emote: 'question', text: '今天的气温与湿度曲线很有趣，得记进观测日志。' },
      { emote: 'happy', text: '凯西，别在半空中飘着打盹啦，要撞到路标了！' },
      { emote: 'sparkle', text: '城际高铁的空气动力学涂装设计得真利落！' },
      { emote: 'question', text: '如果把树果萃取液和伤药按三比一调配，恢复效率会更高吗？' },
      { emote: 'music', text: '科研累了就出来散步，灵感往往在路口冒出来！' },
    ],
  },
  {
    archetypeId: 'woman_1',
    sprite: '/sprites/people/woman_1.png',
    name: '白领 苏晴',
    role: '城市通勤白领',
    species: 'eevee',
    greetings: [
      '你好呀！刚忙完手头的工作，带着伊布出来散散心～',
      '嗨，旅行训练家！这座城市生活起来是不是特别方便？',
      '忙碌一天后看看街景和可爱的宝可梦，瞬间就被治愈了呢。',
    ],
    chatLines: [
      '每天上下班坐免费环线公交特别省心，陈师傅还会提醒大家扶好坐稳！',
      '加班晚了去树果饭店吃一碗热气腾腾的拉面，整个人都暖和起来。',
      '伊布总是乖乖跟在我脚边散步，偶尔还会对着路过的餐车摇尾巴。',
      '周末我最喜欢坐城际高铁去隔壁城市一日游，顺便逛逛那里的友好百货！',
      '街边隔一段就有长椅和自动贩卖机，逛累了随时能坐下歇歇脚。',
      '听说把车内灯光调成「自动」，天黑时公交和轿车就会自然亮起暖灯哦！',
    ],
    battleLines: [
      '偶尔来一场清爽的切磋解压也不错！伊布，拜托你啦！',
      '下班后的小挑战，我也会认真应对哦！',
      '来吧，让我和伊布活动活动筋骨！',
    ],
    askIntros: [
      '我每天通勤都会经过那边，很好找！',
      '顺着这条主干道走就能看到啦～',
      '我给你指条最省脚力的近路！',
    ],
    soloMusings: [
      { emote: 'happy', text: '忙完一天带伊布散散步，压力全都消散啦～' },
      { emote: 'music', text: '顺路去友好百货买点生活补给和树果吧♪' },
      { emote: 'heart', text: '伊布今天毛茸茸的，心情看起来超级好！' },
      { emote: 'question', text: '这周末要不要坐高铁去海边城市度个小假呢？' },
      { emote: 'sparkle', text: '下班路上的路灯亮起来了，回家的路好安心。' },
      { emote: 'happy', text: '公交车刚到站，时间卡得真准！' },
    ],
  },
  {
    archetypeId: 'woman_2',
    sprite: '/sprites/people/woman_2.png',
    name: '热心阿姨 梅姨',
    role: '街坊热心大姐',
    species: 'munchlax',
    greetings: [
      '哎呀，小年轻出门旅行辛苦啦！记得按时吃饭别饿着肚子！',
      '你好呀孩子！你家宝可梦养得真精神，毛色亮堂堂的！',
      '来逛街啦？城里哪家店划算、哪条路好走，问阿姨准没错！',
    ],
    chatLines: [
      '树果饭店的铁平主厨手艺没话说，他那锅骨汤每天天不亮就开始小火慢熬！',
      '我家小卡比兽什么都爱吃，一闻到街头餐车的松饼味就走不动道！',
      '出门在外别太拼命，累了就去宝可梦中心免费休息，或者去酒店睡个安稳觉。',
      '友好百货今天伤药和精灵球货架摆得满满当当，多囤一点总没坏处！',
      '街坊邻里抬头不见低头见，大家都特别欢迎有礼貌的年轻训练家来玩！',
      '天黑降温了要注意保暖，晚上街上灯火亮堂，但也别逛得太晚哟～',
    ],
    battleLines: [
      '哎呀还想和阿姨切磋呀？那小卡比兽你也别光顾着吃，上场活动下！',
      '好孩子真有干劲，阿姨陪你练练手！',
      '小卡比兽，打完这局阿姨给你加个树果点心！',
    ],
    askIntros: [
      '哎哟这儿阿姨闭着眼都能找到！',
      '孩子别急，听阿姨慢慢指给你看！',
      '就在前头不远，跟着提示走就行！',
    ],
    soloMusings: [
      { emote: 'heart', text: '小卡比兽慢点吃，嘴角又沾到树果酱啦！' },
      { emote: 'happy', text: '友好百货今天特惠，顺便多买两袋新鲜树果回去～' },
      { emote: 'music', text: '饭后走一走，活到九十九，公园空气真新鲜！' },
      { emote: 'happy', text: '街上的小年轻个个朝气满满，看着就开心！' },
      { emote: 'exclaim', text: '铁平师傅的拉面香味又飘出半条街啦！' },
      { emote: 'heart', text: '出门在外的训练家可都要平平安安呀～' },
    ],
  },
  {
    archetypeId: 'man',
    sprite: '/sprites/people/man.png',
    name: '通勤族 周先生',
    role: '都市上班族',
    species: 'pidgey',
    greetings: [
      '你好！城里道路宽敞又整洁，不管是走路还是开车都很顺心。',
      '嗨，训练家！正准备去哪一站呀？',
      '刚办完公事出来透透气，看年轻训练家们这么有活力真羡慕啊！',
    ],
    chatLines: [
      '平时在城里我都坐免费公交或开私家车通勤，出差就去城郊坐高铁。',
      '老王师傅开的出租车熟悉城里每一条巷子，赶时间的时候最靠谱了！',
      '波波虽然常见，但每天早上准时叫我起床，比闹钟还贴心呢。',
      '傍晚路过广场看大家和宝可梦互动，工作一天的疲惫立刻减轻一半。',
      '如果打算去外地出差或挑战道馆，按 M 键看世界地图规划路线非常清晰。',
      '晚上街道的路灯一盏接一盏连成光带，开车视野清晰多了！',
    ],
    battleLines: [
      '久违地来一场对战找回当年旅行的感觉吧！波波，上！',
      '好！就算平时忙工作，对战手感可没生疏！',
      '来吧，让我领教一下现役训练家的厉害！',
    ],
    askIntros: [
      '那地方我刚路过，路线很清楚。',
      '给你指条最顺畅的大道！',
      '照这个方向过去很快就能看到。',
    ],
    soloMusings: [
      { emote: 'happy', text: '今天准时下班，难得能在黄昏前逛逛公园！' },
      { emote: 'question', text: '晚饭是去树果饭店吃拉面，还是买份餐车小吃呢？' },
      { emote: 'music', text: '波波在肩头吹着风，看起来比我还惬意呢♪' },
      { emote: 'sparkle', text: '这排新路灯照得路面明晃晃的，晚归心里真踏实。' },
      { emote: 'happy', text: '明天出差坐早班高铁，得提前查好班次。' },
      { emote: 'heart', text: '偶尔放慢脚步，发现身边每天走过的街道其实挺美的。' },
    ],
  },
];

/**
 * Unified 77-character roster covering 100% of all non-player authentic GBA FireRed pixel-art people sprites!
 */
export const STREET_CITIZEN_ARCHETYPES: readonly StreetCitizenArchetype[] = [
  ...BASE_STREET_CITIZEN_ARCHETYPES,
  ...EXTRA_STREET_CITIZEN_ARCHETYPES,
  ...SPECIAL_ROSTER_ARCHETYPES,
  ...HOENN_LEGENDS_ARCHETYPES,
  ...HOENN_SPECIALISTS_ARCHETYPES,
  ...HOENN_CITIZENS_ARCHETYPES,
  ...SINNOH_LEGENDS_ARCHETYPES,
  ...SINNOH_JOBS_ARCHETYPES,
  ...SINNOH_TOWNSFOLK_ARCHETYPES,
];

const ARCHETYPE_BY_ID = new Map<string, StreetCitizenArchetype>(
  STREET_CITIZEN_ARCHETYPES.map((a) => [a.archetypeId, a]),
);

/**
 * Role-specific interactive features assigned across our 292 Kanto + Hoenn + Sinnoh pixel-art characters so meeting
 * different citizens, Gym Leaders, Elite Four, Champions, Frontier Brains, researchers & couriers unlocks real services!
 */
export const ARCHETYPE_SPECIAL_SERVICE: Partial<Record<string, NpcSpecialServiceId>> = {
  // 1. 街角暖心疗愈 (free HP + heal charge)
  nurse: 'field_heal',
  mr_fuji: 'field_heal',
  erika: 'field_heal',
  old_woman: 'field_heal',
  mom: 'field_heal',
  daisy: 'field_heal',
  em_nurse: 'field_heal',
  em_hot_springs_woman: 'field_heal',
  em_mom: 'field_heal',
  em_old_woman: 'field_heal',
  em_woman_5: 'field_heal',
  pt_johanna: 'field_heal',
  pt_cheryl: 'field_heal',
  pt_maid: 'field_heal',
  pt_breeder_m: 'field_heal',
  pt_old_woman: 'field_heal',
  pt_nurse: 'field_heal',
  // 2. 博士/工程师生态与阵容鉴定 (team & live weather report + research XP/coins)
  prof_oak: 'team_analyze',
  scientist: 'team_analyze',
  bill: 'team_analyze',
  celio: 'team_analyze',
  blaine: 'team_analyze',
  em_prof_birch: 'team_analyze',
  em_devon_employee: 'team_analyze',
  em_scientist_1: 'team_analyze',
  em_scientist_2: 'team_analyze',
  pt_prof_rowan: 'team_analyze',
  pt_scientist_m: 'team_analyze',
  pt_scientist_f: 'team_analyze',
  // 3. 道馆/四天王/冠军/开拓头脑/教学电视实战秘籍特训 (pro tip + 25s battle boost!)
  teachy_tv_host: 'tactics_coach',
  gym_guy: 'tactics_coach',
  trainer_tower_dude: 'tactics_coach',
  black_belt: 'tactics_coach',
  crush_girl: 'tactics_coach',
  cooltrainer_m: 'tactics_coach',
  cooltrainer_f: 'tactics_coach',
  misty: 'tactics_coach',
  lt_surge: 'tactics_coach',
  koga: 'tactics_coach',
  lorelei: 'tactics_coach',
  bruno: 'tactics_coach',
  blue: 'tactics_coach',
  lance: 'tactics_coach',
  swimmer_f_land: 'tactics_coach',
  swimmer_m_land: 'tactics_coach',
  em_roxanne: 'tactics_coach',
  em_brawly: 'tactics_coach',
  em_wattson: 'tactics_coach',
  em_flannery: 'tactics_coach',
  em_norman: 'tactics_coach',
  em_winona: 'tactics_coach',
  em_juan: 'tactics_coach',
  em_sidney: 'tactics_coach',
  em_glacia: 'tactics_coach',
  em_drake: 'tactics_coach',
  em_steven: 'tactics_coach',
  em_wallace: 'tactics_coach',
  em_anabel: 'tactics_coach',
  em_brandon: 'tactics_coach',
  em_greta: 'tactics_coach',
  em_lucy: 'tactics_coach',
  em_noland: 'tactics_coach',
  em_spenser: 'tactics_coach',
  em_tucker: 'tactics_coach',
  em_expert_m: 'tactics_coach',
  em_expert_f: 'tactics_coach',
  em_triathlete_m: 'tactics_coach',
  em_triathlete_f: 'tactics_coach',
  em_black_belt: 'tactics_coach',
  em_ninja_boy: 'tactics_coach',
  pt_cynthia: 'tactics_coach',
  pt_barry: 'tactics_coach',
  pt_jasmine: 'tactics_coach',
  pt_riley: 'tactics_coach',
  pt_roark: 'tactics_coach',
  pt_gardenia: 'tactics_coach',
  pt_maylene: 'tactics_coach',
  pt_crasher_wake: 'tactics_coach',
  pt_fantina: 'tactics_coach',
  pt_byron: 'tactics_coach',
  pt_candice: 'tactics_coach',
  pt_volkner: 'tactics_coach',
  pt_aaron: 'tactics_coach',
  pt_bertha: 'tactics_coach',
  pt_flint: 'tactics_coach',
  pt_lucian: 'tactics_coach',
  pt_palmer: 'tactics_coach',
  pt_thorton: 'tactics_coach',
  pt_argenta: 'tactics_coach',
  pt_darach: 'tactics_coach',
  pt_dahlia: 'tactics_coach',
  pt_jogger: 'tactics_coach',
  pt_battle_girl: 'tactics_coach',
  pt_ace_m: 'tactics_coach',
  pt_ace_f: 'tactics_coach',
  pt_ace_snow_m: 'tactics_coach',
  pt_ace_snow_f: 'tactics_coach',
  pt_skier_m: 'tactics_coach',
  pt_skier_f: 'tactics_coach',
  pt_frontier_booth: 'tactics_coach',
  pt_gym_guide: 'tactics_coach',
  pt_black_belt: 'tactics_coach',
  pt_expert_m: 'tactics_coach',
  pt_expert_f: 'tactics_coach',
  // 4. 联盟极速闪送神秘包裹 (surprise delivery reward!)
  mg_deliveryman: 'mystery_delivery',
  em_deliveryman: 'mystery_delivery',
  pt_deliveryman: 'mystery_delivery',
  // 5. 街头秘制树果小吃品鉴 (HP restore + 18s boost!)
  fat_man: 'street_snack',
  chef: 'street_snack',
  brock: 'street_snack',
  picnicker: 'street_snack',
  woman_2: 'street_snack',
  clerk: 'street_snack',
  tuber_m_land: 'street_snack',
  em_cook: 'street_snack',
  em_rooftop_woman: 'street_snack',
  em_mart_employee: 'street_snack',
  em_fat_man: 'street_snack',
  em_picnicker: 'street_snack',
  em_woman_1: 'street_snack',
  em_woman_2: 'street_snack',
  pt_waiter: 'street_snack',
  pt_waitress: 'street_snack',
  pt_rancher: 'street_snack',
  pt_breeder_f: 'street_snack',
  pt_cashier_m: 'street_snack',
  pt_cashier_f: 'street_snack',
  pt_picnicker: 'street_snack',
  pt_mid_woman: 'street_snack',
  // 6. 星象/超能力今日好运占卜 (fortune + blessing coins/boost!)
  channeler: 'star_fortune',
  sabrina: 'star_fortune',
  agatha: 'star_fortune',
  em_tate: 'star_fortune',
  em_liza: 'star_fortune',
  em_phoebe: 'star_fortune',
  em_hex_maniac: 'star_fortune',
  em_psychic_m: 'star_fortune',
  pt_caitlin: 'star_fortune',
  pt_psychic: 'star_fortune',
  // 7. 豪门零花钱 / 商界巡礼赞助 (generous travel coins!)
  rich_boy: 'vip_sponsor',
  giovanni: 'vip_sponsor',
  gentleman: 'vip_sponsor',
  old_man_2: 'vip_sponsor',
  em_maxie: 'vip_sponsor',
  em_gentleman: 'vip_sponsor',
  em_man_2: 'vip_sponsor',
  pt_cyrus: 'vip_sponsor',
  pt_socialite: 'vip_sponsor',
  pt_lady: 'vip_sponsor',
  pt_gentleman: 'vip_sponsor',
  pt_rich_boy: 'vip_sponsor',
  // 8. 搭档街头摄影特写 (shutter VFX + compliment + tip!)
  cameraman: 'street_photo',
  beauty: 'street_photo',
  woman_3: 'street_photo',
  green_normal: 'street_photo',
  unused_man: 'street_photo',
  unused_woman: 'street_photo',
  em_artist: 'street_photo',
  em_contest_judge: 'street_photo',
  em_reporter_f: 'street_photo',
  em_reporter_m: 'street_photo',
  em_cameraman: 'street_photo',
  em_beauty: 'street_photo',
  em_woman_3: 'street_photo',
  em_woman_4: 'street_photo',
  em_may: 'street_photo',
  pt_dawn: 'street_photo',
  pt_dp_dawn: 'street_photo',
  pt_idol: 'street_photo',
  pt_parasol_lady: 'street_photo',
  pt_beauty: 'street_photo',
  pt_artist: 'street_photo',
  pt_reporter: 'street_photo',
  pt_cameraman: 'street_photo',
  pt_unused_man: 'street_photo',
  // 9. 联机沙龙 / 巡礼图鉴打卡 (city & squad milestone reward!)
  cable_club_receptionist: 'union_checkin',
  union_room_receptionist: 'union_checkin',
  gba_kid: 'union_checkin',
  poke_maniac: 'union_checkin',
  em_scott: 'union_checkin',
  em_teala: 'union_checkin',
  em_link_receptionist: 'union_checkin',
  em_union_attendant: 'union_checkin',
  em_gameboy_kid: 'union_checkin',
  em_maniac: 'union_checkin',
  pt_collector: 'union_checkin',
  pt_kid_nds: 'union_checkin',
  pt_game_director: 'union_checkin',
  pt_wifi_m: 'union_checkin',
  pt_wifi_f: 'union_checkin',
  pt_frontier_attendant: 'union_checkin',
  pt_frontier_multi: 'union_checkin',
  pt_teala: 'union_checkin',
  pt_receptionist: 'union_checkin',
  // 10. 跨城高铁 / 航线贵宾导览 (opens World Tour HSR/Flight map!)
  captain: 'transit_guide',
  sailor: 'transit_guide',
  unused_male_receptionist: 'transit_guide',
  policeman: 'transit_guide',
  em_archie: 'transit_guide',
  em_sailor: 'transit_guide',
  em_man_5: 'transit_guide',
  pt_looker: 'transit_guide',
  pt_policeman: 'transit_guide',
  pt_unused_receptionist: 'transit_guide',
  pt_sailor: 'transit_guide',
};

export const NPC_SPECIAL_SERVICE_META: Record<
  NpcSpecialServiceId,
  { actionId: string; label: string; icon: string }
> = {
  field_heal: { actionId: 'svc_field_heal', label: '免费暖心疗愈补血', icon: '/sprites/items/potion.png' },
  team_analyze: { actionId: 'svc_team_analyze', label: '鉴定队伍与天气生态', icon: '/sprites/items/exp-share.png' },
  tactics_coach: { actionId: 'svc_tactics_coach', label: '听取实战秘籍特训', icon: '/sprites/items/vs-seeker.png' },
  mystery_delivery: { actionId: 'svc_mystery_delivery', label: '签收联盟神秘快递', icon: '/sprites/items/luxury-ball.png' },
  street_snack: { actionId: 'svc_street_snack', label: '品尝街头秘制小吃', icon: '/sprites/items/sitrus-berry.png' },
  star_fortune: { actionId: 'svc_star_fortune', label: '抽取今日星象占卜', icon: '/sprites/items/bright-powder.png' },
  vip_sponsor: { actionId: 'svc_vip_sponsor', label: '领取巡礼旅行赞助', icon: '/sprites/items/amulet-coin.png' },
  street_photo: { actionId: 'svc_street_photo', label: '和搭档拍张街拍特写', icon: '/sprites/items/soothe-bell.png' },
  union_checkin: { actionId: 'svc_union_checkin', label: '联机沙龙巡礼打卡', icon: '/sprites/items/poke-ball.png' },
  transit_guide: { actionId: 'svc_transit_guide', label: '打开跨城高铁航线图', icon: '/sprites/items/town-map.png' },
};

export function getArchetypeSpecialService(archetypeId?: string): NpcSpecialServiceId | undefined {
  if (!archetypeId) return undefined;
  return ARCHETYPE_SPECIAL_SERVICE[archetypeId];
}

export function resolveArchetypeIdFromSprite(spriteUrl?: string): string {
  if (!spriteUrl) return 'youngster';
  const stem = spriteUrl.toLowerCase().split('/').pop()?.replace(/\.[a-z0-9]+$/, '') ?? '';
  if (ARCHETYPE_BY_ID.has(stem)) return stem;
  return 'youngster';
}

export function buildArchetypeProfileById(
  townId: string,
  townName: string,
  archetypeId: string,
  keySuffix: string,
  greetingIdx = 0,
): NpcSocialProfile {
  const tpl = ARCHETYPE_BY_ID.get(archetypeId) ?? STREET_CITIZEN_ARCHETYPES[0];
  const replaceTown = (s: string) => s.replace(/\{town\}/g, townName);
  const greetings = tpl.greetings.map(replaceTown);
  const chatLines = tpl.chatLines.map(replaceTown);
  if (tpl.archetypeId === 'policeman') {
    greetings[0] = `向你致敬！${townName}市内巡逻一切正常，迷路了随时找我问路！`;
  }
  return {
    id: `${townId}_citizen_${keySuffix}`,
    archetypeId: tpl.archetypeId,
    name: tpl.name,
    role: tpl.role,
    sprite: tpl.sprite,
    greeting: greetings[greetingIdx % greetings.length],
    greetings,
    chatLines,
    battleLines: tpl.battleLines,
    askIntros: tpl.askIntros,
    specialService: getArchetypeSpecialService(tpl.archetypeId),
    battleSpecies: tpl.species,
    canBattle: true,
  };
}

/**
 * Archetypes whose authentic GBA FireRed/Emerald sprite sheets have 3–4 standing directional frames (no native walk legs).
 * They stand naturally at scenic plaza spots, bus stops, stations & interiors instead of skating or slicing limbs!
 */
export const STANDING_ONLY_ARCHETYPE_IDS = new Set<string>([
  // 19 Kanto (FireRed) 3/4-column standing sprites
  'agatha',
  'blaine',
  'brock',
  'bruno',
  'cable_club_receptionist',
  'erika',
  'gba_kid',
  'koga',
  'lance',
  'lt_surge',
  'mg_deliveryman',
  'misty',
  'mom',
  'nurse',
  'sabrina',
  'trainer_tower_dude',
  'union_room_receptionist',
  'unused_male_receptionist',
  'unused_man',
  // 17 Hoenn (Emerald) 3/4-column standing sprites
  'em_brawly',
  'em_cook',
  'em_deliveryman',
  'em_drake',
  'em_flannery',
  'em_gameboy_kid',
  'em_glacia',
  'em_liza',
  'em_nurse',
  'em_old_man',
  'em_phoebe',
  'em_roxanne',
  'em_sidney',
  'em_tate',
  'em_union_attendant',
  'em_wattson',
  'em_winona',
]);

/** Interleaves Kanto (FireRed), Hoenn (Emerald) & Sinnoh (Platinum) rosters 1:1:1 so every city showcases all 3 regions! */
function interleaveByRegion(items: readonly StreetCitizenArchetype[]): StreetCitizenArchetype[] {
  const kanto = items.filter((a) => !a.archetypeId.startsWith('em_') && !a.archetypeId.startsWith('pt_'));
  const hoenn = items.filter((a) => a.archetypeId.startsWith('em_'));
  const sinnoh = items.filter((a) => a.archetypeId.startsWith('pt_'));
  const mixed: StreetCitizenArchetype[] = [];
  const maxLen = Math.max(kanto.length, hoenn.length, sinnoh.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < sinnoh.length) mixed.push(sinnoh[i]);
    if (i < hoenn.length) mixed.push(hoenn[i]);
    if (i < kanto.length) mixed.push(kanto[i]);
  }
  return mixed;
}

export const WALKING_CITIZEN_ARCHETYPES: readonly StreetCitizenArchetype[] = interleaveByRegion(
  STREET_CITIZEN_ARCHETYPES.filter((a) => !STANDING_ONLY_ARCHETYPE_IDS.has(a.archetypeId)),
);

export const STANDING_CITIZEN_ARCHETYPES: readonly StreetCitizenArchetype[] = interleaveByRegion(
  STREET_CITIZEN_ARCHETYPES.filter((a) => STANDING_ONLY_ARCHETYPE_IDS.has(a.archetypeId)),
);

export function isStandingOnlyArchetype(archetypeId?: string): boolean {
  return Boolean(archetypeId && STANDING_ONLY_ARCHETYPE_IDS.has(archetypeId));
}

export function buildStreetCitizenProfile(
  townId: string,
  townName: string,
  index: number,
  styleIdx: number,
  keySuffix: string,
  opts?: { pool?: 'all' | 'walking' | 'standing' },
): NpcSocialProfile {
  const src =
    opts?.pool === 'walking'
      ? WALKING_CITIZEN_ARCHETYPES
      : opts?.pool === 'standing'
        ? STANDING_CITIZEN_ARCHETYPES
        : STREET_CITIZEN_ARCHETYPES;
  const strideOffset = opts?.pool ? styleIdx * 17 : styleIdx * 7;
  const tpl = src[(index + strideOffset) % src.length];
  return buildArchetypeProfileById(townId, townName, tpl.archetypeId, keySuffix, index);
}

export const SPECIAL_SERVICE_COACH_TIPS: readonly string[] = [
  '实战秘籍：野外把强敌打至晕眩再切高阶球种投掷，收服成功率会大幅跃升！全队斗志已强化 25 秒！',
  '实战秘籍：携带水系伙伴走进河流海湾能自动冲浪，高速绕过地形直击稀缺资源！斗志已强化 25 秒！',
  '实战秘籍：实时雨天强化水系、雷暴强化电系、晴天强化火系，按天气切队事半功倍！斗志强化 25 秒！',
  '实战秘籍：被精英群包围时斜向绕圈拉扯并轮换技能冷却，无伤清场超轻松！全队斗志强化 25 秒！',
  '实战秘籍：按 M 键随时查看地形与地标，吃拉面或住酒店套房可叠加长效斗志增益！全队斗志强化 25 秒！',
];

export const SPECIAL_SERVICE_FORTUNES: readonly { label: string; text: string; coins: number; boostSec: number }[] = [
  { label: '✨ 闪光大吉', text: '星盘绽放金色微光——今日【闪光大吉】！宜去城外寻觅稀有伙伴，赠你幸运星币 +45G！', coins: 45, boostSec: 20 },
  { label: '🌟 巡礼上吉', text: '月华柔和环绕——今日【巡礼上吉】！乘高铁远行或街头切磋皆顺风顺水，赐福 30 秒斗志！', coins: 30, boostSec: 30 },
  { label: '💫 羁绊大吉', text: '心灵共鸣清晰明亮——今日【羁绊大吉】！你与搭档默契倍增，愿这份幸运金币 +40G 伴你前行！', coins: 40, boostSec: 18 },
  { label: '🍀 商运中吉', text: '和风送来财气——今日【商运中吉】！去友好百货置办精灵球准能收获惊喜，赠你 +35G！', coins: 35, boostSec: 15 },
];

export const SPECIAL_SERVICE_SNACKS: readonly string[] = [
  '尝尝刚烤好的焦糖橙橙果派！香气四溢，恢复 35% 体力并附带 18 秒斗志加成！',
  '来一份热乎乎的秘制树果饭团！吃饱喝足体力恢复 35%，全队斗志飙升 18 秒！',
  '送你一颗冰镇特选甜树果！清爽解渴立刻回血 35%，精神焕发 18 秒！',
];

export const SPECIAL_SERVICE_PHOTOS: readonly string[] = [
  '咔嚓！闪光灯定格完美瞬间——你和宝可梦同框太帅啦，送上街拍模特答谢金 +28G！',
  '咔嚓！这构图和像素光影直接封神，拿去登城市画报封面都没问题！小小心意 +28G！',
  '咔嚓！抓拍到搭档超神气的表情啦！谢谢配合街拍采风，请收下 +28G 答谢礼！',
];

// ==================== ANTI-REPEAT RING BUFFER ====================
const RECENT_DIALOGUE_TEXTS: string[] = [];
const RECENT_MAX = 18;

function pickFresh<T>(items: readonly T[], getKey: (item: T) => string, rng: () => number = Math.random): T {
  if (items.length <= 1) return items[0];
  const fresh = items.filter((item) => !RECENT_DIALOGUE_TEXTS.includes(getKey(item)));
  const pool = fresh.length > 0 ? fresh : items;
  const picked = pool[Math.floor(rng() * pool.length)];
  const key = getKey(picked);
  RECENT_DIALOGUE_TEXTS.push(key);
  if (RECENT_DIALOGUE_TEXTS.length > RECENT_MAX) RECENT_DIALOGUE_TEXTS.shift();
  return picked;
}

// ==================== TIME-OF-DAY & WEATHER CONTEXT MUSINGS ====================
const NIGHT_SOLO_MUSINGS: readonly EmoteLine[] = [
  { emote: 'sparkle', text: '三层楼高的路灯一排排亮起来，夜里的街道真美！' },
  { emote: 'heart', text: '晚上公交和轿车开着暖黄车厢灯，看着好温馨呀～' },
  { emote: 'music', text: '吹着晚风在灯火通明的大街散步，一天疲惫全消了♪' },
  { emote: 'happy', text: '月光和路灯照出双层影子，今晚的夜色真特别！' },
  { emote: 'exclaim', text: '夜宵时间到！树果饭店里肯定还亮着暖光呢！' },
  { emote: 'sparkle', text: '深夜的宝可梦中心依然灯火常明，让人特别安心。' },
];

const WEATHER_SOLO_MUSINGS: Partial<Record<WeatherKind, readonly EmoteLine[]>> = {
  rain: [
    { emote: 'exclaim', text: '下雨啦！快去友好百货或饭店屋檐下避避雨吧！' },
    { emote: 'music', text: '细雨打在路面上沙沙响，水系宝可梦一定超开心♪' },
    { emote: 'happy', text: '雨天坐公交车最舒服了，车窗外雨景别有韵味～' },
  ],
  storm: [
    { emote: 'exclaim', text: '雷阵雨来势好猛！大家赶紧进室内躲雨呀！' },
    { emote: 'sparkle', text: '闪电划过天际，电系宝可梦的斗志都被点燃了！' },
  ],
  snow: [
    { emote: 'sparkle', text: '下雪啦！飘落的雪花在路灯光晕里闪闪发光呢！' },
    { emote: 'heart', text: '下雪天最适合冲进树果饭店捧一碗滚烫的热汤拉面！' },
    { emote: 'happy', text: '呼出的白气一团团的，记得给宝可梦做好保暖哦～' },
  ],
  hail: [
    { emote: 'exclaim', text: '冰雹噼里啪啦的，先去宝可梦中心里避一避吧！' },
    { emote: 'question', text: '好罕见的冰雹天气，冰系精灵应该会特别活跃！' },
  ],
  windy: [
    { emote: 'exclaim', text: '今天的风吹得呼呼响，帽子可得按紧咯！' },
    { emote: 'music', text: '大风天飞行系宝可梦乘风滑翔一定超痛快♪' },
  ],
  cloudy: [
    { emote: 'happy', text: '阴天凉爽不晒太阳，正适合带宝可梦逛遍全城！' },
    { emote: 'question', text: '云层厚厚的，一会儿会不会下点小雨呀？' },
  ],
};

/**
 * Picks an authentic, character-matched solo ambient speech bubble with live night & weather awareness!
 */
export function pickSoloMusing(
  profile: NpcSocialProfile | undefined,
  ctx?: DialogueWorldContext,
  rng: () => number = Math.random,
): EmoteLine {
  const weatherList = ctx?.weatherKind ? WEATHER_SOLO_MUSINGS[ctx.weatherKind] : undefined;
  if (weatherList && weatherList.length > 0 && rng() < 0.28) {
    return pickFresh(weatherList, (m) => m.text, rng);
  }
  if ((ctx?.nightGlow ?? 0) >= 0.55 && rng() < 0.26) {
    return pickFresh(NIGHT_SOLO_MUSINGS, (m) => m.text, rng);
  }
  const archId = profile?.archetypeId ?? resolveArchetypeIdFromSprite(profile?.sprite);
  const arch = ARCHETYPE_BY_ID.get(archId) ?? STREET_CITIZEN_ARCHETYPES[0];
  return pickFresh(arch.soloMusings, (m) => m.text, rng);
}

// ==================== ROLE-AWARE & CONTEXT-AWARE STREET PAIR BANTER ====================
interface RolePairBanterRule {
  aRoles: readonly string[];
  bRoles: readonly string[];
  lines: [EmoteLine, EmoteLine];
}

const ROLE_PAIR_BANTER: readonly RolePairBanterRule[] = [
  {
    aRoles: ['policeman'],
    bRoles: ['youngster', 'boy', 'lass'],
    lines: [
      { emote: 'happy', text: '小朋友过马路要走斑马线，注意看公交车哦！' },
      { emote: 'exclaim', text: '知道啦警官叔叔！我们会乖乖靠边走的！' },
    ],
  },
  {
    aRoles: ['policeman'],
    bRoles: ['man', 'woman_1', 'woman_2', 'gentleman'],
    lines: [
      { emote: 'sparkle', text: '您好！这一片街区治安良好，有需要随时叫我。' },
      { emote: 'heart', text: '辛苦警官啦，有你们巡逻大家逛街特别安心！' },
    ],
  },
  {
    aRoles: ['scientist'],
    bRoles: ['cooltrainer_m', 'cooltrainer_f', 'camper'],
    lines: [
      { emote: 'question', text: '打扰一下，方便记录你搭档的实战属性数据吗？' },
      { emote: 'happy', text: '没问题博士！顺便也给我提点配招建议呗！' },
    ],
  },
  {
    aRoles: ['hiker'],
    bRoles: ['camper', 'sailor'],
    lines: [
      { emote: 'happy', text: '哈哈！刚下山腿脚正热乎，城外哪条林道最好走？' },
      { emote: 'sparkle', text: '沿着公路往郊外走风景绝美，矿石也超丰富！' },
    ],
  },
  {
    aRoles: ['beauty'],
    bRoles: ['lass', 'picnicker', 'woman_1'],
    lines: [
      { emote: 'sparkle', text: '你的穿搭好清新呀，跟街边霓虹超配的！' },
      { emote: 'heart', text: '哇谢谢夸奖！等下一起去友好百货挑饰品吧～' },
    ],
  },
  {
    aRoles: ['woman_2'],
    bRoles: ['youngster', 'boy', 'camper'],
    lines: [
      { emote: 'heart', text: '小家伙跑了一上午肯定饿了吧，快去饭店喝碗热汤！' },
      { emote: 'happy', text: '谢谢阿姨关心！铁平师傅的拉面我最爱吃了！' },
    ],
  },
  {
    aRoles: ['sailor'],
    bRoles: ['gentleman', 'hiker'],
    lines: [
      { emote: 'music', text: '哟吼！今天江风够劲，跨江大桥上视野一片敞亮！' },
      { emote: 'happy', text: '所言极是，傍晚去桥头凭栏远眺最是惬意。' },
    ],
  },
  {
    aRoles: ['cooltrainer_m'],
    bRoles: ['cooltrainer_f'],
    lines: [
      { emote: 'sparkle', text: '下个城市道馆擅长天气联动，阵容得提前微调。' },
      { emote: 'happy', text: '英雄所见略同！先去高铁站买票还是广场热身一局？' },
    ],
  },
  {
    aRoles: ['man'],
    bRoles: ['woman_1'],
    lines: [
      { emote: 'question', text: '去城郊高铁站那班免费公交刚开过去吗？' },
      { emote: 'happy', text: '别急，前头公交站还停着一班，陈师傅正等乘客呢！' },
    ],
  },
  {
    aRoles: ['picnicker'],
    bRoles: ['woman_2', 'gentleman'],
    lines: [
      { emote: 'heart', text: '今天烤了新鲜树果松饼，要不要尝一块？' },
      { emote: 'happy', text: '好香呀！难怪路过的宝可梦都在流口水呢～' },
    ],
  },
  {
    aRoles: ['boy'],
    bRoles: ['youngster'],
    lines: [
      { emote: 'exclaim', text: '快看！刚才开过去的轿跑车窗里坐着两位酷车手！' },
      { emote: 'sparkle', text: '等咱们成了冠军训练家，也买一辆在城里兜风！' },
    ],
  },
  {
    aRoles: ['scientist'],
    bRoles: ['gentleman'],
    lines: [
      { emote: 'sparkle', text: '老先生，新装的高杆路灯照度分布均匀多了吧？' },
      { emote: 'happy', text: '确实亮堂许多，夜里散步连脚下石板都清清楚楚。' },
    ],
  },
  {
    aRoles: ['prof_oak'],
    bRoles: ['agatha'],
    lines: [
      { emote: 'happy', text: '哎呀菊子，难得在城里偶遇，我刚写了首关于路灯的川柳！' },
      { emote: 'exclaim', text: '哼，大木老头别光顾着写诗，多关心实战才是正经事！' },
    ],
  },
  {
    aRoles: ['prof_oak'],
    bRoles: ['daisy', 'blue'],
    lines: [
      { emote: 'happy', text: '哈哈，城里街景真热闹，连宝可梦们都精神抖擞！' },
      { emote: 'heart', text: '爷爷逛累了记得去驿站喝口热茶，别又忘了时间呀～' },
    ],
  },
  {
    aRoles: ['rs_brendan'],
    bRoles: ['rs_may'],
    lines: [
      { emote: 'happy', text: '小遥！终于找着你啦，友好百货逛完没？' },
      { emote: 'music', text: '刚挑完树果礼盒呢，走，去树果饭店吃拉面再去高铁站！' },
    ],
  },
  {
    aRoles: ['rocket_m'],
    bRoles: ['rocket_f'],
    lines: [
      { emote: 'music', text: '薇拉，我刚在广场跳完一段街舞，还顺手帮奶奶拎了菜！' },
      { emote: 'happy', text: '不错嘛阿黑！堂堂正正攒钱买辆时尚轿跑的日子指日可待！' },
    ],
  },
  {
    aRoles: ['policeman'],
    bRoles: ['rocket_m', 'rocket_f'],
    lines: [
      { emote: 'question', text: '嗯？你们俩今天也在老老实实当守法好市民吧？' },
      { emote: 'exclaim', text: '报告佐藤警官！绝对模范守法，刚才还扶老人过斑马线呢！' },
    ],
  },
  {
    aRoles: ['bill'],
    bRoles: ['celio'],
    lines: [
      { emote: 'sparkle', text: '西里奥，跨城宝可梦盒子和联机沙龙的同步延迟降到最低了！' },
      { emote: 'happy', text: '太棒了正辉！咱俩去友好百货买杯冰饮庆祝一下！' },
    ],
  },
  {
    aRoles: ['captain'],
    bRoles: ['sailor'],
    lines: [
      { emote: 'happy', text: '大海！今天江风顺畅，林司机长的复兴号也准点发车啦！' },
      { emote: 'music', text: '哟吼船长！今晚咱们师徒去树果饭店干两大碗热拉面！' },
    ],
  },
  {
    aRoles: ['black_belt', 'crush_girl'],
    bRoles: ['bruno'],
    lines: [
      { emote: 'exclaim', text: '押忍！希巴天王，请收下我对您体能特训的敬意！' },
      { emote: 'happy', text: '哈！！好骨气！保持这份热血，咱们一起再跑十圈！' },
    ],
  },
  {
    aRoles: ['brock'],
    bRoles: ['chef', 'fat_man'],
    lines: [
      { emote: 'sparkle', text: '火候和橙橙果配比太讲究了，这锅高汤香气绝佳！' },
      { emote: 'heart', text: '哇，能得到小刚培育家的肯定，今天干劲直接翻倍！' },
    ],
  },
  {
    aRoles: ['teachy_tv_host'],
    bRoles: ['cameraman'],
    lines: [
      { emote: 'exclaim', text: '镜头哥，一会儿拍段复兴号进站配公交接驳的特写！' },
      { emote: 'sparkle', text: '没问题！光影机位我都提前踩好点啦，保准出片！' },
    ],
  },
  {
    aRoles: ['little_boy', 'boy'],
    bRoles: ['little_girl', 'tuber_f', 'tuber_m_land'],
    lines: [
      { emote: 'happy', text: '快看快看！刚才坐满像素乘客的大公交车开过去啦！' },
      { emote: 'music', text: '哇～车窗里还有小哥哥小姐姐朝我们微笑呢！' },
    ],
  },
  {
    aRoles: ['old_man_1', 'old_man_2', 'mr_fuji'],
    bRoles: ['old_woman', 'mom'],
    lines: [
      { emote: 'happy', text: '如今的免费环线公交和平整大街，出门遛弯太舒坦啦！' },
      { emote: 'heart', text: '可不是嘛，晚上路灯又高又亮，街坊们都夸个不停呢～' },
    ],
  },
  {
    aRoles: ['gym_guy', 'trainer_tower_dude'],
    bRoles: ['lance', 'blue', 'misty', 'lt_surge', 'em_steven', 'em_wallace'],
    lines: [
      { emote: 'sparkle', text: '哟！连联盟王牌大人物都来这座城市微服巡游啦！' },
      { emote: 'happy', text: '哈哈，低调点——这里的烟火气和年轻训练家很让人惊喜！' },
    ],
  },
  // ==================== HOENN & CROSS-REGION PAIR BANTER ====================
  {
    aRoles: ['em_steven'],
    bRoles: ['em_wallace'],
    lines: [
      { emote: 'sparkle', text: '米可利，郊外山坡新发现的星光原石纹路绝佳，你瞧瞧！' },
      { emote: 'happy', text: '哈哈，大吾果然走到哪座城市都忘不了收藏稀世矿石呀～' },
    ],
  },
  {
    aRoles: ['em_archie'],
    bRoles: ['em_maxie'],
    lines: [
      { emote: 'exclaim', text: '赤焰松！瞧瞧跨江大桥下的碧水，果然海洋风光天下第一！' },
      { emote: 'sparkle', text: '哼，若无坚固平坦的陆地路基，复兴号动车又岂能驰骋千里？' },
    ],
  },
  {
    aRoles: ['em_aqua_m', 'em_aqua_f'],
    bRoles: ['em_magma_m', 'em_magma_f'],
    lines: [
      { emote: 'happy', text: '哟，熔岩队的哥们！一会儿还去树果饭店拼桌吃叉烧拉面吗？' },
      { emote: 'music', text: '当然去！蓝红两队一起搞环保再炫拉面，太舒坦啦♪' },
    ],
  },
  {
    aRoles: ['em_tate'],
    bRoles: ['em_liza'],
    lines: [
      { emote: 'sparkle', text: '姐姐！我刚感应到友好百货新到了一批星光树果礼盒！' },
      { emote: 'heart', text: '嘻嘻，小枫的心电感应一到买零食时候最灵敏啦～' },
    ],
  },
  {
    aRoles: ['em_prof_birch'],
    bRoles: ['prof_oak'],
    lines: [
      { emote: 'happy', text: '大木前辈！这城市的公园生态和实时天气太值得做联合论文了！' },
      { emote: 'sparkle', text: '哈哈小田卷，我刚为此即兴作了一首川柳，快听我念念！' },
    ],
  },
  {
    aRoles: ['em_brendan'],
    bRoles: ['em_may'],
    lines: [
      { emote: 'happy', text: '小遥，绿宝石新装束逛商业街是不是轻快多了？' },
      { emote: 'music', text: '超级轻快！走，先去拍街拍再去高铁站看复兴号！' },
    ],
  },
  {
    aRoles: ['em_norman'],
    bRoles: ['em_brendan', 'em_may', 'em_mom'],
    lines: [
      { emote: 'heart', text: '难得全家趁假期在这座漂亮的城市团聚，走得舒心吗？' },
      { emote: 'happy', text: '超级开心！晚上一起去树果饭店吃顿丰盛热汤晚餐吧！' },
    ],
  },
  {
    aRoles: ['em_reporter_f'],
    bRoles: ['em_cameraman', 'cameraman'],
    lines: [
      { emote: 'exclaim', text: '镜头快跟上！广场上正好凑齐关都和丰缘的馆主同框啦！' },
      { emote: 'sparkle', text: '稳稳锁定焦距！今晚黄金档头条画面直接封神！' },
    ],
  },
  {
    aRoles: ['em_scott'],
    bRoles: ['em_anabel', 'em_brandon', 'em_greta', 'em_lucy', 'em_noland', 'em_spenser', 'em_tucker'],
    lines: [
      { emote: 'sparkle', text: '哈哈，怎么样？这座卧虎藏龙的大都市是不是很有开拓区味道？' },
      { emote: 'happy', text: '确实惊喜连连，刚遇见的年轻训练家潜力很值得期待！' },
    ],
  },
  {
    aRoles: ['em_mauville_old_1'],
    bRoles: ['em_mauville_old_2'],
    lines: [
      { emote: 'music', text: '老伙计，快把今天听来的高铁传奇讲给我写进新歌谣♪' },
      { emote: 'happy', text: '哈哈没问题，你弹我讲，保证让公园街坊鼓掌叫好！' },
    ],
  },
  {
    aRoles: ['em_pokefan_m'],
    bRoles: ['em_pokefan_f'],
    lines: [
      { emote: 'heart', text: '美咲你看，城里大家对宝可梦都这么温柔，太治愈啦～' },
      { emote: 'happy', text: '是呀大雄！咱们再去友好百货挑两条可爱新丝带吧！' },
    ],
  },
  {
    aRoles: ['em_expert_m'],
    bRoles: ['em_expert_f'],
    lines: [
      { emote: 'sparkle', text: '老伴，今早公园晨练碰到的后生招式凌厉，前途无量啊！' },
      { emote: 'happy', text: '呵呵，年轻人们朝气蓬勃，咱们多点拨几招心里也畅快！' },
    ],
  },
  {
    aRoles: ['em_wattson'],
    bRoles: ['lt_surge'],
    lines: [
      { emote: 'happy', text: '哇哈哈哈！马志士小友，这城的三层高杆路灯电网真带劲！' },
      { emote: 'exclaim', text: 'Hey 铁旋前辈！咱俩的皮卡丘比比谁先点亮整条夜街！' },
    ],
  },
  {
    aRoles: ['em_drake'],
    bRoles: ['lance'],
    lines: [
      { emote: 'sparkle', text: '渡，许久不见！这代年轻训练家驯龙的气魄大有长进呐！' },
      { emote: 'happy', text: '确实如此，源治前辈！龙之意志正在各大名城传承闪耀！' },
    ],
  },
  {
    aRoles: ['em_glacia'],
    bRoles: ['lorelei'],
    lines: [
      { emote: 'sparkle', text: '科拿小姐，在这样热闹的都市街头畅谈冰系战术真是赏心悦目。' },
      { emote: 'heart', text: '同感呀波妮，等下雪天一起去跨江大桥赏雪景吧～' },
    ],
  },
  {
    aRoles: ['em_phoebe'],
    bRoles: ['agatha'],
    lines: [
      { emote: 'happy', text: '阿罗哈菊子前辈！您的幽灵搭档今天看起来好精神呀～' },
      { emote: 'sparkle', text: '哼，芙蓉丫头倒是一如既往元气十足，别荒废了修行！' },
    ],
  },
  {
    aRoles: ['em_youngster'],
    bRoles: ['youngster'],
    lines: [
      { emote: 'exclaim', text: '哟关都兄弟！穿短裤在大城市狂奔的感觉是不是超爽？！' },
      { emote: 'happy', text: '那必须的！丰缘关都短裤联盟今天正式成立啦！' },
    ],
  },
  {
    aRoles: ['em_flannery'],
    bRoles: ['em_hot_springs_woman'],
    lines: [
      { emote: 'happy', text: '暖枝奶奶！我刚才做自我介绍终于没咬到舌头啦！' },
      { emote: 'heart', text: '好丫头越来越有馆主气派了，来吃颗温热的温泉蛋补补力气～' },
    ],
  },
  // ==================== SINNOH & 3-REGION CROSSOVER PAIR BANTER ====================
  {
    aRoles: ['pt_cynthia'],
    bRoles: ['em_steven', 'lance'],
    lines: [
      { emote: 'sparkle', text: '三地冠军居然在树果饭店门口偶遇，今晚该点哪款招牌面呢？' },
      { emote: 'happy', text: '哈哈，不如各点一碗浓汤叉烧面，顺便聊聊各地新秀的潜力！' },
    ],
  },
  {
    aRoles: ['pt_volkner'],
    bRoles: ['pt_flint'],
    lines: [
      { emote: 'happy', text: '电磁！别光盯着高杆路灯电路发呆啦，广场高手正等着呢！' },
      { emote: 'sparkle', text: '行吧大叶……这座城里确实有让我久违燃起来的厉害训练家。' },
    ],
  },
  {
    aRoles: ['pt_barry'],
    bRoles: ['pt_palmer'],
    lines: [
      { emote: 'exclaim', text: '老爸！我今天绕全城跑了三圈，迟到一秒罚款一千万哦！' },
      { emote: 'happy', text: '哈哈哈好小子，保持这股冲劲，早晚超越老爸的对战塔纪录！' },
    ],
  },
  {
    aRoles: ['pt_barry'],
    bRoles: ['pt_lucas', 'pt_dawn', 'pt_dp_lucas', 'pt_dp_dawn'],
    lines: [
      { emote: 'exclaim', text: '喂！你怎么走这么慢，高铁站和道馆都要被别人抢先啦！' },
      { emote: 'happy', text: '哈哈阿驯慢点跑，先一起去树果饭店吃碗拉面再冲也不迟呀！' },
    ],
  },
  {
    aRoles: ['pt_prof_rowan'],
    bRoles: ['prof_oak', 'em_prof_birch'],
    lines: [
      { emote: 'sparkle', text: '关都、丰缘、神奥三位博士难得聚首，此城生态果真迷人！' },
      { emote: 'happy', text: '哈哈山梨老友！走，咱们边吃甜树果松饼边交流进化论文！' },
    ],
  },
  {
    aRoles: ['pt_roark'],
    bRoles: ['pt_byron'],
    lines: [
      { emote: 'happy', text: '老爸！刚才在城外敲出的晶簇矿石比水脉钢铁还要耀眼呢！' },
      { emote: 'exclaim', text: '哈哈傻小子，不管岩石还是钢铁，咱父子俩的斗志都是最硬的！' },
    ],
  },
  {
    aRoles: ['pt_maylene'],
    bRoles: ['pt_candice'],
    lines: [
      { emote: 'happy', text: '小菘，逛完友好百货我们再去树果饭店吃三大碗拉面吧！' },
      { emote: 'heart', text: '气合全开！陪阿李干完拉面再一起去公园散步消食～' },
    ],
  },
  {
    aRoles: ['pt_darach'],
    bRoles: ['pt_caitlin'],
    lines: [
      { emote: 'sparkle', text: '大小姐，二楼观景套房与树果红茶均已妥当，请慢用。' },
      { emote: 'heart', text: '辛苦你了石榴……这里的晚风柔和，让我心情格外安宁呢～' },
    ],
  },
  {
    aRoles: ['pt_cyrus'],
    bRoles: ['pt_saturn', 'pt_mars', 'pt_jupiter'],
    lines: [
      { emote: 'sparkle', text: '今夜天朗气清，天文馆的公益观星科普活动筹备得如何了？' },
      { emote: 'happy', text: '报告赤日老大！预约全部爆满，连国际刑警都来点赞呢！' },
    ],
  },
  {
    aRoles: ['pt_looker'],
    bRoles: ['pt_policeman', 'policeman'],
    lines: [
      { emote: 'sparkle', text: '汇报各位同僚：火箭、水舰、熔岩、银河全员都在文明做公益！' },
      { emote: 'happy', text: '哈哈太好了帅哥探员！全城治安零案件，晚上一起吃宵夜吧！' },
    ],
  },
  {
    aRoles: ['pt_waiter'],
    bRoles: ['pt_waitress'],
    lines: [
      { emote: 'music', text: '小桃，铁平主厨的慢熬骨汤秘诀我都记进菜单本啦♪' },
      { emote: 'happy', text: '太棒啦礼司！再配上我的焦糖树果布丁，客人们准吃美咯！' },
    ],
  },
  {
    aRoles: ['pt_rancher'],
    bRoles: ['pt_cowgirl'],
    lines: [
      { emote: 'happy', text: '莎莉，送完鲜奶就逛逛商业街，别把牧场零花钱全花光咯！' },
      { emote: 'exclaim', text: 'Yeehaw 老爸放心！我全用来买超级球和树果礼盒啦！' },
    ],
  },
  {
    aRoles: ['pt_aaron'],
    bRoles: ['pt_bug_catcher', 'bug_catcher', 'em_bug_catcher'],
    lines: [
      { emote: 'sparkle', text: '哇！你的虫系搭档照顾得油光水滑，很有成为大师的潜质哦！' },
      { emote: 'exclaim', text: '真的吗阿柳天王？！我以后一定要像您一样帅气！' },
    ],
  },
  {
    aRoles: ['pt_bertha'],
    bRoles: ['agatha'],
    lines: [
      { emote: 'happy', text: '呵呵呵，菊子老姐妹，今天街上这批年轻训练家可真有朝气呀！' },
      { emote: 'sparkle', text: '哼，菊野你还是这么慈祥——不过好苗子确实不少！' },
    ],
  },
  {
    aRoles: ['pt_fantina'],
    bRoles: ['em_wallace', 'em_contest_judge'],
    lines: [
      { emote: 'sparkle', text: 'Très bien！这璀璨霓虹大道简直是三地华丽盛典的绝佳舞台！' },
      { emote: 'happy', text: '了不起，太了不起了！让优雅与星光一起照亮全城吧！' },
    ],
  },
  {
    aRoles: ['pt_thorton'],
    bRoles: ['em_noland'],
    lines: [
      { emote: 'sparkle', text: '达拉前辈，根据分析仪测算，咱们两座对战工厂联动胜率 99%！' },
      { emote: 'happy', text: '哈哈捩木老弟，数据加手感，天底下没有拆不穿的配队！' },
    ],
  },
  {
    aRoles: ['pt_game_director'],
    bRoles: ['pt_kid_nds', 'gba_kid', 'em_gameboy_kid'],
    lines: [
      { emote: 'heart', text: '小朋友，三代经典像素人物齐聚一城，逛得还过瘾吗？' },
      { emote: 'exclaim', text: '超超超酷的！！每天逛街都能遇见新偶像，根本逛不够！' },
    ],
  },
  {
    aRoles: ['pt_reporter'],
    bRoles: ['pt_cameraman', 'cameraman', 'em_cameraman'],
    lines: [
      { emote: 'exclaim', text: '宏树快推近镜头！关都丰缘神奥三地训练家全同框啦！' },
      { emote: 'sparkle', text: '稳稳锁焦！今晚祝庆电视台黄金档收视直接登顶！' },
    ],
  },
];

const GENERAL_STREET_PAIR_BANTER: readonly [EmoteLine, EmoteLine][] = [
  [
    { emote: 'happy', text: '今天天气真不错，带宝可梦出门散步太舒服啦！' },
    { emote: 'music', text: '是呀，我刚从中心公园喷泉那边溜达回来呢～' },
  ],
  [
    { emote: 'exclaim', text: '街对面树果饭店的骨汤香气都飘到马路上啦！' },
    { emote: 'heart', text: '走呀！待会儿一起去点两碗招牌热汤拉面！' },
  ],
  [
    { emote: 'sparkle', text: '我的搭档今天刚领悟新节奏，斗志满满的！' },
    { emote: 'happy', text: '太厉害了吧！改天咱们在广场切磋一局！' },
  ],
  [
    { emote: 'question', text: '请问去城郊虹桥高铁站坐哪路车最快呀？' },
    { emote: 'exclaim', text: '前头大马路边就有市内公交站，免费直达哦！' },
  ],
  [
    { emote: 'music', text: '友好百货今天新到了一批超级球和树果礼盒！' },
    { emote: 'sparkle', text: '真的吗？我正好要去补给几瓶伤药呢！' },
  ],
  [
    { emote: 'happy', text: '刚才坐环线公交过来，车上热热闹闹坐了不少乘客！' },
    { emote: 'music', text: '陈师傅开车又稳又快，全城打卡全靠它啦～' },
  ],
  [
    { emote: 'question', text: '你住过驿站大酒店二楼的景观套房吗？' },
    { emote: 'heart', text: '住过呀！一楼领房卡上楼刷卡进屋，大床超软！' },
  ],
  [
    { emote: 'sparkle', text: '听说高铁站发车的复兴号动车能直达全国各地名城！' },
    { emote: 'exclaim', text: '太酷了！攒够精灵球我也打算环游一圈挑战道馆！' },
  ],
  [
    { emote: 'music', text: '阿明主厨的街头餐车刚才从大道开过去了！' },
    { emote: 'happy', text: '哇，他做的热树果松饼可是全城一绝！' },
  ],
  [
    { emote: 'heart', text: '每次去宝可梦中心，乔伊小姐的微笑都超治愈～' },
    { emote: 'happy', text: '可不是嘛，免费治疗还能顺便去二楼沙龙逛逛！' },
  ],
  [
    { emote: 'exclaim', text: '听说有训练家在城外湖畔遇到了闪光野生宝可梦！' },
    { emote: 'sparkle', text: '真的假的？我得赶紧多备几颗高级球出门碰运气！' },
  ],
  [
    { emote: 'happy', text: '城里这排高大的路灯真气派，一盏接着一盏的！' },
    { emote: 'sparkle', text: '到了晚上整条大道都亮如白昼，特别有安全感！' },
  ],
];

const NIGHT_PAIR_BANTER: readonly [EmoteLine, EmoteLine][] = [
  [
    { emote: 'sparkle', text: '晚上的公交车和轿车都亮起车厢暖灯，好温馨啊！' },
    { emote: 'heart', text: '是呀，透过车窗还能看到车里的司机和乘客呢～' },
  ],
  [
    { emote: 'music', text: '月光加上路灯照在身上还有双层影子，夜景真精致！' },
    { emote: 'happy', text: '吃碗宵夜拉面再回酒店睡觉，完美的一天！' },
  ],
  [
    { emote: 'heart', text: '夜晚商业街灯火通明，吹着晚风散步太舒服啦～' },
    { emote: 'sparkle', text: '走，再去跨江大桥看一眼倒映在水里的星灯吧！' },
  ],
];

const RAIN_OR_SNOW_PAIR_BANTER: Partial<Record<WeatherKind, readonly [EmoteLine, EmoteLine][]>> = {
  rain: [
    [
      { emote: 'exclaim', text: '下雨啦，快去树果饭店躲雨顺便吃碗热拉面！' },
      { emote: 'happy', text: '好主意！雨天喝热汤最暖胃了！' },
    ],
  ],
  storm: [
    [
      { emote: 'exclaim', text: '雷雨好大！咱们快进宝可梦中心大厅避避雨吧！' },
      { emote: 'happy', text: '走走走，里面暖和又宽敞！' },
    ],
  ],
  snow: [
    [
      { emote: 'sparkle', text: '飘雪啦！路灯光晕下的雪花像星尘一样漂亮！' },
      { emote: 'heart', text: '好浪漫呀，快给身边的宝可梦拍张雪景照！' },
    ],
  ],
};

/**
 * Picks a contextual, role-matched 2-person street banter exchange!
 */
export function pickStreetPairBanter(
  aProfile: NpcSocialProfile | undefined,
  bProfile: NpcSocialProfile | undefined,
  ctx?: DialogueWorldContext,
  rng: () => number = Math.random,
): [EmoteLine, EmoteLine] {
  const aRole = aProfile?.archetypeId ?? resolveArchetypeIdFromSprite(aProfile?.sprite);
  const bRole = bProfile?.archetypeId ?? resolveArchetypeIdFromSprite(bProfile?.sprite);

  // 1. Check live weather pair banter (~25% during rain/storm/snow)
  const wPairs = ctx?.weatherKind ? RAIN_OR_SNOW_PAIR_BANTER[ctx.weatherKind] : undefined;
  if (wPairs && wPairs.length > 0 && rng() < 0.25) {
    return pickFresh(wPairs, (p) => p[0].text, rng);
  }

  // 2. Check night-specific banter (~28% at night)
  if ((ctx?.nightGlow ?? 0) >= 0.55 && rng() < 0.28) {
    return pickFresh(NIGHT_PAIR_BANTER, (p) => p[0].text, rng);
  }

  // 3. Prefer role-tailored pair dialogues matching the two actual NPCs!
  const matched: [EmoteLine, EmoteLine][] = [];
  for (const rule of ROLE_PAIR_BANTER) {
    if (rule.aRoles.includes(aRole) && rule.bRoles.includes(bRole)) {
      matched.push(rule.lines);
    } else if (rule.aRoles.includes(bRole) && rule.bRoles.includes(aRole)) {
      // Flip speaker order so each character says the line written for their role!
      matched.push([rule.lines[1], rule.lines[0]]);
    }
  }
  if (matched.length > 0 && rng() < 0.72) {
    return pickFresh(matched, (p) => p[0].text, rng);
  }

  // 4. Fallback to rich general city banter pool
  return pickFresh(GENERAL_STREET_PAIR_BANTER, (p) => p[0].text, rng);
}

// ==================== PLAYER INTERACTION LINES (BATTLE / ASK / CHAT / INDOOR) ====================
export function pickNpcBattleLine(profile: NpcSocialProfile, rng: () => number = Math.random): string {
  if (profile.battleLines && profile.battleLines.length > 0) {
    return pickFresh(profile.battleLines, (s) => s, rng);
  }
  const arch = ARCHETYPE_BY_ID.get(profile.archetypeId ?? resolveArchetypeIdFromSprite(profile.sprite));
  if (arch && arch.battleLines.length > 0) {
    return pickFresh(arch.battleLines, (s) => s, rng);
  }
  return '正合我意！来一场堂堂正正的街头切磋吧，去吧搭档！';
}

export function pickNpcAskDirectionLine(
  profile: NpcSocialProfile | undefined,
  nearestFacility: { label: string; distM: number } | null,
  rng: () => number = Math.random,
): string {
  const arch = profile
    ? ARCHETYPE_BY_ID.get(profile.archetypeId ?? resolveArchetypeIdFromSprite(profile.sprite))
    : undefined;
  const intros = profile?.askIntros ?? arch?.askIntros ?? ['没问题！', '我来给你指路！', '很方便找的！'];
  const intro = pickFresh(intros, (s) => s, rng);
  if (nearestFacility) {
    return `${intro}最近的「${nearestFacility.label}」约 ${nearestFacility.distM} 米，点右侧菜单可自动带路！`;
  }
  return `${intro}直接点右侧列表里的任意地标，就能为你开启自动寻路哦！`;
}

export type IndoorFacilityKind = 'pokemon_center' | 'restaurant' | 'poke_mart' | 'hotel' | 'house';

interface IndoorWelcomeSpec {
  name: string;
  emote: DialogueEmote;
  dayLines: string[];
  nightLines: string[];
}

const INDOOR_WELCOMES: Record<IndoorFacilityKind, IndoorWelcomeSpec> = {
  pokemon_center: {
    name: '乔伊小姐',
    emote: 'heart',
    dayLines: [
      '欢迎光临宝可梦中心！需要恢复体力请到柜台前找我哦～',
      '旅途辛苦啦！把疲惫的宝可梦交给我，很快就能恢复满满元气！',
      '欢迎来到宝可梦中心，治疗完全免费，二楼还有联机沙龙哦～',
      '呀，你和搭档感情真好！需要补满体力和伤药随时来柜台！',
    ],
    nightLines: [
      '深夜辛苦啦！宝可梦中心 24 小时灯火常明，随时为你免费恢复！',
      '夜里外面凉，快进来歇歇脚吧，我帮你把全队状态调回巅峰～',
      '这么晚还在冒险真是努力呀！把精灵球交给我充个电吧！',
    ],
  },
  restaurant: {
    name: '饭店店员',
    emote: 'music',
    dayLines: [
      '欢迎光临树果饭店！热腾腾的招牌高汤拉面刚出锅呢！',
      '请进请进！铁平主厨刚熬好浓香树果骨汤，来一碗提提神吧！',
      '欢迎光临！吃饱喝足不仅恢复体力，还能给全队加上斗志强化哦！',
      '香气把你吸引进来啦？柜台点餐现点现上，热气腾腾！',
    ],
    nightLines: [
      '晚上好！夜宵时段树果叉烧拉面依旧热气腾腾，快进屋暖暖胃！',
      '夜里逛街饿了吧？来一碗招牌浓汤拉面，暖心又顶饱！',
      '欢迎光临深夜食堂！热汤一直小火煨着，随时为你盛上！',
    ],
  },
  poke_mart: {
    name: '百货店员',
    emote: 'sparkle',
    dayLines: [
      '欢迎光临友好百货！精灵球与树果补给今天货源充足！',
      '您好！超级球、高级球和精选饰品都已补齐，欢迎到柜台选购！',
      '欢迎来到友好百货！出发探险前记得把精灵球和食物备齐哦！',
      '呀，欢迎光临！冰柜里的特调饮品和树果礼盒今天特别畅销！',
    ],
    nightLines: [
      '晚上好！友好百货夜间照常营业，随时欢迎前来补给精灵球！',
      '夜探荒野前记得多备几颗精灵球，欢迎来收银台慢慢挑选～',
      '欢迎光临！灯火通明的货架全天为旅行训练家敞开哦！',
    ],
  },
  hotel: {
    name: '大堂总管',
    emote: 'happy',
    dayLines: [
      '欢迎下榻驿站大酒店！请到一楼前台领房卡，再上二楼刷卡入室休息！',
      '贵客临门！二楼三间豪华大床房已整理妥当，随时可办理入住。',
      '您好！长途跋涉辛苦了，来前台办张房卡美美睡上一觉吧！',
      '欢迎光临驿站大酒店！在大床房小憩不仅回满体力，还能提振斗志！',
    ],
    nightLines: [
      '夜深了，欢迎下榻驿站大酒店！快在前台领张房卡上楼安睡吧！',
      '晚安，远道而来的训练家！二楼温暖松软的大床已经为您备好。',
      '夜里赶路累坏了吧？前台通宵值守，随时为您办理入住登记！',
    ],
  },
  house: {
    name: '公寓主人',
    emote: 'happy',
    dayLines: [
      '呀，有训练家来串门做客啦，快请进随便坐！',
      '欢迎来做客！走左侧楼梯还能上二楼看看卧室和书房哦！',
      '哈哈，难得有客人来访，屋里刚泡好热茶呢，别拘束！',
    ],
    nightLines: [
      '晚上好呀！外面天黑了快进屋坐坐，屋里暖和着呢！',
      '呀，这么晚来串门啦？快请进，刚切好一盘甜树果！',
    ],
  },
};

export function pickIndoorWelcomeGreeting(
  kind: IndoorFacilityKind,
  nightGlow = 0,
  rng: () => number = Math.random,
): { name: string; emote: DialogueEmote; text: string } {
  const spec = INDOOR_WELCOMES[kind] ?? INDOOR_WELCOMES.house;
  const pool = nightGlow >= 0.55 ? [...spec.nightLines, ...spec.dayLines.slice(0, 1)] : spec.dayLines;
  return {
    name: spec.name,
    emote: spec.emote,
    text: pickFresh(pool, (s) => s, rng),
  };
}

export const FACILITY_CHAT_LINES: Record<'pokemon_center' | 'restaurant' | 'poke_mart' | 'hotel_desk', readonly string[]> = {
  pokemon_center: [
    '无论白天还是深夜，宝可梦中心的温暖灯光都会一直为训练家点亮！',
    '走左侧楼梯上二楼就是联机沙龙，沙发和观测台随时欢迎你去坐坐～',
    '每次听到恢复舱「叮叮叮叮咚」的旋律，心里就会涌起满满的安心感！',
    '不同地区的天气会带来不同挑战，遇到暴风雨前记得先来补满伤药哦。',
    '你和搭档之间的羁绊很深呢，它们看着你的眼神一直闪闪发光！',
    '如果迷路了，也可以向我打听周边设施，我帮你标记自动带路路线！',
  ],
  restaurant: [
    '我们的后厨是独立封闭式净厨，铁平主厨正在里面小火熬制树果高汤！',
    '夜里逛街饿了随时来喝碗热汤，吃完还能让全队斗志提升 28 秒哦！',
    '小火慢炖的橙橙果搭配叉烧骨汤，连挑食的宝可梦都会吃得干干净净！',
    '每天傍晚公交车一到站，好多乘客一下车就直奔我们店里点拉面呢！',
    '推开东侧木门可以跟铁平主厨打声招呼，他超喜欢和训练家聊美食！',
    '天冷下雪的时候，店内暖灯配热气腾腾的拉面简直是人间至味！',
  ],
  poke_mart: [
    '货架上的每一瓶伤药和精灵球都是每天清晨现补的新鲜库存哦！',
    '想去城郊高铁站的话，门口大马路边的市内公交站可以免费直达！',
    '遇到稀有或异色头目时，提前切好高级球或大师球能稳稳收入囊中！',
    '给搭档搭配不同饰品和食物，不仅可爱还能提升并肩作战的默契度！',
    '冰柜里的冰镇树果汽水特别受欢迎，不少路过的水手和登山客都爱买。',
    '旅途中金币富余的话，多囤些精灵球总能在关键时刻派上大用场！',
  ],
  hotel_desk: [
    '二楼共有 201、202、203 三间精装套房，凭前台房卡刷卡即可入内！',
    '入住后不仅能随时切换房号，退房时归还房卡还会自动为您锁好门禁。',
    '在大床房美美睡一觉，全队体力与伤药都会回满并获得 35 秒充沛斗志！',
    '不少乘高铁来挑战道馆的精英训练家，都会先来这里养精蓄锐呢。',
    '大堂沙发和书架全天开放，等雨停或等好友时随时可以坐下歇息！',
    '二楼隔音极佳，即便门外大道车水马龙，屋里依旧静谧舒心。',
  ],
};

export const FACILITY_ACTION_LINES = {
  heal: [
    '久等啦！你的宝可梦已经全部恢复饱满活力，伤药也为你补满咯！',
    '叮叮叮叮咚～全队体力与伤药已完全恢复，祝你接下来的旅途顺顺利利！',
    '能量充盈完毕！看它们精神抖擞的样子，随时可以再度出发啦～',
    '已经为你精心照料好了！随时欢迎再回来宝可梦中心充电哦！',
  ],
  dine: [
    '招牌慢熬树果叉烧拉面上桌咯！趁热享用，全队斗志强化 28 秒！',
    '叮当！铁平主厨秘制高汤拉面来啦，体力大增且全队干劲飙升 28 秒！',
    '浓香热汤下肚浑身暖洋洋的！全队已获得 28 秒充沛斗志加成！',
    '多谢惠顾！吃饱喝足最有力量冒险啦，斗志强化持续 28 秒！',
  ],
  shop: [
    '欢迎选购！精灵球、树果补给与精品饰品一应俱全哦！',
    '货架刚刚补满，慢慢挑选最趁手的精灵球和旅途好物吧！',
    '来看看今天有哪些心仪的补给吧，祝你满载而归！',
  ],
  rest: [
    '盖上松软被子美美地睡了一觉！全队体力与伤药回满，斗志加成 35 秒！',
    '一觉睡到神清气爽！全队元气满满恢复如初，获得 35 秒活力强化！',
    '在温暖静谧的套房里好好充了个电，整支队伍都充满干劲啦！',
  ],
  hotelCheckin: (roomNo: string) => [
    `入住登记完成！这是【${roomNo} 号客房房卡】，请上二楼在 ${roomNo} 门前刷卡进屋休息！`,
    `办理妥当！请收好【${roomNo} 号房卡】，乘左侧楼梯上二楼刷卡即可入住！`,
    `欢迎入住！您的专属房间是二楼【${roomNo} 号套房】，祝您今晚好梦～`,
  ],
  hotelSwap: (roomNo: string) => [
    `没问题！已为您免费更换为二楼【${roomNo} 号客房房卡】，祝您入住愉快！`,
    `房卡已更新为【${roomNo} 号】，请上二楼刷卡体验新房间吧！`,
  ],
  hotelCheckout: [
    '房卡已收回，退房手续办妥啦！欢迎下次旅途再来下榻驿站大酒店～',
    '退房完成！祝您接下来的冒险一路顺风，随时欢迎再次光临！',
    '感谢您的下榻，期待您带着更多道馆徽章再次回来做客！',
  ],
} as const;

export function pickRandomFacilityLine(lines: readonly string[], rng: () => number = Math.random): string {
  return pickFresh(lines, (s) => s, rng);
}

/**
 * Picks a fresh chat line from an NPC's full combined greetings + chatLines pool
 * so repeated chatting feels lively and varied across every character!
 */
export function pickNpcChatLine(
  profile: NpcSocialProfile | undefined,
  facilityKind: 'pokemon_center' | 'restaurant' | 'poke_mart' | 'hotel_desk' | undefined,
  turn: number,
): string {
  if (profile) {
    const baseGreetings = profile.greetings && profile.greetings.length > 0 ? profile.greetings : [profile.greeting];
    const combined = [...baseGreetings, ...profile.chatLines];
    // Deduplicate while preserving order
    const unique = Array.from(new Set(combined.filter(Boolean)));
    if (unique.length > 0) {
      return unique[turn % unique.length];
    }
  }
  const facPool = facilityKind ? FACILITY_CHAT_LINES[facilityKind] : FACILITY_CHAT_LINES.hotel_desk;
  return facPool[turn % facPool.length];
}
