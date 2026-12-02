import type { AppLang } from './i18n';
import { trCityName } from './i18nHandheld';
import type { HotelTierId, HotelTierMeta, WorldCityDef, WorldZoneDef } from './worldTour';
import type { LiveWeatherInfo, WeatherKind } from '../utils/weatherSystem';
import type { RoguePhysicalBiomeId } from '../world3d/rogueWorldGen3D';

interface BiPair {
  en: string;
  ja: string;
}

interface CityI18nEntry {
  name: BiPair;
  country: BiPair;
  gymName: BiPair;
  gymBadgeName: BiPair;
  gymTypeLabel: BiPair;
  gymLeaderName: BiPair;
  gymBossTitle: BiPair;
  fieldEffect: BiPair;
  description: BiPair;
  hotelNames: Record<HotelTierId, BiPair>;
}

const WORLD_CITY_I18N: Record<string, CityI18nEntry> = {
  beijing: {
    name: { en: 'Beijing', ja: '北京' },
    country: { en: 'China · North', ja: '中国・華北' },
    gymName: { en: 'Forbidden Rock Gym', ja: '紫禁磐石ジム' },
    gymBadgeName: { en: 'Great Wall Boulder Badge', ja: '長城磐石バッジ' },
    gymTypeLabel: { en: 'Rock / Ground', ja: 'いわ / じめん' },
    gymLeaderName: { en: 'Leader Yuegang', ja: 'ジムリーダー 岳剛' },
    gymBossTitle: { en: 'Forbidden Guardian · Onix', ja: '紫禁の守護者・イワーク' },
    fieldEffect: {
      en: 'Yanshan Sandstorm: Boosts Rock/Ground power; frequent Onix & Rhyhorn spawns.',
      ja: '燕山砂嵐：いわ/じめん威力UP。イワークやサイホーンが多数出現。',
    },
    description: {
      en: 'An ancient capital of crimson walls and mountain foothills where Rock and Ground Pokémon hone their strength.',
      ja: '紅の城壁と山麓が交わる古都。いわ・じめんタイプのポケモンが体を鍛える地。',
    },
    hotelNames: {
      hostel: { en: 'Hutong Hostel', ja: '胡同ホステル' },
      inn: { en: 'Qianmen Poké Inn', ja: '前門ポケモン旅館' },
      grand: { en: 'Forbidden View Grand Hotel', ja: '紫禁ビュー・グランドホテル' },
    },
  },
  shanghai: {
    name: { en: 'Shanghai', ja: '上海' },
    country: { en: 'China · East', ja: '中国・華東' },
    gymName: { en: 'Neon Volt Tower Gym', ja: 'ネオン電塔ジム' },
    gymBadgeName: { en: 'Metro Neon Badge', ja: '魔都ネオンバッジ' },
    gymTypeLabel: { en: 'Electric / Digital', ja: 'でんき / デジタル' },
    gymLeaderName: { en: 'Leader Tingfeng', ja: 'ジムリーダー 霆鋒' },
    gymBossTitle: { en: 'Oriental Volt Core · Electabuzz', ja: '東方雷核・エレブー' },
    fieldEffect: {
      en: 'Neon Overclock: Charged skyline grid; frequent Pikachu, Magnemite & Porygon.',
      ja: 'ネオン超加速：都市電力が共鳴し、ピカチュウ・コイル・ポリゴンが多発。',
    },
    description: {
      en: 'A dazzling coastal metropolis where high-voltage Electric and cyber-digital Pokémon thrive.',
      ja: 'ネオン煌めく東海の大都市。高電圧のでんき・デジタル系ポケモンが集う。',
    },
    hotelNames: {
      hostel: { en: 'Bund Capsule Hostel', ja: '外灘ホステル' },
      inn: { en: 'Lujiazui Poké Inn', ja: '陸家嘴ポケモン宿' },
      grand: { en: 'Skyline Neon 5★ Hotel', ja: '雲上ネオン五つ星ホテル' },
    },
  },
  hangzhou: {
    name: { en: 'Hangzhou', ja: '杭州' },
    country: { en: 'China · Jiangnan', ja: '中国・江南' },
    gymName: { en: 'Misty Lake Gym', ja: '煙雨碧波ジム' },
    gymBadgeName: { en: 'West Lake Ripple Badge', ja: '西湖さざなみバッジ' },
    gymTypeLabel: { en: 'Water / Fairy', ja: 'みず / フェアリー' },
    gymLeaderName: { en: 'Leader Xicheng', ja: 'ジムリーダー 渓澄' },
    gymBossTitle: { en: 'Mist Star Core · Starmie', ja: '煙雨星核・スターミー' },
    fieldEffect: {
      en: 'Jiangnan Drizzle: Enhances Water moves & healing; Staryu and Gyarados abound.',
      ja: '江南の小雨：みず技と回復が強化。湖畔にヒトデマンやギャラドスが集う。',
    },
    description: {
      en: 'A misty lakeside paradise famed for tranquil waters and graceful Water & Fairy Pokémon.',
      ja: '煙雨ただよう江南の水郷。清らかな湖畔はみず・癒し系ポケモンの楽園。',
    },
    hotelNames: {
      hostel: { en: 'Broken Bridge Boat Hostel', ja: '断橋画舫ホステル' },
      inn: { en: 'Lingyin Garden Inn', ja: '霊隠雅居宿' },
      grand: { en: 'West Lake Resort Hotel', ja: '西湖畔リゾートホテル' },
    },
  },
  guangzhou: {
    name: { en: 'Guangzhou', ja: '広州' },
    country: { en: 'China · South', ja: '中国・華南' },
    gymName: { en: 'Lingnan Sunblaze Gym', ja: '嶺南烈陽ジム' },
    gymBadgeName: { en: 'Southern Flame Badge', ja: '南国熾焔バッジ' },
    gymTypeLabel: { en: 'Fire / Fighting', ja: 'ほのお / かくとう' },
    gymLeaderName: { en: 'Leader Yanwu', ja: 'ジムリーダー 炎武' },
    gymBossTitle: { en: 'Lingnan Blaze · Arcanine', ja: '嶺南烈焔・ウインディ' },
    fieldEffect: {
      en: 'Southern Sun: Boosts Fire & Fighting crits; Growlithe, Flareon & Hitmonchan thrive.',
      ja: '南国の晴天：ほのお・かくとう急所UP。ガーディやブースターが多数出現。',
    },
    description: {
      en: 'A vibrant southern hub of trade and martial arts where fiery fighters gather.',
      ja: '活気あふれる嶺南の商都・武術の里。炎と武道の強者が集結する。',
    },
    hotelNames: {
      hostel: { en: 'Arcade Teahouse Hostel', ja: '騎楼茶居ホステル' },
      inn: { en: 'Pearl River Poké Inn', ja: '珠江畔ポケモン宿' },
      grand: { en: 'Canton Tower Sky Hotel', ja: '広州タワー雲景ホテル' },
    },
  },
  shenzhen: {
    name: { en: 'Shenzhen', ja: '深圳' },
    country: { en: 'China · Greater Bay', ja: '中国・粤港澳' },
    gymName: { en: 'Bay Silicon Gym', ja: '湾岸シリコンジム' },
    gymBadgeName: { en: 'Bay Core Badge', ja: '鵬城光核バッジ' },
    gymTypeLabel: { en: 'Psychic / Steel / Electric', ja: 'エスパー / はがね / でんき' },
    gymLeaderName: { en: 'Leader Zhixin', ja: 'ジムリーダー 智芯' },
    gymBossTitle: { en: 'Bay Chip Core · Porygon', ja: '湾芯智核・ポリゴン' },
    fieldEffect: {
      en: 'Tech Sea Breeze: Resonates with chips & psychic waves; frequent Porygon, Abra & Pikachu.',
      ja: '科创海風：チップと超能力波が共鳴。ポリゴン・ケーシィ・ピカチュウが出現。',
    },
    description: {
      en: 'A cyber-innovation bay city where tech parks and mangrove coasts attract Psychic & Electric Pokémon.',
      ja: '南海のサイバー革新都市。テクノロジーパークと海岸にエスパー・でんき系が集う。',
    },
    hotelNames: {
      hostel: { en: 'Huaqiangbei Geek Hostel', ja: '華強北ギークホステル' },
      inn: { en: 'Nanshan Tech Park Inn', ja: '南山科技園宿' },
      grand: { en: 'Shenzhen Bay Cloud Hotel', ja: '深圳湾クラウドホテル' },
    },
  },
  chengdu: {
    name: { en: 'Chengdu', ja: '成都' },
    country: { en: 'China · Southwest', ja: '中国・西南' },
    gymName: { en: 'Cloud Bamboo Gym', ja: '雲海竹林ジム' },
    gymBadgeName: { en: 'Sichuan Bamboo Badge', ja: '蜀山青翠バッジ' },
    gymTypeLabel: { en: 'Grass / Bug / Relaxed', ja: 'くさ / むし / のんびり' },
    gymLeaderName: { en: 'Leader Zhuyun', ja: 'ジムリーダー 竹韻' },
    gymBossTitle: { en: 'Bamboo Sleeper · Snorlax', ja: '竹海の眠り神・カビゴン' },
    fieldEffect: {
      en: 'Bamboo Groves: Occasional berry drops; Snorlax, Bulbasaur, Scyther & Pinsir appear.',
      ja: '巴蜀竹海：木の実が降ることも。カビゴン・フシギダネ・ストライクが出現。',
    },
    description: {
      en: 'A cozy bamboo-shrouded paradise ideal for relaxed training with food-loving Pokémon.',
      ja: 'のんびりした竹海の天府。食いしん坊なポケモンとの修行に最適。',
    },
    hotelNames: {
      hostel: { en: 'Kuanzhai Bamboo Hostel', ja: '寛窄竹院ホステル' },
      inn: { en: 'Qingcheng Mist Inn', ja: '青城山霧の宿' },
      grand: { en: 'Tianfu Bamboo Onsen Hotel', ja: '天府竹海温泉ホテル' },
    },
  },
  harbin: {
    name: { en: 'Harbin', ja: 'ハルビン' },
    country: { en: 'China · Northeast', ja: '中国・東北' },
    gymName: { en: 'Northern Aurora Gym', ja: '北境オーロラジム' },
    gymBadgeName: { en: 'Ice City Frost Badge', ja: '氷城霜華バッジ' },
    gymTypeLabel: { en: 'Ice / Legendary', ja: 'こおり / 伝説' },
    gymLeaderName: { en: 'Leader Shuanghua', ja: 'ジムリーダー 霜華' },
    gymBossTitle: { en: 'Northern Wing · Articuno', ja: '北境聖翼・フリーザー' },
    fieldEffect: {
      en: 'Blizzard Drift: High Ice-type rate; legendary Articuno rumored on snowy nights!',
      ja: '極寒吹雪：こおりタイプが多発。吹雪の夜には伝説のフリーザーが現れる噂！',
    },
    description: {
      en: 'A silver-frosted northern city where aurora light nurtures graceful Ice Pokémon.',
      ja: '銀世界の北国氷城。氷霜とオーロラが優雅なこおりポケモンを育む。',
    },
    hotelNames: {
      hostel: { en: 'Snow Cabin Hostel', ja: '雪屋オンドル宿' },
      inn: { en: 'Central Ave Poké Inn', ja: '中央大街ポケモン宿' },
      grand: { en: 'Ice Castle Grand Hotel', ja: '氷雪城グランドホテル' },
    },
  },
  hongkong: {
    name: { en: 'Hong Kong', ja: '香港' },
    country: { en: 'China · Greater Bay', ja: '中国・粤港澳' },
    gymName: { en: 'Victoria Storm Gym', ja: 'ビクトリア嵐ジム' },
    gymBadgeName: { en: 'Harbor Thunder Badge', ja: '維港雷翼バッジ' },
    gymTypeLabel: { en: 'Flying / Electric / Fossil', ja: 'ひこう / でんき / 化石' },
    gymLeaderName: { en: 'Leader Canglan', ja: 'ジムリーダー 蒼嵐' },
    gymBossTitle: { en: 'Harbor Thunder · Zapdos', ja: '維港雷神・サンダー' },
    fieldEffect: {
      en: 'Harbor Monsoon: Sky & sea elites gather; Aerodactyl, Gyarados & Zapdos sighted!',
      ja: '海湾モンスーン：空海の強者が集結。プテラ・ギャラドス・サンダーが出現！',
    },
    description: {
      en: 'A harbour metropolis framed by peaks and thunderclouds, drawing rare sky and ocean Pokémon.',
      ja: '山と海が交わる国際港湾都市。海風と雷雲が希少な飛行・海洋ポケモンを呼ぶ。',
    },
    hotelNames: {
      hostel: { en: 'TST Capsule Hostel', ja: '尖沙咀カプセル宿' },
      inn: { en: 'Victoria Peak Sea Inn', ja: 'ビクトリアピーク海景宿' },
      grand: { en: 'Victoria Harbor Crown Hotel', ja: 'ビクトリア港クラウンホテル' },
    },
  },
  tokyo: {
    name: { en: 'Tokyo', ja: '東京' },
    country: { en: 'Japan · Kanto', ja: '日本・カントー原型' },
    gymName: { en: 'Indigo Sanctuary', ja: 'カントー石英聖殿' },
    gymBadgeName: { en: 'Indigo Champion Badge', ja: 'セキエイ王者バッジ' },
    gymTypeLabel: { en: 'Kanto Hall · Ultimate', ja: 'カントー殿堂・究極' },
    gymLeaderName: { en: 'Champion Red Shade', ja: 'チャンピオン 赤紅影' },
    gymBossTitle: { en: 'Indigo Legend · Mewtwo', ja: '石英究極伝説・ミュウツー' },
    fieldEffect: {
      en: 'Kanto Sanctuary: Kanto aces & legendary Pokémon converge; face the ultimate Mewtwo!',
      ja: 'カントー聖地：カントー屈指のエースと伝説が集結。究極のミュウツーに挑め！',
    },
    description: {
      en: 'The real-world inspiration for Kanto! Home to elite Trainers, legendary birds, and Mewtwo.',
      ja: 'カントー地方の現実原型！最強トレーナー、三鳥、そしてミュウツーが集う究極殿堂。',
    },
    hotelNames: {
      hostel: { en: 'Asakusa Pixel Capsule', ja: '浅草ピクセルカプセル' },
      inn: { en: 'Shinjuku Poké Center Inn', ja: '新宿ポケモンセンター宿' },
      grand: { en: 'Celadon Indigo Grand Hotel', ja: 'タマムシ石英グランドホテル' },
    },
  },
  kyoto: {
    name: { en: 'Kyoto', ja: '京都' },
    country: { en: 'Japan · Kansai / Johto', ja: '日本・関西/ジョウト原型' },
    gymName: { en: 'Ecruteak Ho-Oh Shrine', ja: 'エンジュ鳳王古殿' },
    gymBadgeName: { en: 'Bell Tower Badge', ja: 'スズの古都バッジ' },
    gymTypeLabel: { en: 'Ghost / Legendary / Fire', ja: 'ゴースト / 伝説 / ほのお' },
    gymLeaderName: { en: 'Leader Morty', ja: 'ジムリーダー マツバ' },
    gymBossTitle: { en: 'Rainbow Wing · Ho-Oh', ja: '虹色聖翼・ホウオウ' },
    fieldEffect: {
      en: 'Ancient Temple: Sakura & spirit energy resonate; Ho-Oh is said to roost atop the Bell Tower!',
      ja: '千年古刹：桜吹雪と霊脈が共鳴。スズの塔頂に伝説のホウオウが棲むという！',
    },
    description: {
      en: 'The ancient capital inspiring Ecruteak City, home to vermilion shrines, Ghost types, and Ho-Oh.',
      ja: 'ジョウト・エンジュの原型古都。朱色の鳥居と古刹にゴースト系やホウオウが棲む。',
    },
    hotelNames: {
      hostel: { en: 'Gion Machiya Hostel', ja: '祇園町屋ホステル' },
      inn: { en: 'Kiyomizu Poké Inn', ja: '清水坂ポケモン宿' },
      grand: { en: 'Arashiyama Sakura Onsen', ja: '嵐山桜庭温泉ホテル' },
    },
  },
  osaka: {
    name: { en: 'Osaka', ja: '大阪' },
    country: { en: 'Japan · Kansai', ja: '日本・関西商都' },
    gymName: { en: 'Tsutenkaku Blaze Gym', ja: '通天閣雷炎ジム' },
    gymBadgeName: { en: 'Naniwa Inferno Badge', ja: '浪速爆炎バッジ' },
    gymTypeLabel: { en: 'Electric / Fighting / Fire', ja: 'でんき / かくとう / ほのお' },
    gymLeaderName: { en: 'Leader Retsudo', ja: 'ジムリーダー 烈堂' },
    gymBossTitle: { en: 'Naniwa Striker · Hitmonlee', ja: '浪速拳聖・サワムラー' },
    fieldEffect: {
      en: 'Dotonbori Fever: Attack speed & crit UP; Meowth, Electabuzz & martial masters gather!',
      ja: '道頓堀フィーバー：攻撃速度＆急所UP！ニャースやエレブー、格闘家が集結！',
    },
    description: {
      en: 'A sleepless Kansai neon hub where spirited Fighting, Electric, and Fire Pokémon spar.',
      ja: '熱気とネオンが交わる関西の不夜城。豪快な格闘・電気・炎ポケモンが腕を競う。',
    },
    hotelNames: {
      hostel: { en: 'Namba Capsule Hostel', ja: '難波カプセル宿' },
      inn: { en: 'Umeda Business Poké Inn', ja: '梅田ビジネスポケモン宿' },
      grand: { en: 'Osaka Castle View Hotel', ja: '大阪城天守ビューホテル' },
    },
  },
  sapporo: {
    name: { en: 'Sapporo', ja: '札幌' },
    country: { en: 'Japan · Hokkaido / Sinnoh', ja: '日本・北海道/シンオウ原型' },
    gymName: { en: 'Snowpeak Cryo Gym', ja: '雪峰極寒ジム' },
    gymBadgeName: { en: 'Northern Crystal Badge', ja: '北国氷晶バッジ' },
    gymTypeLabel: { en: 'Ice / Water / Dragon', ja: 'こおり / みず / ドラゴン' },
    gymLeaderName: { en: 'Leader Suzuna', ja: 'ジムリーダー スズナ' },
    gymBossTitle: { en: 'Northern Sea · Lapras', ja: '北海霜翼・ラプラス' },
    fieldEffect: {
      en: 'Hokkaido Powder: Wider Ice AoE; Lapras, Jynx & Articuno roam snowy lakes!',
      ja: '北海道パウダースノー：こおり範囲拡大。雪原の湖にラプラスやフリーザーが出現！',
    },
    description: {
      en: 'The snowy northern inspiration for Sinnoh, nurturing serene and mighty Ice-type Pokémon.',
      ja: 'シンオウの原型となった雪国の都。粉雪と温泉海岸が気高いこおりポケモンを育む。',
    },
    hotelNames: {
      hostel: { en: 'Susukino Snow Hostel', ja: '薄野雪屋ホステル' },
      inn: { en: 'Odori Park Poké Inn', ja: '大通公園ポケモン宿' },
      grand: { en: 'Otaru Snow Onsen Hotel', ja: '小樽雪景温泉ホテル' },
    },
  },
  fukuoka: {
    name: { en: 'Fukuoka', ja: '福岡' },
    country: { en: 'Japan · Kyushu / Hoenn', ja: '日本・九州/ホウエン原型' },
    gymName: { en: 'Hakata Caldera Gym', ja: '博多火山岩ジム' },
    gymBadgeName: { en: 'Kyushu Magma Badge', ja: '九州熾岩バッジ' },
    gymTypeLabel: { en: 'Fire / Rock / Fossil', ja: 'ほのお / いわ / 化石' },
    gymLeaderName: { en: 'Leader Flannery Shade', ja: 'ジムリーダー アスナ影' },
    gymBossTitle: { en: 'Aso Magma Core · Magmar', ja: '阿蘇熾核・ブーバー' },
    fieldEffect: {
      en: 'Kyushu Geothermal: Volcanic spring surges; Magmar, Aerodactyl & Dratini appear!',
      ja: '九州地熱：火山温泉エネルギーが湧く。ブーバー・プテラ・ミニリュウが出現！',
    },
    description: {
      en: 'Gateway to Kyushu and inspiration for Hoenn, brimming with hot springs and ancient fossils.',
      ja: 'ホウエンの原型・九州の玄関口。活火山温泉と玄界灘に灼熱と太古の化石が集う。',
    },
    hotelNames: {
      hostel: { en: 'Nakasu Yatai Hostel', ja: '中洲屋台ホステル' },
      inn: { en: 'Tenjin Breeze Poké Inn', ja: '天神海風ポケモン宿' },
      grand: { en: 'Hakata Bay Onsen Resort', ja: '博多湾温泉リゾート' },
    },
  },
  okinawa: {
    name: { en: 'Okinawa', ja: '沖縄' },
    country: { en: 'Japan · Ryukyu Islands', ja: '日本・琉球諸島' },
    gymName: { en: 'Ryukyu Coral Sea Gym', ja: '琉球サンゴ碧海ジム' },
    gymBadgeName: { en: 'Coral Sea Badge', ja: '碧海サンゴバッジ' },
    gymTypeLabel: { en: 'Water / Dragon / Fairy', ja: 'みず / ドラゴン / フェアリー' },
    gymLeaderName: { en: 'Leader Canghai', ja: 'ジムリーダー 滄海' },
    gymBossTitle: { en: 'Ryukyu Sea Dragon · Dragonite', ja: '琉球海龍・カイリュー' },
    fieldEffect: {
      en: 'Coral Tide: Water & Dragon speed UP; Vaporeon, Starmie & Dratini swim these reefs!',
      ja: 'サンゴの潮流：みず・ドラゴン速度UP。シャワーズ・スターミー・ミニリュウが出現！',
    },
    description: {
      en: 'Turquoise coral islands warmed by the Kuroshio Current, welcoming Water & Dragon Pokémon.',
      ja: '碧い海とサンゴ礁の南国諸島。暖かな黒潮がみず・ドラゴンポケモンを惹きつける。',
    },
    hotelNames: {
      hostel: { en: 'Kokusai St. Breeze Hostel', ja: '国際通り海風宿' },
      inn: { en: 'Churaumi Coral Inn', ja: '美ら海サンゴ宿' },
      grand: { en: 'Ryukyu Azure Resort', ja: '琉球アズールリゾート' },
    },
  },
};

