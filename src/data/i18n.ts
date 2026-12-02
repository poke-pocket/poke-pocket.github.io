export type AppLang = 'zh' | 'en' | 'ja';

export const LANG_LABELS: Record<AppLang, string> = {
  zh: 'ZH',
  en: 'EN',
  ja: 'JA',
};

const DICT: Record<AppLang, Record<string, string>> = {
  zh: {
    startAdventure: '开始冒险',
    startAdventureSub: '城市养成 · 实景探索',
    randomAdventure: '随机冒险模式',
    randomAdventureSub: '肉鸽割草 · 无限爽快进化',
    endlessMode: '无尽模式',
    endlessModeSub: '无限波次挑战',
    pokemonManager: '掌机养成',
    pokemonManagerSub: '互动 · 喂食 · 装扮',
    squadBtn: '队伍',
    moreBtn: '更多',
    dockBox: '球盒',
    dockBag: '背包',
    dockDex: '图鉴+',
    dockShop: '商店',
    dockLab: '研究所',
    dockBounties: '委托',
    dockAchieve: '成就',
    dockDiary: '日记',
    dockSaves: '存档管理',
    newsTag: '公告',
    newsHeadline: '全球宝可梦中心最新日报已发行！点击翻阅《宝可梦中心日报》',
    guideBtn: '指南',
    feedbackBtn: '反馈',
    fullscreenBtn: '全屏',
    exitFullscreenBtn: '退出全屏',
    settingsTitle: '系统设置',
    close: '关闭',
    back: '返回',
    demoWorldBtn: 'Demo 世界',
    debugModeOn: '调试模式已开启',
    trainerProfileTitle: '训练家详情与名片设置',
    trainerNickname: '训练家昵称',
    trainerTitleLabel: '展示称号',
    trainerBioLabel: '个人展示签名',
    saveTrainerProfile: '保存训练家名片',
    defaultTrainerName: '训练家赤红',
    defaultTrainerTitle: '关都新锐训练家',
    defaultTrainerBio: '和最爱的像素宝可梦一起探索世界，收集全部图鉴与徽章！',
    // Handheld Shell & LCD Home
    shellCharmFull: '全屏',
    shellModeBtn: '掌机外壳',
    shellShortBtn: '外壳',
    lcdOsTitle: 'POKé POCKET 终端',
    resumeBattle: '继续战斗',
    returnTo3d: '返回 3D',
    resumeAdventure: '继续冒险',
    exitRunToMenu: '返回菜单',
    staminaLabel: '体力',
    hungerLabel: '饱食',
    bondLabel: '亲密',
    cleanLabel: '清洁',
    energyLabel: '活力',
    alertSick: '需要伤药',
    alertDirty: '想要洗澡',
    alertHungry: '饿肚肚啦',
    // Handheld Main Menu & Subtabs
    trainerMenuTitle: '训练家菜单',
    pokeCenterNews: '宝可梦中心新闻',
    pokeCenterNewsSub: '查看全球宝可梦中心历期日报',
    openArrow: '查看 ›',
    menuBoxTitle: '精灵球盒',
    menuSquadTitle: '队伍管理',
    menuSquadSub: '调整出战阵容',
    menuDexTitle: '宝可梦图鉴',
    menuDexSub: '收录',
    menuLabTitle: '大木研究所',
    menuLabSub: '强化 / 主角 / 徽章',
    menuAchieveTitle: '成就徽章',
    menuDiaryTitle: '冒险日记',
    menuDiarySub: '成长记录',
    menuSavesTitle: '存档管理',
    menuSavesSub: '多槽位 / 导入导出',
    menuSettingsTitle: '系统设置',
    menuSettingsSub: '音频 / 画面 / 存档',
    tacticsMovesTab: '招式',
    tacticsSquadTab: '编队',
    tacticsAiTab: '策略',
    bagBerriesTab: '树果',
    bagItemsTab: '道具',
    bagFavTag: '最爱',
    bagFullTag: '饱食已满',
    settingsTabAudio: '音频',
    settingsTabHud: '界面',
    settingsTabPerf: '画面',
    settingsTabShell: '外观',
    settingsTabKeys: '按键',
    settingsTabDebug: '调试',
    settingsTabSaves: '存档',
    // 3D Playing HUD
    nowPlaying: '正在播放',
    bgmMuted: '音乐已静音',
    clickToPlayBgm: '点击开启音乐',
    bgmModeLoop: '循环',
    bgmModeSingle: '单曲',
    bgmModeShuffle: '随机',
    comboStreak: '连续击败数',
    compassNorth: '北',
    minimapBtn: 'M 掌机地图',
    whistleBtn: '吹哨',
    whistleAria: '吹哨回撤',
    walkBtn: '徒步',
    landBtn: '降落',
    jumpAria: '跳跃',
    landAria: '双击降落',
    doubleJumpTag: '2段',
    mountDomSky: '空',
    mountDomWater: '水',
    mountDomAmphib: '水陆',
    mountDomLand: '陆',
    mountFatigued: '疲惫减速',
    surfFreeWater: '自由涉水',
    surfWater: '水系冲浪',
    boostTag: '强化',
    noRideableMounts: '暂无大型可骑乘宝可梦（需进化/收服大体型）',
    navGoingTo: '前往',
    navDist: '距离',
    navCancel: '取消',
    hazardZonePrefix: '未开放禁区',
    hazardHpLoss: '-5% HP/秒',
    wildsPrefix: '随机秘境',
    captureNewTitle: '我是谁？！· 新图鉴发现！',
    captureRegisteredTitle: '图鉴新收录！',
    captureCaughtTitle: '收服成功！',
    captureNewBadge: 'NEW 图鉴收录',
    captureSentBox: '★ 已送入球盒',
    captureEscaped: '糟糕！野生宝可梦挣脱了精灵球！',
    shinyTag: '★异色',
  },
  en: {
    startAdventure: 'ADVENTURE',
    startAdventureSub: 'City Care · Real World',
    randomAdventure: 'ROGUE SURVIVORS',
    randomAdventureSub: 'Random Map · Horde Wave',
    endlessMode: 'ENDLESS',
    endlessModeSub: 'Infinite Waves',
    pokemonManager: 'HANDHELD',
    pokemonManagerSub: 'Care · Feed · Gear',
    squadBtn: 'SQUAD',
    moreBtn: 'MORE',
    dockBox: 'BOX',
    dockBag: 'BAG',
    dockDex: 'DEX+',
    dockShop: 'SHOP',
    dockLab: 'LAB',
    dockBounties: 'QUESTS',
    dockAchieve: 'BADGES',
    dockDiary: 'DIARY',
    dockSaves: 'SAVES',
    newsTag: 'NEWS',
    newsHeadline: 'League Special: Gym Leaders & Rivals take to the wilds with full Poké Ball squads!',
    guideBtn: 'Guide',
    feedbackBtn: 'Feedback',
    fullscreenBtn: 'Full',
    exitFullscreenBtn: 'Exit',
    settingsTitle: 'Settings',
    close: 'Close',
    back: 'Back',
    demoWorldBtn: 'Demo',
    debugModeOn: 'Debug Mode ON',
    trainerProfileTitle: 'Trainer Card & Profile',
    trainerNickname: 'Trainer Name',
    trainerTitleLabel: 'Title',
    trainerBioLabel: 'Bio',
    saveTrainerProfile: 'Save Trainer Card',
    defaultTrainerName: 'Trainer Red',
    defaultTrainerTitle: 'Kanto Rising Ace',
    defaultTrainerBio: 'Exploring the 3D pixel world with my Pokémon squad to complete the Pokédex!',
    // Handheld Shell & LCD Home
    shellCharmFull: 'FULL',
    shellModeBtn: 'Shell',
    shellShortBtn: 'Shell',
    lcdOsTitle: 'POKé POCKET OS',
    resumeBattle: 'Resume',
    returnTo3d: 'Back 3D',
    resumeAdventure: 'Resume',
    exitRunToMenu: 'Exit Run',
    staminaLabel: 'STA',
    hungerLabel: 'Food',
    bondLabel: 'Bond',
    cleanLabel: 'Clean',
    energyLabel: 'Energy',
    alertSick: 'Needs Potion',
    alertDirty: 'Needs Bath',
    alertHungry: 'Hungry!',
    // Handheld Main Menu & Subtabs
    trainerMenuTitle: 'Trainer Menu',
    pokeCenterNews: 'Poké Center News',
    pokeCenterNewsSub: 'Read latest League & world dispatches',
    openArrow: 'Open ›',
    menuBoxTitle: 'Poké Box',
    menuSquadTitle: 'Squad',
    menuSquadSub: 'Edit battle party',
    menuDexTitle: 'Pokédex',
    menuDexSub: 'Caught',
    menuLabTitle: "Oak's Lab",
    menuLabSub: 'Upgrades · Heroes',
    menuAchieveTitle: 'Badges',
    menuDiaryTitle: 'Diary',
    menuDiarySub: 'Growth log',
    menuSavesTitle: 'Saves',
    menuSavesSub: 'Slots · Import',
    menuSettingsTitle: 'Settings',
    menuSettingsSub: 'Audio · Video · Keys',
    tacticsMovesTab: 'Moves',
    tacticsSquadTab: 'Squad',
    tacticsAiTab: 'AI',
    bagBerriesTab: 'Berries',
    bagItemsTab: 'Items',
    bagFavTag: 'FAV',
    bagFullTag: 'Full',
    settingsTabAudio: 'Audio',
    settingsTabHud: 'HUD',
    settingsTabPerf: 'Video',
    settingsTabShell: 'Shell',
    settingsTabKeys: 'Keys',
    settingsTabDebug: 'Debug',
    settingsTabSaves: 'Saves',
    // 3D Playing HUD
    nowPlaying: 'PLAYING',
    bgmMuted: 'MUTED',
    clickToPlayBgm: 'Tap for BGM',
    bgmModeLoop: 'Loop',
    bgmModeSingle: '1x',
    bgmModeShuffle: 'Shuf',
    comboStreak: 'KO STREAK',
    compassNorth: 'N',
    minimapBtn: 'M MAP',
    whistleBtn: 'Recall',
    whistleAria: 'Recall Squad',
    walkBtn: 'Walk',
    landBtn: 'Land',
    jumpAria: 'Jump',
    landAria: 'Double-tap to Land',
    doubleJumpTag: '2x',
    mountDomSky: 'SKY',
    mountDomWater: 'SEA',
    mountDomAmphib: 'L+S',
    mountDomLand: 'LAND',
    mountFatigued: 'Tired',
    surfFreeWater: 'Free Surf',
    surfWater: 'Surfing',
    boostTag: 'Boost',
    noRideableMounts: 'No large rideable Pokémon yet',
    navGoingTo: 'To',
    navDist: 'Dist',
    navCancel: 'Stop',
    hazardZonePrefix: 'Restricted Zone',
    hazardHpLoss: '-5% HP/s',
    wildsPrefix: 'Wilds',
    captureNewTitle: "Who's That Pokémon?!",
    captureRegisteredTitle: 'New Pokédex Entry!',
    captureCaughtTitle: 'Caught!',
    captureNewBadge: 'NEW DEX',
    captureSentBox: '★ Sent to Box',
    captureEscaped: 'Oh no! The wild Pokémon broke free!',
    shinyTag: '★SHINY',
  },
  ja: {
    startAdventure: 'ぼうけん',
    startAdventureSub: '街で育成・リアル地球探索',
    randomAdventure: 'ランダム冒険',
    randomAdventureSub: 'ローグライト無双バトル',
    endlessMode: 'エンドレス',
    endlessModeSub: '無限ウェーブ挑戦',
    pokemonManager: '携帯機育成',
    pokemonManagerSub: 'お世話・ごはん・装備',
    squadBtn: 'パーティ',
    moreBtn: 'もっと',
    dockBox: 'ボックス',
    dockBag: 'バッグ',
    dockDex: '図鑑+',
    dockShop: 'ショップ',
    dockLab: '研究所',
    dockBounties: '依頼',
    dockAchieve: '実績',
    dockDiary: '日記',
    dockSaves: 'セーブ',
    newsTag: 'お知らせ',
    newsHeadline: 'リーグ特報：各地のジムリーダーとライバルが原野へ！正統ボール召喚バトルが開幕！',
    guideBtn: 'ガイド',
    feedbackBtn: '報告',
    fullscreenBtn: '全画面',
    exitFullscreenBtn: '解除',
    settingsTitle: '設定',
    close: '閉じる',
    back: '戻る',
    demoWorldBtn: 'デモ',
    debugModeOn: 'デバッグON',
    trainerProfileTitle: 'トレーナーカード設定',
    trainerNickname: 'トレーナー名',
    trainerTitleLabel: '称号',
    trainerBioLabel: 'ひとこと',
    saveTrainerProfile: '保存する',
    defaultTrainerName: 'トレーナー レッド',
    defaultTrainerTitle: 'カントー新鋭トレーナー',
    defaultTrainerBio: '大好きなドット絵ポケモンと世界を旅して、図鑑とバッジをコンプしよう！',
    // Handheld Shell & LCD Home
    shellCharmFull: '全画面',
    shellModeBtn: '本体枠',
    shellShortBtn: '本体',
    lcdOsTitle: 'POKé POCKET 端末',
    resumeBattle: '戦闘再開',
    returnTo3d: '3Dへ',
    resumeAdventure: '冒険再開',
    exitRunToMenu: 'メニューへ',
    staminaLabel: 'スタミナ',
    hungerLabel: '満腹',
    bondLabel: 'なかよし',
    cleanLabel: '清潔',
    energyLabel: '元気',
    alertSick: 'きずぐすり',
    alertDirty: 'おふろ',
    alertHungry: 'おなかぺこ',
    // Handheld Main Menu & Subtabs
    trainerMenuTitle: 'トレーナーメニュー',
    pokeCenterNews: 'ポケセン新聞',
    pokeCenterNewsSub: '世界の最新ニュースを読む',
    openArrow: '開く ›',
    menuBoxTitle: 'ボックス',
    menuSquadTitle: 'パーティ',
    menuSquadSub: '出撃メンバー編成',
    menuDexTitle: 'ポケモン図鑑',
    menuDexSub: '登録',
    menuLabTitle: 'オーキド研究所',
    menuLabSub: '強化・主人公・バッジ',
    menuAchieveTitle: '実績バッジ',
    menuDiaryTitle: '冒険日記',
    menuDiarySub: '成長の記録',
    menuSavesTitle: 'セーブ管理',
    menuSavesSub: 'スロット・入出力',
    menuSettingsTitle: 'システム設定',
    menuSettingsSub: '音声・映像・操作',
    tacticsMovesTab: 'わざ',
    tacticsSquadTab: '編成',
    tacticsAiTab: '作戦',
    bagBerriesTab: 'きのみ',
    bagItemsTab: 'どうぐ',
    bagFavTag: '好物',
    bagFullTag: '満腹',
    settingsTabAudio: '音声',
    settingsTabHud: '画面',
    settingsTabPerf: '映像',
    settingsTabShell: '外装',
    settingsTabKeys: '操作',
    settingsTabDebug: 'デバッグ',
    settingsTabSaves: 'セーブ',
    // 3D Playing HUD
    nowPlaying: '再生中',
    bgmMuted: 'ミュート',
    clickToPlayBgm: 'BGMをオン',
    bgmModeLoop: '循環',
    bgmModeSingle: '1曲',
    bgmModeShuffle: 'ランダム',
    comboStreak: '連続撃破',
    compassNorth: '北',
    minimapBtn: 'M マップ',
    whistleBtn: '笛',
    whistleAria: '呼び戻し',
    walkBtn: '徒歩',
    landBtn: '着陸',
    jumpAria: 'ジャンプ',
    landAria: '2回押しで着陸',
    doubleJumpTag: '2段',
    mountDomSky: '空',
    mountDomWater: '水',
    mountDomAmphib: '水陸',
    mountDomLand: '陸',
    mountFatigued: '疲労',
    surfFreeWater: '水上移動',
    surfWater: 'なみのり',
    boostTag: '強化',
    noRideableMounts: '騎乗できる大型ポケモンがいません',
    navGoingTo: '目的地',
    navDist: '距離',
    navCancel: '中止',
    hazardZonePrefix: '立入禁止区域',
    hazardHpLoss: '-5% HP/秒',
    wildsPrefix: '秘境',
    captureNewTitle: 'だーれだ？！・新図鑑発見！',
    captureRegisteredTitle: '図鑑に新規登録！',
    captureCaughtTitle: 'ゲット成功！',
    captureNewBadge: 'NEW 図鑑',
    captureSentBox: '★ ボックスへ転送',
    captureEscaped: 'しまった！野生のポケモンはボールから出てしまった！',
    shinyTag: '★色違い',
  },
};

