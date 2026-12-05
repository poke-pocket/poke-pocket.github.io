import type { AppLang } from './i18n';
import type { AchievementMeta } from './achievements';
import type { DifficultyId, DifficultyMeta } from './survivorsTactics';
import type { PokemonSkinDef } from './metaProgression';

interface AchBiEntry {
  en: { title: string; desc: string };
  ja: { title: string; desc: string };
}

export const ACHIEVEMENT_I18N: Record<string, AchBiEntry> = {
  // 1. Care (24)
  first_pet: {
    en: { title: 'Pallet Departure', desc: 'Adopt and wake your very first partner Pokémon.' },
    ja: { title: 'マサラの旅立ち', desc: '最初のパートナーポケモンを仲間にする' },
  },
  feeder_5: {
    en: { title: 'Berry Foodie', desc: 'Feed berries or snacks to Pokémon 5 times total.' },
    ja: { title: 'きのみグルメ', desc: 'ポケモンにきのみやおやつを累計5回あげる' },
  },
  feeder_15: {
    en: { title: 'Care Nutritionist', desc: 'Feed berries or snacks to Pokémon 15 times total.' },
    ja: { title: '元気な栄養士', desc: 'ポケモンにきのみやおやつを累計15回あげる' },
  },
  feeder_30: {
    en: { title: 'Feast Chef', desc: 'Feed berries or snacks to Pokémon 30 times total.' },
    ja: { title: '満漢全席シェフ', desc: 'ポケモンにきのみやおやつを累計30回あげる' },
  },
  feeder_80: {
    en: { title: 'Kanto Patissier', desc: 'Feed berries or snacks to Pokémon 80 times total.' },
    ja: { title: 'カントー菓子職人', desc: 'ポケモンにきのみやおやつを累計80回あげる' },
  },
  feeder_200: {
    en: { title: 'Snorlax-Approved Chef', desc: 'Feed your Pokémon 200 times total.' },
    ja: { title: 'カビゴン公認シェフ', desc: 'ポケモンに累計200回ごはんをあげる' },
  },
  cleaner_5: {
    en: { title: 'Sparkling Trainer', desc: 'Bathe or clean up after Pokémon 5 times total.' },
    ja: { title: 'ピカピカトレーナー', desc: 'お風呂またはお掃除を累計5回行う' },
  },
  cleaner_15: {
    en: { title: 'Tidy Ranger', desc: 'Bathe or clean up after Pokémon 15 times total.' },
    ja: { title: 'きれい好きレンジャー', desc: 'お風呂またはお掃除を累計15回行う' },
  },
  cleaner_25: {
    en: { title: 'Spotless Care', desc: 'Bathe or clean up after Pokémon 25 times total.' },
    ja: { title: 'ちり一つなし', desc: 'お風呂またはお掃除を累計25回行う' },
  },
  cleaner_80: {
    en: { title: 'Spa Resort Owner', desc: 'Bathe or clean up after Pokémon 80 times total.' },
    ja: { title: 'スパのオーナー', desc: 'お風呂またはお掃除を累計80回行う' },
  },
  pat_10: {
    en: { title: 'Close Bond', desc: 'Pet your Pokémon partners 10 times total.' },
    ja: { title: 'なかよし絆', desc: 'ポケモンを累計10回なでる' },
  },
  pat_30: {
    en: { title: 'Gentle Companion', desc: 'Pet your Pokémon partners 30 times total.' },
    ja: { title: 'やさしい相棒', desc: 'ポケモンを累計30回なでる' },
  },
  pat_50: {
    en: { title: 'Heartwarming Master', desc: 'Pet your Pokémon partners 50 times total.' },
    ja: { title: 'なでなで名人', desc: 'ポケモンを累計50回なでる' },
  },
  pat_150: {
    en: { title: 'Kindred Spirits', desc: 'Pet your Pokémon partners 150 times total.' },
    ja: { title: '心通う絆', desc: 'ポケモンを累計150回なでる' },
  },
  happy_max: {
    en: { title: 'Perfect Smile', desc: 'Raise any Pokémon’s Happiness to 100.' },
    ja: { title: '満点の笑顔', desc: 'いずれかのポケモンのご機嫌を100にする' },
  },
  teen_stage: {
    en: { title: 'First Evolution!', desc: 'Evolve any Pokémon to its Stage 2 form.' },
    ja: { title: 'はじめての進化！', desc: 'いずれかのポケモンを1段階進化させる' },
  },
  teen_stage_5: {
    en: { title: 'Evolution Researcher', desc: 'Own at least 5 Stage-2 or higher Pokémon.' },
    ja: { title: '進化研究員', desc: '1段階以上進化したポケモンを5体以上所持する' },
  },
  adult_stage: {
    en: { title: 'Final Evolution', desc: 'Evolve any Pokémon to its final stage.' },
    ja: { title: '最終進化形態', desc: 'いずれかのポケモンを最終進化させる' },
  },
  adult_stage_5: {
    en: { title: 'Ace Squad Column', desc: 'Own at least 5 final-stage evolved Pokémon.' },
    ja: { title: '最終進化エース隊', desc: '最終進化ポケモンを同時に5体以上所持する' },
  },
  lv_20: {
    en: { title: 'Rising Star', desc: 'Train any Pokémon to Lv.20.' },
    ja: { title: 'ルーキー成長', desc: 'いずれかのポケモンをLv.20まで育てる' },
  },
  lv_50: {
    en: { title: 'Elite Breeder', desc: 'Train any Pokémon to Lv.50.' },
    ja: { title: 'エリートブリーダー', desc: 'いずれかのポケモンをLv.50まで育てる' },
  },
  lv_100: {
    en: { title: 'Hall of Lv.100', desc: 'Train any Pokémon to max level Lv.100.' },
    ja: { title: 'レベル100の殿堂', desc: 'いずれかのポケモンを最大Lv.100まで育てる' },
  },
  veteran_six_30: {
    en: { title: 'Champion Six', desc: 'Own at least 6 Pokémon at Lv.30 or higher.' },
    ja: { title: 'チャンピオン級6体', desc: 'Lv.30以上のポケモンを6体以上所持する' },
  },
  elite_trio_50: {
    en: { title: 'Big Three Aces', desc: 'Own at least 3 Pokémon at Lv.50 or higher.' },
    ja: { title: 'トップ3のエース', desc: 'Lv.50以上のエースポケモンを3体以上所持する' },
  },

  // 2. Dex (30)
  dex_5: {
    en: { title: 'First Kanto Steps', desc: 'Discover 5 species families in the Pokédex.' },
    ja: { title: 'カントー入門', desc: '図鑑で5種類の系統を登録する' },
  },
  dex_10: {
    en: { title: 'Dex Apprentice', desc: 'Discover 10 species families in the Pokédex.' },
    ja: { title: '図鑑見習い', desc: '図鑑で10種類の系統を登録する' },
  },
  dex_20: {
    en: { title: 'Dex Chronicler', desc: 'Discover 20 species families in the Pokédex.' },
    ja: { title: '図鑑記録員', desc: '図鑑で20種類の系統を登録する' },
  },
  dex_25: {
    en: { title: 'Kanto Explorer', desc: 'Discover 25 species families in the Pokédex.' },
    ja: { title: 'カントー探検家', desc: '図鑑で25種類の系統を登録する' },
  },
  dex_40: {
    en: { title: 'Field Ecologist', desc: 'Discover 40 species families in the Pokédex.' },
    ja: { title: '生態調査官', desc: '図鑑で40種類の系統を登録する' },
  },
  dex_50: {
    en: { title: 'Oak’s Pride', desc: 'Discover 50 species families in the Pokédex.' },
    ja: { title: 'オーキド博士の誇り', desc: '図鑑で50種類の系統を登録する' },
  },
  dex_65: {
    en: { title: 'Kanto Encyclopedia', desc: 'Discover 65 species families in the Pokédex.' },
    ja: { title: 'カントー百科事典', desc: '図鑑で65種類の系統を登録する' },
  },
  dex_all_kanto: {
    en: { title: 'Full Dex Master', desc: 'Complete the entire National Pokédex catalog.' },
    ja: { title: '全図鑑コンプリート', desc: '図鑑のすべての系統をコンプリートする' },
  },
  kanto_starters: {
    en: { title: 'Pallet Trio', desc: 'Discover Bulbasaur, Charmander, and Squirtle families.' },
    ja: { title: 'マサラ御三家', desc: 'フシギダネ・ヒトカゲ・ゼニガメ系統を登録' },
  },
  route1_crew: {
    en: { title: 'Route 1 Classics', desc: 'Discover Pidgey, Rattata, Caterpie, and Weedle.' },
    ja: { title: '1番道路の仲間', desc: 'ポッポ・コラッタ・キャタピー・ビードルを登録' },
  },
  mt_moon_crew: {
    en: { title: 'Mt. Moon Night Crew', desc: 'Discover Clefairy, Jigglypuff, Zubat, and Paras.' },
    ja: { title: 'お月見山チーム', desc: 'ピッピ・プリン・ズバット・パラスを登録' },
  },
  gym_brock_set: {
    en: { title: 'Pewter Rock Legacy', desc: 'Discover Geodude, Onix, Sandshrew, and Rhyhorn.' },
    ja: { title: 'ニビの岩魂', desc: 'イシツブテ・イワーク・サンド・サイホーンを登録' },
  },
  gym_misty_set: {
    en: { title: 'Cerulean Mermaids', desc: 'Discover Staryu, Psyduck, Goldeen, and Horsea.' },
    ja: { title: 'ハナダの水精', desc: 'ヒトデマン・コダック・トサキント・タッツーを登録' },
  },
  gym_surge_set: {
    en: { title: 'Vermilion Voltage', desc: 'Discover Pikachu, Magnemite, Voltorb, and Electabuzz.' },
    ja: { title: 'クチバ高圧電撃', desc: 'ピカチュウ・コイル・ビリリダマ・エレブーを登録' },
  },
  gym_erika_set: {
    en: { title: 'Celadon Garden', desc: 'Discover Oddish, Bellsprout, Tangela, and Exeggcute.' },
    ja: { title: 'タマムシ花園', desc: 'ナゾノクサ・マダツボミ・モンジャラ・タマタマを登録' },
  },
  dojo_masters: {
    en: { title: 'Saffron Fighting Dojo', desc: 'Discover Machop, Mankey, Hitmonlee, and Hitmonchan.' },
    ja: { title: 'ヤマブキ格闘道場', desc: 'ワンリキー・マンキー・サワムラー・エビワラーを登録' },
  },
  team_rocket_set: {
    en: { title: 'Prepare for Trouble', desc: 'Discover Team Rocket’s Meowth, Ekans, and Koffing.' },
    ja: { title: 'ラブリーチャーミー', desc: 'ロケット団のニャース・アーボ・ドガースを登録' },
  },
  nido_royals: {
    en: { title: 'Nido Royals', desc: 'Discover both Nidoran♂ and Nidoran♀ royal lines.' },
    ja: { title: 'ニド王家', desc: 'ニドラン♂・ニドラン♀の両系統を登録' },
  },
  safari_zone_set: {
    en: { title: 'Safari Zone Legends', desc: 'Discover Kangaskhan, Scyther, Pinsir, Tauros, and Chansey.' },
    ja: { title: 'サファリゾーン伝説', desc: 'ガルーラ・ストライク・カイロス・ケンタロス・ラッキーを登録' },
  },
  eevee_squad: {
    en: { title: 'Eevee Quartet', desc: 'Discover Eevee, Vaporeon, Jolteon, and Flareon.' },
    ja: { title: 'イーブイ四色物語', desc: 'イーブイ・シャワーズ・サンダース・ブースターを登録' },
  },
  fossil_reviver: {
    en: { title: 'Fossil Reviver', desc: 'Discover Omanyte, Kabuto, and Aerodactyl.' },
    ja: { title: '古代化石の復元者', desc: 'オムナイト・カブト・プテラの3化石を登録' },
  },
  dragon_tamer: {
    en: { title: 'Kanto Dragon Tamer', desc: 'Discover Dratini, Magikarp, and Aerodactyl families.' },
    ja: { title: 'カントーの竜使い', desc: 'ミニリュウ・コイキング・プテラ系統を登録' },
  },
  kanto_birds: {
    en: { title: 'Legendary Birds', desc: 'Discover Articuno, Zapdos, and Moltres.' },
    ja: { title: '伝説の三鳥', desc: 'フリーザー・サンダー・ファイヤーをコンプリート' },
  },
  mew_duet: {
    en: { title: 'Origin & Strikes Back', desc: 'Discover both Legendary Mewtwo and Mythical Mew.' },
    ja: { title: '起源と逆襲', desc: '伝説のミュウツーとミュウを同時に登録' },
  },
  ash_kanto_team: {
    en: { title: 'Kanto Anime Dream Team', desc: 'Discover Pikachu, Charmander, Squirtle, Bulbasaur, Pidgey, and Munchlax.' },
    ja: { title: 'アニメ夢のチーム', desc: 'ピカチュウ・御三家・ポッポ・ゴンベをコンプリート' },
  },
  elite_four_set: {
    en: { title: 'Indigo Elite Four', desc: 'Discover Lapras, Machop, Gastly, and Dratini lines.' },
    ja: { title: 'セキエイ四天王', desc: 'ラプラス・ワンリキー・ゴース・ミニリュウを登録' },
  },
  el_fire_5: {
    en: { title: 'Blaze Tamer', desc: 'Discover at least 5 Fire-type species families.' },
    ja: { title: '炎の使い手', desc: '図鑑でほのお系系統を5種以上登録' },
  },
  el_water_10: {
    en: { title: 'Ocean Voyager', desc: 'Discover at least 10 Water-type species families.' },
    ja: { title: '蒼海の航海士', desc: '図鑑でみず系系統を10種以上登録' },
  },
  el_grass_8: {
    en: { title: 'Forest Naturalist', desc: 'Discover at least 8 Grass/Bug-type species families.' },
    ja: { title: '森の博物学者', desc: '図鑑でくさ・むし系系統を8種以上登録' },
  },
  el_psychic_6: {
    en: { title: 'Psychic Awakened', desc: 'Discover at least 6 Psychic-type species families.' },
    ja: { title: 'エスパー覚醒者', desc: '図鑑でエスパー系系統を6種以上登録' },
  },

  // 3. Battle (26)
  first_run: {
    en: { title: 'Into the 3D Wilds', desc: 'Complete your 1st 3D adventure run.' },
    ja: { title: '3D原野へ初出撃', desc: '3Dピクセル冒険を1回完了する' },
  },
  runs_3: {
    en: { title: 'Regular Explorer', desc: 'Complete 3 total 3D adventure runs.' },
    ja: { title: '常連の冒険者', desc: '3D原野冒険を累計3回完了する' },
  },
  runs_10: {
    en: { title: 'Seasoned Adventurer', desc: 'Complete 10 total 3D adventure runs.' },
    ja: { title: '歴戦の冒険家', desc: '3D原野冒険を累計10回完了する' },
  },
  runs_25: {
    en: { title: 'Wilds Veteran', desc: 'Complete 25 total 3D adventure runs.' },
    ja: { title: '荒野のベテラン', desc: '3D原野冒険を累計25回完了する' },
  },
  runs_50: {
    en: { title: 'Eternal Traveler', desc: 'Complete 50 total 3D adventure runs.' },
    ja: { title: '永遠の旅人', desc: '3D原野冒険を累計50回完了する' },
  },
  kills_30: {
    en: { title: 'First Spark', desc: 'Defeat 30 wild foes in 3D runs.' },
    ja: { title: '初陣の輝き', desc: '3D冒険で野生ポケモンを累計30体撃破' },
  },
  kills_100: {
    en: { title: 'Wilds Sweeper', desc: 'Defeat 100 wild foes in 3D runs.' },
    ja: { title: '原野スイーパー', desc: '3D冒険で野生ポケモンを累計100体撃破' },
  },
  kills_250: {
    en: { title: 'Horde Crusher', desc: 'Defeat 250 wild foes in 3D runs.' },
    ja: { title: '千軍万馬', desc: '3D冒険で野生ポケモンを累計250体撃破' },
  },
  kills_500: {
    en: { title: 'Unrivaled Hunter', desc: 'Defeat 500 wild foes in 3D runs.' },
    ja: { title: '無双の討伐者', desc: '3D冒険で野生ポケモンを累計500体撃破' },
  },
  kills_1000: {
    en: { title: '1,000-KO Trainer', desc: 'Defeat 1,000 wild foes in 3D runs.' },
    ja: { title: '千体撃破トレーナー', desc: '3D冒険で野生ポケモンを累計1,000体撃破' },
  },
  kills_2000: {
    en: { title: 'Kanto Warlord', desc: 'Defeat 2,000 wild foes in 3D runs.' },
    ja: { title: 'カントーの戦神', desc: '3D冒険で野生ポケモンを累計2,000体撃破' },
  },
  kills_5000: {
    en: { title: 'Apex Legend', desc: 'Defeat 5,000 wild foes in 3D runs.' },
    ja: { title: '原野の絶対覇者', desc: '3D冒険で野生ポケモンを累計5,000体撃破' },
  },
  boss_first: {
    en: { title: 'Guardian Slayer', desc: 'Defeat your first Region Guardian Boss.' },
    ja: { title: '守護者討伐', desc: '初めてエリア守護者ボスを撃破する' },
  },
  boss_3: {
    en: { title: 'Strike Captain', desc: 'Defeat 3 Region Guardian Bosses total.' },
    ja: { title: '精鋭討伐隊長', desc: 'エリア守護者ボスを累計3体撃破' },
  },
  boss_10: {
    en: { title: 'Boss Hunter', desc: 'Defeat 10 Region Guardian Bosses total.' },
    ja: { title: 'ボスハンター', desc: 'エリア守護者ボスを累計10体撃破' },
  },
  boss_25: {
    en: { title: 'Dragon Slayer', desc: 'Defeat 25 Region Guardian Bosses total.' },
    ja: { title: '究極のボス討伐王', desc: 'エリア守護者ボスを累計25体撃破' },
  },
  biome_clear_1: {
    en: { title: 'First Region Clear', desc: 'Clear any 1 3D adventure region.' },
    ja: { title: '初エリア制覇', desc: 'いずれか1つの3D冒険エリアをクリア' },
  },
  clear_forest: {
    en: { title: 'Forest Conqueror', desc: 'Clear the Verdant Forest region.' },
    ja: { title: '青翠の森制覇', desc: '「青翠の森」エリアをクリアする' },
  },
  clear_desert: {
    en: { title: 'Desert Conqueror', desc: 'Clear the Rocky Desert region.' },
    ja: { title: '岩石砂漠制覇', desc: '「岩石砂漠」エリアをクリアする' },
  },
  clear_coast: {
    en: { title: 'Coast Conqueror', desc: 'Clear the Storm Coast region.' },
    ja: { title: '嵐の海岸制覇', desc: '「嵐の海岸」エリアをクリアする' },
  },
  clear_glacier: {
    en: { title: 'Glacier Conqueror', desc: 'Clear the Sky Glacier region.' },
    ja: { title: '天空氷河制覇', desc: '「天空氷河」エリアをクリアする' },
  },
  clear_volcano: {
    en: { title: 'Volcano Conqueror', desc: 'Clear the Cinnabar Volcano final region.' },
    ja: { title: 'グレン火山制覇', desc: '「グレン火山」最終エリアをクリアする' },
  },
  biome_clear_all: {
    en: { title: 'Kanto Five Conqueror', desc: 'Clear Forest, Desert, Coast, Glacier, and Volcano.' },
    ja: { title: '五大エリア完全制覇', desc: '森・砂漠・海岸・氷河・火山の全5エリアを制覇' },
  },
  diff_hard: {
    en: { title: 'Hard Mode Victor', desc: 'Clear a 3D adventure run on Hard difficulty.' },
    ja: { title: 'ハード制覇', desc: '「ハード」難易度で原野冒険をクリア' },
  },
  diff_nightmare: {
    en: { title: 'Nightmare Legend', desc: 'Clear a 3D adventure run on Nightmare difficulty.' },
    ja: { title: 'ナイトメア伝説', desc: '「ナイトメア」難易度で原野冒険をクリア' },
  },
  skill_maxed_5: {
    en: { title: 'Move Grandmaster', desc: 'Max out 5 different battle moves.' },
    ja: { title: '技の達人', desc: '異なるバトル技を累計5種最大レベルにする' },
  },

  // 4. Collect (22)
  fashion_1: {
    en: { title: 'First Gear', desc: 'Unlock your 1st held item or luxury Poké Ball room.' },
    ja: { title: 'はじめての装備', desc: '持ち物または高級ボールルームを1つ解放' },
  },
  fashion_3: {
    en: { title: 'Ball Collector', desc: 'Unlock at least 3 held items or Poké Ball rooms.' },
    ja: { title: 'ボールコレクター', desc: '持ち物・高級ボールルームを計3個以上解放' },
  },
  fashion_6: {
    en: { title: 'Dept. Store Regular', desc: 'Unlock at least 6 held items or Poké Ball rooms.' },
    ja: { title: 'デパートの常連', desc: '持ち物・ボールルームを計6個以上解放' },
  },
  fashion_10: {
    en: { title: 'Style Connoisseur', desc: 'Unlock at least 10 held items and Poké Ball rooms.' },
    ja: { title: 'おしゃれコーデ名人', desc: '持ち物・ボールルームを計10個以上解放' },
  },
  fashion_16: {
    en: { title: 'Luxury Collector', desc: 'Unlock at least 16 held items and Poké Ball rooms.' },
    ja: { title: 'ラグジュアリー蒐集家', desc: '持ち物・ボールルームを計16個以上解放' },
  },
  rooms_3: {
    en: { title: 'Capsule Architect', desc: 'Unlock at least 3 distinct Poké Ball room themes.' },
    ja: { title: 'ボール建築家', desc: '異なるボールルームテーマを3種以上解放' },
  },
  rooms_all: {
    en: { title: 'Master Capsule Suite', desc: 'Unlock all luxury Poké Ball room themes.' },
    ja: { title: '全ボールルーム制覇', desc: 'すべての高級ボールルームテーマを解放' },
  },
  skin_1: {
    en: { title: 'Fresh Coat', desc: 'Unlock your 1st Pokémon skin in the shop.' },
    ja: { title: 'きらめく新衣装', desc: 'ショップでポケモン専用スキンを1つ解放' },
  },
  skin_3: {
    en: { title: 'Chroma Showcase', desc: 'Unlock at least 3 Pokémon skins.' },
    ja: { title: 'カラフル衣装展', desc: 'ポケモン専用スキンを3種以上解放' },
  },
  arcade_1: {
    en: { title: 'Arcade Debut', desc: 'Win your 1st handheld mini-game.' },
    ja: { title: 'アーケード初体験', desc: '携帯機ミニゲームで初勝利する' },
  },
  arcade_pro: {
    en: { title: 'Game Corner Pro', desc: 'Win 3 handheld mini-games total.' },
    ja: { title: 'ゲームコーナー達人', desc: 'ミニゲームで累計3勝する' },
  },
  arcade_10: {
    en: { title: 'Golden Arcade King', desc: 'Win 10 handheld mini-games total.' },
    ja: { title: '黄金アーケード王', desc: 'ミニゲームで累計10勝する' },
  },
  arcade_25: {
    en: { title: 'Celadon Arcade Legend', desc: 'Win 25 handheld mini-games total.' },
    ja: { title: 'タマムシ伝説のゲーマー', desc: 'ミニゲームで累計25勝する' },
  },
  catch_score_20: {
    en: { title: 'Berry Catch Ace', desc: 'Score 20+ points in a single Berry Catch game.' },
    ja: { title: 'きのみキャッチ神', desc: 'きのみキャッチで1ゲーム20点以上を獲得' },
  },
  rich_300: {
    en: { title: 'First Nest Egg', desc: 'Hold or earn 300 Poké Coins total.' },
    ja: { title: 'はじめての貯金', desc: 'コインを所持または累計300枚獲得' },
  },
  rich_1000: {
    en: { title: 'Coin Tycoon', desc: 'Hold or earn 1,000 Poké Coins total.' },
    ja: { title: 'コイン長者', desc: 'コインを所持または累計1,000枚獲得' },
  },
  rich_5000: {
    en: { title: 'Celadon Millionaire', desc: 'Hold or earn 5,000 Poké Coins total.' },
    ja: { title: 'タマムシの大富豪', desc: 'コインを所持または累計5,000枚獲得' },
  },
  rich_15000: {
    en: { title: 'Silph Co. Shareholder', desc: 'Hold or earn 15,000 Poké Coins total.' },
    ja: { title: 'シルフカンパニー株主', desc: 'コインを所持または累計15,000枚獲得' },
  },
  full_squad_6: {
    en: { title: 'Full 6-Mon Squad', desc: 'Own at least 6 partner Pokémon at once.' },
    ja: { title: '6体フルパーティ', desc: '同時に6体以上のポケモンを所持する' },
  },
  box_20: {
    en: { title: 'Full Poké Box', desc: 'Hold at least 20 Pokémon in your collection.' },
    ja: { title: '満タンボックス', desc: 'ボックスに同時に20体以上のポケモンを所持' },
  },
  box_50: {
    en: { title: 'Oak’s Ranch Keeper', desc: 'Hold at least 50 Pokémon in your collection.' },
    ja: { title: 'オーキド牧場主', desc: 'ボックスに同時に50体以上のポケモンを所持' },
  },
  multi_squad: {
    en: { title: 'Squad Tactician', desc: 'Create and save at least 4 distinct squad presets.' },
    ja: { title: '戦術編成マスター', desc: '独立した出撃プリセットを4つ以上保存する' },
  },

  // 5. Legend (18)
  iv_a_rank: {
    en: { title: 'Rising Talent A', desc: 'Own any Pokémon with A-rank or higher IVs.' },
    ja: { title: '期待の新星 A', desc: 'Aランク以上の個体値ポケモンを所持する' },
  },
  iv_s_rank: {
    en: { title: 'Chosen Talent S', desc: 'Own any Pokémon with S or SS-rank IVs.' },
    ja: { title: '選ばれし資質 S', desc: 'SまたはSSランクの個体値ポケモンを所持する' },
  },
  iv_s_5: {
    en: { title: 'All-Star IV Roster', desc: 'Own at least 5 S or SS-rank IV Pokémon.' },
    ja: { title: 'オールスター高資質陣', desc: 'SまたはSSランクポケモンを同時に5体以上所持' },
  },
  iv_ss_rank: {
    en: { title: 'Perfect Hexagon SS', desc: 'Own any Pokémon with supreme SS-rank IVs.' },
    ja: { title: '極上六角形 SS', desc: 'SSランクの極上個体値ポケモンを所持する' },
  },
  iv_ss_3: {
    en: { title: 'Divine Bloodline', desc: 'Own at least 3 SS-rank IV Pokémon at once.' },
    ja: { title: '神級血統コレクション', desc: 'SSランクポケモンを同時に3体以上所持する' },
  },
  lab_1: {
    en: { title: 'First Lab Visit', desc: 'Purchase your 1st permanent upgrade in Oak’s Lab.' },
    ja: { title: '研究所へ初訪問', desc: 'オーキド研究所で初めて永続強化を購入' },
  },
  lab_10: {
    en: { title: 'Lab Regular', desc: 'Upgrade permanent Lab stats 10 times total.' },
    ja: { title: '研究所の常連', desc: '研究所で永続強化を累計10回レベルアップ' },
  },
  lab_30: {
    en: { title: 'Leading Scientist', desc: 'Upgrade permanent Lab stats 30 times total.' },
    ja: { title: '先端研究マスター', desc: '研究所で永続強化を累計30回レベルアップ' },
  },
  lab_50: {
    en: { title: 'Seeker of Truth', desc: 'Upgrade permanent Lab stats 50 times total.' },
    ja: { title: '真理の探究者', desc: '研究所で永続強化を累計50回レベルアップ' },
  },
  hero_2: {
    en: { title: 'Duo Trainers', desc: 'Unlock a 2nd playable Trainer hero.' },
    ja: { title: 'ダブル主人公', desc: '2人目の操作トレーナーを解放する' },
  },
  hero_all: {
    en: { title: 'Kanto Heroes United', desc: 'Unlock all 4 heroes: Red, Misty, Brock, and Blue.' },
    ja: { title: 'カントー主人公勢揃い', desc: 'レッド・カスミ・タケシ・グリーン全4名を解放' },
  },
  hero_skill_10: {
    en: { title: 'Hero Awakening', desc: 'Upgrade trainer signature talents 10 levels total.' },
    ja: { title: '主人公覚醒の道', desc: 'トレーナー専用才能を累計Lv.10まで強化' },
  },
  gym_badge_1: {
    en: { title: 'First Gym Badge', desc: 'Earn your 1st Gym Badge.' },
    ja: { title: '最初のジムバッジ', desc: 'ジムバッジを1個獲得する' },
  },
  gym_badge_3: {
    en: { title: 'Halfway Challenger', desc: 'Earn 3 Gym Badges total.' },
    ja: { title: '折り返しの挑戦者', desc: 'ジムバッジを累計3個獲得する' },
  },
  gym_badges_all: {
    en: { title: 'Gym Badge Grand Slam', desc: 'Earn 6 Gym Badges total.' },
    ja: { title: 'ジムバッジ制覇', desc: 'ジムバッジを累計6個獲得する' },
  },
  ach_collector_30: {
    en: { title: 'Medal Hunter', desc: 'Unlock any 30 achievement badges total.' },
    ja: { title: 'メダルハンター', desc: '実績バッジを累計30個解放する' },
  },
  ach_collector_60: {
    en: { title: 'Hall of Fame Regular', desc: 'Unlock any 60 achievement badges total.' },
    ja: { title: '栄誉殿堂の常連', desc: '実績バッジを累計60個解放する' },
  },
  ach_collector_100: {
    en: { title: '100-Crown Legend', desc: 'Unlock any 100 achievement badges total.' },
    ja: { title: '百冠の伝説マスター', desc: '実績バッジを累計100個解放する' },
  },
  alpha_catch_1: {
    en: { title: 'First Alpha Encounter', desc: 'Catch your first giant wild Alpha Pokémon.' },
    ja: { title: 'オヤブン初捕獲', desc: '野生の巨大オヤブンポケモンを初めて捕獲する' },
  },
  alpha_catch_3: {
    en: { title: 'Alpha Tamer Squad', desc: 'Own 3 giant Alpha Pokémon in your Poké Box.' },
    ja: { title: 'オヤブン調教団', desc: 'ボックスにオヤブンポケモンを累計3体所持する' },
  },
  alpha_catch_6: {
    en: { title: 'Hisui Alpha Legion', desc: 'Own 6 giant Alpha Pokémon in your Poké Box.' },
    ja: { title: 'ヒスイ覇者軍団', desc: 'ボックスにオヤブンポケモンを累計6体所持する' },
  },
  awakening_first_run: {
    en: { title: 'Keystone Awakener', desc: 'Permanently awaken any partner via a run Trainer Level-Up card.' },
    ja: { title: 'キーストーン覚醒者', desc: 'レベルアップカードで味方1体を常駐真形態覚醒させる' },
  },
  trinity_resonance_ach: {
    en: { title: 'Trinity Resonance Master', desc: 'Activate Trinity Resonance (Mega + G-Max + Terastal together) in combat.' },
    ja: { title: '時空共鳴マスター', desc: 'バトル中に三位一体共鳴（メガ＋キョダイ＋テラス）を発動する' },
  },
  awakening_lab_master: {
    en: { title: 'Resonance Lab Scholar', desc: 'Reach 8 total levels across the 4 True-Form Lab upgrades.' },
    ja: { title: '真形態研究所の学者', desc: '研究所の真形態系4項目を合計Lv.8まで強化する' },
  },
};