export function trWorldCity(lang: AppLang, city: WorldCityDef): WorldCityDef {
  if (lang === 'zh') return city;
  const e = WORLD_CITY_I18N[city.id];
  if (!e) return city;
  return {
    ...city,
    name: e.name[lang],
    country: e.country[lang],
    gymName: e.gymName[lang],
    gymBadgeName: e.gymBadgeName[lang],
    gymTypeLabel: e.gymTypeLabel[lang],
    gymLeaderName: e.gymLeaderName[lang],
    gymBossTitle: e.gymBossTitle[lang],
    fieldEffect: e.fieldEffect[lang],
    description: e.description[lang],
    hotelNames: {
      hostel: e.hotelNames.hostel[lang],
      inn: e.hotelNames.inn[lang],
      grand: e.hotelNames.grand[lang],
    },
  };
}

interface ZoneI18nEntry {
  name: BiPair;
  subtitle: BiPair;
  seasonTag: BiPair;
  teaserText: BiPair;
  anomaly?: {
    alertTag: BiPair;
    title: BiPair;
    weatherLabel: BiPair;
    travelBlockReason: BiPair;
    blockedTransports: { en: string[]; ja: string[] };
  };
}

const WORLD_ZONE_I18N: Record<string, ZoneI18nEntry> = {
  east_asia: {
    name: { en: 'East Asia · City Tour Ring', ja: '東アジア・都市ツアー圏' },
    subtitle: { en: 'Season 1 Open · 14 Landmark Gyms', ja: 'シーズン1開放中・14都市ジム' },
    seasonTag: { en: 'S1 Open', ja: 'S1 開放中' },
    teaserText: {
      en: '14 landmark city gyms open with direct flights, high-speed rail, and home ownership!',
      ja: '14のランドマーク都市ジムが開放！直行便・高速鉄道・マイホーム定住に対応！',
    },
  },
  southeast_asia: {
    name: { en: 'Emerald Rainforest Isles', ja: '翡翠レインフォレスト諸島' },
    subtitle: { en: 'Super Cyclone Active', ja: 'スーパーサイクロン停滞中' },
    seasonTag: { en: 'Cyclone Lock', ja: 'サイクロン封鎖' },
    teaserText: {
      en: 'Lush rainforests and coral archipelagos teeming with Grass, Poison, and Bug Pokémon.',
      ja: '熱帯雨林とサンゴ礁が広がり、くさ・どく・むしポケモンが生息する諸島。',
    },
    anomaly: {
      alertTag: { en: 'Red Weather Alert', ja: '赤色気象警報' },
      title: { en: 'Super Tropical Cyclone "Emerald Eye"', ja: '超大型熱帯サイクロン「翡翠の目」' },
      weatherLabel: { en: 'Super Cyclone · Torrential Gales', ja: '超大型サイクロン・暴風雨' },
      travelBlockReason: {
        en: 'An ancient storm sovereign beneath the Emerald Trench was disturbed by deep-sea probes, locking the archipelago under a relentless cyclone.',
        ja: '深海探査が翡翠海溝の古代嵐の主を目覚めさせ、諸島上空を猛烈なサイクロンが覆い航空・鉄道が全線運休中。',
      },
      blockedTransports: {
        en: ['✈ Flights Grounded', '🚄 Rail Suspended'],
        ja: ['✈ 航空便欠航', '🚄 鉄道運休'],
      },
    },
  },
  south_asia: {
    name: { en: 'Monsoon River Basin', ja: 'モンスーン大河盆地' },
    subtitle: { en: 'Extreme Monsoon Deluge', ja: '特大モンスーン豪雨中' },
    seasonTag: { en: 'Monsoon Lock', ja: 'モンスーン封鎖' },
    teaserText: {
      en: 'Misty valleys beneath towering snow peaks, home to Fighting and Water Pokémon.',
      ja: '雪山麓の潤い豊かな大河とジャングル。かくとう・みずポケモンが集う。',
    },
    anomaly: {
      alertTag: { en: 'Extreme Rain Alert', ja: '特別豪雨警報' },
      title: { en: 'Extreme Monsoon Storm Front', ja: '特大モンスーン雷雨帯' },
      weatherLabel: { en: 'Extreme Monsoon · Heavy Lightning', ja: '特大モンスーン・落雷多発' },
      travelBlockReason: {
        en: 'An ancient mountain ruin seal loosened during the rains, agitating a skyward entity and flooding runways and riverside rails.',
        ja: '雪山麓の古遺跡の封印が緩み雲海の存在が暴走。連日の豪雨と落雷で空港と沿河鉄道が全面封鎖。',
      },
      blockedTransports: {
        en: ['✈ Airports Closed', '🚄 River Rail Halted'],
        ja: ['✈ 空港閉鎖', '🚄 沿河鉄道運休'],
      },
    },
  },
  northwest_plateau: {
    name: { en: 'Kunlun Peaks & Gobi Desert', ja: '崑崙雪嶺＆ゴビ砂漠' },
    subtitle: { en: 'Legendary Clash in Progress', ja: '伝説の激戦発生中' },
    seasonTag: { en: 'Blizzard Clash', ja: '雪砂激戦' },
    teaserText: {
      en: 'High snow peaks meet vast steppes and deserts—a sanctuary for rare Dragon and Ground Pokémon.',
      ja: '雪山・大砂漠・高原草原が交わる秘境。希少なドラゴン・じめん系が生息。',
    },
    anomaly: {
      alertTag: { en: 'Plateau Closure', ja: '高原封鎖警報' },
      title: { en: 'Epic Clash: Ting-Lu vs. Drampa', ja: '伝説激突：ディンルー VS ジジーロン' },
      weatherLabel: { en: 'Plateau Blizzard · Gobi Sandstorm', ja: '高原吹雪・大漠砂嵐' },
      travelBlockReason: {
        en: 'Underground tremors woke Ting-Lu, sparking a fierce clash with Drampa across the rift valleys and shutting down plateau flights and railways.',
        ja: '地下探査波で目覚めたディンルーとジジーロンが高原裂谷で激突。吹雪と砂嵐で航路・鉄道が遮断中。',
      },
      blockedTransports: {
        en: ['✈ Plateau Flights Halted', '🚄 West Rail Cut'],
        ja: ['✈ 高原航路欠航', '🚄 西行鉄道遮断'],
      },
    },
  },
  middle_east: {
    name: { en: 'Crimson Dune Oasis', ja: '紅砂オアシス高原' },
    subtitle: { en: 'Massive Red Sandstorm', ja: '特大紅砂嵐発生中' },
    seasonTag: { en: 'Sandstorm Lock', ja: '砂嵐封鎖' },
    teaserText: {
      en: 'Golden dunes, hidden oases, and mineral canyons favored by Ground and Fire Pokémon.',
      ja: '黄金の砂海とオアシス、鉱石峡谷が広がるじめん・ほのお系の楽園。',
    },
    anomaly: {
      alertTag: { en: 'Sandstorm Alert', ja: '砂嵐警報' },
      title: { en: 'Colossal Red Sandstorm', ja: '特大砂塵嵐「紅砂怒濤」' },
      weatherLabel: { en: 'Crimson Sandstorm · Zero Visibility', ja: '特大紅砂嵐・視界ゼロ' },
      travelBlockReason: {
        en: 'A forbidden energy experiment enraged an ancient desert colossus, raising towering walls of red sand across all airways and desert tracks.',
        ja: '砂漠奥地の禁忌実験が古代砂嵐巨獣を怒らせ、巨大な紅の砂壁が航空と鉄道を全面停止中。',
      },
      blockedTransports: {
        en: ['✈ No-Fly Sandstorm', '🚄 Desert Rail Cut'],
        ja: ['✈ 砂嵐飛行禁止', '🚄 砂漠鉄道遮断'],
      },
    },
  },
  africa_sahara: {
    name: { en: 'Sahara Heatwave Dunes', ja: 'サハラ熱波大砂漠' },
    subtitle: { en: 'Legendary Heatwave Clash', ja: '伝説激戦・熱風砂嵐' },
    seasonTag: { en: 'Solar Clash', ja: '烈日激戦' },
    teaserText: {
      en: 'Endless golden sands and scorched mesas inhabited by rare Fire and Ground Pokémon.',
      ja: '果てしない黄金の大砂漠と灼熱の岩柱。希少なほのお・じめん系が棲む。',
    },
    anomaly: {
      alertTag: { en: 'Heatwave No-Fly', ja: '熱風飛行禁止区' },
      title: { en: 'Epic Clash: Ho-Oh vs. Chi-Yu', ja: '伝説激突：ホウオウ VS イーユイ' },
      weatherLabel: { en: 'Scorching Foehn · Heatwave Sandstorm', ja: '烈日フェーン・高温砂嵐' },
      travelBlockReason: {
        en: 'An ancient resonance awakened a rampaging Chi-Yu, drawing Ho-Oh into a blazing aerial standoff above the dunes.',
        ja: '古代共鳴で暴走したイーユイとホウオウが砂漠上空で対峙。灼熱の熱風と砂ドームで進入不能。',
      },
      blockedTransports: {
        en: ['✈ Heatwave No-Fly', '🚄 Desert Express Halted'],
        ja: ['✈ 熱波飛行禁止', '🚄 砂海急行運休'],
      },
    },
  },
  africa_savanna: {
    name: { en: 'Equatorial Rift Savanna', ja: '赤道大地溝帯サバンナ' },
    subtitle: { en: 'Supercell Thunderstorms', ja: '超巨大雷雨帯猛威中' },
    seasonTag: { en: 'Storm Lock', ja: '雷嵐封鎖' },
    teaserText: {
      en: 'Vast baobab savannas and rift lakes bursting with wild vitality.',
      ja: '広大なバオバブ草原と大地溝帯の湖沼。野性味あふれる生命の宝庫。',
    },
    anomaly: {
      alertTag: { en: 'Severe Storm Alert', ja: '強対流警報' },
      title: { en: 'Equatorial Rift Supercell', ja: '赤道超巨大雷雨帯' },
      weatherLabel: { en: 'Severe Thunderstorms · Dense Lightning', ja: '赤道強雷嵐・連続落雷' },
      travelBlockReason: {
        en: 'An unknown amplifier deep in the rift sent a thunder-ruling legend into a frenzy, grounding nearby airports and savanna rail lines.',
        ja: '大地溝帯の謎の増幅器が雷雲の伝説ポケモンを暴走させ、空港と草原鉄道が全面運休中。',
      },
      blockedTransports: {
        en: ['✈ Flights Suspended', '🚄 Savanna Rail Closed'],
        ja: ['✈ 航空便停止', '🚄 草原鉄道閉鎖'],
      },
    },
  },
  europe: {
    name: { en: 'Clockwork Castle Belt', ja: '古城機械都市帯' },
    subtitle: { en: 'Electromagnetic Clash', ja: '電磁嵐・伝説激戦中' },
    seasonTag: { en: 'EMP Clash', ja: '電磁激戦' },
    teaserText: {
      en: 'Historic clocktowers, fairy salons, and alpine peaks woven into timeless cities.',
      ja: '時計塔・フェアリーサロン・アルプス雪峰が織りなす古都都市帯。',
    },
    anomaly: {
      alertTag: { en: 'High-Energy No-Fly', ja: '高エネ飛行禁止区' },
      title: { en: 'Epic Clash: Mewtwo vs. Zapdos', ja: '伝説激突：ミュウツー VS サンダー' },
      weatherLabel: { en: 'High-Altitude EMP Storm · Turbulence', ja: '高空電磁雷嵐・強乱気流' },
      travelBlockReason: {
        en: 'Following a secret lab incident, Mewtwo clashed with Zapdos inside a storm cell, scrambling aviation radar and cutting electric rail power.',
        ja: '秘密研究所の事故警報後、ミュウツーとサンダーが雷雲中で激突。電磁嵐でレーダー故障・鉄道停電中。',
      },
      blockedTransports: {
        en: ['✈ Radar Outage No-Fly', '🚄 Electric Rail Down'],
        ja: ['✈ レーダー障害欠航', '🚄 電化鉄道停電'],
      },
    },
  },
  nordic: {
    name: { en: 'Nordic Aurora Fjords', ja: '北欧オーロラフィヨルド' },
    subtitle: { en: 'Geomagnetic Blizzard', ja: 'オーロラ磁気嵐・吹雪' },
    seasonTag: { en: 'Aurora Lock', ja: 'オーロラ吹雪' },
    teaserText: {
      en: 'Deep fjords, snowy pines, and shimmering auroras across the northern frontier.',
      ja: '深いフィヨルド、針葉樹の雪林、煌めくオーロラが交わる北方の秘境。',
    },
    anomaly: {
      alertTag: { en: 'Geomagnetic Alert', ja: '磁気嵐吹雪警報' },
      title: { en: 'Aurora Geomagnetic Blizzard', ja: 'オーロラ磁気嵐＆吹雪' },
      weatherLabel: { en: 'Geomagnetic Aurora · Blizzard', ja: '強地磁気オーロラ・暴風雪' },
      travelBlockReason: {
        en: 'Anomalous high-latitude pulses agitated a legendary spirit of the aurora, jamming comms and blanketing snow railways.',
        ja: '高緯度観測所の異常パルスがオーロラの伝説存在を刺激し、通信障害と吹雪で航路・雪国鉄道が封鎖。',
      },
      blockedTransports: {
        en: ['✈ Geomagnetic No-Fly', '🚄 Snow Rail Closed'],
        ja: ['✈ 磁気嵐欠航', '🚄 雪国鉄道封鎖'],
      },
    },
  },
  siberia: {
    name: { en: 'Siberian Permafrost', ja: 'シベリア永久凍土' },
    subtitle: { en: 'Absolute-Zero Clash', ja: '絶対零度吹雪激戦中' },
    seasonTag: { en: 'Cryo Clash', ja: '極寒激戦' },
    teaserText: {
      en: 'Endless taiga forests and frozen lakes inhabited by hardy Ice Pokémon.',
      ja: '果てしないタイガと氷結湖が広がる、耐寒こおりポケモンの生息地。',
    },
    anomaly: {
      alertTag: { en: 'Cryo Exclusion Zone', ja: '極寒立入禁止区' },
      title: { en: 'Epic Clash: Chien-Pao vs. Articuno', ja: '伝説激突：パオジアン VS フリーザー' },
      weatherLabel: { en: 'Polar Vortex · Absolute-Zero Blizzard', ja: '極地渦・絶対零度吹雪' },
      travelBlockReason: {
        en: 'A disturbed permafrost ice core woke Chien-Pao, sparking an absolute-zero clash with Articuno that froze runways and transcontinental tracks.',
        ja: '永久凍土の異変氷核が目覚めさせたパオジアンとフリーザーが激突。滑走路と大陸横断鉄道が氷結。',
      },
      blockedTransports: {
        en: ['✈ Cryo Grounding', '🚄 Rail Switches Frozen'],
        ja: ['✈ 極寒欠航', '🚄 大陸鉄道凍結'],
      },
    },
  },
  greenland: {
    name: { en: 'Greenland Ice Sheet', ja: 'グリーンランド氷床' },
    subtitle: { en: 'Twin Birds Fire & Ice Storm', ja: '双聖鳥・氷炎嵐発生中' },
    seasonTag: { en: 'Fire & Ice Clash', ja: '氷炎激戦' },
    teaserText: {
      en: 'Ancient glaciers and iceberg fjords—proving ground of the twin legendary birds.',
      ja: '万年氷床と氷山湾が広がる極地。氷と炎の双聖鳥の試練場。',
    },
    anomaly: {
      alertTag: { en: 'Polar Lockout', ja: '極地封鎖' },
      title: { en: 'Twin Birds Clash: Articuno vs. Moltres', ja: '双聖鳥激突：フリーザー VS ファイヤー' },
      weatherLabel: { en: 'Fire-Ice Gale · Volcanic Ash Blizzard', ja: '氷炎交錯嵐・火山灰吹雪' },
      travelBlockReason: {
        en: 'A mysterious high-energy signal roused Articuno and Moltres into a fierce sky battle of ash and snow, halting polar flights and icebreakers.',
        ja: '謎の高エネ信号でフリーザーとファイヤーが氷床上で激突。火山灰と吹雪で極地便・砕氷船が全面停航。',
      },
      blockedTransports: {
        en: ['✈ Turbulence No-Fly', '🚢 Polar Ports Closed'],
        ja: ['✈ 乱気流欠航', '🚢 極地港湾閉鎖'],
      },
    },
  },
  north_america: {
    name: { en: 'Skyscraper Canyon Belt', ja: '摩天峡谷都市帯' },
    subtitle: { en: 'Supercell Storm Lockout', ja: '超巨大雷雨帯封鎖中' },
    seasonTag: { en: 'Storm Lock', ja: '雷嵐封鎖' },
    teaserText: {
      en: 'Towering skylines, ancient fossil canyons, and sweeping wild prairies.',
      ja: '摩天楼都市、太古の化石峡谷、広大な荒野草原が広がる大陸。',
    },
    anomaly: {
      alertTag: { en: 'Severe Storm Control', ja: '強雷嵐規制' },
      title: { en: 'Mega Supercell "Thunder Rift"', ja: '特大スーパーセル「雷鳴裂谷」' },
      weatherLabel: { en: 'Supercell Storm · Severe Wind Shear', ja: 'スーパーセル雷嵐・強ウインドシア' },
      travelBlockReason: {
        en: 'An unsanctioned canyon experiment provoked a colossal storm-winged entity, halting transoceanic flights and mainline trains.',
        ja: '峡谷の無許可実験が古代嵐翼を怒らせ、大陸横断の雷雨帯で越洋便と幹線列車が運休中。',
      },
      blockedTransports: {
        en: ['✈ Transoceanic Halted', '🚄 Mainline Rail Closed'],
        ja: ['✈ 越洋航路欠航', '🚄 幹線鉄道閉鎖'],
      },
    },
  },
  south_america: {
    name: { en: 'Amazon Emerald Basin', ja: 'アマゾン翡翠流域' },
    subtitle: { en: 'Mythical Jungle Clash', ja: '秘境激戦・熱帯雷雨' },
    seasonTag: { en: 'Jungle Clash', ja: '秘境激戦' },
    teaserText: {
      en: 'Emerald river networks and cloud-draped peaks where a mythical Pokémon was once sighted.',
      ja: '翠の雨林と雲霧山脈が交わる流域。幻のポケモンが目撃された秘境。',
    },
    anomaly: {
      alertTag: { en: 'Mist Storm No-Fly', ja: '秘境雷雨飛行禁止' },
      title: { en: 'Epic Clash: Mew vs. Wo-Chien', ja: '伝説激突：ミュウ VS チオンジェン' },
      weatherLabel: { en: 'Tropical Storm · Mirage Mist', ja: '熱帯強雷雨・幻影霧' },
      travelBlockReason: {
        en: 'A sudden ecological surge drove Wo-Chien berserk; Mew emerged amid storm clouds and illusory mist, sealing regional airspace and rails.',
        ja: '雨林奥地の異変で暴走したチオンジェンにミュウが応戦。強雷雨と幻影霧で空路・林区鉄道が閉鎖中。',
      },
      blockedTransports: {
        en: ['✈ Mirage Storm No-Fly', '🚄 Jungle Rail Halted'],
        ja: ['✈ 霧雷雨欠航', '🚄 林区鉄道運休'],
      },
    },
  },
  oceania: {
    name: { en: 'Coral Bay Archipelago', ja: 'サンゴ湾諸島' },
    subtitle: { en: 'Twin Ocean Cyclones', ja: '双核海洋サイクロン' },
    seasonTag: { en: 'Cyclone Waves', ja: '巨波サイクロン' },
    teaserText: {
      en: 'Turquoise reefs, white sands, and red outback hosting unique southern ecosystems.',
      ja: '碧海白砂と赤土草原が連なる、南半球ならではのポケモン生態圏。',
    },
    anomaly: {
      alertTag: { en: 'Marine Storm Alert', ja: '海洋嵐警報' },
      title: { en: 'Twin South Pacific Cyclones', ja: '南太平洋双核サイクロン' },
      weatherLabel: { en: 'Southern Ocean Cyclone · 10m Swells', ja: '南半球海洋サイクロン・大波強風' },
      travelBlockReason: {
        en: 'After an offshore rig recorded anomalous sonar pings, an enraged deep-sea leviathan whipped up twin cyclones and towering swells.',
        ja: '深海掘削基地の異常ソナー記録直後に深海巨獣が激怒。双核サイクロンと高波で空路・フェリー全便運休。',
      },
      blockedTransports: {
        en: ['✈ Ocean Flights Halted', '🚢 Ferries Suspended'],
        ja: ['✈ 越洋便欠航', '🚢 遠洋フェリー欠航'],
      },
    },
  },
  pacific_ocean: {
    name: { en: 'Pacific Storm Belt', ja: '太平洋遠洋嵐帯' },
    subtitle: { en: 'Deep-Sea Swell Lockout', ja: '遠洋高波・低気圧封鎖' },
    seasonTag: { en: 'Ocean Lock', ja: '遠洋封航' },
    teaserText: {
      en: 'Vast open waters and volcanic atolls patrolled by Water and Dragon titans.',
      ja: '果てしない大海原と火山環礁。みず・ドラゴン系の巨獣が回遊する海域。',
    },
    anomaly: {
      alertTag: { en: 'Ocean Closure Alert', ja: '遠洋封航警報' },
      title: { en: 'Trans-Pacific Storm & Mega Swells', ja: '太平洋横断嵐帯＆大うねり' },
      weatherLabel: { en: 'Oceanic Low Pressure · 12m Swells', ja: '遠洋低気圧群・12m大うねり' },
      travelBlockReason: {
        en: 'Ocean buoys recorded a low-frequency roar from the abyssal trench as a slumbering sea sovereign severed trans-Pacific routes.',
        ja: '深海海溝からの低周波咆哮とともに深海の主が激昂し、太平洋横断航路・海運が全面遮断。',
      },
      blockedTransports: {
        en: ['✈ Trans-Pacific Halted', '🚢 Sea Lanes Closed'],
        ja: ['✈ 越洋航路欠航', '🚢 遠洋航路封鎖'],
      },
    },
  },
  atlantic_ocean: {
    name: { en: 'Atlantic Mist Swells', ja: '大西洋濃霧荒波' },
    subtitle: { en: 'Bermuda Vortex & Dense Fog', ja: 'バミューダ渦・濃霧中' },
    seasonTag: { en: 'Ocean Lock', ja: '大洋封航' },
    teaserText: {
      en: 'Deep Atlantic currents and sunken trenches haunted by mysterious Water Pokémon.',
      ja: '深い大西洋海流と沈没船海溝。謎めいたみずポケモンが濃霧に現れる。',
    },
    anomaly: {
      alertTag: { en: 'Maritime Exclusion', ja: '海域航行禁止' },
      title: { en: 'Atlantic Deep Fog & Storm Vortex', ja: '大西洋深海濃霧＆嵐渦' },
      weatherLabel: { en: 'Ocean Storm Belt · Dense Fog', ja: '大洋嵐帯・濃霧雷雨' },
      travelBlockReason: {
        en: 'After an anonymous research vessel vanished, an eerie vortex and thick sea fog closed all Atlantic crossings.',
        ja: '調査船失踪後、大西洋中央に異様な渦と濃霧が発生。すべての航空機・客船の進入が禁止中。',
      },
      blockedTransports: {
        en: ['✈ Trans-Atlantic Halted', '🚢 Liners Suspended'],
        ja: ['✈ 大西洋便欠航', '🚢 遠洋客船運休'],
      },
    },
  },
  indian_ocean: {
    name: { en: 'Indian Ocean Monsoon Swells', ja: 'インド洋モンスーン荒波' },
    subtitle: { en: 'Tropical Ocean Squalls', ja: '熱帯洋上嵐うねり中' },
    seasonTag: { en: 'Ocean Lock', ja: '洋面封航' },
    teaserText: {
      en: 'Warm monsoon currents and sprawling tropical coral reefs.',
      ja: '暖かなモンスーン海流とサンゴ礁が広がる熱帯の大洋。',
    },
    anomaly: {
      alertTag: { en: 'Sea Storm Alert', ja: '海面嵐警報' },
      title: { en: 'Indian Ocean Monsoon Surge', ja: 'インド洋モンスーン怒濤' },
      weatherLabel: { en: 'Tropical Sea Gales · Storm Surge', ja: '熱帯洋上強風・高潮' },
      travelBlockReason: {
        en: 'Energy pulses from sunken ruins unsettled deep-sea leviathans, triggering squall lines that forced all planes and ships to detour.',
        ja: '海底古遺跡の異常波動が深海巨獣を刺激し、連続スコールで全航空・船舶が迂回中。',
      },
      blockedTransports: {
        en: ['✈ Sea Flights Halted', '🚢 Ocean Closed'],
        ja: ['✈ 跨海便欠航', '🚢 インド洋封鎖'],
      },
    },
  },
  antarctica: {
    name: { en: 'Antarctic Polar Sea', ja: '南極極地氷海' },
    subtitle: { en: 'Polar Vortex Lockout', ja: '極地渦封鎖中' },
    seasonTag: { en: 'Polar Lock', ja: '極地封鎖' },
    teaserText: {
      en: 'Perpetually frozen continent and roaring iceberg seas beneath dancing southern auroras.',
      ja: '万年氷の極地大陸と吠える氷山海。極夜の空にオーロラが舞う。',
    },
    anomaly: {
      alertTag: { en: 'Absolute Polar Lock', ja: '極寒完全封鎖' },
      title: { en: 'Antarctic Polar Vortex & Roaring Gales', ja: '環南極極地渦＆暴風帯' },
      weatherLabel: { en: 'Polar Blizzard · -60°C · Southern Aurora', ja: '極地吹雪・零下60°C・南極オーロラ' },
      travelBlockReason: {
        en: 'An abandoned polar station reactivated a dormant beacon, awakening an ancient cryo guardian and locking the entire ice shelf in a polar vortex.',
        ja: '放棄観測所の再起動信号が古代極寒存在を目覚めさせ、極地渦吹雪で航空・砕氷船が完全封鎖。',
      },
      blockedTransports: {
        en: ['✈ Polar Flights Halted', '🚢 Ice Lanes Sealed'],
        ja: ['✈ 極地便欠航', '🚢 氷海航路封鎖'],
      },
    },
  },
};