export function tr(lang: AppLang, key: string): string {
  return DICT[lang]?.[key] ?? DICT.zh[key] ?? key;
}

const WEATHER_LABELS: Record<AppLang, Record<string, string>> = {
  zh: {
    clear: '晴朗',
    cloudy: '多云',
    rain: '降雨',
    storm: '雷暴',
    hail: '冰雹',
    snow: '降雪',
    windy: '大风',
  },
  en: {
    clear: 'Clear',
    cloudy: 'Cloudy',
    rain: 'Rain',
    storm: 'Storm',
    hail: 'Hail',
    snow: 'Snow',
    windy: 'Windy',
  },
  ja: {
    clear: 'はれ',
    cloudy: 'くもり',
    rain: 'あめ',
    storm: 'らいう',
    hail: 'あられ',
    snow: 'ゆき',
    windy: 'きょうふう',
  },
};

export function trWeatherLabel(lang: AppLang, kind: string, fallback?: string): string {
  if (lang === 'zh' && fallback) return fallback;
  return WEATHER_LABELS[lang]?.[kind] ?? fallback ?? WEATHER_LABELS.zh[kind] ?? kind;
}

const PHASE_LABELS: Record<AppLang, Record<string, string>> = {
  zh: { day: '白天', dawn: '黎明', dusk: '黄昏', night: '夜晚' },
  en: { day: 'Day', dawn: 'Dawn', dusk: 'Dusk', night: 'Night' },
  ja: { day: 'ひる', dawn: 'あさ', dusk: 'ゆうがた', night: 'よる' },
};

