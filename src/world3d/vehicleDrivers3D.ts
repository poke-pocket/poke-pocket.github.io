import * as THREE from 'three';
import { getNpcWalkSpriteFrames, sampleHumanWalkFrame } from '../data/worldTextures3D';
import { TOWN_NIGHT_UNIFORM } from './townAssetLoader';
import { VEHICLE_INTERIOR_LIGHT_UNIFORM } from './vehicleInteriorLights3D';

export type VehicleDriverRole =
  | 'city_bus'
  | 'taxi'
  | 'sedan'
  | 'coupe'
  | 'suv'
  | 'food_truck'
  | 'hsr_train';

export interface VehicleDriverConfig {
  role: VehicleDriverRole;
  displayName: string;
  roleTitle: string;
  greeting: string;
  greetings: string[];
  /** Authentic 4-direction GBA pixel-art character sprite sheet matching our playable hero & town NPCs */
  spriteUrl: string;
}

export interface VehiclePassengerConfig {
  id: string;
  displayName: string;
  /** Authentic 4-direction GBA pixel-art character sprite sheet matching our playable hero & town NPCs */
  spriteUrl: string;
  /** Natural relative height factor (e.g. kids slightly shorter, adults taller) */
  heightScale: number;
}

/**
 * Centralized configuration table for GBA pixel-art drivers across every vehicle type in the 3D city & rail network.
 * Uses the exact same 4-direction HD-2D pixel-art character sprite style as the playable trainer & town citizens!
 */
export const VEHICLE_DRIVER_CONFIGS: Record<VehicleDriverRole, VehicleDriverConfig> = {
  city_bus: {
    role: 'city_bus',
    displayName: '陈师傅',
    roleTitle: '市内环线公交司机',
    greeting: '请往车厢里走，扶好站稳，马上发车前往下一站！',
    greetings: [
      '请往车厢里走，扶好站稳，马上发车前往下一站！',
      '市内环线免费乘坐，去市中心、宝可梦中心还是高铁站都直达！',
      '后排还有靠窗空位，坐稳咯，咱们准点发车！',
      '晚上车厢暖灯已经打开啦，慢点上下车注意脚下哦～',
    ],
    spriteUrl: '/sprites/people/policeman.png',
  },
  taxi: {
    role: 'taxi',
    displayName: '老王师傅',
    roleTitle: '城市出租车司机',
    greeting: '去宝可梦中心还是高铁站？上车走起！',
    greetings: [
      '去宝可梦中心还是高铁站？上车走起！',
      '系好安全带，城里哪条近路老王我都门儿清！',
      '刚才拉了两位刚打完道馆的训练家，今天生意真红火！',
    ],
    spriteUrl: '/sprites/people/clerk.png',
  },
  sedan: {
    role: 'sedan',
    displayName: '通勤车主',
    roleTitle: '私家轿车司机',
    greeting: '城区主干道路况不错，礼让行人慢慢开～',
    greetings: [
      '城区主干道路况不错，礼让行人慢慢开～',
      '下班顺路载朋友一起去树果饭店吃热拉面！',
      '新路灯一排排亮起来，夜里开车视野超清晰。',
    ],
    spriteUrl: '/sprites/people/man.png',
  },
  coupe: {
    role: 'coupe',
    displayName: '都市车手',
    roleTitle: '时尚轿跑司机',
    greeting: '晚上开着车厢氛围灯兜风最惬意啦！',
    greetings: [
      '晚上开着车厢氛围灯兜风最惬意啦！',
      '听着电台音乐沿着林荫大道巡航，心情满分～',
      '副驾带着搭档兜风，回头率可是百分百哦！',
    ],
    spriteUrl: '/sprites/people/beauty.png',
  },
  suv: {
    role: 'suv',
    displayName: '越野探险家',
    roleTitle: '城市 SUV 司机',
    greeting: '刚从郊外探险回城，准备去友好百货补给精灵球！',
    greetings: [
      '刚从郊外探险回城，准备去友好百货补给精灵球！',
      '后备箱塞满了露营帐篷和星沙矿石，空间就是够大！',
      '一车人结伴去郊外探险，SUV 翻山越岭稳得很！',
    ],
    spriteUrl: '/sprites/people/camper.png',
  },
  food_truck: {
    role: 'food_truck',
    displayName: '阿明主厨',
    roleTitle: '街头美食餐车司机',
    greeting: '现烤树果松饼和热拉面出炉啦，路过记得来尝尝！',
    greetings: [
      '现烤树果松饼和热拉面出炉啦，路过记得来尝尝！',
      '今天新研发的橙橙果焦糖松饼，宝可梦闻到都直流口水！',
      '流动餐车随时出没在各大商圈，闻着香味就能找到我们！',
    ],
    spriteUrl: '/sprites/people/chef.png',
  },
  hsr_train: {
    role: 'hsr_train',
    displayName: '林司机长',
    roleTitle: '城际高铁司机长',
    greeting: '欢迎乘坐城际复兴号动车组，前方全速准点发车！',
    greetings: [
      '欢迎乘坐城际复兴号动车组，前方全速准点发车！',
      '各位训练家请核对目的地城市，车厢座位已准备就绪！',
      '全线轨旁信号绿灯放行，祝您跨城巡礼旅途愉快！',
      '列车运行平稳，欢迎透过全景车窗欣赏沿途山海风光！',
    ],
    spriteUrl: '/sprites/people/sailor.png',
  },
};

/**
 * Diverse 40-character roster of authentic 2D GBA pixel-art commuters, kids, elders, artists, shoppers,
 * photographers, engineers, tourists & trainers randomly seated as passengers across all vehicles!
 */