export function trWorldZone(lang: AppLang, zone: WorldZoneDef): WorldZoneDef {
  if (lang === 'zh') return zone;
  const e = WORLD_ZONE_I18N[zone.id];
  if (!e) return zone;
  return {
    ...zone,
    name: e.name[lang],
    subtitle: e.subtitle[lang],
    seasonTag: e.seasonTag[lang],
    teaserText: e.teaserText[lang],
    anomaly:
      zone.anomaly && e.anomaly
        ? {
            ...zone.anomaly,
            alertTag: e.anomaly.alertTag[lang],
            title: e.anomaly.title[lang],
            weatherLabel: e.anomaly.weatherLabel[lang],
            travelBlockReason: e.anomaly.travelBlockReason[lang],
            blockedTransports: e.anomaly.blockedTransports[lang],
          }
        : zone.anomaly,
  };
}

const HOTEL_TIER_I18N: Record<HotelTierId, { name: BiPair; perkLabel: BiPair }> = {
  hostel: {
    name: { en: 'Trainer Hostel', ja: 'トレーナーホステル' },
    perkLabel: { en: '1-day stay · Free basic heal', ja: '1日滞在・無料基本回復' },
  },
  inn: {
    name: { en: 'Pokémon Inn', ja: 'ポケモン旅館' },
    perkLabel: { en: '3-day stay · EXP +15% · Daily Berries', ja: '3日滞在・EXP +15%・毎日木の実' },
  },
  grand: {
    name: { en: 'Landmark 5★ Hotel', ja: 'ランドマーク五つ星ホテル' },
    perkLabel: { en: '7-day stay · Shiny UP · Squad ATK +12%', ja: '7日滞在・色違いUP・全隊攻撃+12%' },
  },
};