export function trPhaseLabel(lang: AppLang, phase: string, fallback?: string): string {
  if (lang === 'zh' && fallback) return fallback;
  return PHASE_LABELS[lang]?.[phase] ?? fallback ?? PHASE_LABELS.zh[phase] ?? phase;
}

const DIFFICULTY_LABELS: Record<AppLang, Record<string, string>> = {
  zh: { casual: '休闲', normal: '普通', hard: '困难', nightmare: '噩梦' },
  en: { casual: 'Casual', normal: 'Normal', hard: 'Hard', nightmare: 'Master' },
  ja: { casual: 'カジュアル', normal: 'ノーマル', hard: 'ハード', nightmare: 'マスター' },
};

export function trDifficultyLabel(lang: AppLang, diffId?: string, fallback?: string): string {
  if (!diffId) return fallback ?? '';
  if (lang === 'zh' && fallback) return fallback;
  return DIFFICULTY_LABELS[lang]?.[diffId] ?? fallback ?? diffId;
}

const TYPE_MAP_EN: Record<string, string> = {
  一般: 'Normal',
  火: 'Fire',
  水: 'Water',
  草: 'Grass',
  电: 'Elec',
  冰: 'Ice',
  格斗: 'Fight',
  毒: 'Poison',
  地面: 'Ground',
  飞行: 'Flying',
  超能: 'Psychic',
  超能力: 'Psychic',
  虫: 'Bug',
  岩石: 'Rock',
  幽灵: 'Ghost',
  龙: 'Dragon',
  恶: 'Dark',
  钢: 'Steel',
  妖精: 'Fairy',
};

const TYPE_MAP_JA: Record<string, string> = {
  一般: 'ノーマル',
  火: 'ほのお',
  水: 'みず',
  草: 'くさ',
  电: 'でんき',
  冰: 'こおり',
  格斗: 'かくとう',
  毒: 'どく',
  地面: 'じめん',
  飞行: 'ひこう',
  超能: 'エスパー',
  超能力: 'エスパー',
  虫: 'むし',
  岩石: 'いわ',
  幽灵: 'ゴースト',
  龙: 'ドラゴン',
  恶: 'あく',
  钢: 'はがね',
  妖精: 'フェアリー',
};

