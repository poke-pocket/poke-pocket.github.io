import type { AppLang } from './i18n';
import type { NewsEdition, ServerAnnouncement } from './newsEditions';

interface BiText {
  en: string;
  ja: string;
}

const EDITION_I18N: Record<
  string,
  { date: BiText; title: BiText; subtitle: BiText; weatherBrief: BiText }
> = {
  ed_v2_6: {
    date: { en: 'Dec 5', ja: '12月5日' },
    title: {
      en: 'Ink-Style 3D Pixel & Point-Cloud Engine Launches! 6 Per-Model Switches, Anti-Thrash Auto & 3-Tier Benchmark',
      ja: 'Ink-Style 3Dピクセル＆点群描画エンジン実装！6カテゴリ別スイッチ・自動制御・3段階ベンチマーク',
    },
    subtitle: {
      en: 'Independent Buildings/Terrain/Flora/VFX/Sprites/Sky toggles · Exact depth occlusion · 4,000-splat bursts · 2.5s GPU stress test',
      ja: '建物・地形・草木・技・キャラ・空を個別制御・高精度深度合成・4000点群バースト・2.5秒端末計測',
    },
    weatherBrief: {
      en: 'Silph Optics Lab 19°C Clear · 2x Pixel Granularity Crisp · Ink Depth Outlines Nominal',
      ja: 'シルフ光学研究所 19°C 快晴・2xピクセル粒度鮮明・深度輪郭線安定',
    },
  },
  ed_v2_5: {
    date: { en: 'Dec 4', ja: '12月4日' },
    title: {
      en: 'Mega, Gigantamax & 18-Type Terastal Awaken! Giant Alpha Wilds & Dual-Track Trainer Resonance Launch',
      ja: 'メガシンカ・キョダイマックス・18タイプテラスタル解禁！野生オヤブン＆トレーナー共鳴実装',
    },
    subtitle: {
      en: '110 official pixel True Forms · Run-permanent Level-Up Awakenings · Trinity Resonance · Permanent Alpha Pokémon',
      ja: '公式110種の真形態ドット・レベルアップ常駐覚醒・三位一体共鳴・巨大オヤブン永久継承',
    },
    weatherBrief: {
      en: 'Lumiose Wilds 18°C Clear · Wild Area 15°C Dynamax Clouds · Area Zero 20°C Crystal · Hisui 9°C Crisp',
      ja: 'ミアレ原野 18°C 晴・ワイルドエリア 15°C 紅雲・エリアゼロ 20°C 結晶・ヒスイ高地 9°C 爽晴',
    },
  },
  ed_v2_4: {
    date: { en: 'Nov 30', ja: '11月30日' },
    title: {
      en: 'New League Field Duel Rules! Gym Leaders Bring Full Squads & Signature Finishers Awaken',
      ja: 'リーグ野外対戦ルール施行！各地ジムリーダーが主力隊で巡回、必殺フィニッシュ解禁',
    },
    subtitle: {
      en: 'Leaders throw Poké Balls in 3D · Wild signature moves · 11-type pixel finishers · Progressive move learning',
      ja: 'ジムリーダー＆ライバルが3D投球対戦・11属性フィニッシュ演出・実戦での段階的技習得',
    },
    weatherBrief: {
      en: 'Viridian Wilds 16°C Clear · Cerulean Coast 19°C Breeze · Pewter Ridge 12°C Sunny · Unknown Wilds 15°C',
      ja: 'トキワ原野 16°C 晴・ハナダ水辺 19°C 微風・ニビ山道 12°C 快晴・未知の荒野 15°C',
    },
  },
  ed_v2_3: {
    date: { en: 'Nov 30', ja: '11月30日' },
    title: {
      en: '865 Gen 1–9 Official Moves Archived! Seamless Procedural Unknown Wilds Open for Expeditions',
      ja: '全9世代865種の正統技を完全収録！シームレス未知の荒野へ遠征開放',
    },
    subtitle: {
      en: '865-move National Move Dex & live animation preview · 18-type pixel badges · Fresh world every run',
      ja: '865技図鑑＆アニメ実演ステージ・18タイプピクセル徽章・毎回変わるシームレス秘境',
    },
    weatherBrief: {
      en: 'Unknown Wilds 18°C Clear · Verdant Valley 16°C Breeze · Frost Peak -2°C Snow · Emerald Woods 21°C',
      ja: '未知の荒野 18°C 晴・蒼翠渓谷 16°C 微風・霜峰雪原 -2°C 雪・翠緑密林 21°C 曇',
    },
  },
  ed_v2_2: {
    date: { en: 'Nov 30', ja: '11月30日' },
    title: {
      en: 'All 1,025 National Dex Pokémon Unite! 292 Citizens & Travelers Gather Across City Streets',
      ja: '全国図鑑全1,025匹が大集結！3地方292名の市民・トレーナーが街角に登場',
    },
    subtitle: {
      en: 'Gen 1–9 all 1,025 Pokémon · 292 Kanto/Hoenn/Sinnoh NPCs · Smooth 3D Holo Collectible Cards v2',
      ja: '第1〜9世代1,025匹網羅・292名NPC巡回・3Dホロコレクティブルカード進化切替対応',
    },
    weatherBrief: {
      en: 'Shanghai 13°C Clear · Tokyo 15°C Clear · Paldea 22°C Sunny · Sinnoh 4°C Snow · Hoenn 24°C Breeze',
      ja: '上海 13°C 晴・東京 15°C 晴・パルデア 22°C 快晴・シンオウ 4°C 小雪・ホウエン 24°C 海風',
    },
  },
  ed_v2_1: {
    date: { en: 'Nov 29', ja: '11月29日' },
    title: {
      en: 'Night Streetlights & Dual-Source Dynamic Silhouettes Complete! Buses & Trains Glow After Dark',
      ja: '夜景街灯＆2光源ダイナミック影が完成！バスと列車の車内灯も全線点灯',
    },
    subtitle: {
      en: 'Dual-source pixel shadows · 3-story streetlights · Pixel drivers, passengers & warm cabin lights',
      ja: '2光源ピクセルシルエット・高層街灯・ピクセル運転手＆乗客と温かい車内照明',
    },
    weatherBrief: {
      en: 'Shanghai 11°C Clear Night · Shenzhen 21°C Breeze · Tokyo 13°C Starry · Sapporo -1°C Clear',
      ja: '上海 11°C 晴夜・深圳 21°C 微風・東京 13°C 星空・札幌 -1°C 晴',
    },
  },
  ed_v2_0: {
    date: { en: 'Nov 28', ja: '11月28日' },
    title: {
      en: 'Live Satellite Weather & Legendary Weather Anomalies! Unlimited Cartridge Save Manager Launches',
      ja: '地球衛星リアルタイム気象＆伝説級異常気象！無限カートリッジセーブ管理が登場',
    },
    subtitle: {
      en: 'Fluid pixel satellite clouds · Unlimited save slots & tab locks · 3D Holo Cards debut',
      ja: '流体ピクセル衛星雲図・無限セーブスロット＆多重タブ保護・3Dホロカード初登場',
    },
    weatherBrief: {
      en: 'Shenzhen Bay 24°C Clear · Tibetan Plateau Blizzard Alert · Pacific Cyclone · Antarctic Freeze',
      ja: '深圳湾 24°C 晴・チベット高原 吹雪警戒・太平洋 強旋風・南極圏 極寒封鎖',
    },
  },
  ed_v1_9: {
    date: { en: 'Nov 27', ja: '11月27日' },
    title: {
      en: 'Quick Poké Ball Switcher Launches Alongside Global Trainer Ranks & 17-Badge Showcase',
      ja: '新型ボール即切替装置が登場！グローバルランク＆17種バッジ展示システム刷新',
    },
    subtitle: {
      en: 'Hold to switch 9 Poké Balls · Global rank ladder · Oak’s Lab upgrades expanded to Lv.10',
      ja: '長押し9種ボール切替・グローバルランク・オーキド研究所Lv.10解放',
    },
    weatherBrief: {
      en: 'Shanghai 12°C Clear · Tokyo 14°C Clear · London 9°C Drizzle · New York 7°C Cloudy · Sydney 23°C',
      ja: '上海 12°C 晴・東京 14°C 晴・ロンドン 9°C 小雨・NY 7°C 曇・シドニー 23°C 晴',
    },
  },
  ed_v1_8: {
    date: { en: 'Nov 26', ja: '11月26日' },
    title: {
      en: 'East Asia 14-City Ferry Routes Reopen! Regional Heritage Color Variants Sighted',
      ja: '東アジア14都市航路が全線再開！地域限定の特別カラー個体を確認',
    },
    subtitle: {
      en: '14 East Asian city gyms · Heritage color skins · Silph handheld firmware update',
      ja: '東アジア14都市ジム再開・典蔵カラー個体・シルフ携帯機ファームウェア更新',
    },
    weatherBrief: {
      en: 'Shanghai 18°C Clear · Shenzhen/HK 25°C Cloudy · Tokyo/Kyoto 16°C Sakura · Sapporo -3°C Snow',
      ja: '上海 18°C 晴・深圳/香港 25°C 曇・東京/京都 16°C 桜風・札幌 -3°C 小雪',
    },
  },
  ed_v1_7: {
    date: { en: 'Nov 25', ja: '11月25日' },
    title: {
      en: '1:10 Real-Earth Elevation & Bay Footbridge Reopen; Bidirectional City Bus Stops Live',
      ja: '1:10実地球地形＆跨湾歩道が再開、市内双方向バス停が本格稼働',
    },
    subtitle: {
      en: 'Real DEM mountains · Bidirectional 3D bus network · Horizon mist & pixel Poké Ball shutter',
      ja: '実標高DEM地形・3D双方向バス網・地平線ミスト＆16-bitボールシャッター',
    },
    weatherBrief: {
      en: 'Shenzhen 25°C Cloudy · Hong Kong 24°C Breeze · Chongqing 16°C Overcast · Chengdu 15°C Mist',
      ja: '深圳 25°C 曇・香港 24°C 微風・重慶 16°C 曇・成都 15°C 薄霧',
    },
  },
  ed_v1_6: {
    date: { en: 'Nov 24', ja: '11月24日' },
    title: {
      en: 'Classic Kanto Gyms Reopen Worldwide; Glacier & Volcano Mountain Railways Restored',
      ja: 'カントー名門ジムが全面再開！氷河・火山エリアの山岳鉄道も全線復旧',
    },
    subtitle: {
      en: '6 classic Gyms open for challenge · 5 biome mountain express lines restored',
      ja: '6大クラシックジム挑戦再開・5大エリア山岳急行が開通',
    },
    weatherBrief: {
      en: 'Coastal Gym 21°C Clear · Sky Glacier -4°C Clear · Volcano Rift 31°C Dry Heat',
      ja: '海岸ジム 21°C 晴・天空氷河 -4°C 晴・火山渓谷 31°C 乾燥',
    },
  },
  ed_v1_5: {
    date: { en: 'Nov 23', ja: '11月23日' },
    title: {
      en: 'Research Breakthrough: Mega Resonance & 16 Permanent Lab Upgrades Now Open',
      ja: 'ポケモンセンター研究突破：「メガ共鳴」＆16種の永続強化を開放',
    },
    subtitle: {
      en: 'Bond Lv.5 Mega Awakening · 16 Lab upgrades · Official Shiny & themed skins stocked',
      ja: 'なつきLv.5メガ覚醒・16種研究所強化・公式色違い＆テーマスキン入荷',
    },
    weatherBrief: {
      en: 'Global Mega Resonance wavelengths stable · Poké Marts restocking rare skins worldwide',
      ja: '世界研究センターのメガ共鳴波は安定・各地ショップで色違いスキン補充中',
    },
  },
};