export function trHotelTier(lang: AppLang, tier: HotelTierMeta): HotelTierMeta {
  if (lang === 'zh') return tier;
  const e = HOTEL_TIER_I18N[tier.id];
  if (!e) return tier;
  return { ...tier, name: e.name[lang], perkLabel: e.perkLabel[lang] };
}

const WEATHER_KIND_I18N: Record<WeatherKind, { label: BiPair; buff: BiPair }> = {
  clear: {
    label: { en: 'Clear Skies', ja: '快晴' },
    buff: { en: 'Fire & Grass moves boosted', ja: 'ほのお・くさ技強化' },
  },
  cloudy: {
    label: { en: 'Cloudy', ja: 'くもり' },
    buff: { en: 'Fairy & Fighting energy steady', ja: 'フェアリー・かくとう安定' },
  },
  rain: {
    label: { en: 'Rain', ja: '雨' },
    buff: { en: 'Water moves & aquatic spawns UP', ja: 'みず技＆水辺ポケモンUP' },
  },
  storm: {
    label: { en: 'Thunderstorm', ja: '雷雨' },
    buff: { en: 'Electric & Water power surged', ja: 'でんき・みず威力急上昇' },
  },
  hail: {
    label: { en: 'Hail', ja: 'あられ' },
    buff: { en: 'Ice defense & spawns UP', ja: 'こおり防御＆出現率UP' },
  },
  snow: {
    label: { en: 'Snow', ja: '雪' },
    buff: { en: 'Ice-type spawns & aura UP', ja: 'こおりタイプ出現率UP' },
  },
  windy: {
    label: { en: 'Windy', ja: '強風' },
    buff: { en: 'Flying, Dragon & Psychic UP', ja: 'ひこう・ドラゴン・エスパーUP' },
  },
};