export function trTypeLabel(lang: AppLang, zhTypeLabel: string): string {
  if (lang === 'zh' || !zhTypeLabel) return zhTypeLabel;
  const table = lang === 'ja' ? TYPE_MAP_JA : TYPE_MAP_EN;
  return zhTypeLabel
    .split('/')
    .map((part) => {
      const clean = part.trim().replace(/系$/, '');
      return table[clean] ?? part.trim();
    })
    .join('/');
}

const HUD_BUFF_EN: Record<string, string> = {
  '🌈 彩虹誓约场': '🌈 Rainbow',
  '🔥 火海誓约场': '🔥 Fire Sea',
  '🌿 湿原誓约场': '🌿 Swamp',
  '☀️ 大晴天': '☀️ Sunny',
  '☀️大晴天': '☀️ Sunny',
  '🌧️ 求雨': '🌧️ Rain',
  '🌧️求雨': '🌧️ Rain',
  '❄️ 降雪': '❄️ Snow',
  '❄️降雪': '❄️ Snow',
  '🌪️ 沙暴': '🌪️ Sand',
  '🌪️沙暴': '🌪️ Sand',
  '⚡ 太晶爆气': '⚡ Tera',
  '💎太晶爆气': '💎 Tera',
  '💨顺风': '💨 Tailwind',
  '⚔️增攻': '⚔️ ATK Up',
  '🔮冥想': '🔮 Calm Mind',
  '🔷反射壁': '🔷 Reflect',
  '🌿再生': '🌿 Regen',
};

const HUD_BUFF_JA: Record<string, string> = {
  '🌈 彩虹誓约场': '🌈 にじの誓い',
  '🔥 火海誓约场': '🔥 ひのうみ',
  '🌿 湿原誓约场': '🌿 しつげん',
  '☀️ 大晴天': '☀️ にほんばれ',
  '☀️大晴天': '☀️ にほんばれ',
  '🌧️ 求雨': '🌧️ あまごい',
  '🌧️求雨': '🌧️ あまごい',
  '❄️ 降雪': '❄️ ゆきげしき',
  '❄️降雪': '❄️ ゆきげしき',
  '🌪️ 沙暴': '🌪️ すなあらし',
  '🌪️沙暴': '🌪️ すなあらし',
  '⚡ 太晶爆气': '⚡ テラバースト',
  '💎太晶爆气': '💎 テラバースト',
  '💨顺风': '💨 おいかぜ',
  '⚔️增攻': '⚔️ 攻撃↑',
  '🔮冥想': '🔮 めいそう',
  '🔷反射壁': '🔷 リフレクター',
  '🌿再生': '🌿 再生',
};

export function trHudBuffLabel(lang: AppLang, zhLabel: string): string {
  if (lang === 'zh' || !zhLabel) return zhLabel;
  const table = lang === 'ja' ? HUD_BUFF_JA : HUD_BUFF_EN;
  if (table[zhLabel]) return table[zhLabel];
  if (lang === 'en') {
    return zhLabel
      .replace('⚔️攻', '⚔️ATK ')
      .replace('🛡️防', '🛡️DEF ')
      .replace('💨速', '💨SPD ');
  }
  return zhLabel
    .replace('⚔️攻', '⚔️攻撃')
    .replace('🛡️防', '🛡️防御')
    .replace('💨速', '💨素早');
}

const HERO_NAMES: Record<AppLang, Record<string, string>> = {
  zh: {
    red: '赤红',
    misty: '小霞',
    brock: '小刚',
    blue: '小茂',
    leaf: '叶子',
    cynthia: '竹兰',
  },
  en: {
    red: 'Red',
    misty: 'Misty',
    brock: 'Brock',
    blue: 'Blue',
    leaf: 'Leaf',
    cynthia: 'Cynthia',
  },
  ja: {
    red: 'レッド',
    misty: 'カスミ',
    brock: 'タケシ',
    blue: 'グリーン',
    leaf: 'リーフ',
    cynthia: 'シロナ',
  },
};

export function trHeroName(lang: AppLang, heroId: string, fallback: string): string {
  if (lang === 'zh') return fallback;
  return HERO_NAMES[lang]?.[heroId] ?? fallback;
}

const REGION_NAMES: Record<AppLang, Record<string, string>> = {
  zh: {
    青翠森林: '青翠森林',
    岩石沙漠: '岩石沙漠',
    风暴海岸: '风暴海岸',
    天空冰川: '天空冰川',
    红莲火山: '红莲火山',
  },
  en: {
    青翠森林: 'Verdant Forest',
    岩石沙漠: 'Rocky Desert',
    风暴海岸: 'Storm Coast',
    天空冰川: 'Sky Glacier',
    红莲火山: 'Cinnabar Volcano',
  },
  ja: {
    青翠森林: 'みどりの森',
    岩石沙漠: 'いわの砂漠',
    风暴海岸: 'あらしの海岸',
    天空冰川: 'てんくう氷河',
    红莲火山: 'グレン火山',
  },
};

const CITY_AND_BIOME_EN: Record<string, string> = {
  上海市: 'Shanghai',
  上海: 'Shanghai',
  北京市: 'Beijing',
  北京: 'Beijing',
  杭州市: 'Hangzhou',
  苏州市: 'Suzhou',
  南京市: 'Nanjing',
  深圳市: 'Shenzhen',
  广州市: 'Guangzhou',
  成都市: 'Chengdu',
  重庆市: 'Chongqing',
  香港: 'Hong Kong',
  台北市: 'Taipei',
  东京: 'Tokyo',
  大阪: 'Osaka',
  京都: 'Kyoto',
  首尔: 'Seoul',
  新加坡: 'Singapore',
  纽约: 'New York',
  伦敦: 'London',
  巴黎: 'Paris',
  悉尼: 'Sydney',
  深海海域: 'Deep Ocean',
  浅海大陆架: 'Shallow Sea',
  奔流河道: 'River Valley',
  内陆湖泊: 'Inland Lake',
  白沙海岸: 'Sandy Coast',
  极地冰原: 'Polar Ice',
  高山雪峰: 'Alpine Snow',
  寒带冻原: 'Tundra',
  峻岭岩脉: 'Alpine Ridge',
  北方针叶林: 'Taiga',
  温带森林: 'Temperate Forest',
  温带草原: 'Grassland',
  热带雨林: 'Rainforest',
  稀树草原: 'Savanna',
  雨影沙漠: 'Desert',
  戈壁荒漠: 'Cold Desert',
  火山岛弧: 'Volcanic Caldera',
};