export const VEHICLE_PASSENGER_POOL: readonly VehiclePassengerConfig[] = [
  { id: 'youngster', displayName: '少年训练家', spriteUrl: '/sprites/people/youngster.png', heightScale: 0.90 },
  { id: 'lass', displayName: '女学生', spriteUrl: '/sprites/people/lass.png', heightScale: 0.93 },
  { id: 'boy', displayName: '小学生', spriteUrl: '/sprites/people/boy.png', heightScale: 0.87 },
  { id: 'little_girl', displayName: '小女孩', spriteUrl: '/sprites/people/little_girl.png', heightScale: 0.86 },
  { id: 'little_boy', displayName: '小弟弟', spriteUrl: '/sprites/people/little_boy.png', heightScale: 0.86 },
  { id: 'picnicker', displayName: '郊游少女', spriteUrl: '/sprites/people/picnicker.png', heightScale: 0.93 },
  { id: 'camper', displayName: '露营少年', spriteUrl: '/sprites/people/camper.png', heightScale: 0.94 },
  { id: 'cooltrainer_m', displayName: '精英训练家', spriteUrl: '/sprites/people/cooltrainer_m.png', heightScale: 1.0 },
  { id: 'cooltrainer_f', displayName: '时尚训练家', spriteUrl: '/sprites/people/cooltrainer_f.png', heightScale: 0.96 },
  { id: 'rs_brendan', displayName: '丰缘旅人', spriteUrl: '/sprites/people/rs_brendan.png', heightScale: 0.95 },
  { id: 'rs_may', displayName: '丰缘少女', spriteUrl: '/sprites/people/rs_may.png', heightScale: 0.94 },
  { id: 'woman_1', displayName: '上班族女士', spriteUrl: '/sprites/people/woman_1.png', heightScale: 0.97 },
  { id: 'woman_2', displayName: '市民阿姨', spriteUrl: '/sprites/people/woman_2.png', heightScale: 0.96 },
  { id: 'woman_3', displayName: '文艺插画师', spriteUrl: '/sprites/people/woman_3.png', heightScale: 0.96 },
  { id: 'mom', displayName: '温柔妈妈', spriteUrl: '/sprites/people/mom.png', heightScale: 0.97 },
  { id: 'daisy', displayName: '花艺姐姐', spriteUrl: '/sprites/people/daisy.png', heightScale: 0.96 },
  { id: 'man', displayName: '通勤上班族', spriteUrl: '/sprites/people/man.png', heightScale: 1.0 },
  { id: 'worker_m', displayName: '商务白领', spriteUrl: '/sprites/people/worker_m.png', heightScale: 0.99 },
  { id: 'worker_f', displayName: '写字楼职员', spriteUrl: '/sprites/people/worker_f.png', heightScale: 0.96 },
  { id: 'fat_man', displayName: '美食家大叔', spriteUrl: '/sprites/people/fat_man.png', heightScale: 1.0 },
  { id: 'balding_man', displayName: '工程大叔', spriteUrl: '/sprites/people/balding_man.png', heightScale: 0.99 },
  { id: 'old_man_1', displayName: '退休老爷爷', spriteUrl: '/sprites/people/old_man_1.png', heightScale: 0.95 },
  { id: 'old_woman', displayName: '慈祥老奶奶', spriteUrl: '/sprites/people/old_woman.png', heightScale: 0.94 },
  { id: 'gentleman', displayName: '绅士老爷爷', spriteUrl: '/sprites/people/gentleman.png', heightScale: 0.98 },
  { id: 'beauty', displayName: '都市白领', spriteUrl: '/sprites/people/beauty.png', heightScale: 0.97 },
  { id: 'hiker', displayName: '登山大叔', spriteUrl: '/sprites/people/hiker.png', heightScale: 1.02 },
  { id: 'fisher', displayName: '垂钓达人', spriteUrl: '/sprites/people/fisher.png', heightScale: 1.0 },
  { id: 'bug_catcher', displayName: '捕虫少年', spriteUrl: '/sprites/people/bug_catcher.png', heightScale: 0.91 },
  { id: 'black_belt', displayName: '空手道家', spriteUrl: '/sprites/people/black_belt.png', heightScale: 1.01 },
  { id: 'crush_girl', displayName: '格斗少女', spriteUrl: '/sprites/people/crush_girl.png', heightScale: 0.96 },
  { id: 'rocker', displayName: '摇滚吉他手', spriteUrl: '/sprites/people/rocker.png', heightScale: 0.98 },
  { id: 'cameraman', displayName: '街拍摄影师', spriteUrl: '/sprites/people/cameraman.png', heightScale: 0.99 },
  { id: 'channeler', displayName: '占卜灵媒师', spriteUrl: '/sprites/people/channeler.png', heightScale: 0.96 },
  { id: 'rich_boy', displayName: '富家少爷', spriteUrl: '/sprites/people/rich_boy.png', heightScale: 0.92 },
  { id: 'gba_kid', displayName: '掌机少年', spriteUrl: '/sprites/people/gba_kid.png', heightScale: 0.90 },
  { id: 'poke_maniac', displayName: '图鉴发烧友', spriteUrl: '/sprites/people/poke_maniac.png', heightScale: 0.98 },
  { id: 'gym_guy', displayName: '墨镜解说员', spriteUrl: '/sprites/people/gym_guy.png', heightScale: 0.99 },
  { id: 'mg_deliveryman', displayName: '闪送快递员', spriteUrl: '/sprites/people/mg_deliveryman.png', heightScale: 0.98 },
  { id: 'scientist', displayName: '研究员', spriteUrl: '/sprites/people/scientist.png', heightScale: 0.99 },
  { id: 'nurse', displayName: '医疗志愿者', spriteUrl: '/sprites/people/nurse.png', heightScale: 0.95 },
  { id: 'bill', displayName: '系统工程师', spriteUrl: '/sprites/people/bill.png', heightScale: 0.98 },
  { id: 'celio', displayName: '网络工程师', spriteUrl: '/sprites/people/celio.png', heightScale: 0.97 },
  { id: 'old_man_2', displayName: '博学老先生', spriteUrl: '/sprites/people/old_man_2.png', heightScale: 0.96 },
  { id: 'mr_fuji', displayName: '慈祥长老', spriteUrl: '/sprites/people/mr_fuji.png', heightScale: 0.95 },
  { id: 'unused_man', displayName: '休闲潮男', spriteUrl: '/sprites/people/unused_man.png', heightScale: 0.99 },
  { id: 'unused_woman', displayName: '优雅女士', spriteUrl: '/sprites/people/unused_woman.png', heightScale: 0.97 },
  { id: 'teachy_tv_host', displayName: '电视主持人', spriteUrl: '/sprites/people/teachy_tv_host.png', heightScale: 0.98 },
  { id: 'trainer_tower_dude', displayName: '对战塔大叔', spriteUrl: '/sprites/people/trainer_tower_dude.png', heightScale: 1.0 },
  { id: 'unused_male_receptionist', displayName: '礼宾先生', spriteUrl: '/sprites/people/unused_male_receptionist.png', heightScale: 0.98 },
  { id: 'swimmer_f_land', displayName: '游泳女选手', spriteUrl: '/sprites/people/swimmer_f_land.png', heightScale: 0.95 },
  { id: 'swimmer_m_land', displayName: '游泳男选手', spriteUrl: '/sprites/people/swimmer_m_land.png', heightScale: 0.99 },
  { id: 'tuber_f', displayName: '泳圈少女', spriteUrl: '/sprites/people/tuber_f.png', heightScale: 0.87 },
  { id: 'tuber_m_land', displayName: '泳圈小弟', spriteUrl: '/sprites/people/tuber_m_land.png', heightScale: 0.87 },
  { id: 'rocket_m', displayName: '街头潮客', spriteUrl: '/sprites/people/rocket_m.png', heightScale: 0.98 },
  { id: 'rocket_f', displayName: '复古酷女孩', spriteUrl: '/sprites/people/rocket_f.png', heightScale: 0.96 },
  { id: 'green_normal', displayName: '冒险少女', spriteUrl: '/sprites/people/green_normal.png', heightScale: 0.94 },
  // Diverse Hoenn (Pokémon Emerald) commuters, tourists, athletes, reporters & citizens
  { id: 'em_brendan', displayName: '绿宝石旅人', spriteUrl: '/sprites/people/em_brendan.png', heightScale: 0.95 },
  { id: 'em_may', displayName: '绿宝石少女', spriteUrl: '/sprites/people/em_may.png', heightScale: 0.94 },
  { id: 'em_wally', displayName: '翠绿少年', spriteUrl: '/sprites/people/em_wally.png', heightScale: 0.92 },
  { id: 'em_scott', displayName: '墨镜球探', spriteUrl: '/sprites/people/em_scott.png', heightScale: 1.0 },
  { id: 'em_artist', displayName: '写生画家', spriteUrl: '/sprites/people/em_artist.png', heightScale: 0.98 },
  { id: 'em_devon_employee', displayName: '得文职员', spriteUrl: '/sprites/people/em_devon_employee.png', heightScale: 0.99 },
  { id: 'em_reporter_f', displayName: '外景女记者', spriteUrl: '/sprites/people/em_reporter_f.png', heightScale: 0.96 },
  { id: 'em_reporter_m', displayName: '新闻撰稿人', spriteUrl: '/sprites/people/em_reporter_m.png', heightScale: 0.99 },
  { id: 'em_triathlete_m', displayName: '长跑男选手', spriteUrl: '/sprites/people/em_triathlete_m.png', heightScale: 1.0 },
  { id: 'em_triathlete_f', displayName: '长跑女选手', spriteUrl: '/sprites/people/em_triathlete_f.png', heightScale: 0.96 },
  { id: 'em_school_kid', displayName: '学院小男生', spriteUrl: '/sprites/people/em_school_kid.png', heightScale: 0.90 },
  { id: 'em_twin', displayName: '双胞胎妹妹', spriteUrl: '/sprites/people/em_twin.png', heightScale: 0.87 },
  { id: 'em_pokefan_m', displayName: '宝可梦铁粉', spriteUrl: '/sprites/people/em_pokefan_m.png', heightScale: 0.99 },
  { id: 'em_pokefan_f', displayName: '萌宠发烧友', spriteUrl: '/sprites/people/em_pokefan_f.png', heightScale: 0.96 },
  { id: 'em_hex_maniac', displayName: '神秘占卜妹', spriteUrl: '/sprites/people/em_hex_maniac.png', heightScale: 0.95 },
  { id: 'em_ninja_boy', displayName: '草丛小忍者', spriteUrl: '/sprites/people/em_ninja_boy.png', heightScale: 0.87 },
  { id: 'em_psychic_m', displayName: '超能少年', spriteUrl: '/sprites/people/em_psychic_m.png', heightScale: 0.96 },
  { id: 'em_contest_judge', displayName: '华丽评委', spriteUrl: '/sprites/people/em_contest_judge.png', heightScale: 0.99 },
  { id: 'em_expert_m', displayName: '武道老宗师', spriteUrl: '/sprites/people/em_expert_m.png', heightScale: 0.97 },
  { id: 'em_expert_f', displayName: '修行老奶奶', spriteUrl: '/sprites/people/em_expert_f.png', heightScale: 0.95 },
  { id: 'em_rooftop_woman', displayName: '特卖达人', spriteUrl: '/sprites/people/em_rooftop_woman.png', heightScale: 0.96 },
  { id: 'em_mart_employee', displayName: '丰缘店员', spriteUrl: '/sprites/people/em_mart_employee.png', heightScale: 0.98 },
  { id: 'em_teala', displayName: '前台姐姐', spriteUrl: '/sprites/people/em_teala.png', heightScale: 0.96 },
  { id: 'em_scientist_1', displayName: '得文研究员', spriteUrl: '/sprites/people/em_scientist_1.png', heightScale: 0.99 },
  { id: 'em_girl_1', displayName: '马尾少女', spriteUrl: '/sprites/people/em_girl_1.png', heightScale: 0.93 },
  { id: 'em_girl_2', displayName: '短发女生', spriteUrl: '/sprites/people/em_girl_2.png', heightScale: 0.93 },
  { id: 'em_girl_3', displayName: '旅行女孩', spriteUrl: '/sprites/people/em_girl_3.png', heightScale: 0.94 },
  { id: 'em_boy_1', displayName: '棒球帽少年', spriteUrl: '/sprites/people/em_boy_1.png', heightScale: 0.90 },
  { id: 'em_boy_2', displayName: '好奇男生', spriteUrl: '/sprites/people/em_boy_2.png', heightScale: 0.91 },
  { id: 'em_boy_3', displayName: '绿衫男孩', spriteUrl: '/sprites/people/em_boy_3.png', heightScale: 0.90 },
  { id: 'em_man_1', displayName: '丰缘市民', spriteUrl: '/sprites/people/em_man_1.png', heightScale: 1.0 },
  { id: 'em_man_2', displayName: '西装先生', spriteUrl: '/sprites/people/em_man_2.png', heightScale: 1.0 },
  { id: 'em_man_3', displayName: '短发青年', spriteUrl: '/sprites/people/em_man_3.png', heightScale: 0.99 },
  { id: 'em_man_4', displayName: '衬衫大叔', spriteUrl: '/sprites/people/em_man_4.png', heightScale: 1.0 },
  { id: 'em_man_5', displayName: '背包旅人', spriteUrl: '/sprites/people/em_man_5.png', heightScale: 0.99 },
  { id: 'em_woman_4', displayName: '时尚姐姐', spriteUrl: '/sprites/people/em_woman_4.png', heightScale: 0.96 },
  { id: 'em_woman_5', displayName: '温柔姐姐', spriteUrl: '/sprites/people/em_woman_5.png', heightScale: 0.96 },
  { id: 'em_mom', displayName: '未白妈妈', spriteUrl: '/sprites/people/em_mom.png', heightScale: 0.97 },
  { id: 'em_beauty', displayName: '红裙佳人', spriteUrl: '/sprites/people/em_beauty.png', heightScale: 0.97 },
  { id: 'em_lass', displayName: '蓝裙女生', spriteUrl: '/sprites/people/em_lass.png', heightScale: 0.93 },
  // Diverse Sinnoh (Pokémon Platinum) commuters, idols, maids, skiers, tourists & trainers
  { id: 'pt_dawn', displayName: '小光（神奥）', spriteUrl: '/sprites/people/pt_dawn.png', heightScale: 0.94 },
  { id: 'pt_lucas', displayName: '明辉（神奥）', spriteUrl: '/sprites/people/pt_lucas.png', heightScale: 0.95 },
  { id: 'pt_barry', displayName: '阿驯', spriteUrl: '/sprites/people/pt_barry.png', heightScale: 0.94 },
  { id: 'pt_looker', displayName: '国际刑警帅哥', spriteUrl: '/sprites/people/pt_looker.png', heightScale: 1.0 },
  { id: 'pt_idol', displayName: '神奥偶像', spriteUrl: '/sprites/people/pt_idol.png', heightScale: 0.95 },
  { id: 'pt_maid', displayName: '女仆小姐', spriteUrl: '/sprites/people/pt_maid.png', heightScale: 0.95 },
  { id: 'pt_waiter', displayName: '咖啡侍者', spriteUrl: '/sprites/people/pt_waiter.png', heightScale: 0.99 },
  { id: 'pt_waitress', displayName: '餐厅女侍', spriteUrl: '/sprites/people/pt_waitress.png', heightScale: 0.96 },
  { id: 'pt_parasol_lady', displayName: '阳伞姐姐', spriteUrl: '/sprites/people/pt_parasol_lady.png', heightScale: 0.97 },
  { id: 'pt_socialite', displayName: '名媛贵妇', spriteUrl: '/sprites/people/pt_socialite.png', heightScale: 0.97 },
  { id: 'pt_lady', displayName: '大小姐', spriteUrl: '/sprites/people/pt_lady.png', heightScale: 0.95 },
  { id: 'pt_clown', displayName: '街头小丑', spriteUrl: '/sprites/people/pt_clown.png', heightScale: 0.98 },
  { id: 'pt_rancher', displayName: '牧场大叔', spriteUrl: '/sprites/people/pt_rancher.png', heightScale: 1.0 },
  { id: 'pt_cowgirl', displayName: '牛仔少女', spriteUrl: '/sprites/people/pt_cowgirl.png', heightScale: 0.96 },
  { id: 'pt_worker', displayName: '工程工头', spriteUrl: '/sprites/people/pt_worker.png', heightScale: 1.0 },
  { id: 'pt_jogger', displayName: '晨跑男青年', spriteUrl: '/sprites/people/pt_jogger.png', heightScale: 0.99 },
  { id: 'pt_guitarist', displayName: '神奥吉他手', spriteUrl: '/sprites/people/pt_guitarist.png', heightScale: 0.98 },
  { id: 'pt_battle_girl', displayName: '格斗女将', spriteUrl: '/sprites/people/pt_battle_girl.png', heightScale: 0.96 },
  { id: 'pt_ace_m', displayName: '神奥精英男', spriteUrl: '/sprites/people/pt_ace_m.png', heightScale: 1.0 },
  { id: 'pt_ace_f', displayName: '神奥精英女', spriteUrl: '/sprites/people/pt_ace_f.png', heightScale: 0.96 },
  { id: 'pt_skier_m', displayName: '滑雪健将', spriteUrl: '/sprites/people/pt_skier_m.png', heightScale: 0.99 },
  { id: 'pt_skier_f', displayName: '雪地少女', spriteUrl: '/sprites/people/pt_skier_f.png', heightScale: 0.95 },
  { id: 'pt_snowpoint_m', displayName: '雪峰旅人', spriteUrl: '/sprites/people/pt_snowpoint_m.png', heightScale: 0.99 },
  { id: 'pt_snowpoint_f', displayName: '冬装少女', spriteUrl: '/sprites/people/pt_snowpoint_f.png', heightScale: 0.95 },
  { id: 'pt_breeder_m', displayName: '神奥培育家', spriteUrl: '/sprites/people/pt_breeder_m.png', heightScale: 0.98 },
  { id: 'pt_breeder_f', displayName: '育宠小姐姐', spriteUrl: '/sprites/people/pt_breeder_f.png', heightScale: 0.95 },
  { id: 'pt_scientist_f', displayName: '女研究员', spriteUrl: '/sprites/people/pt_scientist_f.png', heightScale: 0.96 },
  { id: 'pt_kid_nds', displayName: '双屏掌机娃', spriteUrl: '/sprites/people/pt_kid_nds.png', heightScale: 0.90 },
  { id: 'pt_school_kid_m', displayName: '祝庆男学生', spriteUrl: '/sprites/people/pt_school_kid_m.png', heightScale: 0.90 },
  { id: 'pt_school_kid_f', displayName: '祝庆女学生', spriteUrl: '/sprites/people/pt_school_kid_f.png', heightScale: 0.90 },
  { id: 'pt_wifi_m', displayName: '广场引导员', spriteUrl: '/sprites/people/pt_wifi_m.png', heightScale: 0.99 },
  { id: 'pt_wifi_f', displayName: '无线接待员', spriteUrl: '/sprites/people/pt_wifi_f.png', heightScale: 0.96 },
  { id: 'pt_cashier_f', displayName: '神奥店员妹', spriteUrl: '/sprites/people/pt_cashier_f.png', heightScale: 0.96 },
  { id: 'pt_ruin_maniac', displayName: '遗迹探索家', spriteUrl: '/sprites/people/pt_ruin_maniac.png', heightScale: 1.0 },
  { id: 'pt_collector', displayName: '珍稀收藏家', spriteUrl: '/sprites/people/pt_collector.png', heightScale: 0.99 },
  { id: 'pt_roughneck', displayName: '街头硬汉', spriteUrl: '/sprites/people/pt_roughneck.png', heightScale: 1.01 },
  { id: 'pt_mid_man', displayName: '祝庆市民叔', spriteUrl: '/sprites/people/pt_mid_man.png', heightScale: 0.99 },
  { id: 'pt_mid_woman', displayName: '祝庆市民姨', spriteUrl: '/sprites/people/pt_mid_woman.png', heightScale: 0.96 },
  { id: 'pt_johanna', displayName: '双叶妈妈', spriteUrl: '/sprites/people/pt_johanna.png', heightScale: 0.97 },
  { id: 'pt_cheryl', displayName: '温柔芽米', spriteUrl: '/sprites/people/pt_cheryl.png', heightScale: 0.96 },
];