export function trWeatherMeta(lang: AppLang, w: LiveWeatherInfo): { label: string; buffText: string } {
  if (lang === 'zh') return { label: w.label, buffText: w.buffText };
  const e = WEATHER_KIND_I18N[w.kind];
  if (!e) return { label: w.label, buffText: w.buffText };
  return { label: e.label[lang], buffText: e.buff[lang] };
}

export function trHomeEcologyLabel(lang: AppLang, raw: string): string {
  if (lang === 'zh' || !raw) return raw;
  const ja = lang === 'ja';
  if (raw.includes('高纬寒带冰原生态')) return ja ? '高緯度寒帯・氷原生態圏' : 'Sub-Arctic Tundra Biome';
  if (raw.includes('热带海湾季风生态')) return ja ? '熱帯湾岸モンスーン生態圏' : 'Tropical Coastal Monsoon Biome';
  if (raw.includes('温带原野生态圈')) return ja ? '温帯フィールド生態圏' : 'Temperate Plains Biome';
  const m = raw.match(/^(.+?)周边生态圈$/);
  if (m) {
    const city = trCityName(lang, m[1]);
    return ja ? `${city}周辺生態圏` : `${city} Regional Biome`;
  }
  const mDef = raw.match(/^默认重生点\s*·\s*(.+)$/);
  if (mDef) {
    const city = trCityName(lang, mDef[1]);
    return ja ? `デフォルト拠点・${city}` : `Default Home · ${city}`;
  }
  const mSet = raw.match(/^定居\s*·\s*(.+)$/);
  if (mSet) {
    const city = trCityName(lang, mSet[1]);
    return ja ? `定住・${city}` : `Home · ${city}`;
  }
  const mGps = raw.match(/^(.+?)\s*·\s*GPS老家$/);
  if (mGps) {
    const city = trCityName(lang, mGps[1]);
    return ja ? `${city}・GPS実家` : `${city} · GPS Home`;
  }
  const mNet = raw.match(/^(.+?)\s*·\s*网络定位$/);
  if (mNet) {
    const city = trCityName(lang, mNet[1]);
    return ja ? `${city}・IP位置` : `${city} · Network Loc`;
  }
  if (raw.startsWith('网络定位 ')) {
    return raw.replace('网络定位', ja ? 'IP位置' : 'Network Loc');
  }
  return trCityName(lang, raw);
}