const CITY_AND_BIOME_JA: Record<string, string> = {
  上海市: '上海',
  北京市: '北京',
  杭州市: '杭州',
  苏州市: '蘇州',
  南京市: '南京',
  深圳市: '深圳',
  广州市: '広州',
  成都市: '成都',
  重庆市: '重慶',
  东京: '東京',
  首尔: 'ソウル',
  纽约: 'ニューヨーク',
  伦敦: 'ロンドン',
  巴黎: 'パリ',
};

export function trRegionName(lang: AppLang, zhName: string): string {
  if (lang === 'zh') return zhName;
  return REGION_NAMES[lang]?.[zhName] ?? zhName;
}

export function trLocationLabel(lang: AppLang, zhLabel: string): string {
  if (lang === 'zh' || !zhLabel) return zhLabel;
  const wildsPrefix = '随机秘境 · ';
  if (zhLabel.startsWith(wildsPrefix)) {
    const rest = zhLabel.slice(wildsPrefix.length).trim();
    const mapped =
      REGION_NAMES[lang]?.[rest] ??
      (lang === 'en' ? CITY_AND_BIOME_EN[rest] : CITY_AND_BIOME_JA[rest]) ??
      rest;
    return `${tr(lang, 'wildsPrefix')} · ${mapped}`;
  }
  const map = lang === 'en' ? CITY_AND_BIOME_EN : CITY_AND_BIOME_JA;
  if (map[zhLabel]) return map[zhLabel];
  if (REGION_NAMES[lang]?.[zhLabel]) return REGION_NAMES[lang][zhLabel];
  // Handle "上海 · 人民广场" style compound labels
  if (zhLabel.includes(' · ')) {
    const parts = zhLabel.split(' · ').map((p) => {
      const trimmed = p.trim();
      return map[trimmed] ?? REGION_NAMES[lang]?.[trimmed] ?? trimmed;
    });
    return parts.join(' · ');
  }
  return zhLabel;
}

const BGM_TRACK_EN: Record<string, string> = {
  '晨曦序曲 · 掌上世界': 'Dawn Overture',
  '晴空微风 · 城镇漫步': 'Town Breeze',
  '星夜霓虹 · 都市晚风': 'Starlight City',
  '翠绿原野 · 郊外远征': 'Verdant Wilds',
  '乔伊治愈曲 · 宝可梦中心': 'Poké Center',
  '轻快购物曲 · 友好百货': 'Poké Mart',
  '午后波萨 · 树果料理屋': 'Berry Café',
  '八音盒小夜曲 · 驿站酒店': 'Inn Lullaby',
  '温馨日常 · 居民公寓': 'Cozy Home',
  '热血激战 · 切磋与首领': 'Boss Battle',
  // Extended playlist tracks
  '启程之风 · 旅伴晴歌': 'Journey Breeze',
  '石桥流水 · 水巷晨歌': 'Canal Morning',
  '阳光广场 · 钟楼集市': 'Sunlit Plaza',
  '月映江畔 · 霓虹夜曲': 'Moonlit River',
  '灯火阑珊 · 夜巷小调': 'Lantern Alley',
  '风过山岗 · 旷野巡游': 'Hilltop Trail',
  '碧海晴岚 · 环海公路': 'Coastal Highway',
  '暖灯安眠曲 · 休整大厅': 'Warm Rest Hall',
  '树果货架 · 商店街晨曲': 'Berry Market',
  '甜香下午茶 · 烘焙小馆': 'Sweet Bakery',
  '晚安大堂 · 丝绒钢琴': 'Velvet Lobby',
  '窗边午睡 · 晴日书房': 'Sunny Study',
  '巅峰对决 · 道馆与冠军': 'Champion Clash',
  '云端微风 · 冒险序章': 'Cloud Prologue',
  '星空相册 · 羁绊记忆': 'Starry Album',
  '口袋晴空 · 新的旅程': 'Pocket Sky',
  '世界地图 · 远方呼唤': 'World Horizon',
  '白鸽喷泉 · 晨间林荫': 'Fountain Walk',
  '青砖红瓦 · 老街漫游': 'Old Town Stroll',
  '海风码头 · 港口长廊': 'Harbor Pier',
  '樱花坡道 · 校园钟声': 'Sakura Hill',
  '电车叮当 · 站前大道': 'Tramway Avenue',
  '午后花市 · 暖阳街角': 'Flower Market',
  '山城缆车 · 梯田眺望': 'Hillside Cable',
  '天台星河 · 午夜微光': 'Rooftop Stars',
  '便利店暖灯 · 归途漫步': 'Night Walk Home',
  '摩天轮倒影 · 港湾夜色': 'Harbor Ferris',
  '末班电车 · 轨道余晖': 'Last Train',
  '夜市烟火 · 暖风串巷': 'Night Market',
  '雨后霓虹 · 城市倒影': 'Neon After Rain',
  '钟楼零点 · 静谧星穹': 'Midnight Bell',
  '林间秘径 · 晨雾溪谷': 'Misty Forest',
  '向阳牧场 · 草浪翻涌': 'Sunlit Meadow',
  '竹海听风 · 翠峰古道': 'Bamboo Ridge',
  '落日荒原 · 远行车辙': 'Sunset Steppe',
  '雪岭云海 · 冰川天路': 'Glacier Peak',
  '红叶峡谷 · 秋风山路': 'Autumn Canyon',
  '风车高原 · 蓝天白帆': 'Windmill Mesa',
  '萤火湿地 · 暮色芦苇': 'Firefly Marsh',
  '跨海大桥 · 驰骋地平线': 'Ocean Bridge',
  '微笑疗愈 · 精灵恢复室': 'Healing Smile',
  '温柔守护 · 午后候诊厅': 'Gentle Care',
  '羁绊回响 · 元气满满': 'Bond Echoes',
  '星光夜班 · 守候之歌': 'Night Watch',
  '新品上架 · 精灵球专柜': 'Poké Ball Counter',
  '假日特惠 · 欢乐收银台': 'Holiday Mart',
  '旅人补给 · 便携百宝箱': 'Traveler Pack',
  '满载而归 · 集市轻快调': 'Market Stroll',
  '海盐焦糖 · 爵士咖啡角': 'Jazz Café',
  '炉火浓汤 · 街角小酒馆': 'Hearth Bistro',
  '莓果松饼 · 晨光早午餐': 'Berry Brunch',
  '烛光晚餐 · 窗边吉他曲': 'Candlelight Guitar',
  '水晶吊灯 · 典雅大堂': 'Crystal Lobby',
  '枕边星语 · 旅途好梦': 'Starry Dreams',
  '观景阳台 · 暮色琴声': 'Dusk Balcony',
  '月光走廊 · 静夜摇篮': 'Moonlit Hall',
  '晒暖被子 · 阳台微风': 'Breezy Balcony',
  '茶香袅袅 · 邻居串门': 'Afternoon Tea',
  '木地板回声 · 闲适周末': 'Lazy Weekend',
  '晚风书桌 · 日记时光': 'Diary Desk',
  '疾风突袭 · 劲敌挑战': 'Rival Strike',
  '电光石火 · 街头快打': 'Quick Spark',
  '烈焰意志 · 馆主试炼': 'Gym Leader Trial',
  '风暴降临 · 传说压迫': 'Legend Rising',
  '逆转王牌 · 全力一击': 'Final Ace',
  '冠军荣耀 · 宿命终战': 'Champion Glory',
};