export function trAchievement(lang: AppLang, ach: AchievementMeta): { title: string; description: string } {
  if (lang === 'zh') return { title: ach.title, description: ach.description };
  const entry = ACHIEVEMENT_I18N[ach.id];
  if (!entry) return { title: ach.title, description: ach.description };
  return { title: entry[lang].title, description: entry[lang].desc };
}

export function trCollectorRank(lang: AppLang, overallPct: number): string {
  if (lang === 'zh') {
    return overallPct >= 95
      ? '传说收藏家'
      : overallPct >= 70
        ? '关都大师'
        : overallPct >= 45
          ? '资深图鉴专家'
          : overallPct >= 20
            ? '见习研究员'
            : '新手收藏家';
  }
  if (lang === 'ja') {
    return overallPct >= 95
      ? '伝説のコレクター'
      : overallPct >= 70
        ? 'カントーマスター'
        : overallPct >= 45
          ? '熟練図鑑エキスパート'
          : overallPct >= 20
            ? '見習い研究員'
            : 'ビギナーコレクター';
  }
  return overallPct >= 95
    ? 'Mythic Collector'
    : overallPct >= 70
      ? 'Kanto Master'
      : overallPct >= 45
        ? 'Dex Specialist'
        : overallPct >= 20
          ? 'Lab Apprentice'
          : 'Rookie Collector';
}