const POI_TYPE_I18N: Record<string, BiPair> = {
  town: { en: 'Towns & Cities', ja: '町・都市' },
  altar: { en: 'Guardian Altars', ja: '守護者の祭壇' },
  shrine: { en: 'Blessing Shrines', ja: '祝福の祠' },
  berry: { en: 'Wild Berry Groves', ja: '野生の木の実林' },
  boulder: { en: 'Gold Ore Rocks', ja: '黄金鉱岩' },
  chest: { en: 'Mystery Poké Balls', ja: '謎のモンスターボール' },
  lake: { en: 'Lakes & Waters', ja: '湖・水域' },
};

export function trPoiTypeLabel(lang: AppLang, poiType: string, zhFallback: string): string {
  if (lang === 'zh') return zhFallback;
  return POI_TYPE_I18N[poiType]?.[lang] ?? zhFallback;
}

const PHYSICAL_BIOME_I18N: Record<RoguePhysicalBiomeId, BiPair> = {
  deep_ocean: { en: 'Deep Ocean', ja: '深海海域' },
  shallow_ocean: { en: 'Coastal Shelf', ja: '浅海大陸棚' },
  river: { en: 'Rushing River', ja: '奔流河川' },
  inland_lake: { en: 'Inland Lake', ja: '内陸湖' },
  beach: { en: 'White Sand Coast', ja: '白砂海岸' },
  polar_ice: { en: 'Polar Icefield', ja: '極地氷原' },
  alpine_snow: { en: 'Alpine Snowpeak', ja: '高山雪峰' },
  tundra: { en: 'Frozen Tundra', ja: '寒帯ツンドラ' },
  alpine_rock: { en: 'Alpine Crags', ja: '峻嶺岩脈' },
  taiga: { en: 'Boreal Taiga', ja: '北方針葉樹林' },
  temperate_forest: { en: 'Temperate Forest', ja: '温帯森林' },
  temperate_grassland: { en: 'Temperate Plains', ja: '温帯草原' },
  tropical_rainforest: { en: 'Tropical Rainforest', ja: '熱帯雨林' },
  savanna: { en: 'Golden Savanna', ja: 'サバンナ草原' },
  desert: { en: 'Rain-Shadow Desert', ja: '雨陰砂漠' },
  cold_desert: { en: 'Cold Gobi Steppe', ja: 'ゴビ荒漠' },
  volcanic_caldera: { en: 'Volcanic Caldera', ja: '火山カルデラ' },
};