const BGM_TRACK_JA: Record<string, string> = {
  '晨曦序曲 · 掌上世界': 'あさひの序曲',
  '晴空微风 · 城镇漫步': 'まちのそよ風',
  '星夜霓虹 · 都市晚风': 'ほしぞらの街',
  '翠绿原野 · 郊外远征': 'みどりの原野',
  '乔伊治愈曲 · 宝可梦中心': 'ポケモンセンター',
  '轻快购物曲 · 友好百货': 'フレンドリィショップ',
  '午后波萨 · 树果料理屋': 'きのみカフェ',
  '八音盒小夜曲 · 驿站酒店': 'ホテルの夜曲',
  '温馨日常 · 居民公寓': 'おうちタイム',
  '热血激战 · 切磋与首领': 'ボスバトル！',
  '碧海晴岚 · 环海公路': '海沿いの道',
  '林间秘径 · 晨雾溪谷': '朝霧の森',
  '风过山岗 · 旷野巡游': '風の丘',
  '向阳牧场 · 草浪翻涌': 'ひだまり牧場',
  '雪岭云海 · 冰川天路': '雪山の雲海',
  '跨海大桥 · 驰骋地平线': '海の大橋',
  '巅峰对决 · 道馆与冠军': 'チャンピオン戦',
};

export function trBgmTrackLabel(lang: AppLang, zhLabel: string): string {
  if (lang === 'zh' || !zhLabel) return zhLabel;
  const hit = lang === 'ja' ? BGM_TRACK_JA[zhLabel] : BGM_TRACK_EN[zhLabel];
  if (hit) return hit;
  // Fallback: never leak raw Chinese in EN mode if a future playlist title isn't listed yet
  if (lang === 'en' && /[\u4e00-\u9fff]/.test(zhLabel)) return 'Poké BGM';
  return zhLabel;
}

