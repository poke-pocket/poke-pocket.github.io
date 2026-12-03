import React, { useMemo, useState } from 'react';
import {
  ACCESSORY_CATALOG,
  FOOD_CATALOG,
  GACHA_BOXES,
  POKEBALL_CATCH_STATS,
  ROOM_CATALOG,
  SPECIES_CATALOG,
  getGrowthStage,
  getIvRank,
  getPokemonCryId,
} from '../data/catalog';
import {
  POKEMON_SKIN_CATALOG,
  ensureFreshMetaProgress,
  type PokemonSkinDef,
} from '../data/metaProgression';
import { hasOfficialShinyAnimatedGif } from '../data/shinySprites';
import type {
  AccessoryId,
  FoodId,
  GachaBoxId,
  GameSave,
  PetRecord,
  PetSkinId,
  RoomThemeId,
  SpeciesId,
} from '../types/pet';
import {
  getAccessoryAvailability,
  getBallAvailability,
  getPetIVs,
  type GachaOutcome,
  type GachaTenOutcome,
} from '../utils/petEngine';
import { sound } from '../utils/sound';
import { type AppLang } from '../data/i18n';
import { trSkinMeta } from '../data/i18nAchievements';
import { trItemLabel, trSpeciesName, trWorldOverlayText } from '../data/i18nGame';
import { trCityName } from '../data/i18nHandheld';
import { PixelIcon, PixelItemImg } from './PixelSprite';

interface ShopOverlayProps {
  save: GameSave;
  pet: PetRecord;
  closing: boolean;
  initialTab?: ShopMainTab;
  cityName?: string;
  onClose: () => void;
  onBuyFood: (foodId: FoodId) => void;
  onBuyAccessory: (id: AccessoryId) => void;
  onBuyPokeball: (roomId: RoomThemeId) => void;
  onPullGacha: (boxId: GachaBoxId) => GachaOutcome;
  onPullGachaTen: (boxId: GachaBoxId) => GachaTenOutcome;
  onUpdatePetConfig?: (
    petId: string,
    patch: {
      skin?: PetSkinId;
      skinCost?: number;
      unlockSkin?: string;
    },
  ) => boolean;
}

type ShopMainTab = 'berries' | 'items' | 'pokeballs' | 'skins' | 'gacha';
type SkinFilterTab = 'featured' | 'mythic' | 'vanguard' | 'huaxia' | 'celestial' | 'by_species';

function getSkinSpriteSrc(skin: PokemonSkinDef): string {
  const spMeta = SPECIES_CATALOG[skin.showcaseSpecies] ?? SPECIES_CATALOG.pikachu;
  if (skin.usesOfficialShiny) {
    const dexId = getPokemonCryId(skin.showcaseSpecies, skin.showcaseStage === 'adult' ? 40 : 5);
    if (hasOfficialShinyAnimatedGif(dexId)) {
      return `/sprites/pokemon/shiny-animated/${dexId}.gif`;
    }
  }
  return spMeta.stageSprites[skin.showcaseStage]?.animated ?? spMeta.stageSprites.baby.animated;
}