export function resolveDriverRoleForVoxUrl(url: string): VehicleDriverRole {
  const lower = url.toLowerCase();
  if (lower.includes('veh_cab')) return 'taxi';
  if (lower.includes('veh_car2')) return 'coupe';
  if (lower.includes('veh_car1')) return 'sedan';
  if (lower.includes('veh_suv')) return 'suv';
  if (lower.includes('veh_lunch')) return 'food_truck';
  if (lower.includes('veh_train')) return 'hsr_train';
  if (lower.includes('veh_bus')) return 'city_bus';
  return 'sedan';
}

/**
 * Shared bottom-anchored seated full-upper-body pixel-art billboard quad:
 * - Crops UV vertically to v ∈ [0.11, 1.0] (trims ONLY the 2px standing shoes at bottom of the 48×56 GBA canvas,
 *   preserving 100% of the character's head, neck, shoulders, full torso, arms & waist — NEVER decapitated floating heads!).
 * - Exact pixel aspect width/height = 48 / (56 * 0.89) ≈ 0.96 so seated characters match standing Red 1:1.
 * - Slight camera-facing local +Z offset (`+0.16`) keeps the upright billboard cleanly in front of tight
 *   voxel seat backrests while staying strictly behind exterior vehicle walls and translucent window glass!
 */