const TAG_I18N: Record<string, BiText> = {
  联盟特刊: { en: 'League Special', ja: 'リーグ特刊' },
  生态实录: { en: 'Wilds Report', ja: '生態実録' },
  训练家手记: { en: 'Trainer Notes', ja: 'トレーナー手記' },
  秘境开拓: { en: 'Wilds Frontier', ja: '秘境開拓' },
  图鉴盛典: { en: 'Dex Festival', ja: '図鑑祭典' },
  人文街景: { en: 'City Life', ja: '街並み特集' },
  收藏特刊: { en: 'Holo Cards', ja: 'コレクション' },
  城市光影: { en: 'City Lights', ja: '都市光影' },
  交通民生: { en: 'Transit', ja: '交通ニュース' },
  市政简讯: { en: 'City Brief', ja: '市政ニュース' },
  全球气象: { en: 'World Weather', ja: '世界気象' },
  西尔佛档案: { en: 'Silph Files', ja: 'シルフ記録' },
  收藏速报: { en: 'Card News', ja: 'カード速報' },
  装备革新: { en: 'Gear Tech', ja: '装備革新' },
  全球联讯: { en: 'Global Wire', ja: '世界速報' },
  特训专刊: { en: 'Training', ja: '特訓特集' },
  航线复航: { en: 'Routes Open', ja: '航路再開' },
  生态特刊: { en: 'Ecology', ja: '生態特刊' },
  西尔佛通告: { en: 'Silph Notice', ja: 'シルフ通達' },
  摄影特写: { en: 'Photo Feature', ja: '写真特集' },
  城市基建: { en: 'City Infra', ja: '都市整備' },
  中心快讯: { en: 'Center Alert', ja: 'センター速報' },
  联盟电讯: { en: 'League Wire', ja: 'リーグ電報' },
  交通简讯: { en: 'Transit Brief', ja: '交通簡報' },
  研究档案: { en: 'Lab Archive', ja: '研究記録' },
  主角档案: { en: 'Hero Files', ja: '主人公記録' },
  对战速报: { en: 'Duel Alert', ja: 'バトル速報' },
  战地直击: { en: 'Field VFX', ja: '現地特報' },
  科研专栏: { en: 'Lab Column', ja: '研究コラム' },
  招式大典: { en: 'Move Dex', ja: '技大典' },
  远征启航: { en: 'Expedition', ja: '遠征開始' },
  重磅头条: { en: 'Headline', ja: 'トップ記事' },
  城市生活: { en: 'City Life', ja: '街ニュース' },
  收藏特辑: { en: 'Holo Cards', ja: 'コレクション' },
  城市工程: { en: 'City Tech', ja: '都市整備' },
  交通快讯: { en: 'Transit', ja: '交通速報' },
  市政优化: { en: 'Engine Opt', ja: '高速化' },
  气象异象: { en: 'Weather', ja: '気象異変' },
  西尔佛新品: { en: 'Silph Tech', ja: 'シルフ新作' },
  收藏热潮: { en: 'Collectible', ja: 'カード人気' },
  装备速报: { en: 'Gear News', ja: '装備速報' },
  联盟新规: { en: 'League Rule', ja: 'リーグ改定' },
  科研进阶: { en: 'Lab Upgrade', ja: '研究強化' },
  航路复航: { en: 'Sea Routes', ja: '航路再開' },
  生态观察: { en: 'Ecology', ja: '生態観察' },
  固件公告: { en: 'Firmware', ja: 'ファーム更新' },
  地理勘测: { en: 'Terrain', ja: '地形調査' },
  基建快报: { en: 'Transit', ja: 'インフラ' },
  界面升级: { en: 'HUD Update', ja: 'UI刷新' },
  道馆重开: { en: 'Gym Reopen', ja: 'ジム再開' },
  铁路复通: { en: 'Railways', ja: '鉄道復旧' },
  科研突破: { en: 'Lab News', ja: '研究突破' },
  功能更新: { en: 'Feature Update', ja: '機能アップデート' },
  人物志: { en: 'Heroes', ja: '人物特集' },
};