export function trBattleBannerMsg(lang: AppLang, msg: string): string {
  if (lang === 'zh' || !msg) return msg;
  if (msg.includes('彩虹誓约场')) {
    return lang === 'ja'
      ? '🌈 にじの誓い発動(10s)！味方ダメージ +22%'
      : '🌈 Rainbow Pledge (10s)! Team DMG +22% & Status++';
  }
  if (msg.includes('火海誓约场')) {
    return lang === 'ja'
      ? '🔥 ひのうみ発動(10s)！敵に継続ダメージ'
      : '🔥 Sea of Fire (10s)! Burns nearby wild foes';
  }
  if (msg.includes('湿原誓约场')) {
    return lang === 'ja'
      ? '🌿 しつげん発動(10s)！敵の移動速度ダウン'
      : '🌿 Swamp Pledge (10s)! Slows nearby wild foes';
  }
  if (msg.includes('发现【★异色】')) {
    return lang === 'ja'
      ? '✨ 色違いポケモン発見！弱らせてゲットしよう！'
      : '✨ Wild ★Shiny spotted! Weaken & throw a Poké Ball!';
  }
  if (msg.includes('附近原野出现了一只温和的') || msg.includes('温和的【')) {
    return lang === 'ja'
      ? '🌿 おだやかなポケモンが現れた！近づいて仲良くなろう！'
      : '🌿 A gentle Pokémon appeared nearby! Approach & [E] to befriend!';
  }
  if (msg.includes('羁绊能量已满')) {
    return lang === 'ja'
      ? '💎 きずな100%！テラスタル発動可能！'
      : '💎 Bond 100%! Tap Tera icon to unleash Tera Burst!';
  }
  if (msg.includes('护盾击破 BREAK')) {
    return lang === 'ja'
      ? '💥 シールドブレイク！敵がスタン！'
      : '💥 Shield BREAK! Stunned & vulnerable!';
  }
  if (msg.includes('倒地昏迷')) {
    return lang === 'ja'
      ? '✨ 野生ポケモン気絶！近づいてボールで捕まえよう！'
      : '✨ Wild Pokémon KO’d! Approach & throw a Poké Ball!';
  }
  if (msg.includes('倒下休整')) {
    return lang === 'ja'
      ? '💫 仲間がボール内で休養中...'
      : '💫 Partner resting in Poké Ball...';
  }
  if (msg.includes('吹哨完美闪避')) {
    return lang === 'ja'
      ? '✨ 完璧回避！CD短縮・きずな +22%！'
      : '✨ Perfect Dodge! Skill CD -2.5s & Bond +22%!';
  }
  if (msg.includes('吹响战术口哨')) {
    return lang === 'ja'
      ? '🚨 ホイッスル！全員緊急回避！'
      : '🚨 Tactical Recall! Squad dodges together!';
  }
  if (msg.includes('使用好伤药')) {
    return lang === 'ja'
      ? '🧪 いいきずぐすり使用！全員HP回復！'
      : '🧪 Super Potion used! Squad HP restored!';
  }
  if (msg.includes('力量强化激活')) {
    return lang === 'ja'
      ? '⚡ パワーアップ！味方ATK +35%'
      : '⚡ Power Boost! Squad ATK +35% for 6s!';
  }
  if (msg.includes('随机秘境')) {
    return lang === 'ja'
      ? '🎲 ランダム秘境へ突入！群れを倒して進化しよう！'
      : '🎲 Entered Random Wilds! Battle waves & evolve!';
  }
  if (msg.includes('发动天气招式')) {
    if (msg.includes('大晴天')) return lang === 'ja' ? '☀️ にほんばれ発動！' : '☀️ Sunny Day activated!';
    if (msg.includes('求雨')) return lang === 'ja' ? '🌧️ あまごい発動！' : '🌧️ Rain Dance activated!';
    if (msg.includes('降雪')) return lang === 'ja' ? '❄️ ゆきげしき発動！' : '❄️ Snowscape activated!';
    if (msg.includes('沙暴')) return lang === 'ja' ? '🌪️ すなあらし発動！' : '🌪️ Sandstorm activated!';
    return lang === 'ja' ? '✨ 天気わざ発動！' : '✨ Weather Move activated!';
  }
  if (msg.includes('集火锁定')) {
    return lang === 'ja' ? '🎯 ターゲットロック！' : '🎯 Focus Target locked!';
  }
  if (msg.includes('取消集火锁定') || msg.includes('解除集火标记')) {
    return lang === 'ja' ? '🎯 ロック解除' : '🎯 Target lock cleared';
  }
  if (msg.includes('附近没有可投球')) {
    return lang === 'ja' ? '近くに捕まえられるポケモンがいません' : 'No catchable wild Pokémon nearby!';
  }
  if (msg.includes('击败') && msg.includes('全队')) {
    return lang === 'ja' ? '🏆 トレーナーに勝利！' : '🏆 Trainer squad defeated!';
  }
  if (msg.includes('街头切磋获胜')) {
    return lang === 'ja' ? '🏆 ストリートバトル勝利！+95G' : '🏆 Street Battle won! +95G';
  }
  if (msg.includes('号令【') && msg.includes('立刻发动')) {
    const m = msg.match(/号令【([^】]+)】/);
    const name = m?.[1] ?? 'Partner';
    return lang === 'ja' ? `⚡ ${name} にコンボ発動を指示！` : `⚡ Ordered ${name} to unleash a combo!`;
  }
  if (msg.includes('专属号令冷却中')) {
    const m = msg.match(/剩余\s*(\d+)s/);
    const sec = m?.[1] ?? '';
    return lang === 'ja'
      ? `⏱ スキル指示クールダウン中${sec ? ` (${sec}s)` : ''}`
      : `⏱ Skill command on cooldown${sec ? ` (${sec}s)` : ''}`;
  }
  if (msg.includes('正在精灵球内休整')) {
    return lang === 'ja' ? '💫 ボール内で休養中のため応答できません' : '💫 Partner is resting in its Poké Ball!';
  }
  if (msg.includes('太晶结晶化发动') || msg.includes('太晶结晶爆气发动')) {
    const m = msg.match(/【([^】]+)】/);
    const name = m?.[1];
    return lang === 'ja'
      ? `💎 ${name ? `${name} ` : ''}テラバースト発動(18s)！全員威力 +55%・CD -30%！`
      : `💎 ${name ? `${name} ` : ''}Tera Burst (18s)! Squad DMG +55%, CD -30%!`;
  }
  if (msg.includes('羁绊能量尚需蓄满')) {
    const m = msg.match(/(\d+)%/);
    const pct = m?.[1] ?? '0';
    return lang === 'ja'
      ? `💎 きずなエネルギー不足（現在 ${pct}%）`
      : `💎 Bond Energy needs 100% (now ${pct}%)!`;
  }
  if (msg.includes('极巨齐射爆发') || msg.includes('超进化 / 极巨齐射')) {
    return lang === 'ja'
      ? '✨ 全隊一斉バースト発動(5s)！必殺技を連発！'
      : '✨ Squad Salvo Burst (5s)! Full team unleashes signature moves!';
  }
  if (msg.includes('已开启【手下留情模式】')) {
    return lang === 'ja'
      ? '🤝 みねうちモード ON（野生ポケモンをHP1で残す）'
      : '🤝 Mercy Mode ON! Wild Pokémon stay at 1 HP for catching!';
  }
  if (msg.includes('已关闭【手下留情模式】')) {
    return lang === 'ja' ? '⚔️ みねうちモード OFF（全力攻撃）' : '⚔️ Mercy Mode OFF! Full power attack!';
  }
  if (msg.includes('唤出陆地坐骑')) {
    const m = msg.match(/【([^·】]+)/);
    const name = m?.[1]?.trim() ?? 'Mount';
    return lang === 'ja' ? `🐎 陸上ライド【${name}】出撃！` : `🐎 Mounted ${name} (Land Ride)!`;
  }
  if (msg.includes('唤出苍穹坐骑')) {
    const m = msg.match(/【([^·】]+)/);
    const name = m?.[1]?.trim() ?? 'Mount';
    return lang === 'ja' ? `🦅 飛行ライド【${name}】出撃！` : `🦅 Mounted ${name} (Sky Soar)!`;
  }
  if (msg.includes('唤出水上坐骑')) {
    return lang === 'ja' ? '🌊 水上ライド発動！' : '🌊 Surf Mount active!';
  }
  if (msg.includes('收起坐骑') || msg.includes('下马')) {
    return lang === 'ja' ? 'ライド解除' : 'Mount recalled';
  }
  if (msg.includes('野外训练家') && msg.includes('出现在附近')) {
    return lang === 'ja'
      ? '🎒 野生トレーナーが現れた！近づいて [E] でバトル！'
      : '🎒 Wild Trainer appeared nearby! Approach & [E] to battle!';
  }
  if (msg.includes('被引爆')) {
    return lang === 'ja' ? '💥 ギミック起爆！敵群に大ダメージ！' : '💥 Tactical hazard detonated!';
  }
  if (msg.includes('精灵球盒已满')) {
    return lang === 'ja' ? '📦 ポケモンボックスが満杯です！' : '📦 Poké Box is full!';
  }
  if (msg.includes('金币不足')) {
    return lang === 'ja' ? '💰 コインが足りません！' : '💰 Not enough coins!';
  }
  if (msg.includes('已切换默认快捷物品')) {
    return lang === 'ja' ? '🎒 クイックアイテムを切り替えました' : '🎒 Quick item switched!';
  }
  if (msg.includes('镜头模式：')) {
    return lang === 'ja' ? '🎥 カメラモードを切り替えました' : '🎥 Camera mode switched!';
  }
  if (msg.includes('还没有体型足够大的可骑乘')) {
    return lang === 'ja' ? '🐴 ライド可能な大型ポケモンが手持ちにいません！' : '🐴 No large rideable Pokémon in your squad yet!';
  }
  if (msg.includes('已退出飞行')) {
    return lang === 'ja' ? '🪂 飛行解除（空中でジャンプ2回で再滑空）' : '🪂 Exited flight (double-tap Jump midair to glide again)!';
  }
  if (msg.includes('需收服体型足够大的可飞行')) {
    return lang === 'ja' ? '🦅 飛行できる大型ポケモン（リザードン・カイリュー等）が必要です！' : '🦅 Catch a large Flying Pokémon (Charizard, Pidgeot, Dragonite) to fly!';
  }
  if (msg.includes('已平稳降落')) {
    return lang === 'ja' ? '🛬 無事に着陸しました！' : '🛬 Landed safely!';
  }
  if (msg.includes('已切换骑乘')) {
    return lang === 'ja' ? '🐎 ライドポケモンを切り替えました！' : '🐎 Switched ride mount!';
  }
  if (msg.includes('至少保留 1 只宝可梦')) {
    return lang === 'ja' ? 'パーティには最低1匹のポケモンが必要です！' : 'Keep at least 1 Pokémon in your squad!';
  }
  if (msg.includes('移出当前队伍')) {
    return lang === 'ja' ? 'パーティから外しました（ボックスから再編成可能）' : 'Removed from active squad (re-add anytime from Box).';
  }
  if (msg.includes('已连接游戏手柄')) {
    return lang === 'ja' ? '🎮 ゲームパッドを接続しました！' : '🎮 Gamepad connected!';
  }
  if (msg.includes('最多同时携带')) {
    return lang === 'ja' ? '出撃パーティの上限に達しています！' : 'Max active squad size reached!';
  }
  if (msg.includes('该招式槽尚未解锁')) {
    return lang === 'ja' ? '未解放の技スロットです（レベルアップで解放）' : 'Move slot locked — level up in battle to unlock!';
  }
  if (msg.includes('随机冒险模式仅可装配')) {
    return lang === 'ja' ? 'ランダム冒険では今回習得した技のみ装備可能です' : 'Random Wilds only equips moves learned during this run!';
  }
  if (msg.includes('已停止自动寻路')) {
    return lang === 'ja' ? '🧭 オートナビを停止しました' : '🧭 Auto-navigation stopped.';
  }
  if (msg.includes('已出发前往')) {
    return lang === 'ja' ? '🧭 目的地へ自動移動中（WASDで手動切替）' : '🧭 Auto-navigating to destination (WASD to take over).';
  }
  if (msg.includes('已切换为手动移动控制')) {
    return lang === 'ja' ? '🕹️ 手動操作に切り替えました' : '🕹️ Switched to manual movement.';
  }
  if (msg.includes('已抵达')) {
    return lang === 'ja' ? '✅ 目的地に到着しました！' : '✅ Arrived at destination!';
  }
  if (msg.includes('前方是深水')) {
    return lang === 'ja' ? '🌊 深い水域です！橋を渡るか水・飛行ライドを使おう！' : '🌊 Deep water ahead! Use a bridge, Surf mount, or fly!';
  }
  if (msg.includes('腾空滑翔')) {
    return lang === 'ja' ? '🦅 空へ滑空！飛行ライド展開！' : '🦅 Sky gliding! Flying mount deployed!';
  }
  if (msg.includes('完成体能特训')) {
    return lang === 'ja' ? '💪 体能特訓完了！最大HP +24%＆HP回復！' : '💪 Training complete! Max HP +24% & restored!';
  }
  if (msg.includes('叮咚！成功收服了')) {
    return lang === 'ja' ? '★ ゲットだぜ！ボックス＆パーティに加わりました！' : '★ Gotcha! Wild Pokémon caught & joined your Box!';
  }
  if (msg.includes('挣脱了精灵球')) {
    return lang === 'ja' ? '💨 ボールから出てしまった！もう一度狙おう！' : '💨 It broke free! Throw another Poké Ball!';
  }
  if (msg.includes('乔伊小姐：')) {
    return lang === 'ja' ? '🏥 ジョーイさん：みんな元気いっぱいになりました！' : '🏥 Nurse Joy: Your squad is fully restored to 100% HP!';
  }
  if (msg.includes('羁绊能量已满')) {
    return lang === 'ja' ? '💎 きずなエネルギー100%！[Y]でテラバースト発動可能！' : '💎 Bond Energy 100%! Press [Y] or tap Tera Burst!';
  }
  if (msg.includes('护盾击破 BREAK')) {
    return lang === 'ja' ? '💥 シールドブレイク！敵が気絶し補給ドロップ！' : '💥 Guard BREAK! Enemy stunned & dropped supply orb!';
  }
  if (msg.includes('倒地昏迷！走近它即可投掷精灵球')) {
    return lang === 'ja' ? '✨ 野生ポケモンが気絶！近づいて [E] で捕獲チャンス！' : '✨ Wild Pokémon KO’d! Approach & press [E] to catch!';
  }
  if (msg.includes('倒下休整')) {
    return lang === 'ja' ? '💫 味方がダウン！ボール内で休養中 (16s)' : '💫 Partner fainted — resting in Poké Ball (16s)!';
  }
  if (msg.includes('吹哨完美闪避')) {
    return lang === 'ja' ? '✨ ジャスト回避成功！全味方CD -2.5s＆絆 +22%！' : '✨ Perfect Whistle Dodge! Squad CD -2.5s & Bond +22%!';
  }
  if (msg.includes('已切换为「')) {
    return lang === 'ja' ? '⚪ 使用するボールを切り替えました' : '⚪ Switched active Poké Ball!';
  }
  if (msg.includes('已传送至') || msg.includes('[调试传送]')) {
    return lang === 'ja' ? '⚡ テレポートしました！' : '⚡ Teleported!';
  }
  if (msg.includes('大世界冒险暂未对外开放')) {
    return lang === 'ja' ? '🚧 オープンワールドはデバッグモード限定です' : '🚧 Open World is only available in Debug Mode.';
  }
  if (msg.includes('踏入「') && msg.includes('群系')) {
    return lang === 'ja' ? '🗺️ 新たなバイオームに進入しました！' : '🗺️ Entered a new biome!';
  }
  if (msg.includes('领悟') || msg.includes('升至 Lv.')) {
    return lang === 'ja' ? '✨ パートナーが技を習得・強化しました！' : '✨ Partner learned / upgraded a move!';
  }
  if (msg.includes('公交已抵达')) {
    return lang === 'ja' ? '🚌 バスが停留所に到着しました！' : '🚌 Bus arrived at stop!';
  }
  if (msg.includes('抛出精灵球接受切磋')) {
    return lang === 'ja' ? '⚔️ ストリートバトル開始！' : '⚔️ Challenger accepted your street duel!';
  }
  if (msg.includes('生效（5分钟）')) {
    return lang === 'ja' ? '🍱 料理バフ発動（5分間）！' : '🍱 Meal buff active for 5 minutes!';
  }
  if (msg.includes('发动（') && msg.includes('秒）')) {
    return lang === 'ja' ? '✨ 強化バフが発動しました！' : '✨ Power boost activated!';
  }
  return msg;
}

const COMBAT_ROLE_SHORT: Record<AppLang, Record<string, string>> = {
  zh: { 盾: '盾', 战: '战', 辅: '辅', 攻: '攻' },
  en: { 盾: 'DEF', 战: 'BRU', 辅: 'SUP', 攻: 'DPS' },
  ja: { 盾: '盾', 战: '戦', 辅: '補', 攻: '攻' },
};

export function trCombatRoleTag(lang: AppLang, zhShortTag: string): string {
  return COMBAT_ROLE_SHORT[lang]?.[zhShortTag] ?? zhShortTag;
}

export function trTrainerNameDisplay(lang: AppLang, name: string): string {
  if (lang === 'zh') return name;
  if (name === '训练家赤红' || name === '赤红') return tr(lang, 'defaultTrainerName');
  return name;
}

export function trTrainerTitleDisplay(lang: AppLang, title: string): string {
  if (lang === 'zh') return title;
  if (title === '关都新锐训练家') return tr(lang, 'defaultTrainerTitle');
  return title;
}