export const SEATED_DRIVER_BILLBOARD_GEO: THREE.PlaneGeometry = (() => {
  const g = new THREE.PlaneGeometry(0.96, 1.0);
  g.translate(0, 0.5, 0.16);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const v = uv.getY(i);
    uv.setY(i, 0.11 + v * 0.89);
  }
  uv.needsUpdate = true;
  return g;
})();

interface RegisteredVehicleOccupant {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  frames: Record<string, THREE.CanvasTexture> | null;
  role: VehicleDriverRole;
  occupantKind: 'driver' | 'passenger';
  /** Local yaw offset relative to vehicle +Z forward (0 = facing road ahead; ±π/2 = looking out side window) */
  facingOffsetYaw: number;
  phase: number;
}

const LIVE_VEHICLE_OCCUPANTS: RegisteredVehicleOccupant[] = [];
const TMP_DRIVER_TINT_DAY = new THREE.Color(0xffffff);
const TMP_DRIVER_TINT_NIGHT_OFF = new THREE.Color(0x4b5870);
const TMP_DRIVER_TINT_NIGHT_LIT = new THREE.Color(0xfff1cf);
const TMP_DRIVER_TINT_OUT = new THREE.Color(0xffffff);

function hasActiveSceneRoot(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur instanceof THREE.Scene) return true;
    cur = cur.parent;
  }
  return false;
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pickWeightedInt(weights: readonly number[], rng: () => number): number {
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += Math.max(0, weights[i]);
  if (total <= 0) return 0;
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= Math.max(0, weights[i]);
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

function createSeatedPixelOccupantMesh(opts: {
  role: VehicleDriverRole;
  occupantKind: 'driver' | 'passenger';
  name: string;
  displayName: string;
  spriteUrl: string;
  height: number;
  facingOffsetYaw?: number;
  seatId?: string;
}): THREE.Mesh {
  const frames = typeof document !== 'undefined' ? getNpcWalkSpriteFrames(opts.spriteUrl) : null;
  // Crisp alpha-cutout opaque pass (`transparent: false, alphaTest: 0.16`) so multi-row passengers
  // depth-sort accurately against each other AND render cleanly behind translucent cabin window glass!
  const mat = new THREE.MeshBasicMaterial({
    map: frames ? (frames.down_idle0 ?? frames.down_0 ?? null) : null,
    transparent: false,
    alphaTest: 0.16,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(SEATED_DRIVER_BILLBOARD_GEO, mat);
  mesh.rotation.order = 'YXZ';
  mesh.scale.set(opts.height, opts.height, 1);
  mesh.name = opts.name;
  mesh.userData.occupantKind = opts.occupantKind;
  mesh.userData.driverRole = opts.role;
  mesh.userData.driverName = opts.displayName;
  mesh.userData.driverSprite = opts.spriteUrl;
  if (opts.occupantKind === 'passenger') {
    mesh.userData.passengerName = opts.displayName;
    mesh.userData.passengerSprite = opts.spriteUrl;
    if (opts.seatId) mesh.userData.seatId = opts.seatId;
  }
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 1;

  LIVE_VEHICLE_OCCUPANTS.push({
    mesh,
    mat,
    frames,
    role: opts.role,
    occupantKind: opts.occupantKind,
    facingOffsetYaw: opts.facingOffsetYaw ?? 0,
    phase: (LIVE_VEHICLE_OCCUPANTS.length * 1.37) % 6.28,
  });
  return mesh;
}

/**
 * Creates a 2D GBA pixel-art 4-direction seated driver sprite mesh matching our playable trainer & town NPCs.
 */
export function createSeatedPixelDriverMesh(
  role: VehicleDriverRole,
  opts?: { height?: number },
): THREE.Mesh {
  const cfg = VEHICLE_DRIVER_CONFIGS[role];
  return createSeatedPixelOccupantMesh({
    role,
    occupantKind: 'driver',
    name: `Vehicle_driver_${role}`,
    displayName: cfg.displayName,
    spriteUrl: cfg.spriteUrl,
    height: opts?.height ?? 1.0,
    facingOffsetYaw: 0,
  });
}

/**
 * Creates a 2D GBA pixel-art 4-direction seated passenger sprite mesh matching our playable trainer & town NPCs.
 */
export function createSeatedPixelPassengerMesh(
  passenger: VehiclePassengerConfig,
  opts: {
    role: VehicleDriverRole;
    height?: number;
    facingOffsetYaw?: number;
    seatId?: string;
  },
): THREE.Mesh {
  return createSeatedPixelOccupantMesh({
    role: opts.role,
    occupantKind: 'passenger',
    name: `Vehicle_passenger_${opts.role}_${opts.seatId ?? passenger.id}`,
    displayName: passenger.displayName,
    spriteUrl: passenger.spriteUrl,
    height: (opts.height ?? 0.96) * passenger.heightScale,
    facingOffsetYaw: opts.facingOffsetYaw ?? 0,
    seatId: opts.seatId,
  });
}

/**
 * Keeps all mounted 2D pixel-art vehicle drivers & passengers facing the camera from any 360° orbit angle,
 * selects the exact 4-direction GBA pose (front/side/back) matching their vehicle travel & gaze heading,
 * and shades them naturally for daytime vs lit/unlit night vehicle cabins!
 */
export function syncVehicleDrivers3D(
  camYaw: number,
  bbTiltX: number,
  camFwdX: number,
  camFwdZ: number,
  camRightX: number,
  camRightZ: number,
  timeSec: number,
): void {
  if (LIVE_VEHICLE_OCCUPANTS.length === 0) return;

  // Compute cabin-aware pixel sprite tint (daylight OR cabin lights ON -> crisp warm visibility; dark unlit night -> dimmed)
  const nightG = Math.max(0, Math.min(1, TOWN_NIGHT_UNIFORM.value));
  const cabinG = Math.max(0, Math.min(1, VEHICLE_INTERIOR_LIGHT_UNIFORM.value));
  TMP_DRIVER_TINT_OUT.copy(TMP_DRIVER_TINT_DAY).lerp(TMP_DRIVER_TINT_NIGHT_OFF, nightG);
  if (cabinG > 0.01) {
    TMP_DRIVER_TINT_OUT.lerp(TMP_DRIVER_TINT_NIGHT_LIT, cabinG * (0.35 + 0.65 * nightG));
  }

  let cachedParent: THREE.Object3D | null = null;
  let cachedParentActive = false;
  let cachedVehicleYaw = 0;
  let cachedNFwdX = 0;
  let cachedNFwdZ = 1;

  for (let i = LIVE_VEHICLE_OCCUPANTS.length - 1; i >= 0; i--) {
    const entry = LIVE_VEHICLE_OCCUPANTS[i];
    const parent = entry.mesh.parent;
    if (!parent) {
      entry.mat.dispose();
      LIVE_VEHICLE_OCCUPANTS.splice(i, 1);
      continue;
    }

    if (parent !== cachedParent) {
      cachedParent = parent;
      cachedParentActive = hasActiveSceneRoot(parent);
      if (cachedParentActive) {
        parent.updateWorldMatrix(true, false);
        const e = parent.matrixWorld.elements;
        const fwdX = e[8];
        const fwdZ = e[10];
        const fLen = Math.hypot(fwdX, fwdZ) || 1;
        cachedNFwdX = fwdX / fLen;
        cachedNFwdZ = fwdZ / fLen;
        cachedVehicleYaw = Math.atan2(cachedNFwdX, cachedNFwdZ);
      }
    }

    if (!cachedParentActive) continue;

    // Keep seated occupants strictly upright (pitch = 0 so heads never lean back into seat backrests!)
    // while canceling the parent vehicle's yaw so they face the camera cleanly from every 360° angle.
    void bbTiltX;
    entry.mesh.rotation.set(0, camYaw - cachedVehicleYaw, 0, 'YXZ');
    entry.mat.color.copy(TMP_DRIVER_TINT_OUT);

    if (entry.frames) {
      let faceX = cachedNFwdX;
      let faceZ = cachedNFwdZ;
      if (entry.facingOffsetYaw !== 0) {
        const faceYaw = cachedVehicleYaw + entry.facingOffsetYaw;
        faceX = Math.sin(faceYaw);
        faceZ = Math.cos(faceYaw);
      }
      const relFwd = faceX * camFwdX + faceZ * camFwdZ;
      const relRight = faceX * camRightX + faceZ * camRightZ;
      const nextTex = sampleHumanWalkFrame(
        entry.frames,
        relFwd,
        relRight,
        timeSec * 0.55 + entry.phase,
        false,
      );
      if (entry.mat.map !== nextTex) {
        entry.mat.map = nextTex;
      }
    }
  }
}

export interface CityBusPassengerSeat {
  id: string;
  /** Identifies a shared 2-seat bench (`row + side`) so two passengers never overlap tightly on the same bench */
  bankId: string;
  x: number;
  y: number;
  z: number;
  isWindow: boolean;
  /** Side of the bus this seat sits on (+1 = left/road side, -1 = right/curb side) */
  windowSide: 1 | -1;
}

const CITY_BUS_ASSET_Z_OFFSET = -0.1125;

/**
 * Pole-free, backrest-cleared passenger seat pockets measured directly from `city-bus-voxel.glb`:
 * - Every seat is centered forward over the open blue seat cushion (0.37–0.43 units clear of its tall backrest!)
 * - Skips every aisle spot occupied by vertical orange handrail poles (`x = ±0.45..0.60` at rows 1, 2, 4, 6)
 *   and skips cramped row 7 so no seated passenger EVER gets sliced in half by a backrest or grab pole!
 */
export const CITY_BUS_PASSENGER_SEATS: readonly CityBusPassengerSeat[] = (() => {
  const rows: { rowNum: number; zRaw: number; ySeat: number; allowAisle: boolean }[] = [
    { rowNum: 1, zRaw: 3.42, ySeat: 1.20, allowAisle: false }, // Front wheel-arch elevated (poles at aisle)
    { rowNum: 2, zRaw: 2.38, ySeat: 0.94, allowAisle: false }, // Front low-floor row A (poles at aisle)
    { rowNum: 3, zRaw: 1.50, ySeat: 0.94, allowAisle: true },  // Front low-floor row B (pole-free aisle!)
    { rowNum: 4, zRaw: -0.68, ySeat: 0.98, allowAisle: false }, // Mid low-floor row A (poles at aisle)
    { rowNum: 5, zRaw: -1.48, ySeat: 0.98, allowAisle: true },  // Mid low-floor row B (pole-free aisle!)
    { rowNum: 6, zRaw: -3.38, ySeat: 1.20, allowAisle: false }, // Rear wheel-arch elevated (poles at aisle)
    { rowNum: 8, zRaw: -4.78, ySeat: 1.20, allowAisle: true },  // Back bench elevated (pole-free aisle!)
  ];
  const seats: CityBusPassengerSeat[] = [];
  for (const r of rows) {
    const z = r.zRaw + CITY_BUS_ASSET_Z_OFFSET;
    seats.push(
      { id: `r${r.rowNum}_curb_win`, bankId: `r${r.rowNum}_curb`, x: -0.85, y: r.ySeat, z, isWindow: true, windowSide: -1 },
      { id: `r${r.rowNum}_road_win`, bankId: `r${r.rowNum}_road`, x: 0.85, y: r.ySeat, z, isWindow: true, windowSide: 1 },
    );
    if (r.allowAisle) {
      seats.push(
        { id: `r${r.rowNum}_curb_aisle`, bankId: `r${r.rowNum}_curb`, x: -0.46, y: r.ySeat, z, isWindow: false, windowSide: -1 },
        { id: `r${r.rowNum}_road_aisle`, bankId: `r${r.rowNum}_road`, x: 0.46, y: r.ySeat, z, isWindow: false, windowSide: 1 },
      );
    }
  }
  return seats;
})();

/**
 * Mounts the configured 2D GBA pixel-art bus driver squarely inside `city-bus-voxel.glb`'s front-left LHD cockpit
 * (`x = +0.64, y = 1.20, z = 4.82 - 0.1125` in unscaled bus space — full uniformed torso + peaked cap clearly framed!).
 */
export function mountCityBusDriver3D(scaledBusGroup: THREE.Object3D): THREE.Mesh {
  const driver = createSeatedPixelDriverMesh('city_bus', { height: 1.08 });
  driver.position.set(0.64, 1.20, 4.82 + CITY_BUS_ASSET_Z_OFFSET);
  scaledBusGroup.add(driver);
  return driver;
}

/**
 * Randomly populates a city bus (`city-bus-voxel.glb`) with 4–8 seated 2D GBA pixel-art passengers
 * seated squarely in pole-free, backrest-cleared pockets (max 1 rider per double-seat bank so two flat billboards
 * never clip into each other or any pole/backrest!).
 */
export function mountCityBusPassengers3D(
  scaledBusGroup: THREE.Object3D,
  opts?: { rng?: () => number; minCount?: number; maxCount?: number },
): THREE.Mesh[] {
  const rng = opts?.rng ?? Math.random;
  const maxBanks = new Set(CITY_BUS_PASSENGER_SEATS.map((s) => s.bankId)).size;
  const minCount = Math.max(0, Math.min(maxBanks, opts?.minCount ?? 4));
  const maxCount = Math.max(minCount, Math.min(maxBanks, opts?.maxCount ?? 8));
  const targetCount = minCount + Math.floor(rng() * (maxCount - minCount + 1));

  const windowSeats = shuffleWithRng(
    CITY_BUS_PASSENGER_SEATS.filter((s) => s.isWindow),
    rng,
  );
  const aisleSeats = shuffleWithRng(
    CITY_BUS_PASSENGER_SEATS.filter((s) => !s.isWindow),
    rng,
  );

  // Pick at most 1 rider per 2-seat bank (favoring window seats ~78% for crisp street visibility & zero neighbor overlap!)
  const usedBanks = new Set<string>();
  const chosenSeats: CityBusPassengerSeat[] = [];
  const takeFrom = (list: CityBusPassengerSeat[]): CityBusPassengerSeat | null => {
    for (let i = 0; i < list.length; i++) {
      const candidate = list[i];
      if (!usedBanks.has(candidate.bankId)) {
        usedBanks.add(candidate.bankId);
        return candidate;
      }
    }
    return null;
  };

  for (let i = 0; i < targetCount; i++) {
    const preferWindow = rng() < 0.78;
    const picked = preferWindow
      ? (takeFrom(windowSeats) ?? takeFrom(aisleSeats))
      : (takeFrom(aisleSeats) ?? takeFrom(windowSeats));
    if (!picked) break;
    chosenSeats.push(picked);
  }

  const busDriverSprite = VEHICLE_DRIVER_CONFIGS.city_bus.spriteUrl;
  const pool = shuffleWithRng(
    VEHICLE_PASSENGER_POOL.filter((p) => p.spriteUrl !== busDriverSprite),
    rng,
  );

  const mounted: THREE.Mesh[] = [];
  for (let i = 0; i < chosenSeats.length; i++) {
    const seat = chosenSeats[i];
    const passenger = pool[i % pool.length];
    // Window riders occasionally gaze out their side window; most look forward along the bus route
    const facingOffsetYaw = seat.isWindow && rng() < 0.34 ? seat.windowSide * Math.PI * 0.48 : 0;
    const mesh = createSeatedPixelPassengerMesh(passenger, {
      role: 'city_bus',
      height: 1.06,
      facingOffsetYaw,
      seatId: seat.id,
    });
    mesh.position.set(seat.x, seat.y, seat.z);
    scaledBusGroup.add(mesh);
    mounted.push(mesh);
  }
  scaledBusGroup.userData.passengerCount = mounted.length;
  return mounted;
}

export interface VoxCabinBounds {
  nx: number;
  ny: number;
  nz: number;
  winMinX: number;
  winMaxX: number;
  winMinY: number;
  winMaxY: number;
  winMinZ: number;
  winMaxZ: number;
  voxelSize: number;
}

interface VoxSeatSlot {
  id: string;
  xFrac: number;
  zFrac: number;
  /** Optional window side (+1 = +X side, -1 = -X side) for occasional side-window gazing */
  windowSide?: 1 | -1;
}

function getVoxPassengerSpec(role: VehicleDriverRole): {
  slots: VoxSeatSlot[];
  countWeights: number[];
  gazeChance: number;
} {
  switch (role) {
    case 'hsr_train': {
      // Aligned cleanly to `veh_train.vox`'s 3 panoramic passenger window bays behind the nose cab!
      const zFracs = [0.09, 0.20, 0.30, 0.45, 0.55, 0.69, 0.78];
      const slots: VoxSeatSlot[] = [];
      for (let i = 0; i < zFracs.length; i++) {
        slots.push(
          { id: `car_l${i + 1}`, xFrac: 0.74, zFrac: zFracs[i], windowSide: 1 },
          { id: `car_r${i + 1}`, xFrac: 0.26, zFrac: zFracs[i], windowSide: -1 },
        );
      }
      // 5 to 9 passengers per carriage (10–18 across a 2-car HSR bullet train)
      return { slots, countWeights: [0, 0, 0, 0, 0, 18, 28, 28, 18, 8], gazeChance: 0.30 };
    }
    case 'taxi':
      return {
        slots: [
          { id: 'rear_right', xFrac: 0.33, zFrac: 0.24, windowSide: -1 },
          { id: 'rear_left', xFrac: 0.67, zFrac: 0.24, windowSide: 1 },
          { id: 'front_right', xFrac: 0.33, zFrac: 0.56, windowSide: -1 },
        ],
        // 0 (20% cruising empty), 1 (50% solo fare), 2 (25% pair), 3 (5% full cab)
        countWeights: [20, 50, 25, 5],
        gazeChance: 0.22,
      };
    case 'sedan':
      return {
        slots: [
          { id: 'front_right', xFrac: 0.33, zFrac: 0.56, windowSide: -1 },
          { id: 'rear_left', xFrac: 0.67, zFrac: 0.24, windowSide: 1 },
          { id: 'rear_right', xFrac: 0.33, zFrac: 0.24, windowSide: -1 },
        ],
        // 0 (28% solo commuter), 1 (36%), 2 (24%), 3 (12%)
        countWeights: [28, 36, 24, 12],
        gazeChance: 0.20,
      };
    case 'coupe':
      return {
        slots: [
          { id: 'front_right', xFrac: 0.33, zFrac: 0.55, windowSide: -1 },
          { id: 'rear_right', xFrac: 0.33, zFrac: 0.24, windowSide: -1 },
        ],
        // 0 (38% solo), 1 (52% co-pilot), 2 (10%)
        countWeights: [38, 52, 10],
        gazeChance: 0.18,
      };
    case 'suv':
      return {
        slots: [
          { id: 'front_right', xFrac: 0.33, zFrac: 0.68, windowSide: -1 },
          { id: 'mid_left', xFrac: 0.67, zFrac: 0.40, windowSide: 1 },
          { id: 'mid_right', xFrac: 0.33, zFrac: 0.40, windowSide: -1 },
          { id: 'rear_right', xFrac: 0.33, zFrac: 0.16, windowSide: -1 },
        ],
        // 1 to 3 family/expedition riders (rarely 0 or 4)
        countWeights: [10, 32, 34, 20, 4],
        gazeChance: 0.24,
      };
    case 'food_truck':
      return {
        slots: [
          { id: 'cab_helper', xFrac: 0.33, zFrac: 0.78, windowSide: -1 },
          { id: 'kitchen_left', xFrac: 0.66, zFrac: 0.38, windowSide: 1 },
          { id: 'kitchen_right', xFrac: 0.34, zFrac: 0.38, windowSide: -1 },
        ],
        // 1 to 2 crew helpers visible in cab & serving window
        countWeights: [12, 52, 36],
        gazeChance: 0.45,
      };
    case 'city_bus':
    default: {
      const zFracs = [0.16, 0.34, 0.52, 0.70];
      const slots: VoxSeatSlot[] = [];
      for (let i = 0; i < zFracs.length; i++) {
        slots.push(
          { id: `bus_l${i + 1}`, xFrac: 0.72, zFrac: zFracs[i], windowSide: 1 },
          { id: `bus_r${i + 1}`, xFrac: 0.28, zFrac: zFracs[i], windowSide: -1 },
        );
      }
      return { slots, countWeights: [0, 0, 0, 25, 35, 25, 15], gazeChance: 0.30 };
    }
  }
}

/**
 * Mounts the configured 2D GBA pixel-art driver inside any hollowed `.vox` vehicle (taxi, sedan, coupe, SUV,
 * food truck, or high-speed bullet train), aligned to left-hand drive (+X) for road vehicles and center cab for trains!
 */
export function mountVoxVehicleDriver3D(
  vehicleRoot: THREE.Object3D,
  role: VehicleDriverRole,
  bounds: VoxCabinBounds,
): THREE.Mesh {
  const { nx, nz, winMinX, winMaxX, winMinY, winMaxY, winMinZ, winMaxZ, voxelSize: vs } = bounds;
  const winSpanX = Math.max(1, winMaxX - winMinX);
  const winSpanY = Math.max(1, winMaxY - winMinY);
  const winSpanZ = Math.max(1, winMaxZ - winMinZ);

  const isTrain = role === 'hsr_train';
  const driverZFrac = role === 'food_truck' ? 0.78 : role === 'suv' ? 0.68 : 0.56;
  // Left-hand drive (+X when facing +Z) for road vehicles; centered cockpit for bullet train
  const seatGridX = isTrain ? nx * 0.5 : winMinX + winSpanX * 0.66;
  const seatGridZ = isTrain ? Math.max(winMinZ + 2, winMaxZ - 3.4) : winMinZ + winSpanZ * driverZFrac;
  // Seat bottom cleanly below the windowsill so full torso + shoulders + head fill the window without poking roof/floor!
  const seatGridY = Math.max(1, winMinY - (isTrain ? 1.0 : 1.15));

  const seatedHeight = Math.max(0.50, (winSpanY + (isTrain ? 1.55 : 1.85)) * vs);
  const driver = createSeatedPixelDriverMesh(role, { height: seatedHeight });

  driver.position.set(
    (seatGridX - nx * 0.5) * vs,
    seatGridY * vs,
    (seatGridZ - nz * 0.5) * vs,
  );
  vehicleRoot.add(driver);
  return driver;
}

/**
 * Randomly populates any hollowed `.vox` vehicle (high-speed bullet train carriage, taxi, sedan, coupe, SUV,
 * or food truck) with seated 2D GBA pixel-art passengers placed on natural non-overlapping seats!
 */
export function mountVoxVehiclePassengers3D(
  vehicleRoot: THREE.Object3D,
  role: VehicleDriverRole,
  bounds: VoxCabinBounds,
  opts?: { rng?: () => number },
): THREE.Mesh[] {
  const rng = opts?.rng ?? Math.random;
  const { nx, nz, winMinX, winMaxX, winMinY, winMaxY, winMinZ, winMaxZ, voxelSize: vs } = bounds;
  const winSpanX = Math.max(1, winMaxX - winMinX);
  const winSpanY = Math.max(1, winMaxY - winMinY);
  const winSpanZ = Math.max(1, winMaxZ - winMinZ);

  const spec = getVoxPassengerSpec(role);
  const targetCount = Math.min(spec.slots.length, pickWeightedInt(spec.countWeights, rng));
  if (targetCount <= 0) {
    vehicleRoot.userData.passengerCount = 0;
    return [];
  }

  // Keep taxi's signature rear-right seat prioritized first when picking 1–2 riders; shuffle larger vehicles!
  const chosenSlots =
    role === 'taxi' || role === 'coupe'
      ? spec.slots.slice(0, targetCount)
      : shuffleWithRng(spec.slots, rng).slice(0, targetCount);

  const driverSprite = VEHICLE_DRIVER_CONFIGS[role].spriteUrl;
  const pool = shuffleWithRng(
    VEHICLE_PASSENGER_POOL.filter((p) => p.spriteUrl !== driverSprite),
    rng,
  );

  const isTrain = role === 'hsr_train';
  const baseHeight = Math.max(0.48, (winSpanY + (isTrain ? 1.50 : 1.78)) * vs);
  const seatGridY = Math.max(1, winMinY - (isTrain ? 1.0 : 1.15));

  const mounted: THREE.Mesh[] = [];
  for (let i = 0; i < chosenSlots.length; i++) {
    const slot = chosenSlots[i];
    const passenger = pool[i % pool.length];
    const facingOffsetYaw =
      slot.windowSide && rng() < spec.gazeChance ? slot.windowSide * Math.PI * 0.48 : 0;

    const mesh = createSeatedPixelPassengerMesh(passenger, {
      role,
      height: baseHeight,
      facingOffsetYaw,
      seatId: slot.id,
    });
    const seatGridX = winMinX + winSpanX * slot.xFrac;
    const seatGridZ = winMinZ + winSpanZ * slot.zFrac;
    mesh.position.set(
      (seatGridX - nx * 0.5) * vs,
      seatGridY * vs,
      (seatGridZ - nz * 0.5) * vs,
    );
    vehicleRoot.add(mesh);
    mounted.push(mesh);
  }
  vehicleRoot.userData.passengerCount = mounted.length;
  return mounted;
}