const DIFFICULTY_I18N: Record<
  DifficultyId,
  { en: { label: string; desc: string; badgeText: string }; ja: { label: string; desc: string; badgeText: string } }
> = {
  easy: {
    en: {
      label: 'Easy',
      desc: 'Relaxed pace · Enemy HP -48% / ATK -45% / lighter barrages & gentle HP regen',
      badgeText: 'Coins & XP ×0.9',
    },
    ja: {
      label: 'イージー',
      desc: 'ゆったり体験 · 敵HP -48% / 攻撃 -45% / 弾幕控えめ＆自動HP回復',
      badgeText: 'コイン・経験値 ×0.9',
    },
  },
  normal: {
    en: {
      label: 'Normal',
      desc: 'Dynamic balance · Scales wave density & difficulty curve to your squad size & strength',
      badgeText: 'Coins & XP ×1',
    },
    ja: {
      label: 'ノーマル',
      desc: '動的バランス · 仲間の数と実力に合わせて敵の数と難度曲線を自動調整',
      badgeText: 'コイン・経験値 ×1',
    },
  },
  hard: {
    en: {
      label: 'Hard',
      desc: 'Enemy HP +45% / ATK +38% · Denser elite ranged barrages',
      badgeText: 'Coins & XP ×1.75',
    },
    ja: {
      label: 'ハード',
      desc: '敵HP +45% / 攻撃 +38% · 精鋭の遠距離弾幕がさらに熾烈に',
      badgeText: 'コイン・経験値 ×1.75',
    },
  },
  nightmare: {
    en: {
      label: 'Nightmare',
      desc: 'Enemy HP +135% / ATK +95% · Extreme high-pressure trial',
      badgeText: 'Coins & XP ×2.5',
    },
    ja: {
      label: 'ナイトメア',
      desc: '敵HP +135% / 攻撃 +95% · 極限の超高難度試練',
      badgeText: 'コイン・経験値 ×2.5',
    },
  },
};