export const ShopOverlay: React.FC<ShopOverlayProps> = ({
  save,
  pet,
  closing,
  initialTab = 'berries',
  cityName,
  onClose,
  onBuyFood,
  onBuyAccessory,
  onBuyPokeball,
  onPullGacha,
  onPullGachaTen,
  onUpdatePetConfig,
}) => {
  const lang: AppLang = save.prefs?.language ?? 'zh';
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const [mainTab, setMainTab] = useState<ShopMainTab>(initialTab);
  const [skinTab, setSkinTab] = useState<SkinFilterTab>('featured');
  const [selectedSpeciesFilter, setSelectedSpeciesFilter] = useState<SpeciesId | 'all'>('all');
  const [inspectSkin, setInspectSkin] = useState<PokemonSkinDef | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Blind box reveal state
  const [gachaSingle, setGachaSingle] = useState<GachaOutcome | null>(null);
  const [gachaTen, setGachaTen] = useState<GachaTenOutcome | null>(null);

  const meta = ensureFreshMetaProgress(save.meta);
  const ownedSkins = useMemo(() => new Set<string>(meta.unlockedSkins ?? ['classic']), [meta.unlockedSkins]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  };

  // All distinct species lines that have dedicated showcase skins
  const speciesFilterList = useMemo(() => {
    const seen = new Set<SpeciesId>();
    const out: { species: SpeciesId; label: string }[] = [];
    for (const sk of POKEMON_SKIN_CATALOG) {
      if (sk.id === 'classic') continue;
      if (sk.targetSpecies && !seen.has(sk.targetSpecies)) {
        seen.add(sk.targetSpecies);
        const spMeta = SPECIES_CATALOG[sk.targetSpecies];
        out.push({
          species: sk.targetSpecies,
          label: spMeta ? trSpeciesName(lang, spMeta.defaultName) : sk.targetSpecies,
        });
      }
    }
    return out;
  }, [lang]);

  const mythicSkin = trSkinMeta(
    lang,
    POKEMON_SKIN_CATALOG.find((s) => s.collection === 'mythic') ?? POKEMON_SKIN_CATALOG[0],
  );
  const vanguardSkins = POKEMON_SKIN_CATALOG.filter((s) => s.collection === 'vanguard');
  const huaxiaSkins = POKEMON_SKIN_CATALOG.filter((s) => s.collection === 'huaxia');
  const celestialSkins = POKEMON_SKIN_CATALOG.filter((s) => s.collection === 'celestial');

  /** Find best matching owned Pokémon for a given skin (prefers matching species line, falls back to active pet) */
  const findTargetPetForSkin = (sk: PokemonSkinDef): PetRecord | null => {
    if (sk.targetSpecies) {
      const exact = save.pets.find((p) => p.species === sk.targetSpecies);
      if (exact) return exact;
    }
    return pet ?? save.pets[0] ?? null;
  };

  const handleUnlockOrEquipSkin = (rawSk: PokemonSkinDef, explicitPetId?: string) => {
    const sk = trSkinMeta(lang, rawSk);
    const unlocked = sk.priceCoins === 0 || ownedSkins.has(sk.id);
    const targetPet =
      (explicitPetId ? save.pets.find((p) => p.id === explicitPetId) : null) ??
      findTargetPetForSkin(sk);

    if (!unlocked && save.coins < sk.priceCoins) {
      sound.play('error');
      showToast(l(`金币不足！需要 ${sk.priceCoins} 金币（当前 ${save.coins}）`, `Not enough coins! Need ${sk.priceCoins} (have ${save.coins})`, `コイン不足！必要 ${sk.priceCoins}（所持 ${save.coins}）`));
      return;
    }

    if (!targetPet) {
      sound.play('error');
      showToast(l('球盒中暂无可换装的宝可梦', 'No Pokémon in your Poké Box to equip.', '着替え可能なポケモンがいません'));
      return;
    }

    // If skin is species-specific and player doesn't own that species yet, still allow purchasing & unlocking into collection!
    const ownsMatchingSpecies = !sk.targetSpecies || save.pets.some((p) => p.species === sk.targetSpecies);
    const shouldEquipNow = Boolean(explicitPetId) || ownsMatchingSpecies;

    const ok = onUpdatePetConfig?.(targetPet.id, {
      ...(shouldEquipNow ? { skin: sk.id } : {}),
      ...(unlocked ? {} : { skinCost: sk.priceCoins, unlockSkin: sk.id }),
    });

    if (ok) {
      sound.play(unlocked ? 'confirm' : 'coin');
      const targetSpName = sk.targetSpecies
        ? trSpeciesName(lang, SPECIES_CATALOG[sk.targetSpecies]?.defaultName ?? sk.targetSpecies)
        : '';
      if (!unlocked && !shouldEquipNow) {
        showToast(l(`✨ 已收藏外观「${sk.name}」！收服「${targetSpName}」后即可立即穿戴`, `✨ Collected "${sk.name}"! Catch ${targetSpName} to equip anytime.`, `✨ スキン「${sk.name}」を解放！${targetSpName}を仲間にすると装備可能`));
      } else {
        showToast(l(`✨ 已为「${targetPet.name}」换上「${sk.name}」！`, `✨ Equipped "${sk.name}" on ${trSpeciesName(lang, targetPet.name)}!`, `✨ ${trSpeciesName(lang, targetPet.name)}に「${sk.name}」を装備！`));
      }
    }
  };

  const renderSkinCard = (rawSk: PokemonSkinDef, variant: 'vanguard' | 'collection' = 'vanguard') => {
    const sk = trSkinMeta(lang, rawSk);
    const unlocked = sk.priceCoins === 0 || ownedSkins.has(sk.id);
    const matchingPets = sk.targetSpecies
      ? save.pets.filter((p) => p.species === sk.targetSpecies)
      : save.pets;
    const equippedCount = matchingPets.filter((p) => (p.skin ?? 'classic') === sk.id).length;
    const spriteSrc = getSkinSpriteSrc(sk);

    return (
      <div
        key={sk.id}
        className={`shop-skin-card is-${variant} ${unlocked ? 'is-owned' : ''}`}
        onClick={() => {
          sound.play('cursor');
          setInspectSkin(sk);
        }}
      >
        <div className="shop-skin-stage" style={{ background: sk.backdropGradient }}>
          <span className="shop-skin-badge" style={{ backgroundColor: sk.rarityColor }}>
            {sk.rarityLabel}
          </span>
          {unlocked && (
            <span className="shop-owned-pill">
              {equippedCount > 0 ? l('穿戴中', 'Active', '装備中') : l('已拥有', 'Owned', '所持済')}
            </span>
          )}
          <img
            src={spriteSrc}
            alt={sk.name}
            className="shop-skin-sprite"
            style={{ filter: sk.cssFilter }}
            draggable={false}
          />
        </div>
        <div className="shop-skin-info">
          <div className="shop-skin-title-row">
            <strong>{sk.name}</strong>
          </div>
          <small className="shop-skin-line">{sk.lineLabel}</small>
          <div className="shop-skin-foot">
            <span className="shop-price-tag">
              <PixelItemImg src="/sprites/items/amulet-coin.png" size={14} />
              <b>{unlocked ? l('已解锁', 'Owned', '解放済') : `${sk.priceCoins}`}</b>
            </span>
            <button
              type="button"
              className={`shop-mini-act ${unlocked ? 'is-equip' : ''}`}
              disabled={!unlocked && save.coins < sk.priceCoins}
              onClick={(e) => {
                e.stopPropagation();
                handleUnlockOrEquipSkin(sk);
              }}
            >
              {equippedCount > 0 ? l('已穿戴', 'Active', '装備済') : unlocked ? l('立即换装', 'Equip', '着替える') : l('购买', 'Buy', '購入')}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`meta-fullscreen-overlay ${closing ? 'is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="meta-panel is-shop">
        <header className="meta-head">
          <button type="button" className="pkb-esc-btn" onClick={onClose}>
            <PixelIcon name="arrow_left" size={13} />
            <span>{l('返回', 'Back', '戻る')}</span>
          </button>
          <div className="meta-ribbon is-gold">
            <PixelItemImg src="/sprites/items/amulet-coin.png" size={18} />
            <h2>
              {cityName
                ? l(`${cityName} · 友好商店`, `${trCityName(lang, cityName)} · Poké Mart`, `${trCityName(lang, cityName)}・ショップ`)
                : l('城市友好商店 · 物资补给', 'Poké Mart · Supplies & Skins', 'フレンドリィショップ')}
            </h2>
          </div>
          <div className="meta-head-right">
            <div className="stardust-pill is-coin-pill" title={l('当前可用宝可币', 'Available Poké Coins', '所持コイン')}>
              <PixelItemImg src="/sprites/items/amulet-coin.png" size={18} />
              <strong>{save.coins.toLocaleString()}</strong>
              <small>{l('金币', 'Coins', 'コイン')}</small>
            </div>
          </div>
        </header>

        <div className="meta-split-shell">
          <nav className="meta-side-rail" aria-label={l('商店分类', 'Shop Categories', 'ショップカテゴリ')}>
            <button
              type="button"
              className={`meta-rail-tab ${mainTab === 'berries' ? 'active' : ''}`}
              title={l('树果与糖果补给', 'Berries & Candy', 'きのみ・アメ')}
              onClick={() => {
                sound.play('cursor');
                setMainTab('berries');
              }}
            >
              <PixelItemImg src="/sprites/items/sitrus-berry.png" size={30} />
              <em>{l('树果', 'Berry', 'きのみ')}</em>
            </button>
            <button
              type="button"
              className={`meta-rail-tab ${mainTab === 'items' ? 'active' : ''}`}
              title={l('携带道具', 'Held Items', 'もちもの')}
              onClick={() => {
                sound.play('cursor');
                setMainTab('items');
              }}
            >
              <PixelItemImg src="/sprites/items/kings-rock.png" size={30} />
              <em>{l('道具', 'Gear', '道具')}</em>
            </button>
            <button
              type="button"
              className={`meta-rail-tab ${mainTab === 'pokeballs' ? 'active' : ''}`}
              title={l('精灵球补给', 'Poké Balls', 'ボール')}
              onClick={() => {
                sound.play('cursor');
                setMainTab('pokeballs');
              }}
            >
              <PixelItemImg src="/sprites/items/ultra-ball.png" size={30} />
              <em>{l('精灵球', 'Balls', 'ボール')}</em>
            </button>
            <button
              type="button"
              className={`meta-rail-tab ${mainTab === 'skins' ? 'active' : ''}`}
              title={l('精品外观展厅', 'Skin Gallery', 'スキン展')}
              onClick={() => {
                sound.play('cursor');
                setMainTab('skins');
              }}
            >
              <PixelItemImg src="/sprites/items/light-ball.png" size={30} />
              <em>{l('外观', 'Skins', 'スキン')}</em>
            </button>
            <button
              type="button"
              className={`meta-rail-tab ${mainTab === 'gacha' ? 'active' : ''}`}
              title={l('精灵球盲盒', 'Gacha Boxes', 'ガチャ')}
              onClick={() => {
                sound.play('cursor');
                setMainTab('gacha');
              }}
            >
              <PixelItemImg src="/sprites/items/master-ball.png" size={30} />
              <em>{l('盲盒', 'Gacha', 'ガチャ')}</em>
            </button>
          </nav>

          <div className="meta-body shop-body scroll-y">
            {toast && <div className="shop-toast-bar">{toast}</div>}

            {/* ===================== 1. EDITORIAL SKINS SHOWCASE ===================== */}
            {mainTab === 'skins' && (
              <div className="shop-skins-shell">
                {/* Sub-navigation pills */}
                <div className="shop-subnav-bar">
                  {(
                    [
                      { id: 'featured', label: l('精选展厅', 'Featured', '注目') },
                      { id: 'mythic', label: `${l('神话', 'Mythic', '神話')} (${POKEMON_SKIN_CATALOG.filter((s) => s.collection === 'mythic').length})` },
                      { id: 'vanguard', label: `${l('先锋', 'Vanguard', 'ヴァンガード')} (${vanguardSkins.length})` },
                      { id: 'huaxia', label: `${l('华夏典藏', 'Heritage', '華夏典蔵')} (${huaxiaSkins.length})` },
                      { id: 'celestial', label: `${l('星辰收藏', 'Celestial', '星辰')} (${celestialSkins.length})` },
                      { id: 'by_species', label: l('按精灵筛选', 'By Pokémon', 'ポケモン別') },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`shop-pill-tab ${skinTab === t.id ? 'active' : ''}`}
                      onClick={() => {
                        sound.play('cursor');
                        setSkinTab(t.id);
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Species filter strip when in "按精灵筛选" */}
                {skinTab === 'by_species' && (
                  <div className="shop-species-strip">
                    <button
                      type="button"
                      className={`shop-species-chip ${selectedSpeciesFilter === 'all' ? 'active' : ''}`}
                      onClick={() => setSelectedSpeciesFilter('all')}
                    >
                      {l('全部精灵线', 'All Lines', '全ライン')}
                    </button>
                    {speciesFilterList.map((item) => {
                      const spMeta = SPECIES_CATALOG[item.species];
                      const active = selectedSpeciesFilter === item.species;
                      return (
                        <button
                          key={item.species}
                          type="button"
                          className={`shop-species-chip ${active ? 'active' : ''}`}
                          onClick={() => {
                            sound.play('cursor');
                            setSelectedSpeciesFilter(item.species);
                          }}
                        >
                          <img
                            src={spMeta.stageSprites.baby.animated}
                            alt={item.label}
                            className="shop-species-mini"
                            draggable={false}
                          />
                          <span>{lang === 'zh' ? `${item.label}线` : item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* HERO MYTHIC SPOTLIGHT BANNER (Shown in Featured & Mythic tabs) */}
                {(skinTab === 'featured' || skinTab === 'mythic') && (() => {
                  const unlocked = ownedSkins.has(mythicSkin.id);
                  const spriteSrc = getSkinSpriteSrc(mythicSkin);
                  return (
                    <section
                      className="shop-hero-banner"
                      style={{ background: mythicSkin.backdropGradient }}
                    >
                      <div className="shop-hero-copy">
                        <div className="shop-hero-tags">
                          <span className="shop-hero-new">{l('新', 'NEW', 'NEW')}</span>
                          <span className="shop-hero-tier">{mythicSkin.rarityLabel}</span>
                        </div>
                        <h3>{mythicSkin.name}</h3>
                        <p className="shop-hero-line">{mythicSkin.lineLabel}</p>
                        <p className="shop-hero-desc">{mythicSkin.desc}</p>
                        {mythicSkin.highlights && (
                          <ul className="shop-hero-bullets">
                            {mythicSkin.highlights.map((h) => (
                              <li key={h}>✦ {h}</li>
                            ))}
                          </ul>
                        )}
                        <div className="shop-hero-cta-row">
                          <button
                            type="button"
                            className="shop-hero-btn"
                            disabled={!unlocked && save.coins < mythicSkin.priceCoins}
                            onClick={() => handleUnlockOrEquipSkin(mythicSkin)}
                          >
                            {unlocked
                              ? l('立即为小火龙线换装', 'Equip on Charmander Line', 'ヒトカゲ系に装備')
                              : l('立即收藏神话外观', 'Unlock Mythic Skin', '神話スキンを解放')}
                          </button>
                          <button
                            type="button"
                            className="shop-hero-inspect-btn"
                            onClick={() => {
                              sound.play('cursor');
                              setInspectSkin(mythicSkin);
                            }}
                          >
                            {l('在展示柜中查看', 'Inspect in Showcase', '詳細プレビュー')}
                          </button>
                          <span className="shop-hero-price">
                            <PixelItemImg src="/sprites/items/amulet-coin.png" size={18} />
                            <strong>{unlocked ? l('已拥有', 'Owned', '所持済') : l(`${mythicSkin.priceCoins} 金币`, `${mythicSkin.priceCoins} Coins`, `${mythicSkin.priceCoins} G`)}</strong>
                          </span>
                        </div>
                      </div>
                      <div className="shop-hero-visual">
                        <div className="shop-hero-halo" />
                        <img
                          src={spriteSrc}
                          alt={mythicSkin.name}
                          className="shop-hero-sprite"
                          style={{ filter: mythicSkin.cssFilter }}
                          draggable={false}
                        />
                        <div className="shop-hero-pedestal" />
                      </div>
                    </section>
                  );
                })()}

                {/* VANGUARD 4-COLUMN GALLERY */}
                {(skinTab === 'featured' || skinTab === 'vanguard') && (
                  <section className="shop-section">
                    <div className="shop-section-head">
                      <div>
                        <h4>{l('先锋限定', 'Vanguard Series', 'ヴァンガード限定')}</h4>
                        <small>{l('专属宝可梦进化线定制外观，每款皆有独特视觉风格', 'Bespoke evolution-line skins with distinct visual themes.', '進化ライン専用に仕立てられた限定スタイル')}</small>
                      </div>
                      {skinTab === 'featured' && (
                        <button
                          type="button"
                          className="shop-view-all-btn"
                          onClick={() => setSkinTab('vanguard')}
                        >
                          {l('查看全部先锋 →', 'View All →', 'すべて見る →')}
                        </button>
                      )}
                    </div>
                    <div className="shop-grid-4">
                      {vanguardSkins.map((sk) => renderSkinCard(sk, 'vanguard'))}
                    </div>
                  </section>
                )}

                {/* HUAXIA EDITORIAL COLLECTION */}
                {(skinTab === 'featured' || skinTab === 'huaxia') && (
                  <section className="shop-section">
                    <div className="shop-section-head">
                      <div>
                        <h4>{l('华夏国风典藏', 'Heritage Collection', '華夏典蔵コレクション')}</h4>
                        <small>{l('源自东亚巡礼地标的限定配色，分属皮卡丘 / 妙蛙 / 迷你龙 / 伊布进化线', 'Regional palettes inspired by East Asian landmarks for Pikachu, Bulbasaur, Dratini & Eevee lines.', '東アジア巡礼の名所から着想を得た限定カラー')}</small>
                      </div>
                      {skinTab === 'featured' && (
                        <button
                          type="button"
                          className="shop-view-all-btn"
                          onClick={() => setSkinTab('huaxia')}
                        >
                          {l('查看华夏典藏 →', 'View Collection →', 'すべて見る →')}
                        </button>
                      )}
                    </div>
                    <div className="shop-grid-4">
                      {huaxiaSkins.map((sk) => renderSkinCard(sk, 'collection'))}
                    </div>
                  </section>
                )}

                {/* CELESTIAL COLLECTION */}
                {(skinTab === 'featured' || skinTab === 'celestial') && (
                  <section className="shop-section">
                    <div className="shop-section-head">
                      <div>
                        <h4>{l('星辰收藏 · 异色光辉', 'Celestial · Shiny Radiance', '星辰・色違いコレクション')}</h4>
                        <small>{l('梦幻绯樱与全图鉴官方异色闪光形态', 'Sakura Mew & universal Official Shiny sprites for every Pokémon.', '花見ミュウ＆全図鑑対応の公式色違い')}</small>
                      </div>
                    </div>
                    <div className="shop-grid-2">
                      {celestialSkins.map((sk) => renderSkinCard(sk, 'collection'))}
                    </div>
                  </section>
                )}

                {/* FILTERED BY SPECIES */}
                {skinTab === 'by_species' && (
                  <section className="shop-section">
                    <div className="shop-grid-4">
                      {POKEMON_SKIN_CATALOG.filter(
                        (s) =>
                          s.id !== 'classic' &&
                          (selectedSpeciesFilter === 'all' ||
                            s.targetSpecies === selectedSpeciesFilter ||
                            !s.targetSpecies),
                      ).map((sk) => renderSkinCard(sk, 'vanguard'))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* ===================== 2. FULL-SCREEN BLIND BOX HALL ===================== */}
            {mainTab === 'gacha' && (
              <div className="shop-gacha-shell">
                <div className="shop-section-head">
                  <div>
                    <h4>{l('精灵球盲盒展厅', 'Poké Ball Gacha Hall', 'ボールガチャ展示室')}</h4>
                    <small>{l('开启高稀有度球盒结识新伙伴，重复种族仍可获得极品性格与 S/SS 资质', 'Open mystery capsules to recruit partners — duplicates can roll S/SS IVs!', '高レアガチャで新しい仲間を迎えよう（重複でもS/SS資質チャンス！）')}</small>
                  </div>
                </div>
                <div className="shop-gacha-grid">
                  {GACHA_BOXES.map((box) => {
                    const tenPrice = box.tenPrice;
                    const boxName = trItemLabel(lang, box.name, box.ballSprite, box.id);
                    return (
                      <div key={box.id} className="shop-gacha-card">
                        <div className="shop-gacha-head">
                          <PixelItemImg src={box.ballSprite} size={40} />
                          <div>
                            <strong>{boxName}</strong>
                            <small>{trWorldOverlayText(lang, box.badge)}</small>
                          </div>
                        </div>
                        <div className="shop-gacha-rates">
                          <span>{lang === 'zh' ? box.description : l('', 'Mystery Pokémon capsule with boosted rare & high-IV odds.', 'レア＆高個体値チャンス付きミステリーカプセル')}</span>
                        </div>
                        <div className="shop-gacha-actions">
                          <button
                            type="button"
                            className="shop-gacha-btn"
                            disabled={save.coins < box.price}
                            onClick={() => {
                              const res = onPullGacha(box.id);
                              setGachaTen(null);
                              setGachaSingle(res);
                              if (!res.ok) showToast(trWorldOverlayText(lang, res.message));
                            }}
                          >
                            {l(`单抽 · ${box.price} 币`, `1× Pull · ${box.price}G`, `1回 · ${box.price}G`)}
                          </button>
                          <button
                            type="button"
                            className="shop-gacha-btn is-ten"
                            disabled={save.coins < tenPrice}
                            onClick={() => {
                              const res = onPullGachaTen(box.id);
                              setGachaSingle(null);
                              setGachaTen(res);
                              if (!res.ok) showToast(trWorldOverlayText(lang, res.message));
                            }}
                          >
                            {l(`十连 (9折) · ${tenPrice} 币`, `10× (-10%) · ${tenPrice}G`, `10連 (10%OFF) · ${tenPrice}G`)}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {gachaSingle && gachaSingle.ok && gachaSingle.pulledSpecies && (
                  <div className="shop-gacha-result">
                    <div className="shop-gacha-result-head">
                      <strong>{l('🎉 盲盒开启结果', '🎉 Capsule Opened!', '🎉 ガチャ結果')}</strong>
                      <span>{trWorldOverlayText(lang, gachaSingle.message)}</span>
                    </div>
                    <div className="shop-gacha-pull-row">
                      <div className="shop-gacha-pull-chip">
                        <img
                          src={SPECIES_CATALOG[gachaSingle.pulledSpecies].stageSprites.baby.animated}
                          alt={gachaSingle.pulledSpecies}
                          draggable={false}
                        />
                        <strong>{trSpeciesName(lang, gachaSingle.pulledPet?.name ?? SPECIES_CATALOG[gachaSingle.pulledSpecies].defaultName)}</strong>
                        {gachaSingle.pulledPet && (
                          <em>{getIvRank(getPetIVs(gachaSingle.pulledPet))}{l('级', '', '')}</em>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {gachaTen && gachaTen.ok && gachaTen.results && (
                  <div className="shop-gacha-result">
                    <div className="shop-gacha-result-head">
                      <strong>{l('🎉 十连盲盒开启结果', '🎉 10× Capsule Results!', '🎉 10連ガチャ結果')}</strong>
                      <span>{trWorldOverlayText(lang, gachaTen.message)}</span>
                    </div>
                    <div className="shop-gacha-pull-row">
                      {gachaTen.results.map((pull, idx) => (
                        <div key={`${pull.species}_${idx}`} className="shop-gacha-pull-chip">
                          <img
                            src={SPECIES_CATALOG[pull.species].stageSprites.baby.animated}
                            alt={pull.species}
                            draggable={false}
                          />
                          <strong>{trSpeciesName(lang, SPECIES_CATALOG[pull.species].defaultName)}</strong>
                          <em>{pull.ivRank ? `${pull.ivRank}${l('级', '', '')}` : pull.isNewDex ? 'NEW!' : l('已入盒', 'Boxed', '登録済')}</em>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===================== 3. BERRIES & RARE CANDY ===================== */}
            {mainTab === 'berries' && (
              <div className="shop-section">
                <div className="shop-section-head">
                  <div>
                    <h4>{l('树果与养成补给', 'Berries & Care Treats', 'きのみ・育成アイテム')}</h4>
                    <small>{l('喂食最爱树果可大幅提升亲密等级，神奇糖果可直接升级', 'Favorite berries rapidly boost Bond; Rare Candy grants an instant level-up!', '好物の木の実でなつき大幅UP、ふしぎなアメで即レベルアップ！')}</small>
                  </div>
                </div>
                <div className="shop-item-grid">
                  {FOOD_CATALOG.filter((f) => !f.unlimited).map((f) => {
                    const qty = save.inventory[f.id] ?? 0;
                    const fName = trItemLabel(lang, f.name, f.itemSprite, f.id);
                    return (
                      <div key={f.id} className="shop-item-card">
                        <div className="shop-item-icon">
                          <PixelItemImg src={f.itemSprite} size={34} />
                          <em className="shop-item-qty">{l(`拥 ${qty}`, `×${qty}`, `所持 ${qty}`)}</em>
                        </div>
                        <div className="shop-item-meta">
                          <strong>{fName}</strong>
                          <small>
                            {f.levelUp
                              ? l('食用直接升 1 级', 'Instant +1 Level Up', '食べると即Lv+1')
                              : l(`饱食+${f.hunger} · 亲密+${f.happiness} · EXP+${f.xp}`, `Full+${f.hunger} · Bond+${f.happiness} · EXP+${f.xp}`, `満腹+${f.hunger}・絆+${f.happiness}・EXP+${f.xp}`)}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="shop-buy-btn"
                          disabled={save.coins < f.price}
                          onClick={() => {
                            onBuyFood(f.id);
                            showToast(l(`已购入 ${f.name} ×1`, `Bought ${fName} ×1`, `${fName} ×1 を購入`));
                          }}
                        >
                          {f.price}{l(' 币', ' G', ' G')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===================== 4. HELD ACCESSORIES ===================== */}
            {mainTab === 'items' && (
              <div className="shop-section">
                <div className="shop-section-head">
                  <div>
                    <h4>{l('携带道具', 'Held Gear & Items', 'もちもの')}</h4>
                    <small>{l('购买后可在「背包」或「精灵详情」中分配给任意出战伙伴', 'Equip to any partner from your Bag or Pet Detail screen for combat perks.', 'バッグやポケモン詳細から仲間に持たせて戦力強化できます')}</small>
                  </div>
                </div>
                <div className="shop-item-grid">
                  {ACCESSORY_CATALOG.filter((a) => a.id !== 'none').map((acc) => {
                    const avail = getAccessoryAvailability(save, acc.id);
                    const accName = trItemLabel(lang, acc.name, acc.itemSprite, acc.id);
                    return (
                      <div key={acc.id} className="shop-item-card">
                        <div className="shop-item-icon">
                          <PixelItemImg src={acc.itemSprite} size={34} />
                          <em className="shop-item-qty">{l(`余 ${avail.available}/${avail.total}`, `${avail.available}/${avail.total}`, `残 ${avail.available}/${avail.total}`)}</em>
                        </div>
                        <div className="shop-item-meta">
                          <strong>{accName}</strong>
                          <small>{lang === 'zh' ? acc.description : l('', 'Combat & care held item for your squad Pokémon.', 'バトル・育成で効果を発揮するもちもの')}</small>
                        </div>
                        <button
                          type="button"
                          className="shop-buy-btn"
                          disabled={save.coins < acc.price}
                          onClick={() => {
                            onBuyAccessory(acc.id);
                            showToast(l(`已购入道具「${acc.name}」`, `Bought ${accName}!`, `${accName}を購入しました！`));
                          }}
                        >
                          {acc.price}{l(' 币', ' G', ' G')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===================== 5. POKEBALLS SUPPLY ===================== */}
            {mainTab === 'pokeballs' && (
              <div className="shop-section">
                <div className="shop-section-head">
                  <div>
                    <h4>{l('精灵球专柜', 'Poké Ball Counter', 'モンスターボール売場')}</h4>
                    <small>{l('购买后可在 3D 冒险中长按投球键快速切换投掷，不同球种拥有专属捕获倍率', 'Hold the Poké Ball button in 3D wilds to swap balls on the fly for higher catch multipliers.', '3D冒険中にボールボタン長押しで即切替・各種専用捕獲倍率つき')}</small>
                  </div>
                </div>
                <div className="shop-item-grid">
                  {ROOM_CATALOG.filter((r) => r.id !== 'pokeball_room').map((rm) => {
                    const avail = getBallAvailability(save, rm.id);
                    const catchStat = POKEBALL_CATCH_STATS[rm.id];
                    const ballName = trItemLabel(lang, rm.shortName, rm.ballSprite, rm.id);
                    return (
                      <div key={rm.id} className="shop-item-card">
                        <div className="shop-item-icon">
                          <PixelItemImg src={rm.ballSprite} size={34} />
                          <em className="shop-item-qty">{l(`余 ${avail.available}/${avail.total}`, `${avail.available}/${avail.total}`, `残 ${avail.available}/${avail.total}`)}</em>
                        </div>
                        <div className="shop-item-meta">
                          <strong>{ballName}</strong>
                          <small>
                            {lang === 'zh'
                              ? (catchStat ? catchStat.desc : rm.description)
                              : catchStat
                                ? catchStat.catchBonus >= 1
                                  ? l('', '100% Guaranteed Catch · Luxury capsule theme', '捕獲率100%必中・特別ボールルーム対応')
                                  : l(
                                      '',
                                      `Catch Bonus +${Math.round(catchStat.catchBonus * 100)}% · Luxury capsule theme`,
                                      `捕獲率 +${Math.round(catchStat.catchBonus * 100)}%・特別ボールルーム対応`,
                                    )
                                : l('', 'Specialty Poké Ball & capsule theme', '特別ボール＆ボールルーム')}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="shop-buy-btn"
                          disabled={save.coins < rm.price}
                          onClick={() => {
                            onBuyPokeball(rm.id);
                            showToast(l(`已购入「${rm.shortName}」×1`, `Bought ${ballName} ×1`, `${ballName} ×1 を購入`));
                          }}
                        >
                          {rm.price}{l(' 币', ' G', ' G')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* SHOWCASE INSPECT MODAL (Choose which matching Pokémon equips this skin!) */}
        {inspectSkin && (() => {
          const skinLoc = trSkinMeta(lang, inspectSkin);
          const unlocked = skinLoc.priceCoins === 0 || ownedSkins.has(skinLoc.id);
          const eligiblePets = skinLoc.targetSpecies
            ? save.pets.filter((p) => p.species === skinLoc.targetSpecies)
            : save.pets;
          const spriteSrc = getSkinSpriteSrc(skinLoc);
          const targetSpName = skinLoc.targetSpecies
            ? trSpeciesName(lang, SPECIES_CATALOG[skinLoc.targetSpecies]?.defaultName ?? skinLoc.targetSpecies)
            : '';
          return (
            <div
              className="shop-inspect-backdrop"
              onClick={() => setInspectSkin(null)}
            >
              <div
                className="shop-inspect-card"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="shop-inspect-stage" style={{ background: skinLoc.backdropGradient }}>
                  <span className="shop-skin-badge" style={{ backgroundColor: skinLoc.rarityColor }}>
                    {skinLoc.rarityLabel}
                  </span>
                  <img
                    src={spriteSrc}
                    alt={skinLoc.name}
                    className="shop-inspect-sprite"
                    style={{ filter: skinLoc.cssFilter }}
                    draggable={false}
                  />
                </div>
                <div className="shop-inspect-body">
                  <h3>{skinLoc.name}</h3>
                  <p className="shop-inspect-line">{skinLoc.lineLabel}</p>
                  <p className="shop-inspect-desc">{skinLoc.desc}</p>

                  {eligiblePets.length > 0 ? (
                    <div className="shop-inspect-pets">
                      <small>{l('选择球盒中的适配伙伴立即穿戴：', 'Select a compatible Pokémon to equip:', '装備するパートナーを選択：')}</small>
                      <div className="shop-inspect-pet-list">
                        {eligiblePets.map((ep) => {
                          const wearing = (ep.skin ?? 'classic') === skinLoc.id;
                          const st = getGrowthStage(ep.level, ep.species);
                          return (
                            <button
                              key={ep.id}
                              type="button"
                              className={`shop-pet-equip-chip ${wearing ? 'active' : ''}`}
                              disabled={!unlocked && save.coins < skinLoc.priceCoins}
                              onClick={() => handleUnlockOrEquipSkin(skinLoc, ep.id)}
                            >
                              <img
                                src={SPECIES_CATALOG[ep.species].stageSprites[st].animated}
                                alt={ep.name}
                                draggable={false}
                              />
                              <span>
                                {trSpeciesName(lang, ep.name)} Lv.{ep.level} {wearing ? '✓' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="shop-inspect-empty">
                      {l(
                        `球盒中暂未拥有「${targetSpName}」，${unlocked ? '已永久收藏，收服后即可直接穿戴！' : '可先行优惠收藏，收服对应进化线后即可穿戴！'}`,
                        `No ${targetSpName} in your Box yet — ${unlocked ? 'saved to your collection for when you catch one!' : 'unlock now to equip as soon as you catch one!'}`,
                        `${targetSpName}はまだ未所持ですが、${unlocked ? '解放済のため仲間になればすぐ装備可能！' : '先に解放して後で装備できます！'}`,
                      )}
                    </div>
                  )}

                  <div className="shop-inspect-foot">
                    {!unlocked && (
                      <button
                        type="button"
                        className="shop-hero-btn"
                        disabled={save.coins < skinLoc.priceCoins}
                        onClick={() => handleUnlockOrEquipSkin(skinLoc)}
                      >
                        {l(`${skinLoc.priceCoins} 金币解锁收藏`, `Unlock for ${skinLoc.priceCoins}G`, `${skinLoc.priceCoins}G で解放`)}
                      </button>
                    )}
                    <button
                      type="button"
                      className="pkb-esc-btn"
                      onClick={() => setInspectSkin(null)}
                    >
                      {l('关闭展示柜', 'Close', '閉じる')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