export function trPhysicalBiomeLabel(lang: AppLang, biomeId: RoguePhysicalBiomeId, zhFallback: string): string {
  if (lang === 'zh') return zhFallback;
  return PHYSICAL_BIOME_I18N[biomeId]?.[lang] ?? zhFallback;
}

const NAV_REPLACEMENTS: Array<[string, BiPair]> = [
  ['宝可梦中心', { en: 'Pokémon Center', ja: 'ポケモンセンター' }],
  ['精灵中心', { en: 'Pokémon Center', ja: 'ポケモンセンター' }],
  ['友好商店', { en: 'Poké Mart', ja: 'フレンドリィショップ' }],
  ['精灵商店', { en: 'Poké Mart', ja: 'ポケモンマート' }],
  ['城郊高铁站', { en: 'High-Speed Rail Station', ja: '郊外新幹線駅' }],
  ['高铁站', { en: 'HSR Station', ja: '新幹線駅' }],
  ['地铁站', { en: 'Metro Station', ja: '地下鉄駅' }],
  ['公交总站', { en: 'Central Bus Terminal', ja: '中央バスターミナル' }],
  ['公交站', { en: 'Bus Stop', ja: 'バス停' }],
  ['中心广场', { en: 'Central Plaza', ja: '中央広場' }],
  ['道馆', { en: 'Gym', ja: 'ジム' }],
  ['大木研究所', { en: "Oak's Lab", ja: 'オーキド研究所' }],
  ['研究所', { en: 'Research Lab', ja: '研究所' }],
  ['宠物之家', { en: 'Home House', ja: 'マイホーム' }],
  ['酒店大堂', { en: 'Hotel Lobby', ja: 'ホテルロビー' }],
  ['酒店', { en: 'Hotel', ja: 'ホテル' }],
  ['咖啡馆', { en: 'Café', ja: 'カフェ' }],
  ['海滨码头', { en: 'Harbor Pier', ja: '海浜埠頭' }],
  ['商业街', { en: 'Shopping District', ja: '商店街' }],
  ['公园', { en: 'Park', ja: '公園' }],
  ['博物馆', { en: 'Museum', ja: '博物館' }],
  ['训练家学院', { en: 'Trainer Academy', ja: 'トレーナー学園' }],
  ['学院', { en: 'Academy', ja: '学園' }],
  ['免费回血', { en: 'Free Heal', ja: '無料回復' }],
  ['补给采购', { en: 'Supplies & Balls', ja: '補給・購入' }],
  ['跨城高速铁路', { en: 'Inter-City HSR', ja: '都市間高速鉄道' }],
  ['市内环线候车亭', { en: 'City Loop Bus Shelter', ja: '市内循環バス停' }],
  ['直达门内', { en: 'Doorstep Navigation', ja: '入口まで自動案内' }],
  ['家门', { en: 'Home', ja: '自宅' }],
];

export function trNavTargetText(lang: AppLang, raw: string): string {
  if (lang === 'zh' || !raw) return raw;
  let out = trCityName(lang, raw);
  for (const [zh, pair] of NAV_REPLACEMENTS) {
    if (out.includes(zh)) {
      out = out.split(zh).join(pair[lang]);
    }
  }
  return out;
}