export function trDifficultyMeta(lang: AppLang, diff: DifficultyMeta): DifficultyMeta {
  if (lang === 'zh') return diff;
  const e = DIFFICULTY_I18N[diff.id];
  if (!e) return diff;
  return { ...diff, ...e[lang] };
}

interface SkinBiEntry {
  name: { en: string; ja: string };
  rarityLabel: { en: string; ja: string };
  desc: { en: string; ja: string };
  lineLabel: { en: string; ja: string };
  seriesTag: { en: string; ja: string };
  highlights?: { en: string[]; ja: string[] };
}

const SKIN_I18N: Record<string, SkinBiEntry> = {
  solar_pharaoh: {
    name: { en: 'Solar Pharaoh', ja: '太陽のファラオ' },
    rarityLabel: { en: 'Mythic Skin', ja: '神話スキン' },
    desc: {
      en: 'Sculpted in lapis lazuli & gold filigree with turquoise wings and radiant solar aura.',
      ja: 'ラピスラズリと金細工、ターコイズの翼を纏い太陽の聖光を放つ神話スキン。',
    },
    lineLabel: { en: 'Charmander evolution line', ja: 'ヒトカゲ進化ライン専用' },
    seriesTag: { en: 'Mythic · Sun Temple', ja: '神話・太陽神殿' },
    highlights: {
      en: [
        'Lapis, gold & turquoise sculpted form',
        'Radiant gilded solar aura',
        'Fits Charmander / Charmeleon / Charizard',
        'Golden flame aura in 3D combat',
      ],
      ja: [
        'ラピス・黄金・ターコイズの装飾ボディ',
        '全身を包む黄金の太陽オーラ',
        'ヒトカゲ／リザード／リザードン全対応',
        '3Dバトルで黄金の炎エフェクト',
      ],
    },
  },
  blue_flame: {
    name: { en: 'Cobalt Spirit', ja: '蒼炎スピリット' },
    rarityLabel: { en: 'Vanguard', ja: 'ヴァンガード' },
    desc: {
      en: 'Wreathed in eternal cobalt phantom flames, leaving deep-sea afterimages.',
      ja: '消えぬ蒼い霊炎を纏い、深いコバルトブルーの残光を残す。',
    },
    lineLabel: { en: 'Gastly · Gengar line', ja: 'ゴース・ゲンガー進化ライン' },
    seriesTag: { en: 'Vanguard · Phantom Flame', ja: 'ヴァンガード・幽炎' },
  },
  magma: {
    name: { en: 'Obsidian Magma', ja: '黒曜マグマ' },
    rarityLabel: { en: 'Vanguard', ja: 'ヴァンガード' },
    desc: {
      en: 'Molten volcanic veins blaze across obsidian fur with fierce intensity.',
      ja: '黒曜石と溶岩模様が体表で脈打つ灼熱スタイル。',
    },
    lineLabel: { en: 'Growlithe · Arcanine line', ja: 'ガーディ・ウインディ進化ライン' },
    seriesTag: { en: 'Vanguard · Molten', ja: 'ヴァンガード・熔火' },
  },
  ice_glaze: {
    name: { en: 'Frost Celadon', ja: '氷裂青磁' },
    rarityLabel: { en: 'Vanguard', ja: 'ヴァンガード' },
    desc: {
      en: 'Song-dynasty crackled celadon fused with polar aurora frost.',
      ja: '氷裂青磁と極光の霜華が織りなす幻想カラー。',
    },
    lineLabel: { en: 'Lapras line', ja: 'ラプラス専用' },
    seriesTag: { en: 'Vanguard · Frost Porcelain', ja: 'ヴァンガード・氷磁' },
  },
  porcelain: {
    name: { en: 'Blue Porcelain', ja: '景徳鎮・青花磁' },
    rarityLabel: { en: 'Vanguard', ja: 'ヴァンガード' },
    desc: {
      en: 'Underglaze cobalt blue and crisp ivory inspired by Jingdezhen porcelain.',
      ja: '白磁に映えるコバルトブルーの青花磁器スタイル。',
    },
    lineLabel: { en: 'Squirtle · Blastoise line', ja: 'ゼニガメ・カメックス進化ライン' },
    seriesTag: { en: 'Vanguard · Porcelain', ja: 'ヴァンガード・青花' },
  },
  sakura: {
    name: { en: 'Sakura Spirit', ja: '花見・桜の精' },
    rarityLabel: { en: 'Celestial', ja: '星辰コレクション' },
    desc: {
      en: 'Eternal spring blossom pink with drifting cherry petals.',
      ja: '永遠の春を思わせる緋桜色と柔らかな花びらの輝き。',
    },
    lineLabel: { en: 'Mew · Fairy/Psychic', ja: 'ミュウ専用' },
    seriesTag: { en: 'Celestial · Hanami', ja: '星辰・花見' },
  },
  dunhuang_gold: {
    name: { en: 'Dunhuang Gold', ja: '敦煌・飛天金' },
    rarityLabel: { en: 'Heritage', ja: '華夏典蔵' },
    desc: {
      en: 'Silk Road crimson-gold mural hues trailing luminous ribbons in battle.',
      ja: 'シルクロード壁画の赤金と陽光が舞う限定カラー。',
    },
    lineLabel: { en: 'Pikachu · Raichu line', ja: 'ピカチュウ・ライチュウ進化ライン' },
    seriesTag: { en: 'Heritage · Silk Road', ja: '華夏典蔵・飛天金' },
  },
  vermilion_palace: {
    name: { en: 'Vermilion Palace', ja: '紫禁朱砂' },
    rarityLabel: { en: 'Heritage', ja: '華夏典蔵' },
    desc: {
      en: 'Imperial vermilion lacquer paired with gilded palace shimmer.',
      ja: '宮廷の朱砂紅と黄金の輝きを宿す雅な限定配色。',
    },
    lineLabel: { en: 'All Eevee evolutions', ja: 'イーブイ一族全対応' },
    seriesTag: { en: 'Heritage · Palace Red', ja: '華夏典蔵・紫禁紅' },
  },
  jade_emerald: {
    name: { en: 'Imperial Jade', ja: '翡翠・江南玉彫' },
    rarityLabel: { en: 'Heritage', ja: '華夏典蔵' },
    desc: {
      en: 'Luminous emerald jade glow inspired by serene misty bamboo gardens.',
      ja: '澄んだ翡翠色と竹林の霊光を映す江南限定配色。',
    },
    lineLabel: { en: 'Bulbasaur · Venusaur line', ja: 'フシギダネ・フシギバナ進化ライン' },
    seriesTag: { en: 'Heritage · Jade', ja: '華夏典蔵・翡翠' },
  },
  ink_wash: {
    name: { en: 'Ink Wash', ja: '水墨丹青' },
    rarityLabel: { en: 'Heritage', ja: '華夏典蔵' },
    desc: {
      en: 'Monochrome rice-paper brush strokes gliding effortlessly through the clouds.',
      ja: '和紙に描かれた水墨画のように雲を駆ける風雅な姿。',
    },
    lineLabel: { en: 'Dratini · Dragonite line', ja: 'ミニリュウ・カイリュー進化ライン' },
    seriesTag: { en: 'Heritage · Ink Wash', ja: '華夏典蔵・水墨' },
  },
  shiny: {
    name: { en: 'Official Shiny ★', ja: '公式色違い ★' },
    rarityLabel: { en: 'All-Dex Rare', ja: '全図鑑レア' },
    desc: {
      en: 'Unlocks official shiny sprites and sparkling aura for every Pokémon!',
      ja: '全ポケモンの公式色違いドット絵と星屑オーラを解放！',
    },
    lineLabel: { en: 'Universal (All Pokémon)', ja: '全ポケモン共通' },
    seriesTag: { en: 'Celestial · Shiny', ja: '星辰・色違い' },
  },
  classic: {
    name: { en: 'Classic', ja: 'クラシック原色' },
    rarityLabel: { en: 'Common', ja: '通常' },
    desc: { en: 'The iconic original Pokémon color palette.', ja: 'おなじみのクラシックカラー。' },
    lineLabel: { en: 'Default for all Pokémon', ja: '全ポケモン標準配色' },
    seriesTag: { en: 'Classic', ja: 'クラシック' },
  },
};

export function trSkinMeta(lang: AppLang, skin: PokemonSkinDef): PokemonSkinDef {
  if (lang === 'zh') return skin;
  const e = SKIN_I18N[skin.id];
  if (!e) return skin;
  return {
    ...skin,
    name: e.name[lang],
    rarityLabel: e.rarityLabel[lang],
    desc: e.desc[lang],
    lineLabel: e.lineLabel[lang],
    seriesTag: e.seriesTag[lang],
    highlights: e.highlights ? e.highlights[lang] : skin.highlights,
  };
}