const ARTICLE_I18N: Record<string, { title: BiText; body: BiText; details?: { en: string[]; ja: string[] } }> = {
  ann_v2_6_ink_pixel_engine: {
    title: {
      en: 'Dual-Pass Ink-Style 3D Pixel & Splat Engine Live! Toggle Buildings, Terrain, Flora & Skill VFX Independently',
      ja: '2パスInk-Style 3Dピクセル＆点群エンジン解禁！建物・地形・草木・技エフェクトを独立切替',
    },
    body: {
      en: 'Open Settings -> Graphics to customize the new WebGL2 depth-synced 3D Pixel & Point-Cloud pipeline! Toggle Buildings, Terrain, Flora, Skill VFX, Pokémon & NPCs, and Sky independently with 6 palette/dither styles (Natural, GBA, GBC, Sumi Ink, Neon) and depth-based ink outlines. Pokémon sprites stay razor-sharp by default with exact 3D occlusion behind stylized buildings.',
      ja: '設定のパフォーマンス画面から新搭載のWebGL2深度同期3Dピクセル＆点群パイプラインを自由に調整可能！建物・地形・草木・技エフェクト・ポケモン・空の6カテゴリを独立オン／オフでき、6種パレット（ナチュラル・GBA・GBC・水墨・ネオン）や深度輪郭線に対応。ポケモンは既定で鮮明なドット絵のまま、建物との前後遮蔽も正確に再現します。',
    },
    details: {
      en: [
        'Mix and match all 6 categories freely: stylize only Buildings, or combine Buildings + Terrain + Flora + Skill VFX while keeping crisp sprites.',
        'Depth-reconstructed 3D normals draw crisp 1px sunlit convex highlights on roof ridges/corners, colored deep-indigo ink creases, hue-shifted cel ramps, and world-locked 3D voxel grain.',
        'Nearby 2D trees automatically transform into swaying 3D volumetric point-cloud crowns with floating ambient motes, plus 4,000-cube Awakening, Capture, and Boss KO bursts.',
        'Setting Preset to Off bypasses all extra render targets for strictly 0.00ms overhead.',
      ],
      ja: [
        '6カテゴリを自在に組み合わせ可能。建物だけ墨線ピクセル化したり、背景一式のみスタイル変更できます。',
        '深度から3D法線を復元し、屋根や角に1pxの暖色ハイライト線、凹部に深藍の墨線、色相シフト段階調と3D空間ボクセル粒子を描画。',
        '近景の木々が風で揺れる3D点群の樹冠へ変化し、浮遊光粒と最大4000個バトル点群演出も追加。',
        'OFF設定時は追加レンダーターゲットを完全バイパスし、負荷ゼロで動作します。',
      ],
    },
  },
  ann_v2_6_auto_benchmark: {
    title: {
      en: 'Anti-Thrashing Auto Governor + 2.5s Device Benchmark! Pick from Relaxed, Balanced & Extreme Profiles',
      ja: 'ちらつき防止「自動」制御＆2.5秒端末ベンチマーク登場！「軽快・標準・極限」の3段階から選択可能',
    },
    body: {
      en: 'Auto mode continuously monitors smoothed frame time with asymmetric hysteresis (6s sustained drop below 38 FPS to step down, 18s sustained 55+ FPS to step up, plus 25–60s cooldown locks) so visuals never flicker. Run the 2.5-second offscreen WebGL2 stress benchmark anytime to measure your device and choose among 3 tailored one-click profiles: Relaxed, Balanced, or Extreme.',
      ja: '「自動」モードは38FPS未満が6秒続いた場合のみ降格、55FPS以上が18秒続いてから昇格し、25〜60秒の冷却ロックで頻繁な切替を防止。さらに2.5秒のオフスクリーン実測ベンチマークで端末性能を診断し、「一、軽快」「二、標準」「三、極限」の3段階おすすめ設定からワンクリック適用できます。',
    },
    details: {
      en: [
        'Benchmark score, avg FPS, P95 frame time, and all 3 tailored profiles save locally and can seed Auto mode immediately.',
        'Battery Saver and Low Quality automatically trim outlines and splat counts for cool, smooth mobile sessions.',
      ],
      ja: [
        '計測スコア・平均FPS・P95・3段階設定は自動保存され、そのまま「自動」モードの基準にも利用可能。',
        '省電力モードや低画質設定時は輪郭線と点群密度を自動抑制し、モバイル端末でも快適に遊べます。',
      ],
    },
  },
  ann_v2_5_true_awakening: {
    title: {
      en: 'Three Awakening Systems Unite! 110 Official Mega, Gigantamax, Primal & 18-Type Terastal Forms Go Live in 3D',
      ja: '三体系の真形態が一斉覚醒！公式110種のメガ・キョダイ・ゲンシ・18タイプテラスタルが3D実戦投入',
    },
    body: {
      en: 'Cross-generation True-Form Awakenings are now live in 3D combat! Transform with 110 crisp official pixel sprites (normal & shiny) including Mega Charizard X/Y, Mega Lucario, Mega Dragonite, Primal Groudon/Kyogre, Ash-Greninja, G-Max Lapras, G-Max Pikachu, plus universal 18-type rotating 3D crystal Terastallization for all 590+ species.',
      ja: 'メガリザードンX/Y・メガルカリオ・メガカイリュー・ゲンシグラードン＆カイオーガ・キョダイラプラス＆ピカチュウ・全ポケモン対応の3D菱面テラスタル結晶まで、公式110種の真形態（色違い含む）が3Dバトルでリアルタイム変身！携帯機でいつでも形態切替も可能です。',
    },
    details: {
      en: [
        'Mega, Primal & Bond forms unleash Keystone Nova shockwaves every 2–3 casts; Primal Groudon & Kyogre override battlefield weather on transform.',
        'Gigantamax giants trigger periodic G-Max Stomps that knock back foes, shred Boss shields, and refresh squad shields.',
        '18-Type Terastallization works on every species and triggers Tera Prism Shatter on KOs to refract damage & charge Bond Energy.',
      ],
      ja: [
        'メガ・ゲンシ・キズナ形態は2〜3回ごとに「鍵石余震」を発動。ゲンシグラードン＆カイオーガは天候も書き換えます。',
        'キョダイマックスは定期的に「キョダイ震地波」を放ち、敵を吹き飛ばしてシールドを削り味方を守ります。',
        '18タイプテラスタルは全種対応。撃破時に「テラス砕晶屈折」で周囲へ連鎖ダメージ＆絆充電。',
      ],
    },
  },
  ann_v2_5_trainer_resonance: {
    title: {
      en: 'Trainer Level-Up × Lab Resonance! Draft Permanent Run Awakenings, 6 Build Pacts & Hidden Trinity Resonance',
      ja: 'トレーナー育成×研究所の双軌連動！レベルアップ常駐覚醒＆6種流派契約、隠れ「三位一体共鳴」登場',
    },
    body: {
      en: 'In-run Trainer Level-Up 3-pick drafts now feature permanent Awakening cards, Awakening Overclock +1 cards, and 6 build-defining Pacts! Expand permanent Awakening slots up to 6/6 via Trainer Ranks (Lv.1–Lv.6) and 4 new Star Sand Lab upgrades: Keystone Resonance, Awakening Slots, Alpha Radar, and Resonance Catalyst.',
      ja: 'バトル中のレベルアップ3択に「常駐真形態覚醒」「覚醒超頻+1」「6種の流派契約」カードを追加！トレーナーランク昇格と研究所の新4項目（キーストーン共鳴・共鳴覚醒枠・オヤブンレーダー・時空触媒装置）で最大6/6枠まで拡張できます。',
    },
    details: {
      en: [
        '6 cross-system Squad Synergies activate dynamically, crowned by hidden Trinity Resonance (Mega + G-Max + Tera together) calling down Sky Meteors every 6s.',
        '6 horizontal Build Pacts reshape each run: Keystone Overclock, Alpha Hunter Radar, Trinity Harmony, G-Max Fortress, Tera Prism Chain, and Keystone Finisher.',
        'Includes 3 new Honor Badges and 6 new Achievements with coin rewards.',
      ],
      ja: [
        '6種のクロス共鳴シナジーが自動発動。メガ＋キョダイ＋テラス集結で「三位一体共鳴」が点灯し6秒ごとに星隕が降り注ぎます。',
        '6種の流派契約カードにより毎戦異なるローグライク構築を楽しめます。',
        '新栄誉バッジ3種と新実績6種を同時追加しました。',
      ],
    },
  },
  ann_v2_5_wild_alpha: {
    title: {
      en: 'Giant Wild Alpha Pokémon Roam the Frontier! Catch for Permanent Giant Stature, Alpha Presence & Dex True Forms',
      ja: '荒野に巨大オヤブンポケモン出現！捕獲で巨体＆威圧オーラを永久継承、図鑑に真形態図譜も追加',
    },
    body: {
      en: 'Towering 1.42x Alpha Pokémon encircled by crimson territory runes now spawn across the wilds and always enter a catchable KO state when defeated. Captured Alphas permanently retain 1.24x giant stature, elite IV floors, +20% HP, +15% DMG, and an intimidating slow aura — and can stack with Mega/G-Max/Terastal! Plus, the Handheld Pokédex now includes an interactive True-Form Encyclopedia.',
      ja: '深紅の領地リングを纏う1.42倍の巨大オヤブンが野生出現。撃破後は必ず捕獲チャンスが発生し、仲間にすると1.24倍巨体・高個体値保証・HP+20%・攻撃+15%・周囲減速の威圧オーラを永久継承します！図鑑には全種の真形態図譜も追加。',
    },
    details: {
      en: [
        'Alpha companions carry crisp pixel Alpha badges across Squad, Poké Box, Detail View, Capture Reveal, and the 3D HUD.',
        'Open any species in the Handheld Pokédex Evolution tab to preview all its official Mega, G-Max, Primal, and Terastal sprites in Normal or Shiny colors.',
      ],
      ja: [
        'パーティ・ボックス・詳細画面・捕獲結果・3D HUDのすべてに鮮明なドット「オヤブン」徽章を表示。',
        '図鑑の進化タブから全ポケモンの公式真形態（通常色＆色違い）をいつでも鑑賞できます。',
      ],
    },
  },
  ann_v2_4_trainer_squads: {
    title: {
      en: '"Go, My Ace Squad!" — Gym Leaders & Rival Blue Patrol the 3D Wilds for Full Team Duels',
      ja: '「行け、主力パーティ！」各地ジムリーダー＆ライバルグリーンが原野で本格チーム戦',
    },
    body: {
      en: 'Gym Leaders Brock, Misty, Lt. Surge, Erika, and Rival Blue now summon their full signature squads via 3D Poké Ball throws across the open wilds.',
      ja: 'タケシ・カスミ・マチス・エリカやライバルのグリーンが原野を巡回し、3Dボール投擲で自慢のパーティを繰り出してきます。',
    },
    details: {
      en: [
        'Each field trainer commands a full canon squad with authentic type synergy.',
        'Defeating patrolling Gym Leaders awards League Badges, Star Sand, and bonus coins.',
      ],
      ja: [
        '各地のトレーナーが原作ゆかりの本格パーティ編成で挑んできます。',
        '巡回ジムリーダーに勝利するとバッジやほしのすな・コインを獲得可能。',
      ],
    },
  },
  ann_v2_4_organic_pixel_vfx: {
    title: {
      en: 'Blazing Rifts & Frost Spires! Eleven Elemental Pixel Finishers Illuminate the 3D Wilds',
      ja: '烈炎と氷柱が炸裂！11属性のピクセル必殺演出が3Dバトルを彩る',
    },
    body: {
      en: 'High-power moves now unleash sculpted 3D pixel VFX across Fire, Ice, Electric, Water, Dragon, Psychic, and more—complete with dramatic KO impact freeze-frames.',
      ja: '炎・氷・雷・水・竜・エスパーなど11属性の3Dピクセルエフェクトとフィニッシュ演出が大幅進化しました。',
    },
  },
  ann_v2_4_progressive_levelup: {
    title: {
      en: 'Start With One Move, Grow Unstoppable! Prof. Oak Reveals Progressive Move Mastery',
      ja: '1技から始まり歴戦の達人へ！オーキド博士が実戦での段階的技習得を解説',
    },
    body: {
      en: 'In 3D Survivor runs, partner Pokémon now unlock extra move slots as you level up and can pick from 11 focused training upgrades tailored to each move.',
      ja: '3D冒険ではレベルアップに伴い新技スロットを解放し、11種類の強化路線から自由にビルドを組めます。',
    },
  },
  ann_v2_3_865_moves_icons: {
    title: {
      en: 'The 865-Move National Move Dex Is Here—With Live GBA-Style Animation Preview!',
      ja: '全9世代865技を網羅した『全国わざ大典』公開！アニメ実演ステージ搭載',
    },
    body: {
      en: 'Browse all 865 official Gen 1–9 moves by type, damage class, power, or cooldown, and test any move’s pixel choreography right inside the handheld.',
      ja: 'タイプ・分類・威力・CDで865種類の公式技を自在に検索し、携帯機内でアニメ演出をいつでも再生できます。',
    },
  },
  ann_v2_3_infinite_random_world: {
    title: {
      en: 'Expedition Into the Unknown Wilds: Seamless Procedural Mountains, Rivers & Snow Peaks',
      ja: '未知の秘境遠征が開幕！山脈・渓谷・雪原・砂海が毎回変化するシームレス世界',
    },
    body: {
      en: 'Enter the Unknown Wilds for a brand-new seamless procedural landscape every trip—featuring valleys, rivers, volcanic ridges, and rare wild encounters.',
      ja: '訪れるたびに地形が変わる未知の荒野を開放。渓谷や雪峰・砂漠を自由に駆け巡り、希少なポケモンと出会えます。',
    },
  },
  ann_v2_2_national_dex_1025: {
    title: {
      en: 'Historic Milestone: All 1,025 Gen 1–9 Pokémon Cataloged With Generation Filters & Instant Search',
      ja: '歴史的偉業！第1〜9世代全1,025匹のポケモンを完全収録、世代切替＆高速検索対応',
    },
    body: {
      en: 'Every Pokémon from #001 Bulbasaur to #1025 Pecharunt is now archived in Pokédex+, complete with region tabs, cry playback, and instant search.',
      ja: '#001フシギダネから#1025モモワロウまで全1,025匹を図鑑に登録可能。世代タブや鳴き声再生も搭載しました。',
    },
  },
  ann_v2_2_292_npcs: {
    title: {
      en: '292 Citizens, Gym Leaders & Travelers From Kanto, Hoenn & Sinnoh Fill the City Streets',
      ja: 'カントー・ホウエン・シンオウから292名の市民と旅人が街に大集合',
    },
    body: {
      en: 'Explore bustling avenues populated by 292 distinct pixel NPCs—chat for lore, tips, snacks, fortunes, or impromptu Pokémon battles.',
      ja: '292名の個性豊かなピクセルNPCが街を歩きます。会話・おやつ・占い・突発バトルなど多彩な交流が楽しめます。',
    },
  },
  ann_v2_2_collectible_card_v2: {
    title: {
      en: '3D Holo Collectible Cards v2: Instant Evolution Switching & Smooth Turntable Flip',
      ja: '3Dホロコレクティブルカードv2：進化形態ワンタップ切替＆滑らかフリップ対応',
    },
    body: {
      en: 'Inspect any Pokédex entry as a tactile 3D holographic card—click evolution nodes to morph stages in-place and press arrow keys to browse the Dex.',
      ja: '図鑑のポケモンを3Dホロカードとして鑑賞可能。進化ルートからその場で形態切替でき、矢印キーで次々めくれます。',
    },
  },
  ann_v2_1_night_lighting: {
    title: {
      en: 'Night City Lighting Complete: Tall Streetlights & Dual-Source Pixel Silhouettes',
      ja: '都市夜間照明が完成：高層街灯と2光源ダイナミックシルエットを実装',
    },
    body: {
      en: 'As dusk settles, streetlamp cones warm up major avenues while Pokémon and trainers cast crisp dual-source shadows across sidewalks.',
      ja: '夕暮れとともに街灯が灯り、大通りを暖かく照らします。ポケモンとトレーナーの2光源シルエット影も実装。',
    },
  },
  ann_v2_1_vehicle_passengers: {
    title: {
      en: 'City Buses, Taxis & High-Speed Trains Feature Pixel Passengers & Warm Night Cabin Lights',
      ja: '路線バス・タクシー・新幹線にピクセル乗客＆夜間室内灯を実装',
    },
    body: {
      en: 'Every commuter vehicle now carries animated pixel drivers and passengers, glowing softly through frosted windows after sunset.',
      ja: '街を走るバスや列車にピクセル運転手と乗客が乗り込み、夜間は温かな室内灯が窓越しに輝きます。',
    },
  },
  ann_v2_1_city_perf: {
    title: {
      en: '14× Faster Road Chunk Streaming & Crisp 180m Main-Avenue Sightlines',
      ja: '道路チャンク生成が14倍高速化！大通り180mの遠景視界を実現',
    },
    body: {
      en: 'Optimized voxel road geometry makes sprinting and sky-gliding across metropolitan blocks butter-smooth even on mobile phones.',
      ja: 'チャンク生成の最適化により、モバイル端末でも街中でのダッシュや飛行移動が滑らかに動作します。',
    },
  },
  ann_v2_0_satellite_weather: {
    title: {
      en: 'Global Satellite Weather Map Live—Legendary Anomalies Detected in Restricted Zones',
      ja: '地球衛星ピクセル雲図を公開！世界各地の禁区で伝説級異常気象を観測',
    },
    body: {
      en: 'Real-time cloud streams now sweep across the world map, highlighting legendary storms over the Tibetan Plateau, Pacific, and Antarctic Circle.',
      ja: '世界地図上にリアルタイム流体ピクセル雲図を表示。秘境エリアの異常気象と伝説ポケモンの気配を確認できます。',
    },
  },
  ann_v2_0_save_manager: {
    title: {
      en: 'Silph Co. Cartridge Save Manager: Unlimited Slots, Portable Save Codes & Multi-Tab Lock',
      ja: 'シルフ製「カートリッジセーブ管理」登場：無限スロット・コード移行・タブ競合防止',
    },
    body: {
      en: 'Back up unlimited save slots, export compact PKP1 save codes or .json files, and safely play separate saves in parallel browser tabs.',
      ja: '無限セーブスロット管理やPKP1コード・JSON書き出しに対応。複数タブでも安全に別セーブを並行プレイできます。',
    },
  },
  ann_v2_0_collectible_debut: {
    title: {
      en: '3D Physical Holographic Pokédex Cards Debut on the Handheld Turntable',
      ja: '図鑑に「3D実体ホロコレクティブルカード」が初登場',
    },
    body: {
      en: 'Tilt, rotate, and flip gleaming 3D collector cards straight from your Pokédex—tap the card to hear each species’ signature cry!',
      ja: '図鑑から3Dホロカードを呼び出し、傾けたり裏返したりして鑑賞可能。タップでポケモンの鳴き声も再生されます。',
    },
  },
  ann_v1_9_ball_switcher: {
    title: {
      en: 'Quick Poké Ball Switcher: Hold to Swap 9 Ball Types With Tiered Catch Rates',
      ja: '新型ボール即切替：長押しで9種のボールを瞬時に切替・段階捕獲率を実装',
    },
    body: {
      en: 'Hold the Poké Ball button during 3D runs to switch between Poké, Great, Ultra, Dusk, Quick, Premier, and Master Balls on the fly.',
      ja: '冒険中にボールボタンを長押しすると、モンスター〜マスターボールまで9種を素早く切り替えて投げられます。',
    },
  },
  ann_v1_9_global_ranks: {
    title: {
      en: 'Global Trainer Rank System & 17 Cross-Region Badges With 6-Slot Showcase',
      ja: 'グローバルランク制度＆17種の跨地域ジムバッジ展示ケースを開放',
    },
    body: {
      en: 'Earn Kanto and World Tour badges to climb the universal Trainer rank ladder and display up to 6 prized badges on your profile.',
      ja: 'カントーや各地のジムバッジを集めてランクアップ！お気に入りのバッジを最大6個まで展示ケースに飾れます。',
    },
  },
  ann_v1_9_lab_squad: {
    title: {
      en: 'Oak’s Lab Permanent Upgrades Raised to Lv.10 & One-Tap Squad Rest Arrives',
      ja: '研究所の永続強化がLv.10まで拡張！ワンタップ全員ケアも実装',
    },
    body: {
      en: 'Push permanent Lab stats even higher and restore your entire 6-Pokémon squad’s hunger, cleanliness, and mood in a single tap.',
      ja: '研究所の強化上限がLv.10に拡大。手持ち全員の満腹・清潔・ご機嫌をワンタップで整えられるようになりました。',
    },
  },
  ann_east_asia_14_gyms: {
    title: {
      en: 'East Asia 14-City Ferry Network Reopens—Kyoto, Osaka, Sapporo, Fukuoka & Okinawa Gyms Live',
      ja: '東アジア14都市航路が再開！京都・大阪・札幌・福岡・沖縄ジムが開館',
    },
    body: {
      en: 'Board coastal ferries and rail lines to visit 14 detailed East Asian cities and challenge regional Gym Leaders.',
      ja: '14の東アジア都市を巡るワールドツアーが開通。各地のランドマークとご当地ジムに挑戦できます。',
    },
  },
  ann_chinese_species_palettes: {
    title: {
      en: 'Warm Monsoon Brings Rare Sightings & Heritage Skins (Blue Porcelain, Vermilion, Jade)',
      ja: '季節風に乗って限定カラー個体が出現！青花磁・朱砂・翡翠スキン入荷',
    },
    body: {
      en: 'Discover Ho-Oh and rare heritage skins crafted in Jingdezhen Porcelain, Vermilion Palace, Dunhuang Gold, and Ink Wash palettes.',
      ja: '景徳鎮の青花磁や紫禁朱砂・敦煌金・水墨画をモチーフにした典蔵スキンが登場しました。',
    },
  },
  ann_mobile_and_combat_upgrade: {
    title: {
      en: 'Silph Handheld Firmware Update & Post-Battle PC Box Safety Protocol',
      ja: 'シルフ携帯機ファームウェア更新＆戦後ボックス存取ルールのご案内',
    },
    body: {
      en: 'Improved mobile portrait responsiveness and clarified PC Box deposit/withdraw safety during active 3D runs.',
      ja: 'モバイル縦画面の操作性を大幅に改善し、バトル中のボックス保護ルールを整備しました。',
    },
  },
  ann_real_dem_overland: {
    title: {
      en: '1:10 Real-Earth DEM Terrain & Cross-Bay Footbridge Reopen for Overland Exploration',
      ja: '1:10実地球標高データ＆跨湾歩道が開通！徒歩で森・雪山・砂海を縦断',
    },
    body: {
      en: 'Hike seamlessly across real-world elevation curves connecting lush valleys, mountain passes, and coastal skylines.',
      ja: '実標高データを基にした立体地形で、森林・山岳・沿岸都市をシームレスに歩いて探検できます。',
    },
  },
  ann_v1_7_bus_mist: {
    title: {
      en: 'Bidirectional 3D Bus Shelters, Horizon Mist & 16-Bit Poké Ball Scene Shutter Launch',
      ja: '3D双方向バス停・地平線ミスト・16-bitボールシャッター演出を導入',
    },
    body: {
      en: 'Smooth distance mist blends city skylines into the horizon while a crisp Poké Ball iris shutter frames scene transitions.',
      ja: '遠景の霧とレトロな16-bitボールシャッター遷移で、都市探索の没入感がさらに高まりました。',
    },
  },
  ann_v1_7_hud_dock: {
    title: {
      en: 'Streamlined 76px Top Status Bar & Companion Ball Dock Redesign',
      ja: '上部ステータスバー＆手持ちボールドックを76pxにスリム化刷新',
    },
    body: {
      en: 'A cleaner, more spacious 3D HUD frees up central screen space for action while keeping squad status one glance away.',
      ja: '視界を広く保つ76px設計で、手持ちの状態を確認しながら快適に3D探索できます。',
    },
  },
  ann_gym_reopen: {
    title: {
      en: 'Pewter, Cerulean & Classic Gyms Reopen With Roaming Leader Challenges',
      ja: 'ニビ・ハナダなど名門ジムが全面再開！巡回ジムリーダーに挑戦しよう',
    },
    body: {
      en: 'Challenge classic Kanto Gym Leaders across 3D regions to unlock permanent elemental squad synergies.',
      ja: '各地でクラシックなジムリーダーと対戦し、パーティ全体の属性シナジーを解放できます。',
    },
  },
  ann_rail_repaired: {
    title: {
      en: 'Mountain Express Railways to Sky Glacier & Cinnabar Volcano Restored',
      ja: '天空氷河＆グレン火山へ向かう山岳鉄道が全線復旧',
    },
    body: {
      en: 'High-altitude express routes now connect all five core adventure biomes from Verdant Forest to Cinnabar Isle.',
      ja: '青翠の森から天空氷河・グレン火山まで5大冒険エリアを結ぶ山岳路線が復旧しました。',
    },
  },
  ann_mega_lab: {
    title: {
      en: 'Global Research Breakthrough: Bond Lv.5 Mega Resonance & Official Shiny Skins',
      ja: '世界研究所の快挙：なつきLv.5メガ共鳴＆公式色違いスキンを正式解放',
    },
    body: {
      en: 'Raise your partner’s Bond to Lv.5 to unleash Mega Evolution or Gigantamax Resonance during Squad Salvo!',
      ja: 'パートナーのなつき度をLv.5にすると、一斉攻撃時にメガシンカ／キョダイマックス共鳴が発動します！',
    },
  },
  ann_v1_5_heroes: {
    title: {
      en: 'Four Iconic Trainers—Red, Misty, Brock & Blue—Join the Pokémon Center Terminal',
      ja: 'レッド・カスミ・タケシ・グリーン4名の伝説トレーナーが参戦',
    },
    body: {
      en: 'Unlock all four playable trainers in Oak’s Lab, each with unique signature skills and awakening evolutions.',
      ja: 'オーキド研究所で4名の操作トレーナーを解放可能。それぞれ固有スキルと覚醒形態を持ちます。',
    },
  },
};

export function trNewsTag(lang: AppLang, zhTag: string): string {
  if (lang === 'zh') return zhTag;
  return TAG_I18N[zhTag]?.[lang] ?? zhTag;
}

export function trNewsArticle(lang: AppLang, art: ServerAnnouncement): ServerAnnouncement {
  if (lang === 'zh') return art;
  const e = ARTICLE_I18N[art.id];
  const tag = trNewsTag(lang, art.tag);
  const reporter = lang === 'ja' ? 'ポケモンセンター通信社' : 'Pokémon Center Press';
  const edI18n = EDITION_I18N[art.editionId];
  const date = edI18n ? edI18n.date[lang] : art.date;
  if (!e) {
    return { ...art, tag, reporter, date };
  }
  const title = e.title[lang];
  const body = e.body[lang];
  return {
    ...art,
    tag,
    reporter,
    date,
    title,
    body,
    photoCaption: title,
    photos: art.photos?.map((ph, idx) => ({
      src: ph.src,
      caption: art.photos && art.photos.length > 1 ? `${title} (#${idx + 1})` : title,
    })),
    details: e.details ? e.details[lang] : [body],
  };
}

export function trNewsEdition(lang: AppLang, ed: NewsEdition): NewsEdition {
  if (lang === 'zh') return ed;
  const e = EDITION_I18N[ed.id];
  return {
    ...ed,
    date: e ? e.date[lang] : ed.date,
    title: e ? e.title[lang] : ed.title,
    subtitle: e ? e.subtitle[lang] : ed.subtitle,
    weatherBrief: e ? e.weatherBrief[lang] : ed.weatherBrief,
    articles: ed.articles.map((a) => trNewsArticle(lang, a)),
  };
}
